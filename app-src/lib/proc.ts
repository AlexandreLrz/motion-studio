// Lancer du code Node.js à côté du processus principal.
// Dans Claude Desktop, le serveur tourne dans le moteur Node.js intégré à l'app : process.execPath est Claude
// lui-même et ne peut PAS être relancé comme Node.js (cela ouvrirait l'app). On utilise alors des threads
// (worker_threads) dans le même programme. Ailleurs (Node.js normal), de vrais sous-processus comme avant.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Worker, SHARE_ENV } from 'node:worker_threads';
import { ROOT, TS_RUNNER, childEnv } from './env';

/** Vrai quand on ne peut pas lancer de sous-processus Node.js (moteur intégré de Claude Desktop). */
export const IN_PROCESS = !!process.versions.electron || process.env.MOTION_IN_PROCESS === '1';

export interface RunResult { code: number; out: string }

/** Exécute un script Node.js (JS) avec des arguments ; `ts` = passe par le lanceur TypeScript (tsx en place). */
export function runNode(script: string, args: string[], opts: { ts?: boolean; logFile?: string; capture?: boolean; env?: Record<string, string>; detached?: boolean } = {}): Promise<RunResult> {
  const entry = opts.ts ? TS_RUNNER() : script;
  const argv = opts.ts ? [script, ...args] : args;
  const env = childEnv(opts.env ?? {});
  let out = '';
  const sink = opts.logFile ? fs.openSync(opts.logFile, 'a') : null;
  const write = (d: Buffer | string) => { if (opts.capture) out += d; if (sink != null) fs.writeSync(sink, typeof d === 'string' ? d : d.toString()); };

  if (IN_PROCESS) {
    return new Promise((resolve) => {
      // Le thread partage les variables d'environnement du processus (SHARE_ENV) : on y ajoute les nôtres.
      Object.assign(process.env, env);
      const w = new Worker(entry, { argv, env: SHARE_ENV, stdout: true, stderr: true });
      w.stdout.on('data', write);
      w.stderr.on('data', write);
      w.on('error', (e) => write(`\n${(e as Error)?.stack ?? e}\n`));
      w.on('exit', (code) => { if (sink != null) fs.closeSync(sink); resolve({ code, out }); });
    });
  }
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [entry, ...argv], { cwd: ROOT, env, windowsHide: true, detached: !!opts.detached, stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', write);
    p.stderr.on('data', write);
    p.on('error', (e) => write(`\n${e.stack ?? e}\n`));
    p.on('close', (code) => { if (sink != null) fs.closeSync(sink); resolve({ code: code ?? 1, out }); });
    if (opts.detached) p.unref();
  });
}

/** Lance un worker TypeScript en tâche de fond (sans attendre). */
export function startTs(script: string, args: string[], logFile: string) {
  if (IN_PROCESS) { void runNode(script, args, { ts: true, logFile }); return; }
  // Hors Claude Desktop : processus détaché qui survit au serveur (comportement d'origine).
  const log = fs.openSync(logFile, 'a');
  const p = spawn(process.execPath, [TS_RUNNER(), script, ...args], { cwd: ROOT, detached: true, windowsHide: true, stdio: ['ignore', log, log], env: childEnv() });
  p.unref();
}

export const rootPath = (...p: string[]) => path.join(ROOT, ...p);
