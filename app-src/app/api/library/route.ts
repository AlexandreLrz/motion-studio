import path from 'node:path';
import { loadLibrary, makeIndex } from '@/lib/soundlib';
import { isKind, libraryUrl } from '@/lib/mixedit';
import { CUE_KINDS } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Recherche dans la bibliothèque de bruitages : /api/library?q=<texte>&kind=<type>&n=<max>. Sans texte : les plus récents. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (u.searchParams.get('q') ?? '').slice(0, 200).trim();
  const kindParam = u.searchParams.get('kind') ?? '';
  const kind = isKind(kindParam) ? kindParam : null;
  const n = Math.max(1, Math.min(200, Number(u.searchParams.get('n')) || 60));
  const lib = loadLibrary();
  let rows: { s: (typeof lib)[number]; score: number }[];
  if (q) {
    const index = makeIndex(lib);
    rows = (kind ? [kind] : CUE_KINDS).flatMap((k) => index.search(k, q, 0, n));
    rows.sort((a, b) => b.score - a.score);
  } else {
    rows = lib.filter((s) => !kind || s.kind === kind).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((s) => ({ s, score: 0 }));
  }
  const items = rows.slice(0, n).map(({ s, score }) => ({ id: path.basename(s.file, '.wav'), file: s.file, url: libraryUrl(s.file), kind: s.kind, desc: s.desc, duration: s.duration, score: Math.round(score * 100) / 100 }));
  return Response.json({ total: lib.length, items });
}
