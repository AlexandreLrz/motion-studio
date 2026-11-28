// Modèle de données partagé (UI Next.js, serveur MCP, worker de rendu, compositions Remotion).
// Tous les temps sont en secondes, sauf mention « frames ».

export type Format = 'short' | 'long';
export type Pace = 'slow' | 'normal' | 'fast';

export const FORMATS: Record<Format, { label: string; width: number; height: number; fps: number }> = {
  short: { label: 'Short · 9:16 · 1080×1920', width: 1080, height: 1920, fps: 30 },
  long: { label: 'YouTube · 16:9 · 1920×1080', width: 1920, height: 1080, fps: 30 },
};

/** Multiplicateur de vitesse des animations : une animation « de base » de 1 s dure 1/factor s. */
export const PACE: Record<Pace, { label: string; factor: number; hint: string }> = {
  slow: { label: 'Slow', factor: 0.72, hint: 'calm animations, long fades, 1 visual idea per sentence, few screen changes' },
  normal: { label: 'Normal', factor: 1, hint: 'classic YouTube pace, a visual change every 2–4 s' },
  fast: { label: 'Fast', factor: 1.4, hint: 'snappy, punchy animations, changes every 1–2 s, lots of accents on words' },
};

export interface Word { text: string; start: number; end: number }
export interface Sentence { text: string; start: number; end: number; firstWord: number; lastWord: number }

/** `none` = aucun style : Claude crée la direction artistique à partir des consignes (marque, couleurs) seulement. */
/** `custom` : vidéo d'exemple déposée, ou téléchargée depuis YouTube (`source` = lien, `sourceTitle` = titre). */
export type StyleChoice = { type: 'none' } | { type: 'library'; name: string } | { type: 'custom'; files: string[]; savedAs?: string; source?: string; sourceTitle?: string }
  /** Images de marque (captures d'app, design system, charte) : le thème visuel est REPRIS fidèlement. */
  /** `source` = site web capturé (captures + logos), `brandFile` = brand.json extrait du site (couleurs, polices, composants, logo). */
  | { type: 'images'; files: string[]; savedAs?: string; source?: string; brandFile?: string };

/** Croquis de storyboard dessiné ou importé par l'utilisateur : consigne de mise en scène à SUIVRE (chemin relatif au job). */
export interface Sketch { file: string; note?: string }
export const styleLabel = (s: StyleChoice) => (s.type === 'none' ? 'No style' : s.type === 'library' ? s.name : s.type === 'images' ? `${s.source ? 'Website' : 'Images'}${s.savedAs ? ` · ${s.savedAs}` : ''}` : 'Custom');

export interface JobSettings {
  format: Format;
  width: number;
  height: number;
  fps: number;
  style: StyleChoice;
  font: string;
  subtitles: boolean;
  music: boolean;
  /** Bruitages (sound design synchronisé aux cues). Absent = activé (anciens jobs). */
  sfx?: boolean;
  pace: Pace;
  /** Code langue ISO (fr, en…) ; vide = détection automatique. */
  language?: string;
  /** Consignes libres de l'utilisateur (sujet, ton, éléments à montrer…). */
  notes?: string;
  /** Storyboard en croquis, dans l'ordre de la vidéo. */
  sketches?: Sketch[];
  /** Secondes ajoutées après la voix (fin muette : bouton d'abonnement, logo…). La musique continue dessous. */
  outro?: number;
}

export type JobStatus = 'transcribing' | 'waiting' | 'creating' | 'sound' | 'rendering' | 'done' | 'failed';

export const STATUS_LABEL: Record<JobStatus, string> = {
  transcribing: 'Preparing voice',
  waiting: 'Ready — waiting for Claude',
  creating: 'Creating motion design',
  sound: 'Sound design',
  rendering: 'Rendering video',
  done: 'Done',
  failed: 'Error',
};

/** Événement visuel net qui appelle un son, déclaré par la composition (frames ABSOLUES une fois agrégé). */
export type CueKind = 'stroke' | 'impact' | 'bounce' | 'tick' | 'whoosh' | 'reveal' | 'typing' | 'pop' | 'swell' | 'drop' | 'glitch' | 'other';
/** Élément affiché à l'écran (texte, objet, label) : sert à vérifier qu'il reste visible assez longtemps. Frames. */
export interface Shown {
  label: string;
  /** Frame où il devient lisible (fin de l'entrée). */
  from: number;
  /** Frame où il commence à disparaître (ou se transforme en autre chose). */
  to: number;
}

export interface Cue {
  /** Frame où l'événement commence (ou frame exacte du contact pour impact/bounce/drop). */
  at: number;
  /** Durée en frames des événements continus (trait tracé, frappe, glissement, montée). */
  dur?: number;
  kind: CueKind;
  /** Ce qui se passe à l'image, précisément (« trait jaune qui souligne "x10" »). */
  label: string;
  /** Événements répétés d'un même mécanisme (battements, impacts en série) : même son. */
  group?: string;
  /** 0..1, ampleur visuelle → niveau du son. */
  intensity?: number;
  /** Prompt ElevenLabs explicite (anglais) si le modèle par type ne suffit pas. */
  sound?: string;
  /** true = toujours générer un son neuf (ne pas reprendre un son proche de la bibliothèque). */
  fresh?: boolean;
}

export interface PlacedSound {
  at: number; dur: number; kind: CueKind; label: string; file: string; gainDb: number; prompt: string;
  /** generated = généré pour ce job ; cache = même son déjà généré ; library = son proche repris de la bibliothèque. */
  source?: 'generated' | 'cache' | 'library';
  libraryDesc?: string;
}

export const CUE_KINDS: CueKind[] = ['stroke', 'impact', 'bounce', 'tick', 'whoosh', 'reveal', 'typing', 'pop', 'swell', 'drop', 'glitch', 'other'];

/** Réglage d'une piste de la table de mixage : gain relatif (dB) ajouté au niveau automatique. */
export interface TrackMix { db: number; muted?: boolean; /** Musique : durée du fondu d'entrée (s), départ en douceur pour la tension. */ fadeIn?: number }
/** Édition d'un bruitage posé par le sound design (éditeur de timeline). Tous les champs sont optionnels sauf db. */
export interface SoundEdit extends TrackMix {
  /** Décalage en secondes par rapport à la position d'origine. */
  shift?: number;
  /** Son de remplacement (chemin absolu dans library/sfx). */
  file?: string;
  /** Gain de calage du son de remplacement (dB), calculé côté serveur. */
  gainDb?: number;
  /** Description du son de remplacement (affichage). */
  desc?: string;
  /** Bruitage supprimé du mix. */
  removed?: boolean;
}
/** Bruitage ajouté à la main dans l'éditeur. */
export interface AddedSound extends TrackMix { id: string; at: number; dur: number; kind: CueKind; label: string; file: string; gainDb: number; desc?: string }
/** Table de mixage de l'utilisateur (persistée, réappliquée à chaque sound design). */
export interface MixSettings {
  voice: TrackMix;
  music: TrackMix;
  /** Bus de tous les bruitages. */
  sfx: TrackMix;
  /** Réglage par bruitage, clé = soundKey(). */
  sounds: Record<string, SoundEdit>;
  /** Bruitages ajoutés à la main. */
  added?: AddedSound[];
}
export const DEFAULT_MIX: MixSettings = { voice: { db: 0 }, music: { db: 0 }, sfx: { db: 0 }, sounds: {} };
/** Clé stable d'un bruitage (survit à une reconstruction du sound design si l'événement ne bouge pas). */
export const soundKey = (s: Pick<PlacedSound, 'at' | 'kind' | 'label'>) => `${s.at.toFixed(2)}|${s.kind}|${s.label}`;
/** Gain linéaire effectif d'une piste (0 si coupée). */
export const trackGain = (t?: TrackMix) => (t?.muted ? 0 : Math.pow(10, (t?.db ?? 0) / 20));

/** Bruitage tel qu'il sera mixé, éditions de l'utilisateur appliquées. */
export interface EffectiveSound {
  /** soundKey() pour un son d'origine, `a:<id>` pour un son ajouté. */
  key: string;
  origin: 'placed' | 'added';
  /** Index dans job.sound.sounds (sons d'origine). */
  index?: number;
  at: number; dur: number; kind: CueKind; label: string; file: string; gainDb: number;
  db: number; muted: boolean; removed: boolean; replaced: boolean; desc?: string;
}
/** Applique les éditions (décalage, remplacement, suppression, ajouts) aux sons posés. Sons supprimés inclus (removed: true). */
export function effectiveSounds(placed: PlacedSound[], mix?: Partial<MixSettings>): EffectiveSound[] {
  const out: EffectiveSound[] = placed.map((p, index) => {
    const key = soundKey(p);
    const e = mix?.sounds?.[key];
    const replaced = !!e?.file;
    return {
      key, origin: 'placed', index, at: Math.max(0, p.at + (e?.shift ?? 0)), dur: p.dur, kind: p.kind, label: p.label,
      file: e?.file || p.file, gainDb: replaced && e?.gainDb != null ? e.gainDb : p.gainDb,
      db: e?.db ?? 0, muted: !!e?.muted, removed: !!e?.removed, replaced, desc: replaced ? e?.desc : p.libraryDesc,
    };
  });
  for (const a of mix?.added ?? []) {
    out.push({ key: `a:${a.id}`, origin: 'added', at: Math.max(0, a.at), dur: a.dur, kind: a.kind, label: a.label, file: a.file, gainDb: a.gainDb, db: a.db ?? 0, muted: !!a.muted, removed: false, replaced: false, desc: a.desc });
  }
  return out;
}

export interface RenderInfo { id: string; file: string; createdAt: string; duration: number; lufs?: number; sizeMb?: number }

export interface Job {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  status: JobStatus;
  statusMessage?: string;
  progress?: number;
  error?: string;
  settings: JobSettings;
  voice: { file: string; duration: number; originalName: string };
  /** Job créé sans fichier voix : script lu par une voix ElevenLabs (générée par le worker, duration = 0 tant qu'elle n'existe pas). */
  script?: {
    text: string; voiceId?: string; voiceName?: string;
    /** Stabilité de la voix ElevenLabs (0 = très expressive, 0.5 = naturelle, 1 = régulière). */
    stability?: number;
    /** Script à écrire par Claude à partir des réglages (consignes, croquis, style, images) : `text` vide tant qu'il n'est pas écrit (outil write_script). */
    auto?: { targetSeconds: number; writtenAt?: string };
  };
  transcript?: { text: string; language?: string; words: Word[]; sentences: Sentence[] };
  /** Prompt de musique choisi par Claude (sinon prompt par défaut selon le pace). */
  musicPrompt?: string;
  sound?: {
    builtAt: string; sounds: PlacedSound[]; music?: string; lufs?: number; warnings: string[];
    /** Gain appliqué à la voix pour la ramener à -18 LUFS, et niveau médian de la parole après ce gain (dB). */
    voiceGainDb?: number; speechDb?: number;
    /** Date du dernier remixage (table de mixage). */
    mixedAt?: string;
  };
  mix?: MixSettings;
  /** Cover (miniature) rendue : chemins relatifs au job. `custom` = dessinée par la composition (sinon image de la vidéo). */
  cover?: { file: string; jpg: string; createdAt: string; custom: boolean };
  renders: RenderInfo[];
  logs: { at: string; msg: string }[];
}

/** Contexte passé à la composition (inputProps Remotion) et aux fonctions de cues. */
export interface VideoCtx {
  jobId: string;
  format: Format;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  duration: number;
  pace: Pace;
  paceFactor: number;
  font: string;
  subtitles: boolean;
  words: Word[];
  sentences: Sentence[];
  /** Zone à garder libre (px) : marges plateformes + bande des sous-titres si activés. */
  safe: { top: number; bottom: number; left: number; right: number };
}

export function buildCtx(job: Job): VideoCtx {
  const s = job.settings;
  const duration = job.voice.duration + 0.6 + Math.max(0, Math.min(10, s.outro ?? 0)); // respiration après le dernier mot (+ fin muette éventuelle)
  const short = s.format === 'short';
  return {
    jobId: job.id,
    format: s.format,
    width: s.width,
    height: s.height,
    fps: s.fps,
    duration,
    durationInFrames: Math.ceil(duration * s.fps),
    pace: s.pace,
    paceFactor: PACE[s.pace].factor,
    font: s.font,
    subtitles: s.subtitles,
    words: job.transcript?.words ?? [],
    sentences: job.transcript?.sentences ?? [],
    safe: short
      ? { top: 220, bottom: s.subtitles ? 760 : 420, left: 80, right: 80 }
      : { top: 80, bottom: s.subtitles ? 230 : 90, left: 120, right: 120 },
  };
}

/** Découpe les mots en phrases (ponctuation forte ou silence > 0,7 s). */
export function toSentences(words: Word[]): Sentence[] {
  const out: Sentence[] = [];
  let first = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = words[i + 1];
    const end = /[.!?…]$/.test(w.text) || !next || next.start - w.end > 0.7;
    if (end) {
      out.push({ text: words.slice(first, i + 1).map((x) => x.text).join(' '), start: words[first].start, end: w.end, firstWord: first, lastWord: i });
      first = i + 1;
    }
  }
  return out;
}
