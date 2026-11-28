import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT, jobPath } from './env';
import { runNode } from './proc';
import { ff, loudness, probe } from './ffmpeg';
import { load, mutate, now } from './jobs';
import { buildCtx } from './types';

const TIMEOUT = Number(process.env.REMOTION_TIMEOUT_MS || 120_000);
const browserOpts = () => ({
  timeoutInMilliseconds: TIMEOUT,
  browserExecutable: process.env.REMOTION_BROWSER_EXECUTABLE || null,
  chromiumOptions: process.env.REMOTION_GL ? { gl: process.env.REMOTION_GL as 'swangle' } : {},
});

export const compositionFile = (id: string) => jobPath(id, 'composition/Main.tsx');

const latestMtime = (dir: string): number => {
  if (!fs.existsSync(dir)) return 0;
  let m = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) m = Math.max(m, latestMtime(f));
    else if (/\.(tsx?|css|json|svg|png|jpe?g)$/.test(e.name)) m = Math.max(m, fs.statSync(f).mtimeMs);
  }
  return m;
};

function writeEntry(id: string) {
  const dir = jobPath(id, '.remotion');
  fs.mkdirSync(dir, { recursive: true });
  const rootRel = path.relative(dir, path.join(ROOT, 'remotion/Root')).split(path.sep).join('/');
  const entry = path.join(dir, 'entry.tsx');
  const src = `// GÉNÉRÉ — ne pas éditer.\nimport { registerRoot } from 'remotion';\nimport { makeRoot } from '${rootRel}';\nimport Main from '../composition/Main';\nregisterRoot(makeRoot(Main as never));\n`;
  if (!fs.existsSync(entry) || fs.readFileSync(entry, 'utf8') !== src) fs.writeFileSync(entry, src);
  return entry;
}

/** Bundle webpack du job, mis en cache sur disque tant que le code ne change pas. */
async function getBundle(id: string) {
  if (!fs.existsSync(compositionFile(id))) throw new Error(`Composition missing: ${compositionFile(id)}`);
  const entry = writeEntry(id);
  const stamp = Math.max(latestMtime(jobPath(id, 'composition')), latestMtime(path.join(ROOT, 'remotion')), fs.statSync(path.join(ROOT, 'lib/types.ts')).mtimeMs);
  const out = jobPath(id, '.remotion/bundle');
  const stampFile = jobPath(id, '.remotion/stamp.json');
  if (fs.existsSync(stampFile) && fs.existsSync(out) && JSON.parse(fs.readFileSync(stampFile, 'utf8')).stamp >= stamp) return out;
  const { bundle } = await import('@remotion/bundler');
  await bundle({
    entryPoint: entry, outDir: out, onProgress: () => undefined,
    // Jobs hors de ROOT (dossier Documents) : les paquets (react, remotion, three…) restent ceux de l'app.
    webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, modules: [...(c.resolve?.modules ?? ['node_modules']), path.join(ROOT, 'node_modules')] } }),
  });
  fs.writeFileSync(stampFile, JSON.stringify({ stamp }));
  return out;
}

/** Vérifie la composition avec tsc (strict), isolée du reste. */
export function typecheck(id: string): Promise<{ ok: boolean; output: string }> {
  const dir = jobPath(id, '.remotion');
  fs.mkdirSync(dir, { recursive: true });
  const cfg = path.join(dir, 'tsconfig.json');
  fs.writeFileSync(cfg, JSON.stringify({
    extends: path.join(ROOT, 'tsconfig.json'),
    compilerOptions: { incremental: false, plugins: [], noEmit: true, types: ['node'] },
    include: [path.join(jobPath(id, 'composition'), '**/*.tsx'), path.join(jobPath(id, 'composition'), '**/*.ts')],
    exclude: [],
  }));
  return runNode(path.join(ROOT, 'node_modules/typescript/bin/tsc'), ['-p', cfg], { capture: true }).then(({ code, out }) => ({ ok: code === 0, output: out.split(ROOT + '/').join('').slice(0, 5000) }));
}

/** Images fixes aux temps donnés (s) + planche contact JPEG. */
export async function stills(id: string, times: number[], scale = 0.5) {
  const { renderStill, selectComposition } = await import('@remotion/renderer');
  const job = load(id);
  const ctx = buildCtx(job);
  const serveUrl = await getBundle(id);
  const inputProps = { ctx };
  const composition = await selectComposition({ serveUrl, id: 'Video', inputProps, ...browserOpts() });
  const dir = jobPath(id, `stills/${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  const ts = times.length ? times : Array.from({ length: 8 }, (_, i) => (ctx.duration * (i + 0.5)) / 8);
  for (const [i, t] of ts.entries()) {
    const frame = Math.min(composition.durationInFrames - 1, Math.max(0, Math.round(t * ctx.fps)));
    await renderStill({ serveUrl, composition, inputProps, frame, output: path.join(dir, `f${String(i).padStart(3, '0')}.jpeg`), imageFormat: 'jpeg', jpegQuality: 80, scale, ...browserOpts() });
  }
  const sheet = path.join(dir, 'sheet.jpg');
  const cols = Math.min(ctx.format === 'short' ? 5 : 4, ts.length);
  await ff(['-i', path.join(dir, 'f%03d.jpeg'), '-vf', `scale=${ctx.format === 'short' ? 300 : 480}:-2,tile=${cols}x${Math.ceil(ts.length / cols)}:padding=6:color=0x222222`, '-frames:v', '1', '-q:v', '4', sheet]);
  return { dir, sheet, times: ts };
}

/** Rendu final : image (Remotion, muette) + mix (déjà masterisé) multiplexés. */
export async function renderVideo(id: string, onProgress: (p: number) => void) {
  const { renderMedia, selectComposition } = await import('@remotion/renderer');
  const job = load(id);
  const ctx = buildCtx(job);
  const serveUrl = await getBundle(id);
  const inputProps = { ctx };
  const composition = await selectComposition({ serveUrl, id: 'Video', inputProps, ...browserOpts() });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const videoOnly = jobPath(id, `renders/.video_${stamp}.mp4`);
  await renderMedia({
    serveUrl, composition, inputProps, codec: 'h264', outputLocation: videoOnly, crf: 17, x264Preset: 'medium', pixelFormat: 'yuv420p', colorSpace: 'bt709',
    muted: true, concurrency: null, ...browserOpts(),
    onProgress: ({ progress }) => onProgress(progress),
  });
  const rel = `renders/${job.settings.format}_${stamp}.mp4`;
  const out = jobPath(id, rel);
  const mix = jobPath(id, 'audio/mix.wav');
  if (fs.existsSync(mix)) {
    await ff(['-i', videoOnly, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out]);
    fs.rmSync(videoOnly, { force: true });
  } else fs.renameSync(videoOnly, out);
  const info = await probe(out);
  let lufs: number | undefined;
  try { lufs = (await loudness(out)).lufs; } catch { /* pas d'audio */ }
  const r = { id: stamp, file: rel, createdAt: now(), duration: info.duration, lufs, sizeMb: Math.round((fs.statSync(out).size / 1e6) * 10) / 10 };
  await mutate(id, (j) => { j.renders.unshift(r); });
  return r;
}

/**
 * Export rapide après un changement de mix : reprend l'image du dernier rendu (copie, pas de ré-encodage)
 * et la multiplexe avec le mix actuel. Pas de Remotion : quelques secondes.
 */
export async function remuxWithMix(id: string) {
  const job = load(id);
  const last = job.renders[0];
  if (!last || !fs.existsSync(jobPath(id, last.file))) throw new Error('No existing render to reuse: run a full render.');
  const mix = jobPath(id, 'audio/mix.wav');
  if (!fs.existsSync(mix)) throw new Error('No mix: run the sound design first.');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const rel = `renders/${job.settings.format}_${stamp}.mp4`;
  const out = jobPath(id, rel);
  await ff(['-i', jobPath(id, last.file), '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out]);
  const info = await probe(out);
  let lufs: number | undefined;
  try { lufs = (await loudness(out)).lufs; } catch { /* pas d'audio */ }
  const r = { id: stamp, file: rel, createdAt: now(), duration: info.duration, lufs, sizeMb: Math.round((fs.statSync(out).size / 1e6) * 10) / 10 };
  await mutate(id, (j) => { j.renders.unshift(r); });
  return r;
}

/**
 * Cover (miniature) : composition « Cover » (dessinée par Main.tsx via defineVideo({ cover }), sinon image de la vidéo à 40 %).
 * Écrit cover.png (pleine qualité) et cover.jpg (< 2 Mo, pour YouTube / TikTok).
 */
export async function renderCover(id: string) {
  const { renderStill, selectComposition } = await import('@remotion/renderer');
  const job = load(id);
  const ctx = buildCtx(job);
  const serveUrl = await getBundle(id);
  const inputProps = { ctx };
  const composition = await selectComposition({ serveUrl, id: 'Cover', inputProps, ...browserOpts() });
  const png = jobPath(id, 'cover.png');
  const jpg = jobPath(id, 'cover.jpg');
  await renderStill({ serveUrl, composition, inputProps, frame: 0, output: png, imageFormat: 'png', scale: 1, ...browserOpts() });
  await ff(['-i', png, '-q:v', '2', jpg]);
  const r = { file: 'cover.png', jpg: 'cover.jpg', createdAt: now(), custom: composition.durationInFrames === 1 };
  await mutate(id, (j) => { j.cover = r; });
  return { ...r, png, jpgPath: jpg };
}
