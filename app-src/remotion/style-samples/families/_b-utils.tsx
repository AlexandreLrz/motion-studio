// Aides partagées par les familles kinetic-type, logo, infographic, retro-grain, frame-by-frame.
import React from 'react';
import type { StyleSpec } from '../types';
import { mix } from '../types';

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** Luminance relative (0 noir → 1 blanc). */
export const lum = (h: string) => {
  const [r, g, b] = rgb(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const isDark = (h: string) => lum(h) < 0.25;
/** Encre lisible sur le fond (corrige les fiches dont fg ne contraste pas). */
export const ink = (s: StyleSpec) => {
  const d = isDark(s.bg);
  const fgOk = Math.abs(lum(s.fg) - lum(s.bg)) > 0.35;
  return fgOk ? s.fg : d ? '#f5f5f7' : '#1d1d1f';
};
/** Accent le plus contrasté avec le fond parmi les accents (pour un élément « héros »). */
export const hero = (s: StyleSpec, skip = 0) => {
  const L = lum(s.bg);
  const sorted = [...s.accents].sort((a, b) => Math.abs(lum(b) - L) * sat(b) - Math.abs(lum(a) - L) * sat(a));
  return sorted[Math.min(skip, sorted.length - 1)];
};
export const sat = (h: string) => { const c = rgb(h); const mx = Math.max(...c), mn = Math.min(...c); return mx === 0 ? 0.2 : 0.2 + (mx - mn) / mx; };
/** Accents classés par contraste avec le fond (le plus contrasté d'abord). */
export const byContrast = (s: StyleSpec) => { const L = lum(s.bg); return [...s.accents].sort((a, b) => Math.abs(lum(b) - L) - Math.abs(lum(a) - L)); };
export const tint = (s: StyleSpec, t: number) => mix(s.bg, ink(s), t);

/** Hachage déterministe (i, j, graine) → [0,1). */
export const h3 = (a: number, b: number, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };

// ---------- Trait « image par image » ----------
export type P = [number, number];
/** Frame « sur les deux » (ou trois) : base des tremblements. */
export const onTwos = (f: number, n = 2) => Math.floor(f / n);
/** Décale chaque point d'un bruit qui change toutes les `n` frames. */
export const boil = (pts: P[], f: number, amp: number, seed: number, n = 2): P[] => {
  const k = onTwos(f, n);
  return pts.map(([x, y], i) => [x + (h3(i, k, seed) - 0.5) * 2 * amp, y + (h3(i + 91, k, seed + 3) - 0.5) * 2 * amp]);
};
/** Chemin lissé (Catmull-Rom → Bézier) passant par les points. */
export const smooth = (pts: P[], closed = false) => {
  if (pts.length < 2) return '';
  const n = pts.length;
  const g = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return closed ? d + ' Z' : d;
};
/** Points d'une ellipse. */
export const ellipsePts = (cx: number, cy: number, rx: number, ry: number, n = 14, rot = 0): P[] =>
  Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
/** Segment découpé en points intermédiaires (pour qu'il tremble). */
export const linePts = (a: P, b: P, n = 5): P[] => Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / (n - 1), a[1] + ((b[1] - a[1]) * i) / (n - 1)]);

/** Trait crayonné : deux passes légèrement décalées qui « bouillonnent ». */
export const Sketch: React.FC<{ pts: P[]; f: number; seed: number; color: string; w?: number; amp?: number; closed?: boolean; fill?: string; passes?: number; n?: number; opacity?: number }> = ({ pts, f, seed, color, w = 4, amp = 2.2, closed = false, fill, passes = 2, n = 2, opacity = 1 }) => (
  <g opacity={opacity}>
    {fill ? <path d={smooth(boil(pts, f, amp * 0.6, seed + 50, n), closed)} fill={fill} stroke="none" /> : null}
    {Array.from({ length: passes }, (_, p) => (
      <path key={p} d={smooth(boil(pts, f, amp, seed + p * 17, n), closed)} fill="none" stroke={color} strokeWidth={p === 0 ? w : w * 0.55} strokeLinecap="round" strokeLinejoin="round" opacity={p === 0 ? 1 : 0.55} />
    ))}
  </g>
);

// ---------- Grain / impression ----------
/** Grain animé (feTurbulence, nouvelle graine toutes les 2 frames). */
export const GrainLayer: React.FC<{ f: number; id: string; opacity?: number; freq?: number; blend?: React.CSSProperties['mixBlendMode'] }> = ({ f, id, opacity = 0.18, freq = 0.85, blend = 'overlay' }) => (
  <svg width="100%" height="100%" viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0, mixBlendMode: blend, opacity, pointerEvents: 'none' }}>
    <filter id={id} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={2} seed={onTwos(f) % 50} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="1280" height="720" filter={`url(#${id})`} />
  </svg>
);
