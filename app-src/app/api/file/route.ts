import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { JOBS, LIBRARY, STYLES } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** Flux web d'un fichier, fermé proprement quand le navigateur abandonne la lecture (aperçu vidéo interrompu). */
function webStream(node: fs.ReadStream, signal: AbortSignal): ReadableStream {
  const close = () => node.destroy();
  if (signal.aborted) close();
  else signal.addEventListener('abort', close, { once: true });
  node.on('error', () => {});
  return Readable.toWeb(node) as ReadableStream;
}

const TYPES: Record<string, string> = { '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4v': 'video/mp4', '.mkv': 'video/x-matroska', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** /api/files/styles/<…>, /api/files/jobs/<…> ou /api/files/library/<…> (sons générés) — lecture seule, avec support Range (lecture vidéo).
 *  Les URL /api/files/… sont réécrites vers /api/file?p=… (proxy.ts) : pas de dossier « [...path] », que Claude Desktop refuse dans une extension. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  // Après la réécriture (proxy.ts), req.url peut rester l'URL d'origine /api/files/<chemin>.
  const p = u.searchParams.get('p') ?? (u.pathname.startsWith('/api/files/') ? u.pathname.slice('/api/files/'.length) : '');
  const parts = p.split('/').filter(Boolean).map(dec);
  if (parts.some((x) => x === '..' || x === '.')) return new Response('Not found', { status: 404 });
  const base = parts[0] === 'styles' ? STYLES : parts[0] === 'jobs' ? JOBS : parts[0] === 'library' ? LIBRARY : null;
  if (!base) return new Response('Not found', { status: 404 });
  const file = path.join(base, ...parts.slice(1));
  if (path.relative(base, file).startsWith('..') || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('Not found', { status: 404 });
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const dl = new URL(req.url).searchParams.has('download');
  const headers: Record<string, string> = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' };
  if (dl) headers['content-disposition'] = `attachment; filename="${encodeURIComponent(path.basename(file))}"`;
  const range = req.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    const stream = webStream(fs.createReadStream(file, { start, end }), req.signal);
    return new Response(stream, { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) } });
  }
  return new Response(webStream(fs.createReadStream(file), req.signal), { headers: { ...headers, 'content-length': String(size) } });
}
