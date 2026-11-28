import path from 'node:path';
import { ROOT } from './env';
import { runNode } from './proc';
import type { Cue, Shown } from './types';

export type SceneCue = Cue & { scene?: string };

/** Évalue les cues de la composition dans un processus neuf (jamais de module en cache périmé). */
export function readCues(id: string): Promise<{ cues: SceneCue[]; scenes: { id: string; from: number; to: number }[]; shows: (Shown & { scene?: string })[] | null }> {
  // Processus (ou thread) neuf : jamais de module de composition en cache périmé.
  return runNode(path.join(ROOT, 'scripts/worker.ts'), ['cues', id], { ts: true, capture: true }).then(({ code, out }) => {
    const m = out.match(/<<<CUES>>>([\s\S]*)<<<END>>>/);
    if (code === 0 && m) return JSON.parse(m[1]);
    throw new Error(`Lecture des cues impossible : ${out.replace(/<<<CUES>>>[\s\S]*<<<END>>>/, '').split(ROOT + '/').join('').slice(-3000)}`);
  });
}
