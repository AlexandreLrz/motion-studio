import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { elevenKey } from './env';
import { ff } from './ffmpeg';
import type { Word } from './types';

const EL = 'https://api.elevenlabs.io/v1';
const headers = () => {
  const k = elevenKey();
  if (!k) throw new Error('ElevenLabs key missing (ELEVENLABS_API_KEY in .env, or a .elevenlabs_key file)');
  return { 'xi-api-key': k };
};
async function check(r: Response, what: string) {
  if (!r.ok) throw new Error(`ElevenLabs ${what} ${r.status}: ${(await r.text()).slice(0, 400)}`);
  return r;
}

/** Transcription mot à mot (Scribe). */
export async function transcribe(file: string, language?: string): Promise<{ text: string; words: Word[]; language?: string }> {
  const tmp = `${file}.stt.mp3`;
  await ff(['-i', file, '-vn', '-ac', '1', '-ar', '22050', '-b:a', '64k', tmp]);
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(tmp)], { type: 'audio/mpeg' }), 'audio.mp3');
  form.append('model_id', process.env.ELEVENLABS_STT_MODEL || 'scribe_v1');
  form.append('timestamps_granularity', 'word');
  form.append('tag_audio_events', 'false');
  if (language) form.append('language_code', language);
  const r = await check(await fetch(`${EL}/speech-to-text`, { method: 'POST', headers: headers(), body: form }), 'speech-to-text');
  fs.rmSync(tmp, { force: true });
  const j = (await r.json()) as { text: string; language_code?: string; words?: { type: string; text: string; start: number; end: number }[] };
  const words: Word[] = [];
  for (const w of j.words ?? []) {
    const text = w.text.trim();
    if (w.type !== 'word' || !text) continue;
    // Ponctuation isolée (« ? », « ! ») : rattachée au mot précédent.
    if (/^[^\p{L}\p{N}]+$/u.test(text) && words.length) { words[words.length - 1].text += text; continue; }
    words.push({ text, start: w.start, end: w.end });
  }
  return { text: j.text, words, language: j.language_code };
}

/** Bruitage (text-to-sound-effects). */
export async function soundEffect(prompt: string, out: string, duration?: number, influence = 0.7) {
  const body: Record<string, unknown> = { text: prompt, prompt_influence: influence };
  if (duration) body.duration_seconds = Math.min(22, Math.max(0.5, Math.round(duration * 10) / 10));
  const r = await check(await fetch(`${EL}/sound-generation`, { method: 'POST', headers: { ...headers(), 'content-type': 'application/json' }, body: JSON.stringify(body) }), 'sound-generation');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  return out;
}

/** POST JSON sans délai maximal : le fetch de Node coupe à 300 s d'attente des en-têtes,
 *  or ElevenLabs Music met souvent plus longtemps pour une piste de plus de ~3 min. */
function postLong(url: string, body: unknown): Promise<{ status: number; buf: Buffer }> {
  return new Promise((resolve, reject) => {
    const data = Buffer.from(JSON.stringify(body));
    const req = https.request(url, { method: 'POST', headers: { ...headers(), 'content-type': 'application/json', 'content-length': data.length } }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, buf: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.setTimeout(15 * 60 * 1000, () => req.destroy(new Error('ElevenLabs music: no answer after 15 min')));
    req.on('error', reject);
    req.end(data);
  });
}

/** Musique instrumentale (ElevenLabs Music). */
export async function music(prompt: string, out: string, seconds: number) {
  const ms = Math.round(Math.min(300, Math.max(10, seconds)) * 1000);
  const send = (extra: Record<string, unknown>) => postLong(`${EL}/music`, { prompt, music_length_ms: ms, ...extra });
  let r = await send({ force_instrumental: true });
  if (r.status === 422 || r.status === 400) r = await send({});
  if (r.status < 200 || r.status >= 300) throw new Error(`ElevenLabs music ${r.status}: ${r.buf.toString('utf8').slice(0, 400)}`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, r.buf);
  return out;
}

export const DEFAULT_VOICE_ID = 'AfbuxQ9DVtS4azaxN1W7';
export const defaultVoiceId = () => process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;

export type VoiceTone = 'dynamic' | 'calm' | 'narration';
export interface VoiceInfo {
  id: string; name: string; description: string; previewUrl?: string;
  /** Langue native de la voix (code ISO), genre, et tons déduits des étiquettes et de la description ElevenLabs. */
  language?: string; gender?: string; tones: VoiceTone[];
}

const TONE_WORDS: Record<VoiceTone, RegExp> = {
  dynamic: /energ|dynami|hyped|intense|enthusias|upbeat|sassy|playful|punchy|lively|quirky|fierce|brash|bright|tiktok|reels?\b|shorts?\b/gi,
  calm: /calm|relax|chill|laid.?back|sooth|comforting|smooth|steady|reassur|velvet|gentle|soft|pos[ée]|apais|doux|douce|wise|balanced/gi,
  narration: /narrat|storytell|audioguide|audiobook|documentar|broadcast|voice.?over|e-learning|educat/gi,
};
/** Tons d'une voix : dynamique ou calme (le plus marqué des deux), et narration en plus si elle s'y prête. */
function voiceTones(text: string): VoiceTone[] {
  const n = (t: VoiceTone) => (text.match(TONE_WORDS[t]) ?? []).length;
  const out: VoiceTone[] = [];
  if (n('dynamic') > n('calm')) out.push('dynamic');
  else if (n('calm') > n('dynamic')) out.push('calm');
  if (n('narration')) out.push('narration');
  return out;
}

/** Voix disponibles sur le compte ElevenLabs. */
export async function listVoices(): Promise<VoiceInfo[]> {
  const r = await check(await fetch(`${EL}/voices`, { headers: headers() }), 'voices');
  const j = (await r.json()) as { voices?: { voice_id: string; name: string; description?: string; preview_url?: string; labels?: Record<string, string> }[] };
  return (j.voices ?? [])
    .map((v) => ({
      id: v.voice_id, name: v.name, previewUrl: v.preview_url,
      description: [v.labels?.language, v.labels?.accent, v.labels?.gender, v.labels?.descriptive ?? v.labels?.description].filter(Boolean).join(' · '),
      language: v.labels?.language?.toLowerCase(), gender: v.labels?.gender?.toLowerCase(),
      tones: voiceTones([v.name, v.description, v.labels?.descriptive, v.labels?.use_case].filter(Boolean).join(' ')),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Voix off générée depuis un script (text-to-speech avec timestamps) → mp3 + mots horodatés, orthographe exacte du script. */
export async function speak(text: string, out: string, opts: { voiceId?: string; language?: string; stability?: number } = {}): Promise<{ text: string; words: Word[] }> {
  const body: Record<string, unknown> = { text, model_id: process.env.ELEVENLABS_TTS_MODEL || 'eleven_v4', voice_settings: { stability: opts.stability ?? 0.5, similarity_boost: 0.8 } };
  if (opts.language) body.language_code = opts.language;
  const r = await check(
    await fetch(`${EL}/text-to-speech/${opts.voiceId || defaultVoiceId()}/with-timestamps?output_format=mp3_44100_192`, { method: 'POST', headers: { ...headers(), 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    'text-to-speech',
  );
  const j = (await r.json()) as { audio_base64: string; alignment?: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } };
  if (!j.audio_base64 || !j.alignment) throw new Error('ElevenLabs text-to-speech: no audio or no timestamps in the response');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(j.audio_base64, 'base64'));
  const al = j.alignment;
  const words: Word[] = [];
  let cur: Word | null = null;
  let tag = 0; // dans une balise d'émotion [curious] : non prononcée, retirée des mots
  const flush = () => {
    if (!cur) return;
    // Ponctuation isolée (« ? », « ! ») : rattachée au mot précédent.
    if (/^[^\p{L}\p{N}]+$/u.test(cur.text) && words.length) { words[words.length - 1].text += cur.text; words[words.length - 1].end = cur.end; }
    else words.push(cur);
    cur = null;
  };
  al.characters.forEach((c, i) => {
    if (c === '[') { tag++; return; }
    if (c === ']' && tag) { tag--; return; }
    if (tag) return;
    if (/\s/.test(c)) return flush();
    if (!cur) cur = { text: '', start: al.character_start_times_seconds[i], end: 0 };
    cur.text += c;
    cur.end = al.character_end_times_seconds[i];
  });
  flush();
  if (!words.length) throw new Error('ElevenLabs text-to-speech: empty alignment');
  return { text: words.map((w) => w.text).join(' '), words };
}
