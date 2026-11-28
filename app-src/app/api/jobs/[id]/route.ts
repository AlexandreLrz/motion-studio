import fs from 'node:fs';
import { exists, load, mutate, remove, setStatus, spawnWorker } from '@/lib/jobs';
import { effectiveSounds } from '@/lib/types';
import { jobPath } from '@/lib/env';
import { libraryUrl, sanitizeMix } from '@/lib/mixedit';

export const dynamic = 'force-dynamic';
type P = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: P) {
  const { id } = await params;
  if (!exists(id)) return Response.json({ error: 'not found' }, { status: 404 });
  const job = load(id);
  // URLs servies par /api/files/library pour l'aperçu live de l'éditeur de son.
  let audio = null;
  if (job.sound) {
    const files: Record<string, string> = {};
    for (const s of effectiveSounds(job.sound.sounds, job.mix)) { const u = libraryUrl(s.file); if (u) files[s.file] = u; }
    audio = { sounds: job.sound.sounds.map((s) => libraryUrl(s.file)), music: libraryUrl(job.sound.music), files, hasMix: fs.existsSync(jobPath(id, 'audio/mix.wav')) };
  }
  return Response.json({ ...job, hasComposition: fs.existsSync(jobPath(id, 'composition/Main.tsx')), audio });
}

export async function DELETE(_: Request, { params }: P) {
  const { id } = await params;
  remove(id);
  return Response.json({ ok: true });
}

/** Actions : retranscrire, ou relancer le rendu d'une composition existante. */
export async function POST(req: Request, { params }: P) {
  const { id } = await params;
  if (!exists(id)) return Response.json({ error: 'not found' }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { action?: string; mix?: unknown; export?: boolean };
  const { action } = body;

  if (action === 'mix') {
    // Table de mixage : enregistre les réglages, remixe (et exporte si demandé) en arrière-plan.
    const job = load(id);
    if (!job.sound) return Response.json({ error: 'No sound design for this job yet.' }, { status: 400 });
    if (['transcribing', 'sound', 'rendering'].includes(job.status)) return Response.json({ error: 'The job is busy, try again in a moment.' }, { status: 409 });
    let mix;
    try { mix = await sanitizeMix(job, body.mix); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
    await mutate(id, (j) => { j.mix = mix; });
    const exp = !!body.export && job.renders.length > 0;
    spawnWorker('mix', id, [JSON.stringify({ export: exp })]);
  } else if (action === 'cover') {
    if (!fs.existsSync(jobPath(id, 'composition/Main.tsx'))) return Response.json({ error: 'No composition yet.' }, { status: 400 });
    spawnWorker('cover', id);
  } else if (action === 'transcribe') spawnWorker('transcribe', id);
  else if (action === 'render') {
    if (!fs.existsSync(jobPath(id, 'composition/Main.tsx'))) return Response.json({ error: 'No composition yet: ask Claude to create the motion design.' }, { status: 400 });
    await setStatus(id, 'sound', 'Render restarted from the app…', 0);
    spawnWorker('render', id, [JSON.stringify({})]);
  } else return Response.json({ error: 'unknown action' }, { status: 400 });
  return Response.json({ ok: true });
}
