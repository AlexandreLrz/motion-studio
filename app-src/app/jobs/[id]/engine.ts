// Moteur d'aperçu audio de l'éditeur de son (Web Audio).
// Reproduit la chaîne de lib/sound.ts mixSound() : voix traitée, bruitages calés (gain + fondu de fin), bus bruitages duck léger
// + plafond de crête, musique -15 dB duckée sous la voix, puis réglages de pistes. Synchronisé avec le <video> de la page.
import type { TrackMix } from '@/lib/types';
import { trackGain } from '@/lib/types';

export const FPS = 30;
const ENV_RATE = 50; // points d'enveloppe par seconde
const PREVIEW_MASTER_DB = 4; // approximation du gain de mastering (-18 → -14 LUFS)
export const PEAK_RATE = 200; // points de forme d'onde par seconde
export const db2g = (db: number) => Math.pow(10, db / 20);

/** Bruitage tel que le moteur le joue. */
export interface EngineClip { key: string; at: number; dur: number; url: string | null; gainDb: number; db: number; muted: boolean }
export interface EngineTracks { voice: TrackMix; music: TrackMix; sfx: TrackMix }

/** Niveau RMS (dB) de la voix par fenêtres de 20 ms, après son gain de normalisation. */
function levels(buf: AudioBuffer, gainDb: number, total: number) {
  const n = Math.ceil(total * ENV_RATE);
  const out = new Float32Array(n).fill(-120);
  const step = Math.round(buf.sampleRate / ENV_RATE);
  const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
  for (let w = 0; w < n; w++) {
    const a = w * step;
    if (a >= buf.length) break;
    const b = Math.min(buf.length, a + step);
    let e = 0;
    for (const ch of chans) for (let i = a; i < b; i++) e += ch[i] * ch[i];
    out[w] = 10 * Math.log10(e / ((b - a) * chans.length) + 1e-12) + gainDb;
  }
  return out;
}

/** Courbe de gain d'un compresseur sidechain (même seuil/ratio/attaque/relâche que ffmpeg). */
function duck(lv: Float32Array, thrLin: number, ratio: number, attack: number, release: number) {
  const thr = 20 * Math.log10(thrLin);
  const dt = 1 / ENV_RATE;
  const ka = 1 - Math.exp(-dt / attack), kr = 1 - Math.exp(-dt / release);
  const out = new Float32Array(lv.length);
  let gr = 0;
  for (let i = 0; i < lv.length; i++) {
    const target = Math.max(0, lv[i] - thr) * (1 - 1 / ratio);
    gr += (target - gr) * (target > gr ? ka : kr);
    out[i] = db2g(-gr);
  }
  return out;
}

/** Crêtes absolues (mono) par tranche de 1/PEAK_RATE s, normalisées à 1. */
export function peaks(buf: AudioBuffer): Float32Array {
  const n = Math.max(1, Math.ceil(buf.duration * PEAK_RATE));
  const out = new Float32Array(n);
  const step = buf.sampleRate / PEAK_RATE;
  const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
  let max = 1e-6;
  for (let w = 0; w < n; w++) {
    const a = Math.floor(w * step), b = Math.min(buf.length, Math.floor((w + 1) * step));
    let m = 0;
    for (const ch of chans) for (let i = a; i < b; i += 2) { const v = Math.abs(ch[i]); if (v > m) m = v; }
    out[w] = m;
    if (m > max) max = m;
  }
  for (let w = 0; w < n; w++) out[w] /= max;
  return out;
}

export class Engine {
  ctx = new AudioContext({ latencyHint: 'interactive' });
  voice: AudioBuffer | null = null;
  music: AudioBuffer | null = null;
  final: AudioBuffer | null = null;
  mode: 'live' | 'final' = 'live';
  playing = false;
  clips: EngineClip[] = [];
  tracks: EngineTracks = { voice: { db: 0 }, music: { db: 0 }, sfx: { db: 0 } };
  /** Appelé quand un tampon de bruitage finit de charger (formes d'onde). */
  onBuffer: (url: string) => void = () => undefined;
  private bufs = new Map<string, AudioBuffer>();
  private pending = new Map<string, Promise<AudioBuffer | null>>();
  private musicCurve: Float32Array | null = null;
  private sfxCurve: Float32Array | null = null;
  private startCtx = 0;
  private startPos = 0;
  private sources: AudioScheduledSourceNode[] = [];
  private out: AudioNode | null = null;
  private user: { voice?: GainNode; music?: GainNode; sfx?: GainNode; clips: Map<string, GainNode> } = { clips: new Map() };
  private sig = '';
  private solo: AudioBufferSourceNode | null = null;

  constructor(private total: number, private voiceGainDb: number, private speechDb: number) {}

  async decode(url: string) {
    return this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  }

  /** Voix + musique (formes d'onde et courbes de ducking). */
  async loadBase(voiceUrl: string, musicUrl: string | null) {
    const [voice, music] = await Promise.all([this.decode(voiceUrl), musicUrl ? this.decode(musicUrl) : Promise.resolve(null)]);
    this.voice = voice;
    this.music = music;
    const lv = levels(voice, this.voiceGainDb, this.total);
    const mc = duck(lv, 0.03, 5, 0.03, 0.5);
    for (let i = 0; i < mc.length; i++) {
      const t = i / ENV_RATE;
      mc[i] *= db2g(-15) * Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (this.total - t) / 2.5));
    }
    this.musicCurve = mc;
    this.sfxCurve = duck(lv, 0.05, 2, 0.005, 0.2);
  }

  buffer(url: string | null) {
    return url ? this.bufs.get(url) ?? null : null;
  }

  /** Charge un bruitage (une seule fois par URL). */
  load(url: string): Promise<AudioBuffer | null> {
    const have = this.bufs.get(url);
    if (have) return Promise.resolve(have);
    let p = this.pending.get(url);
    if (!p) {
      p = this.decode(url).then((b) => {
        this.bufs.set(url, b);
        this.pending.delete(url);
        this.onBuffer(url);
        // Un son arrivé pendant la lecture : relance au même endroit pour l'entendre.
        if (this.playing && this.mode === 'live' && this.clips.some((c) => c.url === url && c.at + c.dur > this.pos())) this.start(this.pos());
        return b;
      }).catch(() => { this.pending.delete(url); return null; });
      this.pending.set(url, p);
    }
    return p;
  }

  pos() {
    return this.playing ? this.startPos + (this.ctx.currentTime - this.startCtx) : this.startPos;
  }

  stop(keepPos = true) {
    if (keepPos) this.startPos = this.pos();
    this.playing = false;
    for (const s of this.sources) { try { s.stop(); } catch { /* déjà arrêté */ } }
    this.sources = [];
    this.out?.disconnect();
    this.out = null;
    this.user = { clips: new Map() };
  }

  seek(p: number) {
    const was = this.playing;
    this.stop(false);
    this.startPos = Math.max(0, Math.min(this.total, p));
    if (was) this.start(this.startPos);
  }

  private src(buf: AudioBuffer, dest: AudioNode, when: number, offset: number, dur?: number, loop = false) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = loop;
    s.connect(dest);
    if (dur != null) s.start(when, offset, dur); else s.start(when, offset);
    this.sources.push(s);
    return s;
  }

  private curve(node: GainNode, c: Float32Array, when: number, pos: number) {
    const i = Math.min(c.length - 2, Math.floor(pos * ENV_RATE));
    const slice = c.slice(Math.max(0, i));
    node.gain.setValueAtTime(slice[0] ?? 1, when);
    if (slice.length >= 2) node.gain.setValueCurveAtTime(slice, when, slice.length / ENV_RATE);
  }

  private clipGain = (c: EngineClip) => (c.muted ? 0 : db2g(c.gainDb + c.db));

  start(pos: number) {
    this.stopSolo();
    this.stop(false);
    const ctx = this.ctx;
    const when = ctx.currentTime + 0.04;
    this.startCtx = when;
    this.startPos = pos;
    this.playing = true;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.08;
    limiter.connect(ctx.destination);
    this.out = limiter;
    const master = ctx.createGain();
    master.connect(limiter);

    if (this.mode === 'final') {
      if (this.final && pos < this.final.duration) this.src(this.final, master, when, pos);
      return;
    }
    master.gain.value = db2g(PREVIEW_MASTER_DB);
    const m = this.tracks;

    // Voix : normalisation, passe-haut, compression légère, puis réglage utilisateur.
    const vu = ctx.createGain();
    vu.gain.value = trackGain(m.voice);
    vu.connect(master);
    this.user.voice = vu;
    if (this.voice && pos < this.voice.duration) {
      const g = ctx.createGain(); g.gain.value = db2g(this.voiceGainDb);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 2.5; comp.attack.value = 0.005; comp.release.value = 0.08; comp.knee.value = 0;
      const mk = ctx.createGain(); mk.gain.value = db2g(2);
      g.connect(hp); hp.connect(comp); comp.connect(mk); mk.connect(vu);
      this.src(this.voice, g, when, pos);
    }

    // Musique : -15 dB, fondus, ducking sous la voix (courbe précalculée), réglage utilisateur.
    if (this.music && this.musicCurve) {
      const mu = ctx.createGain(); mu.gain.value = trackGain(m.music); mu.connect(master);
      this.user.music = mu;
      const env = ctx.createGain(); env.connect(mu);
      this.curve(env, this.musicCurve, when, pos);
      const loop = this.music.duration + 0.5 < this.total;
      const off = loop ? pos % this.music.duration : pos;
      if (loop || off < this.music.duration) this.src(this.music, env, when, off, undefined, loop).stop(when + (this.total - pos));
    }

    // Bruitages : gain par son, bus duck léger, plafond de crête, réglage du bus.
    const su = ctx.createGain(); su.gain.value = trackGain(m.sfx); su.connect(master);
    this.user.sfx = su;
    const ceil = ctx.createDynamicsCompressor();
    ceil.threshold.value = Math.min(-0.9, this.speechDb + 12); ceil.knee.value = 0; ceil.ratio.value = 20; ceil.attack.value = 0.002; ceil.release.value = 0.06;
    ceil.connect(su);
    const bus = ctx.createGain(); bus.connect(ceil);
    if (this.sfxCurve) this.curve(bus, this.sfxCurve, when, pos);
    for (const c of this.clips) {
      const end0 = Math.min(c.at + c.dur, this.total);
      if (end0 <= pos) continue;
      const buf = this.buffer(c.url);
      if (!buf) { if (c.url) void this.load(c.url); continue; }
      const dur = Math.min(c.dur, this.total - c.at);
      const offset = Math.max(0, pos - c.at);
      const t0 = when + Math.max(0, c.at - pos);
      const len = Math.min(dur, buf.duration) - offset;
      if (len <= 0) continue;
      const g = ctx.createGain();
      g.gain.value = this.clipGain(c);
      this.user.clips.set(c.key, g);
      const fade = ctx.createGain();
      const fo = Math.min(0.12, dur / 3);
      const end = when + (c.at - pos) + dur;
      fade.gain.setValueAtTime(1, t0);
      fade.gain.setValueAtTime(1, Math.max(t0, end - fo));
      fade.gain.linearRampToValueAtTime(0, Math.max(t0 + 0.001, end));
      g.connect(fade); fade.connect(bus);
      this.src(buf, g, t0, offset, len);
    }
  }

  /** Nouvelle liste de bruitages : gains appliqués sans coupure ; position/son changés → relance au même endroit. */
  setClips(clips: EngineClip[]) {
    this.clips = clips;
    const sig = clips.map((c) => `${c.key}|${c.at.toFixed(4)}|${c.dur.toFixed(4)}|${c.url}`).join('\n');
    const changed = sig !== this.sig;
    this.sig = sig;
    if (!this.playing || this.mode !== 'live') return;
    if (changed) { this.start(this.pos()); return; }
    const now = this.ctx.currentTime;
    for (const c of clips) this.user.clips.get(c.key)?.gain.setTargetAtTime(this.clipGain(c), now, 0.015);
  }

  setTracks(t: EngineTracks) {
    this.tracks = t;
    const now = this.ctx.currentTime;
    const set = (n: GainNode | undefined, v: number) => n?.gain.setTargetAtTime(v, now, 0.015);
    set(this.user.voice, trackGain(t.voice));
    set(this.user.music, trackGain(t.music));
    set(this.user.sfx, trackGain(t.sfx));
  }

  /** Écoute d'un seul son (inspecteur, audition de la bibliothèque). */
  async playSolo(url: string, gainDb: number, dur?: number) {
    this.stopSolo();
    const buf = await this.load(url);
    if (!buf) throw new Error('Could not load this sound.');
    await this.ctx.resume();
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = db2g(gainDb + PREVIEW_MASTER_DB);
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -1; lim.ratio.value = 20; lim.knee.value = 0;
    s.connect(g); g.connect(lim); lim.connect(this.ctx.destination);
    const len = Math.min(buf.duration, dur ?? buf.duration);
    s.start(this.ctx.currentTime + 0.02, 0, len);
    this.solo = s;
    return len;
  }

  stopSolo() {
    try { this.solo?.stop(); } catch { /* déjà fini */ }
    this.solo = null;
  }
}
