import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';

// Binaires embarqués (le ffmpeg Homebrew de ce Mac est cassé).
export const FFMPEG = process.env.FFMPEG_PATH || (ffmpegStatic as unknown as string);
export const FFPROBE = process.env.FFPROBE_PATH || ffprobeStatic.path;

export function run(bin: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => (stdout += d));
    p.stderr.on('data', (d) => (stderr += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`${path.basename(bin)} failed (${code}): ${stderr.slice(-1500)}`))));
  });
}

export const ff = (args: string[]) => run(FFMPEG, ['-hide_banner', '-y', ...args]);

export async function probe(file: string) {
  const { stdout } = await run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]);
  const j = JSON.parse(stdout);
  const v = j.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
  const a = j.streams.find((s: { codec_type: string }) => s.codec_type === 'audio');
  return { duration: Number(j.format.duration) || 0, width: v?.width as number | undefined, height: v?.height as number | undefined, hasAudio: !!a, hasVideo: !!v };
}

export async function frameAt(file: string, t: number, out: string, width = 480) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await ff(['-ss', String(Math.max(0, t)), '-i', file, '-frames:v', '1', '-vf', `scale=${width}:-2`, '-q:v', '4', out]);
  return out;
}

/** Planche contact JPEG de `n` images réparties (ou aux temps donnés). */
export async function contactSheet(file: string, out: string, opts: { n?: number; times?: number[]; cols?: number; width?: number } = {}) {
  const { duration } = await probe(file);
  const n = opts.times?.length ?? opts.n ?? 12;
  const times = opts.times ?? Array.from({ length: n }, (_, i) => (duration * (i + 0.5)) / n);
  const tmp = fs.mkdtempSync(path.join(path.dirname(out), '.sheet-'));
  await Promise.all(times.map((t, i) => frameAt(file, Math.min(t, Math.max(0, duration - 0.05)), path.join(tmp, `f${String(i).padStart(3, '0')}.jpg`), opts.width ?? 400)));
  const cols = opts.cols ?? Math.min(4, n);
  await ff(['-i', path.join(tmp, 'f%03d.jpg'), '-vf', `tile=${cols}x${Math.ceil(n / cols)}:padding=6:color=black`, '-frames:v', '1', '-q:v', '4', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  return { file: out, times, duration };
}

/** Temps des changements de plan (rythme de montage d'une référence). */
export async function shotChanges(file: string, threshold = 0.3) {
  const { stderr } = await ff(['-i', file, '-vf', `select='gt(scene,${threshold})',showinfo`, '-an', '-f', 'null', '-']);
  return [...stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Math.round(Number(m[1]) * 100) / 100);
}

export async function loudness(file: string) {
  const { stderr } = await ff(['-i', file, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
  const j = JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
  return { lufs: Number(j.input_i), truePeak: Number(j.input_tp), lra: Number(j.input_lra), thresh: Number(j.input_thresh) };
}
