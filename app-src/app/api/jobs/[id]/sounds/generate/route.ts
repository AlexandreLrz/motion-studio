import { exists, load } from '@/lib/jobs';
import { libraryUrl, sanitizeGenerate } from '@/lib/mixedit';
import { generateLibrarySound, levelForJob } from '@/lib/sound';
import { describe } from '@/lib/soundlib';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Une génération à la fois (chaque appel coûte des crédits ElevenLabs).
let running = false;

/** Génère un bruitage ElevenLabs (prompt anglais), l'ajoute à la bibliothèque et le cale sous la voix : { prompt, kind, duration } → son prêt. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!exists(id)) return Response.json({ error: 'not found' }, { status: 404 });
  if (!load(id).sound) return Response.json({ error: 'No sound design for this job yet.' }, { status: 400 });
  const b = sanitizeGenerate(await req.json().catch(() => null));
  if ('error' in b) return Response.json(b, { status: 400 });
  if (running) return Response.json({ error: 'A sound is already being generated, wait a moment.' }, { status: 429 });
  running = true;
  try {
    const g = await generateLibrarySound(b.prompt, b.kind, b.duration);
    const r = await levelForJob(id, g.file, b.kind);
    return Response.json({ ...r, url: libraryUrl(g.file), kind: b.kind, desc: describe(g.prompt) });
  } catch (e) {
    return Response.json({ error: String((e as Error).message ?? e).slice(0, 400) }, { status: 500 });
  } finally {
    running = false;
  }
}
