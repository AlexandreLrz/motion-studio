import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Racine de l'app : MOTION_ROOT (posé par le serveur MCP / worker) sinon dossier courant (Next.js).
export const ROOT = process.env.MOTION_ROOT || process.cwd();
/** Dossier de l'utilisateur (extension Claude Desktop) : vidéos, styles et sons y vivent, hors du dossier de l'extension
 *  (une mise à jour de l'extension ne les efface jamais). Sans MOTION_HOME : tout reste dans ROOT (mode développement). */
const rawHome = process.env.MOTION_HOME;
// Extension : dossier choisi dans Claude Desktop, sinon (champ vide ou « ${user_config…} » non remplacé) Documents/Motion Studio.
export const HOME = rawHome === undefined ? '' : rawHome.trim() && !rawHome.trim().startsWith('${') ? rawHome.trim() : path.join(os.homedir(), 'Documents', 'Motion Studio');
export const DATA = HOME ? path.join(HOME, 'data') : path.join(ROOT, 'data');
export const JOBS = path.join(DATA, 'jobs');
export const STYLES = HOME ? path.join(HOME, 'styles') : path.join(ROOT, 'styles');
export const LIBRARY = HOME ? path.join(HOME, 'library') : path.join(ROOT, 'library');

let loaded = false;
export function loadEnv() {
  if (loaded) return;
  loaded = true;
  const f = path.join(ROOT, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
loadEnv();

export function elevenKey(): string | undefined {
  // Extension Claude Desktop : option facultative non renseignée → chaîne vide ou « ${user_config…} » non remplacé.
  const env = (process.env.ELEVENLABS_API_KEY ?? '').trim();
  if (env && !env.startsWith('${')) return env;
  for (const f of [path.join(ROOT, '.elevenlabs_key'), path.join(ROOT, '..', '.elevenlabs_key')]) {
    if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim();
  }
}

/** Lancer un script TypeScript dans un sous-processus Node.js (compatible avec le moteur intégré de Claude Desktop). */
export const TS_RUNNER = () => path.join(ROOT, 'scripts/run-ts.mjs');
/** Environnement des sous-processus Node.js : ELECTRON_RUN_AS_NODE force le moteur de Claude Desktop à agir comme Node.js. */
export const childEnv = (extra: Record<string, string> = {}) => ({ ...process.env, ELECTRON_RUN_AS_NODE: '1', MOTION_ROOT: ROOT, ...extra });

export const jobDir = (id: string) => path.join(JOBS, id);
export const jobPath = (id: string, rel: string) => path.join(JOBS, id, rel);
