// Aperçu rapide d'un extrait : npx tsx scripts/preview-range.ts <jobId> <fromSec> <toSec>  → renders/preview_<from>-<to>.mp4 (voix seule)
import fs from 'node:fs';
import { jobPath } from '../lib/env';
import { ff } from '../lib/ffmpeg';
import { load } from '../lib/jobs';
import { buildCtx } from '../lib/types';

const [id, a, b] = process.argv.slice(2);
const job = load(id); const ctx = buildCtx(job);
const from = Math.round(Number(a) * ctx.fps), to = Math.min(ctx.durationInFrames - 1, Math.round(Number(b) * ctx.fps));
const opts = { timeoutInMilliseconds: 120_000, browserExecutable: process.env.REMOTION_BROWSER_EXECUTABLE || null };
const { bundle } = await import('@remotion/bundler');
const { renderMedia, selectComposition } = await import('@remotion/renderer');
const serveUrl = await bundle({ entryPoint: jobPath(id, '.remotion/entry.tsx'), outDir: jobPath(id, '.remotion/bundle-preview'), onProgress: () => undefined });
const inputProps = { ctx };
const composition = await selectComposition({ serveUrl, id: 'Video', inputProps, ...opts });
const tmp = jobPath(id, `renders/.preview.mp4`);
let last = 0;
await renderMedia({ serveUrl, composition, inputProps, codec: 'h264', outputLocation: tmp, crf: 18, muted: true, frameRange: [from, to], concurrency: null, ...opts,
  onProgress: ({ progress }) => { if (progress - last > 0.1) { last = progress; console.log(Math.round(progress * 100) + '%'); } } });
const out = jobPath(id, `renders/preview_${a}-${b}s.mp4`);
const audio = fs.existsSync(jobPath(id, 'audio/mix.wav')) ? jobPath(id, 'audio/mix.wav') : jobPath(id, 'voice.mp3');
await ff(['-y', '-i', tmp, '-ss', String(from / ctx.fps), '-t', String((to - from + 1) / ctx.fps), '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out]);
fs.rmSync(tmp, { force: true });
console.log(out);
