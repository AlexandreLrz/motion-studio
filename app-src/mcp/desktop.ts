// Mode extension Claude Desktop : dossier de l'utilisateur (Documents/Motion Studio), interface web lancée
// par l'extension, et outils de fichiers (Claude Desktop n'a pas d'outils pour lire/écrire des fichiers).
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { ROOT, HOME, JOBS, STYLES, LIBRARY } from '../lib/env';
import { runNode } from '../lib/proc';

export const PORT = Number(process.env.MOTION_PORT || 4455);
export const STUDIO_URL = `http://localhost:${PORT}`;

/** Prépare Documents/Motion Studio : styles et sons de départ, lien vers le kit d'animation. */
export function setupHome() {
  if (!HOME) return;
  fs.mkdirSync(JOBS, { recursive: true });
  for (const [from, to] of [[path.join(ROOT, 'styles'), STYLES], [path.join(ROOT, 'library'), LIBRARY]] as const) {
    const empty = !fs.existsSync(to) || fs.readdirSync(to).filter((f) => !f.startsWith('.')).length === 0;
    if (empty && fs.existsSync(from)) fs.cpSync(from, to, { recursive: true });
    fs.mkdirSync(to, { recursive: true });
  }
  // Les compositions importent '../../../../remotion/kit' depuis data/jobs/<id>/composition : HOME/remotion → kit de l'extension.
  // et HOME/node_modules → paquets de l'extension (react, remotion…) : résolution normale pour webpack et tsc.
  for (const name of ['remotion', 'lib', 'node_modules']) {
    const link = path.join(HOME, name);
    const target = path.join(ROOT, name);
    let ok = false;
    try { ok = fs.realpathSync(link) === fs.realpathSync(target); } catch { /* absent */ }
    if (!ok) {
      try { fs.rmSync(link, { recursive: false, force: true }); } catch { try { fs.unlinkSync(link); } catch { /* rien */ } }
      fs.symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
      if (process.platform === 'darwin') spawn('chflags', ['-h', 'hidden', link], { stdio: 'ignore' }).on('error', () => undefined);
    }
  }
  const readme = path.join(HOME, 'README.txt');
  if (!fs.existsSync(readme)) fs.writeFileSync(readme, 'Motion Studio\n\ndata/jobs : your videos (one folder per video, final MP4 in renders/)\nstyles    : your style library\nlibrary   : sound effects and music reused between videos\n(hidden links remotion, lib and node_modules point to the extension: do not delete them)\n');
}

const portOpen = (port: number) => new Promise<boolean>((res) => {
  const s = net.connect(port, '127.0.0.1');
  s.once('connect', () => { s.destroy(); res(true); });
  s.once('error', () => res(false));
});

/** Lance l'interface web (Next.js déjà compilé) si elle ne tourne pas. */
export async function startStudio(): Promise<{ url: string; started: boolean; error?: string }> {
  if (await portOpen(PORT)) return { url: STUDIO_URL, started: false };
  const nextBin = path.join(ROOT, 'node_modules/next/dist/bin/next');
  if (!fs.existsSync(path.join(ROOT, '.next/BUILD_ID')) || !fs.existsSync(nextBin)) return { url: STUDIO_URL, started: false, error: 'The web interface is not built in this extension.' };
  // Next.js tourne dans ce programme (thread dans Claude Desktop) : pas de commande `next start`.
  void runNode(path.join(ROOT, 'scripts/studio.mjs'), [String(PORT)], { logFile: path.join(HOME || ROOT, 'studio.log') });
  for (let i = 0; i < 60; i++) { if (await portOpen(PORT)) return { url: STUDIO_URL, started: true }; await new Promise((r) => setTimeout(r, 500)); }
  return { url: STUDIO_URL, started: false, error: `The interface did not start (see ${path.join(HOME || ROOT, 'studio.log')}).` };
}

export function openInBrowser(url: string) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(cmd as string, args as string[], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

// ---------- fichiers ----------
const inside = (p: string, dir: string) => { const r = path.relative(dir, p); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
const READ_ROOTS = () => [path.join(ROOT, 'remotion'), path.join(ROOT, 'examples'), JOBS, STYLES];
const READ_FILES = () => [path.join(ROOT, 'lib/types.ts'), path.join(ROOT, 'lib/fonts.ts')];

/** Chemin lisible : relatif à l'extension (remotion/…, examples/…, lib/types.ts) ou au dossier des jobs (jobs/<id>/…). */
export function resolveReadable(p: string) {
  const clean = p.replace(/\\/g, '/').replace(/^\.\//, '');
  const abs = path.isAbsolute(clean) ? path.normalize(clean) : clean.startsWith('jobs/') ? path.join(JOBS, clean.slice(5)) : clean.startsWith('styles/') ? path.join(STYLES, clean.slice(7)) : path.join(ROOT, clean);
  if (READ_FILES().includes(abs) || READ_ROOTS().some((d) => inside(abs, d))) return abs;
  throw new Error('Readable: remotion/…, examples/…, lib/types.ts, lib/fonts.ts, styles/…, jobs/<id>/…');
}

/** Fichier modifiable : uniquement dans le dossier composition d'un job. */
export function compositionPath(jobId: string, file: string) {
  if (!/^[\w-]+$/.test(jobId)) throw new Error('Invalid jobId');
  const dir = path.join(JOBS, jobId, 'composition');
  if (!fs.existsSync(path.join(JOBS, jobId))) throw new Error(`Unknown job ${jobId}`);
  const abs = path.join(dir, file.replace(/\\/g, '/'));
  if (!inside(abs, dir) || !/\.(tsx?|json|svg|css)$/.test(abs)) throw new Error('Only .tsx/.ts/.json/.svg/.css files inside the job composition folder.');
  return abs;
}

export function listDir(abs: string, depth = 2): string[] {
  const out: string[] = [];
  const walk = (d: string, pre: string, k: number) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      out.push(pre + e.name + (e.isDirectory() ? '/' : ''));
      if (e.isDirectory() && k > 1) walk(path.join(d, e.name), pre + e.name + '/', k - 1);
    }
  };
  walk(abs, '', depth);
  return out;
}

/** Le guide de création (skill), adapté à Claude Desktop. */
export function guide() {
  const skill = fs.readFileSync(path.join(ROOT, 'guide/SKILL.md'), 'utf8').replace(/^---[\s\S]*?---\s*/, '');
  return `# Motion Studio — guide (Claude Desktop)

You have NO shell and NO generic file tools here. Use the motion-studio tools only:
- read_file / list_files to read the animation kit (remotion/kit/index.tsx), the examples (examples/*.tsx), lib/types.ts and a job's files (jobs/<id>/…).
- write_file / edit_file to write the composition of a job (jobs/<id>/composition/Main.tsx and helper files next to it).
- Wherever the guide below says \`npx tsx scripts/…\` or a shell command, use the equivalent MCP tool instead (check_composition, render_stills, build_sound, render_video, wait_job…). Instead of qa-sheets, call render_stills on every scene boundary (up to 20 times per call).
- Compositions import the kit with the relative path '../../../../remotion/kit' (from jobs/<id>/composition/Main.tsx).
- Answer the user in their language. The user is not a developer: never ask them to run commands; tell them to open Motion Studio (tool open_studio) to watch or download the video.

${skill}`;
}
