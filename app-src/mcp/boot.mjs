// Point d'entrée de l'extension Claude Desktop (JavaScript pur) : journal de démarrage, puis le serveur TypeScript.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const logFile = path.join(os.tmpdir(), 'motion-studio-mcp.log');
const log = (...a) => {
  const line = `${new Date().toISOString()} ${a.map((x) => (x instanceof Error ? x.stack : typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`;
  try { fs.appendFileSync(logFile, line); } catch { /* rien */ }
  process.stderr.write(line);
};
process.on('uncaughtException', (e) => { log('uncaughtException', e); process.exit(1); });
process.on('unhandledRejection', (e) => { log('unhandledRejection', e); process.exit(1); });
process.on('exit', (code) => log('exit', code));
log('boot', { node: process.version, electron: process.versions.electron ?? null, execPath: process.execPath, home: process.env.MOTION_HOME ?? null, key: process.env.ELEVENLABS_API_KEY ? 'set' : 'none' });
process.env.MOTION_ROOT ||= path.resolve(here, '..');
// Claude Desktop lance l'extension depuis la racine du disque : certains outils (Remotion) écrivent dans le dossier courant.
try { process.chdir(process.env.MOTION_ROOT); } catch (e) { log('chdir failed', e); }
const { register } = await import(pathToFileURL(path.join(here, '../node_modules/tsx/dist/esm/api/index.mjs')).href);
register();
// Et l'ancien système de modules (require) : certains fichiers (compositions .tsx hors d'un package « module ») y passent.
const cjs = await import(pathToFileURL(path.join(here, '../node_modules/tsx/dist/cjs/api/index.cjs')).href);
(cjs.register ?? cjs.default?.register)();
await import(pathToFileURL(path.join(here, 'server.ts')).href);
log('server ready');
