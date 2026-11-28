// ─────────────────────────────────────────────────────────────────────────────
// Kit de motion design. Une composition = data/jobs/<id>/composition/Main.tsx :
//
//   import { defineVideo, cue, ... } from '../../../../remotion/kit';
//   const video = defineVideo({ theme: {...}, scenes: (ctx, t) => [ { id, from, to, render, cues } ] });
//   export default video.Component;
//   export const cues = video.cues;
//
// Tout est en FRAMES. `t` (Timing) convertit secondes / mots de la voix en frames :
//   t.word('inflation')   → frame où le mot est prononcé (recherche après `after`)
//   t.anim(0.6)           → durée d'animation « 0,6 s de base » ajustée au pace choisi (lent/normal/rapide)
// Les cues (événements sonores) sont calculés avec LES MÊMES valeurs que l'animation : le son tombe
// exactement sur l'image. Pas de cue = pas de son.
// ─────────────────────────────────────────────────────────────────────────────
import React, { createContext, useContext, useMemo } from 'react';
import { AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { evolvePath, getLength, getPointAtLength } from '@remotion/paths';
import type { Cue, CueKind, Shown, VideoCtx } from '../../lib/types';
import { font } from '../fonts';

export type { Cue, CueKind, Shown, VideoCtx };
export { font };

// ---------- Contextes ----------
export interface Theme {
  bg: string;
  fg: string;
  accent: string;
  accent2?: string;
  muted?: string;
  /** Police des titres ; par défaut la police choisie par l'utilisateur. Ne mets une autre police que si elle est dans lib/fonts.ts. */
  fontDisplay?: string;
}
const DEFAULT_THEME: Required<Theme> = { bg: '#0b0d12', fg: '#f5f3ee', accent: '#ffcc33', accent2: '#5b8cff', muted: '#8a8f9c', fontDisplay: '' };

export const VideoContext = createContext<VideoCtx | null>(null);
export const ThemeContext = createContext<Required<Theme>>(DEFAULT_THEME);
const SceneContext = createContext<{ from: number; durationInFrames: number } | null>(null);

export const useVideo = (): VideoCtx => {
  const v = useContext(VideoContext);
  if (!v) throw new Error('useVideo() hors de la vidéo');
  return v;
};
export const useTheme = () => useContext(ThemeContext);
/** Police du job (choisie dans l'app) et police de titre. */
export const useFonts = () => {
  const v = useVideo();
  const th = useTheme();
  return { body: font(v.font), display: font(th.fontDisplay || v.font) };
};

// ---------- Temps ----------
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}%€$]/gu, '');

export interface Timing {
  fps: number;
  /** Secondes → frames (durée réelle, non affectée par le pace). */
  sec: (s: number) => number;
  /** Durée d'animation de base (s) → frames ajustées au pace (rapide = plus court). Jamais < 1. */
  anim: (s: number) => number;
  /** Temps absolu de la voix (s) → frame dans le repère courant. */
  at: (seconds: number) => number;
  /** Frame (repère courant) du début du mot. `query` peut contenir plusieurs mots (« pouvoir d'achat »). `after` = frame (repère courant) à partir de laquelle chercher. Lève une erreur si introuvable. */
  word: (query: string, after?: number) => number;
  /** Frame de fin du mot (ou du dernier mot de l'expression). */
  wordEnd: (query: string, after?: number) => number;
  /** Phrase n° i (0 = première) : { from, to } en frames du repère courant. */
  sentence: (i: number) => { from: number; to: number; text: string };
}

export function makeTiming(ctx: VideoCtx, offset = 0): Timing {
  const fps = ctx.fps;
  const words = ctx.words.map((w) => norm(w.text));
  const find = (query: string, after = 0) => {
    const q = query.split(/\s+/).map(norm).filter(Boolean);
    const minT = (after + offset) / fps;
    for (let i = 0; i <= words.length - q.length; i++) {
      if (ctx.words[i].start + 1e-6 < minT) continue;
      if (q.every((x, k) => words[i + k] === x || (x.length >= 4 && words[i + k].startsWith(x)))) return { i, j: i + q.length - 1 };
    }
    throw new Error(`Mot « ${query} » introuvable dans la voix${after ? ` après la frame ${after}` : ''}`);
  };
  return {
    fps,
    sec: (s) => Math.round(s * fps),
    anim: (s) => Math.max(1, Math.round((s * fps) / ctx.paceFactor)),
    at: (s) => Math.round(s * fps) - offset,
    word: (q, after) => Math.round(ctx.words[find(q, after).i].start * fps) - offset,
    wordEnd: (q, after) => Math.round(ctx.words[find(q, after).j].end * fps) - offset,
    sentence: (i) => {
      const s = ctx.sentences[Math.max(0, Math.min(ctx.sentences.length - 1, i))];
      if (!s) return { from: 0, to: ctx.durationInFrames - offset, text: '' };
      return { from: Math.round(s.start * fps) - offset, to: Math.round(s.end * fps) - offset, text: s.text };
    },
  };
}

/** Timing local de la scène courante (frame 0 = début de la scène). */
export const useT = (): Timing => {
  const v = useVideo();
  const sc = useContext(SceneContext);
  return useMemo(() => makeTiming(v, sc?.from ?? 0), [v, sc?.from]);
};
/** const a = useAnim(); a(0.5) → frames d'une animation de 0,5 s ajustée au pace. */
export const useAnim = () => useT().anim;

// ---------- Scènes ----------
export interface SceneProps { ctx: VideoCtx; t: Timing; from: number; durationInFrames: number }
export interface SceneDef {
  id: string;
  /** Frame absolue de début (ex. t.word('premier') - 6). */
  from: number;
  /** Frame absolue de fin (exclue). */
  to: number;
  render: React.FC<SceneProps>;
  /** Événements sonores de la scène, en frames LOCALES (0 = début de la scène). */
  cues?: (p: SceneProps) => Cue[];
  /**
   * Éléments affichés par la scène (frames LOCALES), calculés avec les mêmes valeurs que l'animation :
   * check_composition refuse tout élément visible moins de `minShow(t)` (≈ 0,9 s au rythme normal).
   */
  shows?: (p: SceneProps) => Shown[];
}

export interface VideoDef {
  theme: Theme;
  /** Fond continu sous toutes les scènes (facultatif). */
  background?: React.FC;
  /** Calque continu au-dessus de toutes les scènes (grain, vignette…). */
  overlay?: React.FC;
  scenes: (ctx: VideoCtx, t: Timing) => SceneDef[];
  /** Sous-titres (si activés dans le job) : `bottom` = marge basse en px (défaut : 560 en short, 80 en 16:9). Ex. tout en bas d'un short : { bottom: 150 }. */
  subtitles?: { bottom?: number };
  /**
   * Cover (miniature) de la vidéo : une image fixe, même taille que la vidéo, rendue en PNG/JPEG à la fin du rendu.
   * Dessine la scène la plus forte de l'histoire + un titre accrocheur. Sans cover : image de la vidéo à 40 %.
   */
  cover?: React.FC;
}

const clampScenes = (ctx: VideoCtx, list: SceneDef[]) =>
  list
    .map((s) => ({ ...s, from: Math.max(0, Math.round(s.from)), to: Math.min(ctx.durationInFrames, Math.round(s.to)) }))
    .filter((s) => s.to > s.from);

export function defineVideo(def: VideoDef) {
  const theme = { ...DEFAULT_THEME, ...def.theme };
  const build = (ctx: VideoCtx) => clampScenes(ctx, def.scenes(ctx, makeTiming(ctx)));
  const Component: React.FC & { theme?: Required<Theme>; subtitles?: { bottom?: number }; Cover?: React.FC } = () => {
    const ctx = useVideo();
    const scenes = useMemo(() => build(ctx), [ctx]);
    const Bg = def.background;
    const Ov = def.overlay;
    return (
      <ThemeContext.Provider value={theme}>
        <AbsoluteFill style={{ background: theme.bg, color: theme.fg, fontFamily: font(ctx.font) }}>
          {Bg && <Bg />}
          {scenes.map((s) => {
            const R = s.render;
            const d = s.to - s.from;
            return (
              <Sequence key={s.id} from={s.from} durationInFrames={d} name={s.id}>
                <SceneContext.Provider value={{ from: s.from, durationInFrames: d }}>
                  <R ctx={ctx} t={makeTiming(ctx, s.from)} from={s.from} durationInFrames={d} />
                </SceneContext.Provider>
              </Sequence>
            );
          })}
          {Ov && <Ov />}
        </AbsoluteFill>
      </ThemeContext.Provider>
    );
  };
  Component.theme = theme;
  Component.subtitles = def.subtitles;
  if (def.cover) {
    const C = def.cover;
    const Cover: React.FC = () => {
      const ctx = useVideo();
      return (
        <ThemeContext.Provider value={theme}>
          <AbsoluteFill style={{ background: theme.bg, color: theme.fg, fontFamily: font(ctx.font) }}>
            <C />
          </AbsoluteFill>
        </ThemeContext.Provider>
      );
    };
    Component.Cover = Cover;
  }
  /** Tous les cues, en frames ABSOLUES, triés. */
  const cues = (ctx: VideoCtx): (Cue & { scene: string })[] =>
    build(ctx)
      .flatMap((s) => (s.cues?.({ ctx, t: makeTiming(ctx, s.from), from: s.from, durationInFrames: s.to - s.from }) ?? []).map((c) => ({ ...c, at: c.at + s.from, scene: s.id })))
      .filter((c) => c.at >= 0 && c.at < ctx.durationInFrames)
      .sort((a, b) => a.at - b.at);
  /** Tous les éléments affichés, en frames ABSOLUES. */
  const shows = (ctx: VideoCtx): (Shown & { scene: string })[] =>
    build(ctx).flatMap((s) => (s.shows?.({ ctx, t: makeTiming(ctx, s.from), from: s.from, durationInFrames: s.to - s.from }) ?? []).map((x) => ({ ...x, from: x.from + s.from, to: x.to + s.from, scene: s.id })));
  return { Component, cues, shows, theme, scenes: build };
}

/** Durée minimale d'affichage d'un élément (texte, objet, label) : 0,9 s au rythme normal, ajustée au pace. */
export const minShow = (t: Timing) => t.anim(0.9);
/** Prolonge `to` pour qu'un élément apparu à `from` reste au moins `minShow` à l'écran. */
export const keepFor = (t: Timing, from: number, to: number) => Math.max(to, from + minShow(t));
/** Déclaration d'un élément affiché (pour `shows`). */
export const show = (label: string, from: number, to: number): Shown => ({ label, from, to });

/** Constructeurs de cues : cue.stroke(at, dur, 'trait sous le titre'). */
const mk = (kind: CueKind) => (at: number, a?: number | string, b?: string | Partial<Cue>, c?: Partial<Cue>): Cue => {
  if (typeof a === 'string') return { kind, at, label: a, ...(b as Partial<Cue>) };
  return { kind, at, dur: a, label: String(b ?? kind), ...c };
};
type Continuous = (at: number, dur: number, label: string, opts?: Partial<Cue>) => Cue;
type Punctual = (at: number, label: string, opts?: Partial<Cue>) => Cue;
export const cue = {
  /** Trait / contour / flèche qui se trace : le son dure tout le tracé. */
  stroke: mk('stroke') as Continuous,
  /** Mouvement rapide ou ample (glissement, entrée latérale, rotation) : du début à la fin du mouvement. */
  whoosh: mk('whoosh') as Continuous,
  /** Frappe de texte, lettre par lettre. */
  typing: mk('typing') as Continuous,
  /** Montée / tension vers une révélation. */
  swell: mk('swell') as Continuous,
  /** Choc : frame EXACTE du contact. */
  impact: mk('impact') as Punctual,
  /** Rebond : frame du contact. */
  bounce: mk('bounce') as Punctual,
  /** Objet qui tombe et atterrit : frame du contact. */
  drop: mk('drop') as Punctual,
  /** Battement d'un mécanisme répété : un cue par battement, même `group`. */
  tick: mk('tick') as Punctual,
  /** Apparition douce (fondu, scintillement). */
  reveal: mk('reveal') as Punctual,
  /** Petite apparition élastique (icône, bulle, point). */
  pop: mk('pop') as Punctual,
  /** Glitch / parasite numérique. */
  glitch: mk('glitch') as Punctual,
  other: mk('other') as Punctual,
};

// ---------- Easing & valeurs ----------
export const EASE = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
  soft: Easing.bezier(0.33, 1, 0.68, 1),
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
  linear: Easing.linear,
};
/** 0→1 entre deux frames (bornes quelconques, jamais d'erreur si a ≥ b). */
export const ramp = (f: number, a: number, b: number, ease: (x: number) => number = EASE.out) => {
  if (b <= a) return f >= a ? 1 : 0;
  return interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (i: number, seed = 1) => { const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); };

export const useSpring = (delay = 0, config: { damping?: number; stiffness?: number; mass?: number } = {}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = useVideo();
  return spring({ frame: (f - delay) * v.paceFactor, fps, config: { damping: 200, stiffness: 120, mass: 1, ...config } });
};

/** Opacité d'entrée/sortie de la scène courante (entrée sur `inS`, sortie sur les `outS` dernières secondes). */
export const useInOut = (inS = 0.4, outS = 0.35) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sc = useContext(SceneContext);
  const a = useAnim();
  const d = sc?.durationInFrames ?? durationInFrames;
  return Math.min(ramp(f, 0, a(inS)), 1 - ramp(f, d - a(outS), d, EASE.in));
};

/** Zone utile (hors marges plateformes et bande des sous-titres). */
export const SafeArea: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => {
  const v = useVideo();
  return (
    <AbsoluteFill style={{ paddingTop: v.safe.top, paddingBottom: v.safe.bottom, paddingLeft: v.safe.left, paddingRight: v.safe.right, justifyContent: 'center', alignItems: 'center', ...style }}>
      {children}
    </AbsoluteFill>
  );
};

// ---------- Fonds ----------
export const GradientBg: React.FC<{ from?: string; to?: string; glow?: string; angle?: number }> = ({ from, to, glow, angle = 160 }) => {
  const th = useTheme();
  const f = useCurrentFrame();
  const drift = Math.sin(f / 90) * 6;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${angle}deg, ${from ?? th.bg} 0%, ${to ?? '#000'} 100%)` }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + drift}% ${38 - drift / 2}%, ${glow ?? th.accent}2a 0%, transparent 55%)` }} />
    </AbsoluteFill>
  );
};

export const GridBg: React.FC<{ size?: number; color?: string; opacity?: number }> = ({ size = 80, color, opacity = 0.07 }) => {
  const th = useTheme();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity, backgroundImage: `linear-gradient(${color ?? th.fg} 1px, transparent 1px), linear-gradient(90deg, ${color ?? th.fg} 1px, transparent 1px)`, backgroundSize: `${size}px ${size}px`, backgroundPosition: `${(f * 0.3) % size}px 0px`, maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)' }} />
  );
};

export const Particles: React.FC<{ count?: number; color?: string; seed?: number }> = ({ count = 40, color, seed = 1 }) => {
  const th = useTheme();
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const s = 1 + rand(i, seed) * 3;
        const x = (rand(i + 1, seed) * width + f * (0.2 + rand(i + 2, seed) * 0.5)) % width;
        const y = (rand(i + 3, seed) * height - f * (0.1 + rand(i + 4, seed) * 0.3) + height * 10) % height;
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s, background: color ?? th.fg, opacity: 0.12 + 0.3 * rand(i + 5, seed) }} />;
      })}
    </AbsoluteFill>
  );
};

/** Grain film animé (SVG turbulence), à mettre en `overlay`. */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.06 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity, mixBlendMode: 'overlay', pointerEvents: 'none' }}>
      <svg width="100%" height="100%">
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={f % 12} /></filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.55 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${strength}) 100%)`, pointerEvents: 'none' }} />
);

// ---------- Texte ----------
/** Mots révélés un par un. `delay` en frames ; `stagger` en frames entre deux mots. */
export const WordsIn: React.FC<{
  text: string; delay?: number; stagger?: number; size?: number; weight?: number; color?: string; display?: boolean;
  align?: 'left' | 'center' | 'right'; highlight?: string[]; highlightColor?: string; maxWidth?: number; lineHeight?: number; uppercase?: boolean; letterSpacing?: string;
}> = ({ text, delay = 0, stagger = 3, size = 96, weight = 700, color, display = true, align = 'center', highlight = [], highlightColor, maxWidth, lineHeight = 1.08, uppercase, letterSpacing = '-0.02em' }) => {
  const th = useTheme();
  const fonts = useFonts();
  const f = useCurrentFrame();
  const a = useAnim();
  const words = text.split(/\s+/).filter(Boolean);
  const hl = highlight.map(norm);
  return (
    <div style={{ fontFamily: display ? fonts.display : fonts.body, fontSize: size, fontWeight: weight, color: color ?? th.fg, textAlign: align, maxWidth, lineHeight, letterSpacing, textTransform: uppercase ? 'uppercase' : undefined }}>
      {words.map((w, i) => {
        const p = ramp(f, delay + i * stagger, delay + i * stagger + a(0.45));
        return (
          <span key={i} style={{ display: 'inline-block', marginRight: '0.25em', opacity: p, transform: `translateY(${(1 - p) * 0.35}em)`, filter: `blur(${(1 - p) * 8}px)`, color: hl.includes(norm(w)) ? highlightColor ?? th.accent : undefined }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Ligne révélée par un masque (titrage cinéma). */
export const MaskReveal: React.FC<{ children: React.ReactNode; delay?: number; duration?: number; from?: 'bottom' | 'top' | 'left' }> = ({ children, delay = 0, duration, from = 'bottom' }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const p = ramp(f, delay, delay + (duration ?? a(0.6)));
  const tr = from === 'left' ? `translateX(${(p - 1) * 105}%)` : `translateY(${(from === 'bottom' ? 1 - p : p - 1) * 105}%)`;
  return (
    <div style={{ overflow: 'hidden', display: 'inline-block', verticalAlign: 'bottom' }}>
      <div style={{ transform: tr }}>{children}</div>
    </div>
  );
};

/** Texte tapé lettre par lettre de `delay` à `delay + duration` (→ cue.typing(delay, duration, …)). */
export const Typewriter: React.FC<{ text: string; delay?: number; duration: number; size?: number; color?: string; mono?: boolean; caret?: boolean; weight?: number }> = ({ text, delay = 0, duration, size = 64, color, caret = true, weight = 500 }) => {
  const th = useTheme();
  const fonts = useFonts();
  const f = useCurrentFrame();
  const n = Math.round(text.length * ramp(f, delay, delay + duration, EASE.linear));
  const blink = Math.floor(f / 15) % 2 === 0;
  return (
    <div style={{ fontFamily: fonts.body, fontSize: size, fontWeight: weight, color: color ?? th.fg, whiteSpace: 'pre-wrap' }}>
      {text.slice(0, n)}
      {caret && <span style={{ opacity: blink || (f >= delay && f < delay + duration) ? 1 : 0, color: th.accent }}>|</span>}
    </div>
  );
};

/** Compteur animé de `delay` à `delay + duration` (→ cue.swell ou cue.tick par palier). */
export const Counter: React.FC<{ to: number; from?: number; delay?: number; duration?: number; suffix?: string; prefix?: string; decimals?: number; size?: number; color?: string; locale?: string }> = ({ to, from = 0, delay = 0, duration, suffix = '', prefix = '', decimals = 0, size = 220, color, locale = 'fr-FR' }) => {
  const th = useTheme();
  const fonts = useFonts();
  const f = useCurrentFrame();
  const a = useAnim();
  const v = lerp(from, to, ramp(f, delay, delay + (duration ?? a(1.2)), EASE.inOut));
  return (
    <div style={{ fontFamily: fonts.display, fontSize: size, fontWeight: 800, color: color ?? th.fg, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em', lineHeight: 1 }}>
      {prefix}{v.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}
    </div>
  );
};

// ---------- Tracés (SVG) ----------
/**
 * Chemin SVG tracé de `delay` à `delay + duration` (→ cue.stroke(delay, duration, …)).
 * Donne `viewBox` + `d`. Pour un cadre/croix/coche/flèche/soulignement « fait main ».
 */
export const DrawPath: React.FC<{ d: string; delay?: number; duration: number; color?: string; width?: number; viewBox: string; style?: React.CSSProperties; fill?: string; ease?: (x: number) => number; linecap?: 'round' | 'butt' | 'square' }> = ({ d, delay = 0, duration, color, width = 8, viewBox, style, fill = 'none', ease = EASE.inOut, linecap = 'round' }) => {
  const th = useTheme();
  const f = useCurrentFrame();
  const p = ramp(f, delay, delay + duration, ease);
  const { strokeDasharray, strokeDashoffset } = evolvePath(p, d);
  return (
    <svg viewBox={viewBox} style={{ overflow: 'visible', ...style }}>
      <path d={d} fill={fill} stroke={color ?? th.accent} strokeWidth={width} strokeLinecap={linecap} strokeLinejoin="round" strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} opacity={p > 0 ? 1 : 0} />
    </svg>
  );
};
export const pathLength = getLength;

/** Soulignement « marqueur » sous un bloc (largeur en px). */
export const Underline: React.FC<{ width: number; delay?: number; duration: number; color?: string; thickness?: number }> = ({ width, delay = 0, duration, color, thickness = 10 }) => (
  <DrawPath viewBox={`0 0 ${width} 30`} style={{ width, height: 30, display: 'block' }} d={`M 4 18 C ${width * 0.3} 10, ${width * 0.7} 24, ${width - 4} 14`} delay={delay} duration={duration} color={color} width={thickness} />
);

/** Coche dessinée (jamais le glyphe ✓). */
export const Check: React.FC<{ size?: number; delay?: number; duration: number; color?: string }> = ({ size = 120, delay = 0, duration, color }) => (
  <DrawPath viewBox="0 0 100 100" style={{ width: size, height: size }} d="M 18 54 L 42 76 L 84 26" delay={delay} duration={duration} color={color} width={11} />
);
/** Croix dessinée en deux traits : renvoie aussi la durée de chaque trait pour les cues. */
export const Cross: React.FC<{ size?: number; delay?: number; duration: number; color?: string }> = ({ size = 120, delay = 0, duration, color }) => {
  const half = Math.round(duration / 2);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <DrawPath viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: size, height: size }} d="M 22 22 L 78 78" delay={delay} duration={half} color={color ?? '#ff4d4d'} width={11} />
      <DrawPath viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: size, height: size }} d="M 78 22 L 22 78" delay={delay + half} duration={duration - half} color={color ?? '#ff4d4d'} width={11} />
    </div>
  );
};
/** Cercle entourant (style annotation). */
export const CircleMark: React.FC<{ w: number; h: number; delay?: number; duration: number; color?: string; thickness?: number }> = ({ w, h, delay = 0, duration, color, thickness = 7 }) => (
  <DrawPath viewBox={`0 0 ${w} ${h}`} style={{ width: w, height: h, position: 'absolute' }} delay={delay} duration={duration} color={color} width={thickness}
    d={`M ${w * 0.55} ${h * 0.04} C ${w * 1.02} ${h * 0.02}, ${w * 1.02} ${h * 0.98}, ${w * 0.5} ${h * 0.97} C ${-w * 0.02} ${h * 0.96}, ${-w * 0.03} ${h * 0.06}, ${w * 0.6} ${h * 0.1}`} />
);
/** Flèche courbe de (x1,y1) à (x2,y2) dans un repère `w×h`. */
export const Arrow: React.FC<{ w: number; h: number; x1: number; y1: number; x2: number; y2: number; bend?: number; delay?: number; duration: number; color?: string; thickness?: number; style?: React.CSSProperties }> = ({ w, h, x1, y1, x2, y2, bend = 0.25, delay = 0, duration, color, thickness = 7, style }) => {
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
  const ang = Math.atan2(y2 - my, x2 - mx);
  const L = 26;
  const head = `M ${x2 - L * Math.cos(ang - 0.5)} ${y2 - L * Math.sin(ang - 0.5)} L ${x2} ${y2} L ${x2 - L * Math.cos(ang + 0.5)} ${y2 - L * Math.sin(ang + 0.5)}`;
  const body = Math.round(duration * 0.8);
  return (
    <div style={{ position: 'absolute', width: w, height: h, ...style }}>
      <DrawPath viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, width: w, height: h }} d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} delay={delay} duration={body} color={color} width={thickness} />
      <DrawPath viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, width: w, height: h }} d={head} delay={delay + body} duration={duration - body} color={color} width={thickness} />
    </div>
  );
};

// ---------- Blocs ----------
export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; delay?: number }> = ({ children, style, delay = 0 }) => {
  const th = useTheme();
  const s = useSpring(delay, { damping: 18, stiffness: 140 });
  return (
    <div style={{ background: `${th.fg}10`, border: `1px solid ${th.fg}22`, borderRadius: 28, padding: 48, boxShadow: '0 30px 80px rgba(0,0,0,.35)', opacity: Math.min(1, s * 1.4), transform: `translateY(${(1 - s) * 40}px) scale(${0.96 + 0.04 * s})`, ...style }}>
      {children}
    </div>
  );
};

/** Pastille élastique (→ cue.pop(delay, …)). */
export const Pop: React.FC<{ children: React.ReactNode; delay?: number; style?: React.CSSProperties }> = ({ children, delay = 0, style }) => {
  const s = useSpring(delay, { damping: 11, stiffness: 180 });
  return <div style={{ transform: `scale(${s})`, opacity: s > 0.01 ? 1 : 0, ...style }}>{children}</div>;
};

/** Barres horizontales ; chaque barre démarre à delay + i*stagger (→ un cue par barre si pertinent). */
export const BarChart: React.FC<{ data: { label: string; value: number; color?: string }[]; delay?: number; stagger?: number; duration?: number; width?: number; unit?: string; size?: number }> = ({ data, delay = 0, stagger, duration, width = 1100, unit = '', size = 34 }) => {
  const th = useTheme();
  const fonts = useFonts();
  const f = useCurrentFrame();
  const a = useAnim();
  const st = stagger ?? a(0.2);
  const du = duration ?? a(1);
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: size, fontFamily: fonts.body, width }}>
      {data.map((d, i) => {
        const p = ramp(f, delay + i * st, delay + i * st + du);
        return (
          <div key={d.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: th.fg, fontSize: size, marginBottom: 10, opacity: ramp(f, delay + i * st, delay + i * st + a(0.3)) }}>
              <span>{d.label}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{Math.round(d.value * p)}{unit}</span>
            </div>
            <div style={{ height: size * 0.65, background: `${th.fg}14`, borderRadius: size, overflow: 'hidden' }}>
              <div style={{ width: `${(d.value / max) * 100 * p}%`, height: '100%', background: d.color ?? th.accent, borderRadius: size }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing };

// ---------- Morphing (transformation d'une forme en une autre) ----------
type Pt = [number, number];
const sampleCache = new Map<string, Pt[]>();
/** Échantillonne un contour fermé (un seul sous-chemin) en `n` points, orientés dans le sens horaire. */
export function samplePath(d: string, n = 180): Pt[] {
  const key = `${n}|${d}`;
  const hit = sampleCache.get(key);
  if (hit) return hit;
  const L = getLength(d);
  let pts: Pt[] = Array.from({ length: n }, (_, i) => {
    const p = getPointAtLength(d, (L * i) / n);
    return [p?.x ?? 0, p?.y ?? 0] as Pt;
  });
  let area = 0;
  for (let i = 0; i < n; i++) { const [x1, y1] = pts[i]; const [x2, y2] = pts[(i + 1) % n]; area += x1 * y2 - x2 * y1; }
  if (area < 0) pts = pts.reverse();
  sampleCache.set(key, pts);
  return pts;
}
const offsetCache = new Map<string, number>();
const bestOffset = (a: Pt[], b: Pt[], key: string) => {
  const hit = offsetCache.get(key);
  if (hit !== undefined) return hit;
  let best = 0, bestD = Infinity;
  for (let k = 0; k < b.length; k++) {
    let s = 0;
    for (let i = 0; i < a.length; i += 3) { const p = a[i], q = b[(i + k) % b.length]; s += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; }
    if (s < bestD) { bestD = s; best = k; }
  }
  offsetCache.set(key, best);
  return best;
};
/** Chemin intermédiaire entre deux contours fermés (p = 0 → `from`, 1 → `to`). Les points sont appariés au mieux. */
export function morphPath(from: string, to: string, p: number, n = 180): string {
  const a = samplePath(from, n);
  if (p <= 0 || from === to) return ptsToPath(a);
  const b = samplePath(to, n);
  if (p >= 1) return ptsToPath(b);
  const k = bestOffset(a, b, `${n}|${from}|${to}`);
  return ptsToPath(a.map((q, i) => { const r = b[(i + k) % n]; return [q[0] + (r[0] - q[0]) * p, q[1] + (r[1] - q[1]) * p] as Pt; }));
}
const ptsToPath = (pts: Pt[]) => `M ${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L ')} Z`;

/**
 * Suite de transformations d'une même forme : chaque clé = { at, dur, d, x, y, s, rot? }.
 * Entre deux clés la forme se transforme (morphing) et se déplace ; à utiliser dans un <svg>.
 * Les `at`/`dur` servent aussi aux cues (cue.whoosh(k.at, k.dur, …)).
 */
export interface MorphKey { at: number; dur: number; d: string; x: number; y: number; s: number; rot?: number; ease?: (x: number) => number }
export function morphState(keys: MorphKey[], f: number) {
  let i = 0;
  while (i + 1 < keys.length && f >= keys[i + 1].at) i++;
  const prev = keys[Math.max(0, i - 1)], cur = keys[i];
  const p = i === 0 ? 1 : ramp(f, cur.at, cur.at + cur.dur, cur.ease ?? EASE.inOut);
  return {
    d: i === 0 ? morphPath(cur.d, cur.d, 1) : morphPath(prev.d, cur.d, p),
    x: lerp(prev.x, cur.x, p), y: lerp(prev.y, cur.y, p), s: lerp(prev.s, cur.s, p), rot: lerp(prev.rot ?? 0, cur.rot ?? 0, p), p, index: i,
  };
}
