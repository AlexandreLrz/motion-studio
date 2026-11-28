import { FONTS } from '@/lib/fonts';
import { listStyles } from '@/lib/styles';
import { FORMATS, PACE } from '@/lib/types';
import { STYLES, elevenKey } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json({
    fonts: FONTS,
    styles: listStyles().map((s) => ({ name: s.name, videos: s.videos, images: s.images, analyzed: !!s.notes, notes: s.notes ?? null })),
    formats: FORMATS,
    paces: PACE,
    stylesDir: STYLES,
    elevenlabs: !!elevenKey(),
  });
}
