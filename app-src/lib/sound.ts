import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { LIBRARY, elevenKey, jobPath } from './env';
import { spawn } from 'node:child_process';
import { FFMPEG, ff, loudness, probe } from './ffmpeg';
import { music as genMusic, soundEffect } from './eleven';
import { load, log, mutate, now } from './jobs';
import type { Cue, CueKind, Job, PlacedSound, TrackMix } from './types';
import { DEFAULT_MIX, buildCtx, effectiveSounds } from './types';
import { loadLibrary, makeIndex } from './soundlib';

// Sound design piloté par les cues de la composition :
//   1 cue (événement visuel net) = 1 son, posé à la frame exacte. Aucun son sans cue.
//   Les cues d'un même `group` (battements répétés) partagent le même son.
//   Sons générés par ElevenLabs à partir de la description de l'événement, mis en cache (library/sfx),
//   débarrassés de leur silence initial (attaque pile sur la frame), coupés à la durée de l'événement.

/** Niveau cible de la voix avant mix (LUFS intégré). */
const VOICE_LUFS = -18;
// gainDb par type = niveau de crête visé du bruitage (RMS max sur 100 ms) RELATIF au niveau médian de la parole.
// Chaque son est mesuré et recalé sur cette cible : audible comme un accent, toujours sous la voix.
const KIND: Record<CueKind, { desc: string; dur: number; gainDb: number; continuous: boolean }> = {
  stroke: { desc: 'a line being drawn smoothly from start to end, continuous drawing stroke sound that lasts the whole gesture', dur: 0.8, gainDb: -9, continuous: true },
  whoosh: { desc: 'a fast clean air whoosh following a moving element', dur: 0.6, gainDb: -8, continuous: true },
  typing: { desc: 'quick light keyboard typing, one key per letter', dur: 1, gainDb: -11, continuous: true },
  swell: { desc: 'a smooth rising swell building tension, ends on the peak', dur: 1.5, gainDb: -10, continuous: true },
  impact: { desc: 'a short punchy impact hit, sharp transient at the very start', dur: 0.7, gainDb: -7, continuous: false },
  bounce: { desc: 'a soft rubbery bounce, transient at the very start', dur: 0.5, gainDb: -8, continuous: false },
  drop: { desc: 'an object landing on a surface, thud at the very start', dur: 0.7, gainDb: -7, continuous: false },
  tick: { desc: 'a single tiny crisp tick click', dur: 0.5, gainDb: -11, continuous: false },
  reveal: { desc: 'a soft airy shimmer as something appears', dur: 1, gainDb: -10, continuous: false },
  pop: { desc: 'a small bubbly pop as a shape appears', dur: 0.5, gainDb: -8, continuous: false },
  glitch: { desc: 'a short digital glitch stutter', dur: 0.6, gainDb: -9, continuous: false },
  other: { desc: 'a precise sound effect matching the visual', dur: 1, gainDb: -9, continuous: false },
};
const SUFFIX = 'Isolated single sound effect for motion graphics, clean, dry, high quality, no music, no voice, no background noise.';

export const DEFAULT_SOUND_STYLE = 'modern minimal motion design, subtle and refined';
export const defaultMusicPrompt = (job: Job) => ({
  slow: 'calm ambient instrumental, soft pads and gentle piano, slow tempo 70 bpm, cinematic, unobtrusive background for voice-over',
  normal: 'modern minimal instrumental, light electronic beat and warm synths, 100 bpm, clean, unobtrusive background for voice-over',
  fast: 'upbeat energetic instrumental, punchy drums and bright synths, 124 bpm, driving, unobtrusive background for voice-over',
}[job.settings.pace]);

const SFX_DIR = path.join(LIBRARY, 'sfx');
const MUSIC_DIR = path.join(LIBRARY, 'music');

export function promptFor(c: Cue, soundStyle: string) {
  if (c.sound) return `${c.sound}. ${SUFFIX}`;
  return `${KIND[c.kind].desc}. On screen: ${c.label}. Sound palette: ${soundStyle}. ${SUFFIX}`;
}

/** Seuil de ressemblance (cosinus TF-IDF) pour réutiliser un son de la bibliothèque au lieu d'en générer un. */
export const REUSE_MIN_SCORE = 0.45;
type Index = ReturnType<typeof makeIndex> | null;

/**
 * Son d'un cue, prêt à poser (attaque à 0). Ordre : même son déjà généré (cache exact) → son proche dans la bibliothèque
 * (même type, description voisine, assez long) → génération ElevenLabs.
 */
async function soundFor(c: Cue, fps: number, soundStyle: string, index: Index) {
  const k = KIND[c.kind];
  const evDur = c.dur ? c.dur / fps : 0;
  const genDur = k.continuous && evDur ? Math.min(22, Math.max(0.5, evDur + 0.15)) : k.dur;
  const prompt = promptFor(c, soundStyle);
  const hash = crypto.createHash('md5').update(`${prompt}|${genDur.toFixed(1)}`).digest('hex').slice(0, 12);
  fs.mkdirSync(SFX_DIR, { recursive: true });
  const raw = path.join(SFX_DIR, `${c.kind}_${hash}.mp3`);
  const ready = path.join(SFX_DIR, `${c.kind}_${hash}.wav`);
  if (fs.existsSync(ready)) return { file: ready, prompt, source: 'cache' as const };
  if (index && !c.fresh) {
    const [best] = index.search(c.kind, c.sound ?? `${k.desc}. ${c.label}`, k.continuous && evDur ? genDur * 0.7 : 0, 1); // un son continu un peu plus court que l'événement reste crédible
    if (best && best.score >= REUSE_MIN_SCORE) return { file: best.s.file, prompt, source: 'library' as const, match: { desc: best.s.desc, score: Math.round(best.score * 100) / 100 } };
  }
  if (!fs.existsSync(raw)) await soundEffect(prompt, raw, genDur);
  await prepareSound(raw, ready, { prompt, kind: c.kind, label: c.label, duration: genDur });
  return { file: ready, prompt, source: 'generated' as const };
}

/** mp3 généré → .wav prêt à poser : silence initial retiré (sinon le son arriverait après l'image), crête normalisée, fiche .json (bibliothèque). */
async function prepareSound(raw: string, ready: string, meta: { prompt: string; kind: CueKind; label: string; duration: number }) {
  await ff(['-i', raw, '-af', 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.004,aformat=sample_rates=48000:channel_layouts=stereo,dynaudnorm=p=0.89:m=4', '-c:a', 'pcm_s16le', ready]);
  fs.writeFileSync(ready.replace(/\.wav$/, '.json'), JSON.stringify({ ...meta, createdAt: now() }, null, 2));
}

export const SFX_LIBRARY_DIR = SFX_DIR;
export const kindDefaults = (kind: CueKind) => KIND[kind];
/** true si `file` est un .wav existant de library/sfx (chemin absolu, sans échappement). */
export function isLibrarySound(file: unknown): file is string {
  if (typeof file !== 'string' || !file.endsWith('.wav')) return false;
  const abs = path.resolve(file);
  const rel = path.relative(SFX_DIR, abs);
  return abs === file && !!rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !rel.includes(path.sep) && fs.existsSync(abs);
}

/**
 * Gain (dB) qui cale un son sous la voix, même formule que buildSound :
 * crête perçue (RMS 100 ms) ramenée à speechDb + gainDb du type + intensité, remontée limitée à +10 dB.
 */
export async function levelGain(file: string, kind: CueKind, dur: number, speechDb: number, intensity = 0.6) {
  const k = KIND[kind] ?? KIND.other;
  const lv = await rmsWindows(file, dur);
  const peak = lv.length ? Math.max(...lv) : -20;
  const target = speechDb + k.gainDb + (intensity - 0.6) * 8;
  return Math.round(Math.max(-30, Math.min(10, target - peak)) * 10) / 10;
}

/** Niveau de la parole d'un job (enregistré par le sound design, sinon mesuré). */
export async function jobSpeechDb(id: string) {
  const job = load(id);
  if (job.sound?.speechDb != null) return job.sound.speechDb;
  return (await voiceLevels(id, job)).speechDb;
}

/** Prépare un son de la bibliothèque pour un job : durée réelle + gain de calage sous la voix. */
export async function levelForJob(id: string, file: string, kind: CueKind, dur?: number) {
  const real = (await probe(file)).duration;
  const d = Math.max(0.05, Math.min(22, dur ?? real));
  const gainDb = await levelGain(file, kind, d, await jobSpeechDb(id));
  return { file, duration: Math.round(real * 1000) / 1000, gainDb };
}

/** Génère un bruitage ElevenLabs depuis l'éditeur (coûte des crédits), le traite comme soundFor et l'ajoute à la bibliothèque. */
export async function generateLibrarySound(prompt: string, kind: CueKind, duration: number, label = 'editor') {
  const full = /Isolated single sound effect/i.test(prompt) ? prompt : `${prompt.replace(/[.\s]+$/, '')}. ${SUFFIX}`;
  const hash = crypto.createHash('md5').update(`${full}|${duration.toFixed(1)}`).digest('hex').slice(0, 12);
  fs.mkdirSync(SFX_DIR, { recursive: true });
  const raw = path.join(SFX_DIR, `${kind}_${hash}.mp3`);
  const ready = path.join(SFX_DIR, `${kind}_${hash}.wav`);
  if (!fs.existsSync(ready)) {
    if (!fs.existsSync(raw)) await soundEffect(full, raw, duration);
    await prepareSound(raw, ready, { prompt: full, kind, label, duration });
  }
  return { file: ready, prompt: full };
}

/**
 * Niveaux perçus (dB) par fenêtres de 100 ms des `dur` premières secondes d'un fichier.
 * Pondération proche de la courbe K (LUFS) : graves atténués, aigus relevés, comme l'oreille.
 * Sans elle, les sons brillants (scintillements, clics, traits aigus) paraissent faibles à la mesure et sortent trop forts.
 */
function rmsWindows(file: string, dur?: number): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const args = ['-v', 'error', '-i', file, ...(dur ? ['-t', dur.toFixed(3)] : []), '-af', 'highpass=f=60,treble=g=4:f=1500', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'];
    const p = spawn(FFMPEG, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    const chunks: Buffer[] = [];
    p.stdout.on('data', (d: Buffer) => chunks.push(d));
    p.on('error', reject);
    p.on('close', () => {
      const b = Buffer.concat(chunks);
      const a = new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
      const out: number[] = [];
      for (let i = 0; i < a.length; i += 1600) {
        const n = Math.min(1600, a.length - i);
        let e = 0;
        for (let k = 0; k < n; k++) e += a[i + k] ** 2;
        out.push(10 * Math.log10(e / Math.max(1, n) + 1e-12));
      }
      resolve(out);
    });
  });
}

async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

export async function buildSound(id: string, cues: Cue[], opts: { soundStyle?: string; musicPrompt?: string; regenerateMusic?: boolean; reuseLibrary?: boolean } = {}) {
  const job = load(id);
  const ctx = buildCtx(job);
  const fps = ctx.fps;
  const soundStyle = opts.soundStyle || DEFAULT_SOUND_STYLE;
  const warnings: string[] = [];
  // Bruitages désactivés dans les réglages du job : voix (+ musique si activée) seulement.
  if (job.settings.sfx === false) { cues = []; await log(id, 'Sound effects disabled in the job settings: no sound effects'); }
  // Pas de clé ElevenLabs : aucun son généré (ni bruitages, ni musique) — la voix éventuelle est gardée telle quelle.
  const keyless = !elevenKey();
  if (keyless && cues.length) { cues = []; await log(id, 'No ElevenLabs key: no sound effects or music'); }

  // 1) Nettoyage : cues hors vidéo ou doublons quasi simultanés du même type.
  const sorted = [...cues].sort((a, b) => a.at - b.at);
  const kept: Cue[] = [];
  for (const c of sorted) {
    if (!KIND[c.kind]) { warnings.push(`Unknown cue type "${c.kind}" (${c.label}) ignored`); continue; }
    const dup = kept.find((k) => k.kind === c.kind && Math.abs(k.at - c.at) <= 1 && !c.group);
    if (dup) { warnings.push(`Cue "${c.label}" merged with "${dup.label}" (same frame)`); continue; }
    kept.push(c);
  }
  const close = kept.filter((c, i) => i > 0 && c.at - kept[i - 1].at < fps * 0.12 && c.group == null);
  if (close.length > kept.length * 0.25) warnings.push(`${close.length} sounds less than 0.12 s after the previous one: risk of sonic mush`);

  // 2) Un son par cue (ou par groupe).
  await log(id, `Sound design: ${kept.length} sound events to generate/place`);
  const keyOf = (c: Cue, i: number) => (c.group ? `g:${c.group}` : `c:${i}`);
  const uniq = new Map<string, Cue>();
  kept.forEach((c, i) => { if (!uniq.has(keyOf(c, i))) uniq.set(keyOf(c, i), c); });
  const entries = [...uniq.entries()];
  // Bibliothèque indexée une fois, AVANT de générer (les sons générés pour cette vidéo n'y sont pas encore).
  const index = opts.reuseLibrary === false ? null : makeIndex(loadLibrary());
  const gen = await pool(entries, 4, async ([, c]) => soundFor(c, fps, soundStyle, index));
  const reused = entries.map(([, c], i) => ({ label: c.label, kind: c.kind, ...gen[i] })).filter((g) => g.source === 'library').map((g) => ({ label: g.label, kind: g.kind, libraryDesc: g.match?.desc, score: g.match?.score }));
  const generated = gen.filter((g) => g.source === 'generated').length;
  await log(id, `Sounds: ${generated} generated, ${reused.length} reused from the library, ${gen.length - generated - reused.length} already cached`);
  const byKey = new Map(entries.map(([k], i) => [k, gen[i]]));
  const { vGain, speechDb } = await voiceLevels(id, job);
  const placed: PlacedSound[] = await Promise.all(kept.map(async (c, i) => {
    const s = byKey.get(keyOf(c, i))!;
    const k = KIND[c.kind];
    const dur = k.continuous && c.dur ? c.dur / fps + 0.12 : k.dur;
    // Remontée limitée à +10 dB : un son très faible remonté fort fait ressortir son souffle et ses aigus.
    const gainDb = await levelGain(s.file, c.kind, dur, speechDb, c.intensity ?? 0.6);
    return { at: c.at / fps, dur, kind: c.kind, label: c.label, file: s.file, prompt: s.prompt, gainDb, source: s.source, ...(s.source === 'library' ? { libraryDesc: s.match?.desc } : {}) };
  }));

  // 3) Musique.
  let musicFile: string | undefined;
  const musicPrompt = opts.musicPrompt || job.musicPrompt || defaultMusicPrompt(job);
  if (job.settings.music && !keyless) {
    const hash = crypto.createHash('md5').update(`${musicPrompt}|${Math.ceil(ctx.duration)}`).digest('hex').slice(0, 10);
    fs.mkdirSync(MUSIC_DIR, { recursive: true });
    musicFile = path.join(MUSIC_DIR, `music_${hash}.mp3`);
    if (!fs.existsSync(musicFile) || opts.regenerateMusic) {
      await log(id, 'Generating music (ElevenLabs Music)…');
      await genMusic(musicPrompt, musicFile, ctx.duration + 2);
    }
  }

  await mutate(id, (j) => {
    j.musicPrompt = job.settings.music ? musicPrompt : j.musicPrompt;
    j.sound = { builtAt: now(), sounds: placed, music: musicFile, warnings, voiceGainDb: vGain, speechDb };
  });
  // 4) Mix (avec la table de mixage de l'utilisateur).
  const fin = await mixSound(id);
  return { sounds: placed.length, uniqueSounds: entries.length, generated, reusedFromLibrary: reused, music: musicFile ? musicPrompt : null, lufs: fin.lufs, warnings };
}

/** Gain de la voix vers VOICE_LUFS et niveau médian de la parole après ce gain. */
export async function voiceLevels(id: string, job: Job) {
  const vLufs = (await loudness(jobPath(id, job.voice.file))).lufs;
  const vGain = Number.isFinite(vLufs) ? Math.max(-12, Math.min(18, VOICE_LUFS - vLufs)) : 0;
  const vw = (await rmsWindows(jobPath(id, job.voice.file))).map((x) => x + vGain).filter((x) => x > VOICE_LUFS - 22).sort((a, b) => a - b);
  const speechDb = vw.length ? vw[Math.floor(vw.length / 2)] : VOICE_LUFS - 2;
  return { vGain, speechDb };
}

const vol = (t: TrackMix | undefined, baseDb = 0) => (t?.muted ? 'volume=0' : `volume=${(baseDb + (t?.db ?? 0)).toFixed(2)}dB`);

/**
 * Mix : voix traitée + bruitages au sample près + musique duckée → -14 LUFS.
 * Réutilise les sons déjà posés (job.sound) : rapide, aucune génération. Applique job.mix.
 */
export async function mixSound(id: string) {
  const job = load(id);
  if (!job.sound) throw new Error('No sound design yet: run build_sound first.');
  const placed = job.sound.sounds;
  const musicFile = job.settings.music && job.sound.music && fs.existsSync(job.sound.music) ? job.sound.music : undefined;
  let { voiceGainDb: vGain, speechDb } = job.sound;
  if (vGain == null || speechDb == null) ({ vGain, speechDb } = await voiceLevels(id, job));
  const mix = { ...DEFAULT_MIX, ...job.mix };
  const ctx = buildCtx(job);
  await log(id, 'Mixing and mastering (-14 LUFS)…');
  const total = ctx.duration;
  const FMT = 'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo';
  const inputs: string[] = ['-i', jobPath(id, job.voice.file)];
  // La voix est la référence du mix (ramenée à VOICE_LUFS, cf. vGain).
  const filters: string[] = [`[0:a]${FMT},volume=${vGain.toFixed(2)}dB,highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=80:makeup=2dB,apad=whole_dur=${total.toFixed(3)}[voice]`];
  const fx: string[] = [];
  // Éditions de l'éditeur de timeline appliquées : décalage, remplacement, suppression, sons ajoutés.
  const list = job.settings.sfx === false ? [] : effectiveSounds(placed, mix).filter((p) => !p.removed && p.at < total && fs.existsSync(p.file));
  list.forEach((p, i) => {
    inputs.push('-i', p.file);
    const d = Math.round(p.at * 1000);
    const dur = Math.min(p.dur, total - p.at);
    const fo = Math.min(0.12, dur / 3);
    filters.push(`[${i + 1}:a]${FMT},atrim=0:${dur.toFixed(3)},afade=t=out:st=${Math.max(0, dur - fo).toFixed(3)}:d=${fo.toFixed(3)},${vol(p, p.gainDb)},adelay=${d}|${d}[s${i}]`);
    fx.push(`[s${i}]`);
  });
  const finals = ['[vo]'];
  // Le sidechain (ducking) suit toujours la voix réelle, même si l'utilisateur la baisse ou la coupe.
  filters.push(fx.length ? '[voice]asplit=3[vo0][sc][scfx]' : '[voice]asplit=2[vo0][sc]');
  filters.push(`[vo0]${vol(mix.voice)}[vo]`);
  if (fx.length) {
    // Bus bruitages : léger retrait (≈ -3 dB) quand la voix parle pour garder l'intelligibilité,
    // et plafond de crête pour qu'aucun transitoire ne passe au-dessus de la voix (puis gain du bus choisi par l'utilisateur).
    filters.push(`${fx.join('')}amix=inputs=${fx.length}:normalize=0:duration=longest[fxraw]`);
    filters.push('[fxraw][scfx]sidechaincompress=threshold=0.05:ratio=2:attack=5:release=200:knee=4[fxd]');
    filters.push(`[fxd]alimiter=limit=${Math.min(0.9, Math.pow(10, (speechDb + 12) / 20)).toFixed(3)}:attack=2:release=60:level=false,${vol(mix.sfx)}[fx]`);
    finals.push('[fx]');
  }
  if (musicFile) {
    const mIdx = list.length + 1;
    const mDur = (await probe(musicFile)).duration;
    if (mDur + 0.5 < total) inputs.push('-stream_loop', '-1');
    inputs.push('-i', musicFile);
    filters.push(`[${mIdx}:a]${FMT},atrim=0:${total.toFixed(3)},volume=-15dB,afade=t=in:d=${(mix.music.fadeIn ?? 1.2).toFixed(2)}:curve=${(mix.music.fadeIn ?? 1.2) > 2 ? 'exp' : 'tri'},afade=t=out:st=${Math.max(0, total - 2.5).toFixed(3)}:d=2.5[m0]`);
    filters.push(`[m0][sc]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=500,${vol(mix.music)}[mus]`);
    finals.push('[mus]');
  } else {
    filters.push('[sc]anullsink');
  }
  filters.push(`${finals.join('')}amix=inputs=${finals.length}:normalize=0:duration=first,atrim=0:${total.toFixed(3)},alimiter=limit=0.89:level=false[pre]`);
  const pre = jobPath(id, 'audio/mix_pre.wav');
  fs.writeFileSync(jobPath(id, 'audio/filter.txt'), filters.join(';\n'));
  // Entrées du graphe dans l'ordre (scripts/check-mix.ts) : voix, bruitages mixés, musique.
  fs.writeFileSync(jobPath(id, 'audio/inputs.json'), JSON.stringify({ voice: jobPath(id, job.voice.file), sounds: list.map((p) => ({ file: p.file, at: p.at, dur: p.dur, kind: p.kind, label: p.label })), music: musicFile ?? null }, null, 2));
  await ff([...inputs, '-filter_complex_script', jobPath(id, 'audio/filter.txt'), '-map', '[pre]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', pre]);
  const m = await loudness(pre);
  const out = jobPath(id, 'audio/mix.wav');
  const tmp = jobPath(id, 'audio/mix_new.wav');
  // Piste silencieuse (vidéo sans voix, sans musique ni bruitages) : rien à normaliser, on la garde telle quelle.
  if (![m.lufs, m.truePeak, m.lra, m.thresh].every((v) => Number.isFinite(Number(v)))) fs.copyFileSync(pre, tmp);
  else await ff(['-i', pre, '-af', `loudnorm=I=-14:TP=-1:LRA=11:measured_I=${m.lufs}:measured_TP=${m.truePeak}:measured_LRA=${m.lra}:measured_thresh=${m.thresh}:linear=true,aresample=48000`, '-ar', '48000', '-c:a', 'pcm_s24le', tmp]);
  fs.renameSync(tmp, out);
  fs.rmSync(pre, { force: true });
  const fin = await loudness(out);
  await mutate(id, (j) => { if (j.sound) { j.sound.lufs = fin.lufs; j.sound.mixedAt = now(); j.sound.voiceGainDb = vGain; j.sound.speechDb = speechDb; } });
  return fin;
}
