// Validation des éditions de l'éditeur de timeline (table de mixage, sons remplacés/ajoutés, génération).
// Tout ce qui vient du navigateur passe par ici avant d'être enregistré dans job.mix.
import fs from 'node:fs';
import path from 'node:path';
import { LIBRARY } from './env';
import type { AddedSound, CueKind, Job, MixSettings, SoundEdit, TrackMix } from './types';
import { CUE_KINDS, buildCtx, soundKey } from './types';
import { isLibrarySound, kindDefaults, levelForJob } from './sound';

const num = (v: unknown, min: number, max: number, def = 0) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
};
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');
export const isKind = (k: unknown): k is CueKind => typeof k === 'string' && (CUE_KINDS as string[]).includes(k);
const ID_RE = /^[a-z0-9]{1,24}$/i;

const cleanTrack = (t: unknown): TrackMix => {
  const x = (t ?? {}) as Partial<TrackMix>;
  return { db: Math.round(num(x.db, -40, 12) * 10) / 10, ...(x.muted === true ? { muted: true } : {}) };
};

/** Nettoie les réglages envoyés par l'éditeur. Un son de remplacement sans gain est recalé sous la voix ici. */
export async function sanitizeMix(job: Job, raw: unknown): Promise<MixSettings> {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Partial<MixSettings>;
  const total = buildCtx(job).duration;
  const placed = job.sound?.sounds ?? [];
  const byKey = new Map(placed.map((p) => [soundKey(p), p]));
  const sounds: Record<string, SoundEdit> = {};
  const inSounds = m.sounds && typeof m.sounds === 'object' ? m.sounds : {};
  for (const [k, v] of Object.entries(inSounds).slice(0, 2000)) {
    const p = byKey.get(k);
    if (!p || !v || typeof v !== 'object') continue; // seulement des sons qui existent dans ce sound design
    const e: SoundEdit = cleanTrack(v);
    const shift = r3(num(v.shift, -p.at, total - p.at));
    if (shift) e.shift = shift;
    if (v.removed === true) e.removed = true;
    if (v.file != null && v.file !== p.file) {
      if (!isLibrarySound(v.file)) throw new Error('Replacement sounds must come from library/sfx.');
      e.file = v.file;
      e.gainDb = v.gainDb != null && Number.isFinite(Number(v.gainDb)) ? Math.round(num(v.gainDb, -30, 10) * 10) / 10 : (await levelForJob(job.id, v.file, p.kind, p.dur)).gainDb;
      const desc = text(v.desc, 300);
      if (desc) e.desc = desc;
    }
    if (e.db || e.muted || e.shift || e.removed || e.file) sounds[k] = e;
  }
  const added: AddedSound[] = [];
  const ids = new Set<string>();
  for (const a of Array.isArray(m.added) ? m.added.slice(0, 300) : []) {
    if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !ID_RE.test(a.id) || ids.has(a.id)) continue;
    if (!isLibrarySound(a.file)) throw new Error('Added sounds must come from library/sfx.');
    const kind = isKind(a.kind) ? a.kind : 'other';
    const at = r3(num(a.at, 0, Math.max(0, total - 0.05)));
    const dur = r3(num(a.dur, 0.05, Math.min(22, total - at), kindDefaults(kind).dur));
    const gainDb = a.gainDb != null && Number.isFinite(Number(a.gainDb)) ? Math.round(num(a.gainDb, -30, 10) * 10) / 10 : (await levelForJob(job.id, a.file, kind, dur)).gainDb;
    const desc = text(a.desc, 300);
    ids.add(a.id);
    added.push({ id: a.id, at, dur, kind, label: text(a.label, 200) || 'Added sound', file: a.file, gainDb, ...cleanTrack(a), ...(desc ? { desc } : {}) });
  }
  return { voice: cleanTrack(m.voice), music: cleanTrack(m.music), sfx: cleanTrack(m.sfx), sounds, ...(added.length ? { added } : {}) };
}

/** Requête de génération ElevenLabs depuis l'éditeur : prompt anglais court, type valide, durée bornée. */
export function sanitizeGenerate(body: unknown): { prompt: string; kind: CueKind; duration: number } | { error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const prompt = text(b.prompt, 450);
  if (prompt.length < 3) return { error: 'Describe the sound (at least 3 characters).' };
  if (!isKind(b.kind)) return { error: 'Unknown sound kind.' };
  const duration = Math.round(num(b.duration, 0.5, 10, kindDefaults(b.kind).dur) * 10) / 10;
  return { prompt, kind: b.kind, duration };
}

/** Requête de calage d'un son de la bibliothèque. */
export function sanitizeLevel(body: unknown): { file: string; kind: CueKind; dur?: number } | { error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  if (!isLibrarySound(b.file)) return { error: 'The sound must come from library/sfx.' };
  if (!isKind(b.kind)) return { error: 'Unknown sound kind.' };
  return { file: b.file, kind: b.kind, ...(b.dur != null ? { dur: num(b.dur, 0.05, 22, 1) } : {}) };
}

/** URL /api/files/library/… d'un fichier de la bibliothèque (null si hors bibliothèque ou absent). */
export function libraryUrl(f?: string | null) {
  if (!f || !fs.existsSync(f)) return null;
  const rel = path.relative(LIBRARY, f);
  return rel.startsWith('..') || path.isAbsolute(rel) ? null : `/api/files/library/${rel.split(path.sep).map(encodeURIComponent).join('/')}`;
}
