// Vidéo de style depuis un lien YouTube : téléchargée avec yt-dlp (image seule, ≤ 720p),
// puis recoupée aux premières secondes et réencodée en H.264 (lecture navigateur + analyse ffmpeg).
// yt-dlp n'a pas besoin d'être installé : au premier usage, l'exécutable officiel (autonome, sans Python)
// est téléchargé depuis les releases GitHub du projet yt-dlp, vérifié (SHA-256) et rangé dans bin/.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FFMPEG, ff, probe } from './ffmpeg';
import { ROOT } from './env';

export const YOUTUBE_RE = /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)[\w-]{6,}/i;

const RELEASES = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download';
const BIN_DIR = path.join(ROOT, 'bin');
const EXE = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';

/** Nom de l'exécutable autonome officiel pour cette machine. */
function releaseAsset(): string {
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  if (process.platform === 'win32') return 'yt-dlp.exe';
  if (process.platform === 'linux') return process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
  throw new Error(`YouTube styles are not supported on ${process.platform}`);
}

/** yt-dlp déjà présent : YTDLP_PATH, copie locale (bin/), puis PATH et emplacements Homebrew. */
export function ytDlpPath(): string | null {
  if (process.env.YTDLP_PATH && fs.existsSync(process.env.YTDLP_PATH)) return process.env.YTDLP_PATH;
  const local = path.join(BIN_DIR, EXE);
  if (fs.existsSync(local)) return local;
  const dirs = [...(process.env.PATH ?? '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local/bin')];
  for (const d of dirs) {
    const p = path.join(d, EXE);
    if (d && fs.existsSync(p)) return p;
  }
  return null;
}

let installing: Promise<string> | null = null;

/** Renvoie yt-dlp, en le téléchargeant (≈ 35 Mo, une seule fois) s'il n'est pas sur la machine. */
export function ensureYtDlp(): Promise<string> {
  const found = ytDlpPath();
  if (found) return Promise.resolve(found);
  installing ??= (async () => {
    const asset = releaseAsset();
    const [binRes, sumsRes] = await Promise.all([fetch(`${RELEASES}/${asset}`), fetch(`${RELEASES}/SHA2-256SUMS`)]);
    if (!binRes.ok || !sumsRes.ok) throw new Error(`Could not download yt-dlp (HTTP ${binRes.status}/${sumsRes.status}). Check your internet connection.`);
    const buf = Buffer.from(await binRes.arrayBuffer());
    const expected = (await sumsRes.text()).split('\n').map((l) => l.trim().split(/\s+/)).find(([, name]) => name === asset)?.[0];
    const actual = crypto.createHash('sha256').update(buf).digest('hex');
    if (!expected || expected.toLowerCase() !== actual) throw new Error('yt-dlp download failed the integrity check: not installed.');
    fs.mkdirSync(BIN_DIR, { recursive: true });
    const out = path.join(BIN_DIR, EXE);
    const tmp = `${out}.download`;
    fs.writeFileSync(tmp, buf, { mode: 0o755 });
    fs.renameSync(tmp, out);
    return out;
  })().finally(() => { installing = null; });
  return installing;
}

function runYtDlp(bin: string, args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('YouTube download took too long (timeout)')); }, timeoutMs);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(`yt-dlp failed: ${(err.split('\n').filter((l) => /ERROR/.test(l)).pop() ?? err).trim().slice(0, 300)}`));
    });
  });
}

/**
 * Télécharge la vidéo d'un lien YouTube et écrit `outFile` (mp4 H.264, sans son, `maxSeconds` premières secondes).
 * Ne sert que de référence de THÈME pour le style (jamais réutilisée telle quelle dans la vidéo produite).
 */
export async function downloadYoutubeStyle(url: string, outFile: string, maxSeconds = 90): Promise<{ title: string; duration: number }> {
  if (!YOUTUBE_RE.test(url)) throw new Error('This is not a YouTube video link');
  const bin = await ensureYtDlp();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-yt-'));
  try {
    // 480p suffit pour lire couleurs et ambiance. Vidéo entière (rapide) si ≤ 40 min ; au-delà, seulement
    // les premières secondes (plus lent, car ffmpeg lit le flux, mais évite de télécharger des heures de vidéo).
    const common = ['--no-playlist', '--no-progress', '--no-warnings', '--no-simulate', '-f', 'bv*[height<=480][ext=mp4]/bv*[height<=480]/b[height<=480]/b', '--max-filesize', '800M', '-o', path.join(tmp, 'video.%(ext)s'), '-O', '%(title)s'];
    let out = await runYtDlp(bin, [...common, '--match-filter', 'duration<=2400', url], 5 * 60 * 1000);
    if (!fs.readdirSync(tmp).some((f) => /^video\./.test(f) && !f.endsWith('.part'))) {
      out = await runYtDlp(bin, [...common, '--download-sections', `*0-${maxSeconds}`, '--ffmpeg-location', FFMPEG, url], 8 * 60 * 1000);
    }
    const src = fs.readdirSync(tmp).map((f) => path.join(tmp, f)).find((f) => /^video\./.test(path.basename(f)) && !f.endsWith('.part'));
    if (!src) throw new Error('yt-dlp did not produce a video file');
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await ff(['-i', src, '-t', String(maxSeconds), '-an', '-vf', 'scale=-2:min(720\\,ih)', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile]);
    const { duration } = await probe(outFile);
    return { title: out.trim().split('\n')[0]?.slice(0, 120) || 'YouTube video', duration };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
