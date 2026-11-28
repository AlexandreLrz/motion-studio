import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { JOBS, ROOT, jobDir, jobPath } from './env';
import { startTs } from './proc';
import type { Job, JobSettings, JobStatus } from './types';

fs.mkdirSync(JOBS, { recursive: true });

export const now = () => new Date().toISOString();
export const newId = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${crypto.randomBytes(2).toString('hex')}`;
};

export const exists = (id: string) => /^[\w-]+$/.test(id) && fs.existsSync(jobPath(id, 'job.json'));

export function load(id: string): Job {
  if (!exists(id)) throw new Error(`Job not found: ${id}`);
  return JSON.parse(fs.readFileSync(jobPath(id, 'job.json'), 'utf8'));
}

function writeAtomic(id: string, job: Job) {
  const f = jobPath(id, 'job.json');
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, f);
}

/** Verrou inter-processus (UI Next, serveur MCP et worker écrivent le même job.json). */
async function withLock<T>(id: string, fn: () => T): Promise<T> {
  const lock = jobPath(id, '.lock');
  for (let i = 0; ; i++) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch {
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 10_000) fs.rmSync(lock, { recursive: true, force: true }); } catch { /* déjà libéré */ }
      if (i > 400) throw new Error(`Lock stuck on ${id}`);
      await new Promise((r) => setTimeout(r, 25));
    }
  }
  try { return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}

export async function mutate(id: string, fn: (j: Job) => void): Promise<Job> {
  return withLock(id, () => {
    const j = load(id);
    fn(j);
    j.updatedAt = now();
    writeAtomic(id, j);
    return j;
  });
}

export const log = (id: string, msg: string) => mutate(id, (j) => { j.logs.push({ at: now(), msg }); if (j.logs.length > 300) j.logs.splice(0, j.logs.length - 300); });

export const setStatus = (id: string, status: JobStatus, statusMessage?: string, progress?: number) =>
  mutate(id, (j) => {
    j.status = status;
    j.statusMessage = statusMessage;
    j.progress = progress;
    if (status !== 'failed') j.error = undefined;
    if (statusMessage) j.logs.push({ at: now(), msg: statusMessage });
  });

export const fail = (id: string, e: unknown) =>
  mutate(id, (j) => { j.status = 'failed'; j.error = String((e as Error)?.message ?? e).slice(0, 3000); j.logs.push({ at: now(), msg: `Error: ${j.error.slice(0, 300)}` }); });

export function list(): Job[] {
  return fs.readdirSync(JOBS)
    .filter((d) => fs.existsSync(path.join(JOBS, d, 'job.json')))
    .map((d) => { try { return load(d); } catch { return null; } })
    .filter((j): j is Job => !!j)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function create(input: { id?: string; title: string; settings: JobSettings; voice: Job['voice']; script?: Job['script'] }): Job {
  const id = input.id ?? newId();
  fs.mkdirSync(jobDir(id), { recursive: true });
  for (const d of ['composition', 'reference', 'audio', 'renders', 'stills']) fs.mkdirSync(jobPath(id, d), { recursive: true });
  const job: Job = { id, title: input.title, createdAt: now(), updatedAt: now(), status: 'transcribing', settings: input.settings, voice: input.voice, script: input.script, renders: [], logs: [{ at: now(), msg: 'Job created' }] };
  writeAtomic(id, job);
  return job;
}

export function remove(id: string) {
  if (exists(id)) fs.rmSync(jobDir(id), { recursive: true, force: true });
}

/** Lance une tâche longue dans un processus détaché (survit à la fermeture de Claude Code ou de l'onglet). */
export function spawnWorker(cmd: 'transcribe' | 'render' | 'sound' | 'mix' | 'cover', id: string, args: string[] = []) {
  startTs(path.join(ROOT, 'scripts/worker.ts'), [cmd, id, ...args], jobPath(id, 'worker.log'));
}
