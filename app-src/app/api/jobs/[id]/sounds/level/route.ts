import { exists, load } from '@/lib/jobs';
import { libraryUrl, sanitizeLevel } from '@/lib/mixedit';
import { levelForJob } from '@/lib/sound';

export const dynamic = 'force-dynamic';

/** Cale un son de la bibliothèque sous la voix de ce job (même formule que le sound design) : { file, kind, dur? } → { gainDb, duration }. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!exists(id)) return Response.json({ error: 'not found' }, { status: 404 });
  if (!load(id).sound) return Response.json({ error: 'No sound design for this job yet.' }, { status: 400 });
  const b = sanitizeLevel(await req.json().catch(() => null));
  if ('error' in b) return Response.json(b, { status: 400 });
  try {
    const r = await levelForJob(id, b.file, b.kind, b.dur);
    return Response.json({ ...r, url: libraryUrl(r.file) });
  } catch (e) {
    return Response.json({ error: String((e as Error).message ?? e).slice(0, 300) }, { status: 500 });
  }
}
