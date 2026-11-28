import { defaultVoiceId, listVoices } from '@/lib/eleven';

export const dynamic = 'force-dynamic';

/** Voix ElevenLabs du compte (pour un job créé depuis un script). */
export async function GET() {
  try {
    return Response.json({ defaultVoiceId: defaultVoiceId(), voices: await listVoices() });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
