import fs from 'node:fs';
import path from 'node:path';
import { create, list, newId, setStatus, spawnWorker } from '@/lib/jobs';
import { elevenKey } from '@/lib/env';
import { jobPath } from '@/lib/env';
import { probe } from '@/lib/ffmpeg';
import { FONT_NAMES, DEFAULT_FONT } from '@/lib/fonts';
import { listStyles, styleDir, VIDEO_RE, MAX_STYLE_IMAGES } from '@/lib/styles';
import { FORMATS, type Format, type Pace, type Sketch, type StyleChoice } from '@/lib/types';
import { YOUTUBE_RE, downloadYoutubeStyle } from '@/lib/youtube';
import { captureWebsite } from '@/lib/website';

const MAX_SKETCHES = 12;
const SKETCH_TYPES: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(list());
}

const MAX_SCRIPT = 10000;
const scriptTitle = (s: string) => { const t = s.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > 48 ? `${t.slice(0, 48).replace(/\s+\S*$/, '')}…` : t; };

const safeName = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{N}._ -]+/gu, '_').trim().slice(0, 80) || 'fichier';

async function save(file: File, out: string) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(await file.arrayBuffer()));
}

export async function POST(req: Request) {
  const fd = await req.formData();
  const voice = fd.get('voice');
  const script = String(fd.get('script') ?? '').trim();
  const hasVoice = voice instanceof File && voice.size > 0;
  // Script écrit par Claude : il le rédige d'après les étapes suivantes (consignes obligatoires).
  const autoScript = !hasVoice && (fd.get('autoScript') === 'on' || fd.get('autoScript') === 'true');
  const targetSeconds = Math.min(180, Math.max(8, Math.round(Number(fd.get('targetSeconds')) || 30)));
  // Il faut au moins une source pour le script : consignes, site web, images de marque ou croquis.
  const hasSource = String(fd.get('notes') ?? '').trim().length >= 20 || ['__website', '__images'].includes(String(fd.get('style') ?? '')) || fd.getAll('sketch').some((f) => f instanceof File && f.size > 0);
  if (autoScript && !hasSource) return Response.json({ error: 'Claude needs something to write the script from: a website, brand images, sketches, or a few words of instructions (step 6).' }, { status: 400 });
  if (!hasVoice && !script && !autoScript) return Response.json({ error: 'Add a voice file or write a script' }, { status: 400 });
  if (!hasVoice && !elevenKey()) return Response.json({ error: 'Generating a voice from a script needs an ElevenLabs key (Claude Desktop → Settings → Extensions → Motion Studio). Without a key, upload a voice file: the video is made without sound effects or music.' }, { status: 400 });
  if (!hasVoice && script.length > MAX_SCRIPT) return Response.json({ error: `Script too long (${script.length} characters, max ${MAX_SCRIPT})` }, { status: 400 });
  const format = (fd.get('format') === 'short' ? 'short' : 'long') as Format;
  const pace = (['slow', 'normal', 'fast'].includes(String(fd.get('pace'))) ? fd.get('pace') : 'normal') as Pace;
  const font = FONT_NAMES.includes(String(fd.get('font'))) ? String(fd.get('font')) : DEFAULT_FONT;
  const styleName = String(fd.get('style') ?? '');
  const custom = fd.get('customVideo');
  const id = newId();
  const ext = hasVoice ? (path.extname(voice.name) || '.mp3').toLowerCase() : '.mp3';

  let style: StyleChoice;
  // Croquis (storyboard) : validés avant toute écriture.
  const sketchFiles = fd.getAll('sketch').filter((f): f is File => f instanceof File && f.size > 0);
  const sketchNotes = fd.getAll('sketchNote').map((n) => String(n));
  if (sketchFiles.length > MAX_SKETCHES) return Response.json({ error: `Too many sketches (max ${MAX_SKETCHES})` }, { status: 400 });
  for (const f of sketchFiles) {
    if (!SKETCH_TYPES[f.type]) return Response.json({ error: `Sketch "${f.name}": use a PNG, JPEG or WebP image` }, { status: 400 });
    if (f.size > 15 * 1024 * 1024) return Response.json({ error: `Sketch "${f.name}" is too large (max 15 MB)` }, { status: 400 });
  }

  const styleImages = fd.getAll('styleImage').filter((f): f is File => f instanceof File && f.size > 0);
  if (styleName === '__images') {
    if (!styleImages.length) return Response.json({ error: 'Add at least one image (screenshots of your app, your design system…)' }, { status: 400 });
    if (styleImages.length > MAX_STYLE_IMAGES) return Response.json({ error: `Too many style images (max ${MAX_STYLE_IMAGES})` }, { status: 400 });
    for (const f of styleImages) {
      if (!SKETCH_TYPES[f.type]) return Response.json({ error: `Image "${f.name}": use a PNG, JPEG or WebP image` }, { status: 400 });
      if (f.size > 15 * 1024 * 1024) return Response.json({ error: `Image "${f.name}" is too large (max 15 MB)` }, { status: 400 });
    }
  }

  if (styleName === '__none') {
    style = { type: 'none' };
  } else if (styleName === '__images') {
    const files: string[] = [];
    for (const [i, f] of styleImages.entries()) {
      const rel = `reference/image_${String(i + 1).padStart(2, '0')}${SKETCH_TYPES[f.type]}`;
      await save(f, jobPath(id, rel));
      files.push(rel);
    }
    style = { type: 'images', files };
    const saveAs = safeName(String(fd.get('saveCustomAs') ?? '')).replace(/^fichier$/, '');
    if (saveAs) {
      const d = styleDir(saveAs);
      fs.mkdirSync(d, { recursive: true });
      // Nouveau jeu d'images : on remplace les anciennes images du style (les vidéos éventuelles restent).
      for (const old of fs.readdirSync(d)) if (/^image_\d+\.(png|jpe?g|webp)$/i.test(old)) fs.rmSync(path.join(d, old));
      for (const rel of files) fs.copyFileSync(jobPath(id, rel), path.join(d, path.basename(rel)));
      style.savedAs = saveAs;
    }
  } else if (styleName === '__website') {
    const url = String(fd.get('websiteUrl') ?? '').trim();
    if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+/i.test(url)) return Response.json({ error: 'Type a website address (e.g. stripe.com)' }, { status: 400 });
    try {
      const b = await captureWebsite(url, jobPath(id, 'reference'));
      const files = [...b.screenshots, ...b.logos.filter((l) => l.kind === 'image').map((l) => l.file)].map((f) => `reference/${f}`);
      style = { type: 'images', files, source: b.finalUrl ?? b.url, brandFile: 'reference/brand.json' };
    } catch (e) {
      fs.rmSync(jobPath(id, ''), { recursive: true, force: true });
      return Response.json({ error: (e as Error).message }, { status: 400 });
    }
    const saveAs = safeName(String(fd.get('saveCustomAs') ?? '')).replace(/^fichier$/, '');
    if (saveAs) {
      const d = styleDir(saveAs);
      fs.mkdirSync(d, { recursive: true });
      for (const f of fs.readdirSync(jobPath(id, 'reference'))) if (!f.startsWith('.')) fs.copyFileSync(jobPath(id, `reference/${f}`), path.join(d, f));
      style.savedAs = saveAs;
    }
  } else if (styleName === '__youtube') {
    const url = String(fd.get('youtubeUrl') ?? '').trim();
    if (!YOUTUBE_RE.test(url)) return Response.json({ error: 'Paste a YouTube video link (youtube.com/watch?v=…, youtu.be/…, or a Short)' }, { status: 400 });
    const rel = 'reference/youtube.mp4';
    try {
      const r = await downloadYoutubeStyle(url, jobPath(id, rel));
      style = { type: 'custom', files: [rel], source: url, sourceTitle: r.title };
    } catch (e) {
      fs.rmSync(jobPath(id, ''), { recursive: true, force: true });
      return Response.json({ error: (e as Error).message }, { status: 400 });
    }
    const saveAs = safeName(String(fd.get('saveCustomAs') ?? '')).replace(/^fichier$/, '');
    if (saveAs) {
      const d = styleDir(saveAs);
      fs.mkdirSync(d, { recursive: true });
      fs.copyFileSync(jobPath(id, rel), path.join(d, 'youtube.mp4'));
      style.savedAs = saveAs;
    }
  } else if (styleName === '__custom') {
    if (!(custom instanceof File) || !custom.size || !VIDEO_RE.test(custom.name)) return Response.json({ error: 'Add an example video (mp4, mov, webm…)' }, { status: 400 });
    const rel = `reference/${safeName(custom.name)}`;
    fs.mkdirSync(jobPath(id, 'reference'), { recursive: true });
    await save(custom, jobPath(id, rel));
    style = { type: 'custom', files: [rel] };
    const saveAs = safeName(String(fd.get('saveCustomAs') ?? '')).replace(/^fichier$/, '');
    if (saveAs) {
      const d = styleDir(saveAs);
      fs.mkdirSync(d, { recursive: true });
      fs.copyFileSync(jobPath(id, rel), path.join(d, safeName(custom.name)));
      style.savedAs = saveAs;
    }
  } else {
    if (!listStyles().some((s) => s.name === styleName)) return Response.json({ error: 'Choose a style' }, { status: 400 });
    style = { type: 'library', name: styleName };
  }

  fs.mkdirSync(jobPath(id, ''), { recursive: true });
  const sketches: Sketch[] = [];
  for (const [i, f] of sketchFiles.entries()) {
    const rel = `sketches/sketch_${String(i + 1).padStart(2, '0')}${SKETCH_TYPES[f.type]}`;
    await save(f, jobPath(id, rel));
    sketches.push({ file: rel, note: sketchNotes[i]?.trim().slice(0, 400) || undefined });
  }
  const voiceFile = `voice${ext}`;
  let duration = 0; // voix générée depuis le script : durée connue une fois le worker passé
  if (hasVoice) {
    await save(voice, jobPath(id, voiceFile));
    try {
      const p = await probe(jobPath(id, voiceFile));
      if (!p.hasAudio) throw new Error('no audio track');
      duration = p.duration;
    } catch (e) {
      fs.rmSync(jobPath(id, ''), { recursive: true, force: true });
      return Response.json({ error: `Unreadable voice file: ${(e as Error).message}` }, { status: 400 });
    }
  }
  const voiceId = String(fd.get('voiceId') ?? '').trim();
  if (voiceId && !/^[\w-]+$/.test(voiceId)) return Response.json({ error: 'Invalid voice' }, { status: 400 });
  const voiceName = String(fd.get('voiceName') ?? '').trim().slice(0, 80);
  const f = FORMATS[format];
  const job = create({
    id,
    title: String(fd.get('title') || '').trim() || (hasVoice ? voice.name.replace(/\.[^.]+$/, '') : autoScript ? (scriptTitle(String(fd.get('notes') ?? '')) || (style.type === 'images' && style.source ? `Video for ${new URL(style.source).hostname.replace(/^www\./, '')}` : 'New video')) : scriptTitle(script)),
    voice: { file: voiceFile, duration, originalName: hasVoice ? voice.name : `Generated voice${voiceName ? ` (${voiceName})` : ''}` },
    script: hasVoice ? undefined : { text: autoScript ? '' : script, voiceId: voiceId || undefined, voiceName: voiceName || undefined, auto: autoScript ? { targetSeconds } : undefined },
    settings: {
      format, width: f.width, height: f.height, fps: f.fps, style, font, pace,
      subtitles: fd.get('subtitles') === 'on' || fd.get('subtitles') === 'true',
      music: fd.get('music') === 'on' || fd.get('music') === 'true',
      sfx: fd.get('sfx') == null || fd.get('sfx') === 'on' || fd.get('sfx') === 'true',
      notes: String(fd.get('notes') ?? '').trim() || undefined,
      sketches: sketches.length ? sketches : undefined,
      language: /^[a-z]{2,3}$/.test(String(fd.get('language') ?? '').trim()) ? String(fd.get('language')).trim() : undefined,
    },
  });
  if (autoScript) {
    // Pas encore de voix : le job attend que Claude écrive le script (write_script lance ensuite la voix).
    await setStatus(id, 'waiting', `Ready: ask Claude to write the script (~${targetSeconds} s) and create the motion design.`);
    return Response.json({ ...job, status: 'waiting' as const });
  }
  spawnWorker('transcribe', id);
  return Response.json(job);
}
