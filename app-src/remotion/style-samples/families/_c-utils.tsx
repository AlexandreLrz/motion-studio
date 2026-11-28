// Outils partagés des familles liquid-glass, gradients, neon, abstract-shapes, line.
import React from 'react';
import type { StyleSpec } from '../types';
import { W, H, mix } from '../types';

export const TAU = Math.PI * 2;
export type P = [number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Identifiants SVG uniques par fiche. */
export const ids = (s: StyleSpec) => (name: string) => `${s.id}-${name}`;
export const url = (id: string) => `url(#${id})`;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export const lum = (hex: string) => { const [r, g, b] = rgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
/** Éclaircit une couleur jusqu'à une luminance minimale (pour les lueurs sur fond sombre). */
export const bright = (hex: string, min = 0.45) => { let c = hex; for (let i = 0; i < 12 && lum(c) < min; i++) c = mix(c, '#ffffff', 0.12); return c; };
/** Sature légèrement : écarte chaque composante de la moyenne. */
export const vivid = (hex: string, k = 0.35) => {
  const c = rgb(hex); const m = (c[0] + c[1] + c[2]) / 3;
  return `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x + (x - m) * k))).toString(16).padStart(2, '0')).join('')}`;
};

/** Courbe fermée lissée (Catmull-Rom → Bézier). */
export const closedSmooth = (pts: P[], k = 1) => {
  const n = pts.length; let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: P = [p1[0] + ((p2[0] - p0[0]) / 6) * k, p1[1] + ((p2[1] - p0[1]) / 6) * k];
    const c2: P = [p2[0] - ((p3[0] - p1[0]) / 6) * k, p2[1] - ((p3[1] - p1[1]) / 6) * k];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
};
/** Courbe ouverte lissée. */
export const openSmooth = (pts: P[], k = 1) => {
  const n = pts.length; let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const c1: P = [p1[0] + ((p2[0] - p0[0]) / 6) * k, p1[1] + ((p2[1] - p0[1]) / 6) * k];
    const c2: P = [p2[0] - ((p3[0] - p1[0]) / 6) * k, p2[1] - ((p3[1] - p1[1]) / 6) * k];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
};
export const polyline = (pts: P[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');

/** Blob organique : rayon modulé par des sinus (phase a en radians, boucle sur TAU). */
export const blob = (cx: number, cy: number, r: number, a: number, amp = 0.12, n = 10, seed = 0) => {
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * TAU;
    const m = 1 + amp * (Math.sin(th * 2 + a + seed) * 0.6 + Math.sin(th * 3 - a * 2 + seed * 1.7) * 0.4);
    pts.push([cx + Math.cos(th) * r * m, cy + Math.sin(th) * r * m]);
  }
  return closedSmooth(pts);
};

/** Polygone régulier (fermé). */
export const ngon = (cx: number, cy: number, r: number, n: number, rot = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => { const t = rot + (i / n) * TAU; return `${i ? 'L' : 'M'}${(cx + Math.cos(t) * r).toFixed(1)},${(cy + Math.sin(t) * r).toFixed(1)}`; }).join('') + 'Z';

/** Grain animé (feTurbulence plein cadre). */
export const Grain: React.FC<{ id: string; f: number; opacity?: number; blend?: 'overlay' | 'soft-light' | 'multiply' | 'screen' }> = ({ id, f, opacity = 0.08, blend = 'overlay' }) => (
  <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: blend, opacity, pointerEvents: 'none' }}>
    <filter id={id} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={f % 7} />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width={W} height={H} filter={url(id)} />
  </svg>
);

/** Filtre « goo » brillant : fusion des formes (métaballes) + reflet spéculaire + liseré. */
export const GlossGoo: React.FC<{ id: string; blur?: number; fill?: number; light?: P; lightZ?: number; spec?: number; rim?: number; exp?: number }> = ({ id, blur = 16, fill = 1, light = [W * 0.3, H * 0.1], lightZ = 260, spec = 1.1, rim = 0.5, exp = 28 }) => (
  <filter id={id} filterUnits="userSpaceOnUse" x={0} y={0} width={W} height={H} colorInterpolationFilters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="b" />
    <feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -13" result="goo" />
    <feGaussianBlur in="goo" stdDeviation={7} result="gb" />
    <feSpecularLighting in="gb" surfaceScale={7} specularConstant={spec} specularExponent={exp} lightingColor="#ffffff" result="sp">
      <fePointLight x={light[0]} y={light[1]} z={lightZ} />
    </feSpecularLighting>
    <feComposite in="sp" in2="goo" operator="in" result="spIn" />
    <feMorphology in="goo" operator="erode" radius={3} result="er" />
    <feComposite in="goo" in2="er" operator="out" result="edge" />
    <feGaussianBlur in="edge" stdDeviation={1.2} result="edgeB" />
    <feColorMatrix in="edgeB" type="matrix" values={`0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${rim} 0`} result="rimW" />
    <feColorMatrix in="goo" type="matrix" values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${fill} 0`} result="body" />
    <feMerge>
      <feMergeNode in="body" />
      <feMergeNode in="rimW" />
      <feMergeNode in="spIn" />
    </feMerge>
  </filter>
);

/** Filtre « goo » simple (forme pleine fusionnée, pour masques). */
export const Goo: React.FC<{ id: string; blur?: number }> = ({ id, blur = 16 }) => (
  <filter id={id} filterUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
    <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="b" />
    <feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -13" />
  </filter>
);

/** Lueur néon : copie floutée large + moyenne + trait net. */
export const NeonGlow: React.FC<{ id: string; a?: number; b?: number }> = ({ id, a = 14, b = 4 }) => (
  <filter id={id} filterUnits="userSpaceOnUse" x={-200} y={-200} width={W + 400} height={H + 400}>
    <feGaussianBlur in="SourceGraphic" stdDeviation={a} result="g1" />
    <feGaussianBlur in="SourceGraphic" stdDeviation={b} result="g2" />
    <feMerge>
      <feMergeNode in="g1" />
      <feMergeNode in="g1" />
      <feMergeNode in="g2" />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
);

export const Blur: React.FC<{ id: string; sd: number }> = ({ id, sd }) => (
  <filter id={id} filterUnits="userSpaceOnUse" x={-300} y={-300} width={W + 600} height={H + 600}>
    <feGaussianBlur stdDeviation={sd} />
  </filter>
);

/** Plein cadre SVG. */
export const Svg: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, ...style }}>{children}</svg>
);

/** Tri déterministe par variante. */
export const pick = <T,>(s: StyleSpec, list: T[]) => list[((s.variant % list.length) + list.length) % list.length];
