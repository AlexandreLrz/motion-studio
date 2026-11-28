// Contrôle qualité avant rendu : une image à chaque apparition d'élément (shows) et à la fin de chaque scène,
// en planches 3×3 assez grandes pour lire les textes. À passer en revue entièrement avant render_video.
//   npx tsx scripts/qa-sheets.ts <jobId> [fromSec] [toSec]
import path from 'node:path';
import { readCues } from '../lib/cues';
import { jobPath } from '../lib/env';
import { ff } from '../lib/ffmpeg';
import { load } from '../lib/jobs';
import { stills } from '../lib/render';
import { buildCtx } from '../lib/types';

const [id, a, b] = process.argv.slice(2);
if (!id) { console.error('usage: qa-sheets <jobId> [fromSec] [toSec]'); process.exit(1); }
const ctx = buildCtx(load(id));
const fps = ctx.fps;
const lo = a ? Number(a) : 0, hi = b ? Number(b) : ctx.duration;
const { scenes, shows } = await readCues(id);
const raw: { t: number; why: string }[] = [];
for (const s of shows ?? []) {
  const from = s.from / fps, to = s.to / fps;
  raw.push({ t: Math.min(to - 0.05, from + Math.max(0.45, Math.min(1.0, (to - from) / 2))), why: `${s.scene}: ${s.label}` });
}
for (const s of scenes) raw.push({ t: s.to / fps - 0.15, why: `${s.id}: fin de scène` }, { t: s.from / fps + 0.3, why: `${s.id}: début` });
const pts = raw.filter((p) => p.t >= lo && p.t <= hi).sort((x, y) => x.t - y.t);
const times: { t: number; why: string }[] = [];
for (const p of pts) { const last = times[times.length - 1]; if (last && p.t - last.t < 0.4) { last.why += ` · ${p.why}`; continue; } times.push({ ...p }); }
console.log(`${times.length} images à contrôler`);
const out: string[] = [];
for (let i = 0; i < times.length; i += 9) {
  const batch = times.slice(i, i + 9);
  const r = await stills(id, batch.map((x) => x.t), 0.5);
  const sheet = jobPath(id, `stills/qa_${String(i / 9 + 1).padStart(2, '0')}.jpg`);
  await ff(['-y', '-i', path.join(r.dir, 'f%03d.jpeg'), '-vf', `scale=${ctx.format === 'short' ? 420 : 760}:-2,tile=3x${Math.ceil(batch.length / 3)}:padding=8:color=0x333333`, '-frames:v', '1', '-q:v', '3', sheet]);
  out.push(sheet);
  console.log(`[SHEET] ${sheet}`);
  batch.forEach((x, k) => console.log(`   ${k + 1}. ${x.t.toFixed(2)}s — ${x.why}`));
}
console.log('Planches :', out.length);
