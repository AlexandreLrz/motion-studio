import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STYLES, jobPath } from './env';
import { contactSheet, ff, frameAt, probe, FFMPEG, shotChanges } from './ffmpeg';
import type { Job } from './types';

// Bibliothèque de styles : un dossier par style dans styles/, contenant des vidéos d'exemple.
//   styles/<Nom du style>/*.mp4|mov|webm|m4v   ← vidéos déposées par l'utilisateur (thème seulement)
//   styles/<Nom du style>/*.png|jpg|webp       ← images de marque (captures d'app, design system) : thème repris fidèlement
//   styles/<Nom du style>/style.md             ← fiche de style rédigée par Claude après analyse (réutilisée)
//   styles/<Nom du style>/.cache/              ← miniatures et planches générées
export const VIDEO_RE = /\.(mp4|mov|webm|m4v|mkv)$/i;
export const IMAGE_RE = /\.(png|jpe?g|webp)$/i;
export const MAX_STYLE_IMAGES = 12;
fs.mkdirSync(STYLES, { recursive: true });

export interface StyleInfo { name: string; videos: string[]; images: string[]; notes?: string; thumb?: string }

export function listStyles(): StyleInfo[] {
  return fs.readdirSync(STYLES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => {
      const dir = path.join(STYLES, e.name);
      const all = fs.readdirSync(dir).filter((f) => !f.startsWith('.')).sort();
      const nf = path.join(dir, 'style.md');
      return { name: e.name, videos: all.filter((f) => VIDEO_RE.test(f)), images: all.filter((f) => IMAGE_RE.test(f)), notes: fs.existsSync(nf) ? fs.readFileSync(nf, 'utf8') : undefined };
    })
    .filter((s) => s.videos.length > 0 || s.images.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const styleDir = (name: string) => {
  const d = path.join(STYLES, name);
  if (path.relative(STYLES, d).startsWith('..') || name.includes('/')) throw new Error('Invalid style name');
  return d;
};

export async function styleThumb(name: string) {
  const s = listStyles().find((x) => x.name === name);
  if (!s) return undefined;
  const out = path.join(styleDir(name), '.cache', 'thumb.jpg');
  if (!fs.existsSync(out)) {
    if (s.videos.length) {
      const v = path.join(styleDir(name), s.videos[0]);
      const { duration } = await probe(v);
      await frameAt(v, duration * 0.3, out, 640);
    } else await frameAt(path.join(styleDir(name), s.images[0]), 0, out, 640);
  }
  return out;
}

export function saveStyleNotes(name: string, notes: string) {
  fs.writeFileSync(path.join(styleDir(name), 'style.md'), notes.trim() + '\n');
}

/**
 * Références d'un job, en chemins absolus : vidéos (THÈME seulement, jamais recopiées) et
 * images de marque (captures d'app, design system : leur langage visuel est REPRIS fidèlement).
 */
export function referenceVideos(job: Job): { files: string[]; images: string[]; label: string; notes?: string; styleName?: string; brand?: string; source?: string } {
  const st = job.settings.style;
  if (st.type === 'none') return { files: [], images: [], label: 'Aucun style : direction artistique à inventer à partir des consignes (marque, couleurs, police)' };
  if (st.type === 'library') {
    const s = listStyles().find((x) => x.name === st.name);
    if (!s) throw new Error(`Style "${st.name}" not found in styles/`);
    const brand = path.join(styleDir(s.name), 'brand.json');
    return { files: s.videos.map((v) => path.join(styleDir(s.name), v)), images: s.images.map((v) => path.join(styleDir(s.name), v)), label: `Bibliothèque : ${s.name}`, notes: s.notes, styleName: s.name, brand: fs.existsSync(brand) ? brand : undefined };
  }
  if (st.type === 'images') {
    const saved = st.savedAs ? listStyles().find((x) => x.name === st.savedAs) : undefined;
    return { files: [], images: st.files.map((f) => jobPath(job.id, f)), label: st.source ? `Site web ${st.source} : branding à reprendre fidèlement` : `Images de marque (${st.files.length}) : thème à reprendre fidèlement`, notes: saved?.notes, styleName: st.savedAs, brand: st.brandFile ? jobPath(job.id, st.brandFile) : undefined, source: st.source };
  }
  const files = st.files.map((f) => jobPath(job.id, f));
  const saved = st.savedAs ? listStyles().find((x) => x.name === st.savedAs) : undefined;
  return { files, images: [], label: st.source ? `Vidéo YouTube : ${st.sourceTitle ?? st.source}` : 'Vidéo d’exemple personnalisée', notes: saved?.notes, styleName: st.savedAs };
}

/** Analyse visuelle d'une vidéo de référence : planche contact + rythme de coupe. */
export async function analyzeReference(file: string, cacheDir: string, opts: { n?: number; times?: number[] } = {}) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const key = opts.times ? `t_${opts.times.map((t) => t.toFixed(2)).join('_').slice(0, 80)}` : `n${opts.n ?? 16}`;
  const out = path.join(cacheDir, `${path.basename(file).replace(/\W+/g, '_')}_${key}.jpg`);
  const sheet = fs.existsSync(out) ? { file: out, times: opts.times ?? [], duration: (await probe(file)).duration } : await contactSheet(file, out, { n: opts.n ?? 16, times: opts.times });
  const meta = await probe(file);
  const cutsFile = path.join(cacheDir, `${path.basename(file).replace(/\W+/g, '_')}_cuts.json`);
  let cuts: number[];
  if (fs.existsSync(cutsFile)) cuts = JSON.parse(fs.readFileSync(cutsFile, 'utf8'));
  else { cuts = await shotChanges(file); fs.writeFileSync(cutsFile, JSON.stringify(cuts)); }
  const avgShot = meta.duration / (cuts.length + 1);
  return { sheet: sheet.file, times: sheet.times, duration: meta.duration, width: meta.width, height: meta.height, hasAudio: meta.hasAudio, cuts, avgShot: Math.round(avgShot * 100) / 100 };
}

/** Image réduite (≤ 1280 px de large, JPEG) pour l'envoyer à Claude sans dépasser les limites. */
export async function previewImage(file: string, cacheDir: string) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const st = fs.statSync(file);
  const out = path.join(cacheDir, `${path.basename(file).replace(/\W+/g, '_')}_${Math.round(st.mtimeMs)}_v.jpg`);
  if (!fs.existsSync(out)) await ff(['-i', file, '-frames:v', '1', '-vf', 'scale=min(1280\\,iw):-2', '-q:v', '3', out]);
  return out;
}

/**
 * Couleurs dominantes (hex exacts) d'une ou plusieurs images : quantification en 4 bits par canal,
 * regroupement des teintes proches, triées par surface. Sert à reprendre la palette exacte d'une marque.
 */
export async function imagePalette(files: string[], max = 10): Promise<{ hex: string; share: number }[]> {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let total = 0;
  for (const f of files) {
    const { stdout } = await rawRgb(f);
    for (let i = 0; i + 2 < stdout.length; i += 3) {
      const r = stdout[i], g = stdout[i + 1], b = stdout[i + 2];
      const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const e = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
      e.n++; e.r += r; e.g += g; e.b += b;
      buckets.set(k, e);
      total++;
    }
  }
  const cols = [...buckets.values()].map((e) => ({ n: e.n, r: e.r / e.n, g: e.g / e.n, b: e.b / e.n })).sort((a, b) => b.n - a.n);
  const merged: typeof cols = [];
  for (const c of cols) {
    const near = merged.find((m) => Math.hypot(m.r - c.r, m.g - c.g, m.b - c.b) < 28);
    if (near) near.n += c.n; else merged.push({ ...c });
  }
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return merged.sort((a, b) => b.n - a.n).filter((c) => c.n / total >= 0.004).slice(0, max)
    .map((c) => ({ hex: `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`.toUpperCase(), share: Math.round((c.n / total) * 1000) / 10 }));
}

function rawRgb(file: string): Promise<{ stdout: Buffer }> {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-v', 'error', '-i', file, '-frames:v', '1', '-vf', 'scale=160:-2:flags=neighbor', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { windowsHide: true });
    const chunks: Buffer[] = [];
    p.stdout.on('data', (d: Buffer) => chunks.push(d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve({ stdout: Buffer.concat(chunks) }) : reject(new Error(`Could not read image ${path.basename(file)}`))));
  });
}
