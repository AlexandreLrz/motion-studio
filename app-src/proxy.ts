import { NextResponse, type NextRequest } from 'next/server';

/** /api/files/<chemin> → /api/file?p=<chemin> : une route « [...path] » donne des fichiers compilés dont le chemin
 *  contient « ... », refusés par Claude Desktop dans une extension. Les URL de l'interface ne changent pas. */
export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.searchParams.set('p', url.pathname.slice('/api/files/'.length));
  url.pathname = '/api/file';
  return NextResponse.rewrite(url);
}

export const config = { matcher: '/api/files/:path*' };
