// Contrôle du mix : niveau perçu de chaque bruitage par rapport à la parole. Usage : npx tsx scripts/check-mix.ts data/jobs/<id>
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FFMPEG } from '../lib/ffmpeg';
const J = process.argv[2];
const job = JSON.parse(fs.readFileSync(`${J}/job.json`, 'utf8'));
const f = fs.readFileSync(`${J}/audio/filter.txt`, 'utf8').split(';\n');
f.pop(); // amix final
f.push('[vo]anull[vout]', '[fx]anull[fout]', '[mus]anullsink');
fs.writeFileSync(`${J}/audio/stems.txt`, f.join(';\n'));
// Entrées réellement mixées (éditions de la timeline appliquées), écrites par mixSound ; sinon sons d'origine.
type In = { file: string; at: number; dur: number; kind: string; label: string };
const inFile = `${J}/audio/inputs.json`;
const ins: { sounds: In[]; music: string | null } = fs.existsSync(inFile) ? JSON.parse(fs.readFileSync(inFile, 'utf8')) : { sounds: job.sound.sounds, music: job.sound.music ?? null };
const inputs = ['-i', `${J}/${job.voice.file}`];
for (const s of ins.sounds) inputs.push('-i', s.file);
if (ins.music) inputs.push('-i', ins.music);
execFileSync(FFMPEG, ['-y', '-v', 'error', ...inputs, '-filter_complex_script', `${J}/audio/stems.txt`, '-map', '[vout]', `${J}/audio/st_voice.wav`, '-map', '[fout]', `${J}/audio/st_fx.wav`]);
// RMS par fenêtre de 100 ms
const rms = (file: string) => {
  const raw = execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-af', 'highpass=f=60,treble=g=4:f=1500', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1e9 });
  const a = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const out: number[] = [];
  for (let i = 0; i + 1600 <= a.length; i += 1600) { let s = 0; for (let k = 0; k < 1600; k++) s += a[i + k] ** 2; out.push(10 * Math.log10(s / 1600 + 1e-12)); }
  return out;
};
const v = rms(`${J}/audio/st_voice.wav`), x = rms(`${J}/audio/st_fx.wav`);
const rows: string[] = []; let worst = -99;
for (let i = 0; i < Math.min(v.length, x.length); i++) {
  if (x[i] < -60) continue;
  const speaking = v[i] > -40;
  const diff = x[i] - v[i];
  if (speaking) worst = Math.max(worst, diff);
  if (speaking && diff > -10) rows.push(`${(i / 10).toFixed(1)}s voix ${v[i].toFixed(1)} fx ${x[i].toFixed(1)} écart ${diff.toFixed(1)} dB`);
}
console.log(rows.join('\n') || 'aucune fenêtre où fx > voix-10dB');
console.log('pire écart fx-voix pendant la parole :', worst.toFixed(1), 'dB');
const sp = v.filter((d) => d > -40).sort((a, b) => a - b);
const med = sp[Math.floor(sp.length / 2)];
console.log('voix médiane (parole) :', med.toFixed(1), 'dB');
for (const s of ins.sounds) {
  const a = Math.floor(s.at * 10), b = Math.max(a + 1, Math.ceil((s.at + s.dur) * 10));
  const pk = Math.max(...x.slice(a, b)); const vv = Math.max(...v.slice(a, b));
  console.log(`${s.at.toFixed(2)}s ${s.kind.padEnd(7)} fx ${(pk - med).toFixed(1).padStart(6)} dB/voix  ${vv > -40 ? 'sur parole' : 'silence'}  ${s.label.slice(0, 45)}`);
}
fs.rmSync(`${J}/audio/st_voice.wav`); fs.rmSync(`${J}/audio/st_fx.wav`); fs.rmSync(`${J}/audio/stems.txt`);
