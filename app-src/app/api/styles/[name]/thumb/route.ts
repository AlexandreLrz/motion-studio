import fs from 'node:fs';
import { styleThumb } from '@/lib/styles';

export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  try {
    const f = await styleThumb(decodeURIComponent(name));
    if (!f) return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(f), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=60' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
