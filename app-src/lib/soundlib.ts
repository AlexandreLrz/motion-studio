// Recherche dans la bibliothèque de sons (library/sfx) : avant de générer un bruitage, on cherche un son existant
// du même type dont la description est proche (TF-IDF + cosinus sur les mots de la description).
import fs from 'node:fs';
import path from 'node:path';
import { LIBRARY } from './env';
import type { CueKind } from './types';

const SFX_DIR = path.join(LIBRARY, 'sfx');
const SUFFIX_RE = /\.?\s*Isolated single sound effect[\s\S]*$/i;
const STOP = new Set('a an the of on in into onto to with and or for from at by as its it is are be this that very no not one single sound effect repeats like just'.split(' '));

export interface LibSound { file: string; kind: CueKind; desc: string; duration: number; createdAt: string }

/** Description utile d'un prompt (sans le suffixe technique ni la palette commune). */
export const describe = (prompt: string) => prompt.replace(SUFFIX_RE, '').replace(/\.\s*Sound palette:[\s\S]*$/i, '').replace(/\.\s*On screen:/i, '.').trim();

const tokens = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => w.replace(/(ing|ed|es|s)$/, (m) => (w.length - m.length >= 4 ? '' : m)));

export function loadLibrary(): LibSound[] {
  if (!fs.existsSync(SFX_DIR)) return [];
  const out: LibSound[] = [];
  for (const f of fs.readdirSync(SFX_DIR)) {
    if (!f.endsWith('.json')) continue;
    const wav = path.join(SFX_DIR, f.replace(/\.json$/, '.wav'));
    if (!fs.existsSync(wav)) continue;
    try {
      const m = JSON.parse(fs.readFileSync(path.join(SFX_DIR, f), 'utf8'));
      out.push({ file: wav, kind: m.kind, desc: describe(m.prompt ?? ''), duration: Number(m.duration) || 0, createdAt: m.createdAt ?? '' });
    } catch { /* fiche illisible */ }
  }
  return out;
}

/** Index TF-IDF de la bibliothèque. */
export function makeIndex(lib: LibSound[]) {
  const docs = lib.map((s) => tokens(s.desc));
  const df = new Map<string, number>();
  docs.forEach((d) => new Set(d).forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));
  const N = Math.max(1, docs.length);
  const idf = (w: string) => Math.log(1 + N / (1 + (df.get(w) ?? 0)));
  const vec = (ws: string[]) => {
    const v = new Map<string, number>();
    ws.forEach((w) => v.set(w, (v.get(w) ?? 0) + idf(w)));
    let n = 0;
    v.forEach((x) => (n += x * x));
    n = Math.sqrt(n) || 1;
    v.forEach((x, k) => v.set(k, x / n));
    return v;
  };
  const vecs = docs.map(vec);
  const cos = (a: Map<string, number>, b: Map<string, number>) => { let s = 0; a.forEach((x, k) => (s += x * (b.get(k) ?? 0))); return s; };
  return {
    /** Meilleurs sons du même type pour une description ; `minDur` = durée minimale (sons continus). */
    search(kind: CueKind, desc: string, minDur = 0, n = 3) {
      const q = vec(tokens(describe(desc)));
      return lib
        .map((s, i) => ({ s, score: s.kind === kind && s.duration + 0.05 >= minDur ? cos(q, vecs[i]) : 0 }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, n);
    },
  };
}
