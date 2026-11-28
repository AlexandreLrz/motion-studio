// Aides partagées des familles isometric / abstract-3d / soft-3d / space / pixel.
import React from 'react';
import { mix, shade } from '../types';

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Phase bouclée 0..1 sur la durée du clip (150 frames) avec `n` tours. */
export const loopT = (f: number, n = 1) => (f / 150) * n;
export const fmt = (n: number) => n.toFixed(1);
export const poly = (pts: number[][]) => pts.map((p) => `${fmt(p[0])},${fmt(p[1])}`).join(' ');

// ---------------------------------------------------------------- Isométrie
export const ISO = { c: Math.cos(Math.PI / 6), s: Math.sin(Math.PI / 6) };
/** Projection isométrique (x vers bas-droite, y vers bas-gauche, z vers le haut). */
export const iso = (x: number, y: number, z: number, u: number, ox: number, oy: number): [number, number] => [
  ox + (x - y) * ISO.c * u,
  oy + (x + y) * ISO.s * u - z * u,
];

export interface IsoBox { x: number; y: number; z: number; w: number; d: number; h: number; color: string; top?: string; key?: string; opacity?: number; light?: number }

/** Boîte isométrique : 3 faces ombrées (dessus clair, gauche moyen, droite sombre) + arête lumineuse. */
export const IsoBoxEl: React.FC<{ b: IsoBox; u: number; ox: number; oy: number; edge?: string }> = ({ b, u, ox, oy, edge }) => {
  const P = (x: number, y: number, z: number) => iso(x, y, z, u, ox, oy);
  const { x, y, z, w, d, h } = b;
  const L = b.light ?? 1;
  const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const left = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)];
  const right = [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)];
  const topC = b.top ?? shade(b.color, 0.28 * L);
  return (
    <g opacity={b.opacity ?? 1}>
      <polygon points={poly(left)} fill={shade(b.color, -0.08)} stroke={shade(b.color, -0.08)} strokeWidth={0.6} strokeLinejoin="round" />
      <polygon points={poly(right)} fill={shade(b.color, -0.32)} stroke={shade(b.color, -0.32)} strokeWidth={0.6} strokeLinejoin="round" />
      <polygon points={poly(top)} fill={topC} stroke={topC} strokeWidth={0.6} strokeLinejoin="round" />
      {edge && <polyline points={poly([top[3], top[2], top[1]])} fill="none" stroke={edge} strokeWidth={1.2} opacity={0.55} strokeLinejoin="round" />}
    </g>
  );
};
/** Tri du peintre pour boîtes isométriques. */
export const isoSort = (bs: IsoBox[]) => [...bs].sort((a, b) => (a.x + a.w / 2 + a.y + a.d / 2 + a.z * 0.01) - (b.x + b.w / 2 + b.y + b.d / 2 + b.z * 0.01));

// ---------------------------------------------------------------- Mini moteur 3D (faces plates ombrées)
export type V3 = [number, number, number];
export const rotX = (v: V3, a: number): V3 => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];
export const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
export const rotZ = (v: V3, a: number): V3 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export interface Face { pts: V3[]; color: string; spec?: number; gloss?: number; twoSided?: boolean; rim?: string; emissive?: number; g?: number }

/** Surface paramétrique (u,v ∈ [0,1]) → faces quadrangulaires. `xf` transforme chaque point (rotation, position). */
export function paramFaces(fn: (u: number, v: number) => V3, nu: number, nv: number, color: string | ((i: number, j: number) => string), xf: (p: V3) => V3, opts: Partial<Face> = {}): Face[] {
  const g: V3[][] = [];
  for (let i = 0; i <= nu; i++) { g.push([]); for (let j = 0; j <= nv; j++) g[i].push(xf(fn(i / nu, j / nv))); }
  const out: Face[] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    out.push({ ...opts, pts: [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]], color: typeof color === 'string' ? color : color(i, j) });
  }
  return out;
}
export const torusFn = (R: number, r: number) => (u: number, v: number): V3 => {
  const a = u * TAU, b = v * TAU;
  return [(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a)];
};
export const sphereFn = (r: number, disp?: (u: number, v: number, n: V3) => number) => (u: number, v: number): V3 => {
  const a = u * TAU, b = v * Math.PI;
  const n: V3 = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
  const rr = r * (1 + (disp ? disp(u, v, n) : 0));
  return [n[0] * rr, n[1] * rr, n[2] * rr];
};
/** Boîte (6 faces) centrée. */
export function boxFaces(sx: number, sy: number, sz: number, color: string, xf: (p: V3) => V3, opts: Partial<Face> = {}): Face[] {
  const c = (x: number, y: number, z: number) => xf([x * sx / 2, y * sy / 2, z * sz / 2]);
  const q = (a: V3, b: V3, cc: V3, d: V3): Face => ({ ...opts, pts: [a, b, cc, d], color });
  return [
    q(c(-1, -1, -1), c(1, -1, -1), c(1, 1, -1), c(-1, 1, -1)),
    q(c(-1, -1, 1), c(-1, 1, 1), c(1, 1, 1), c(1, -1, 1)),
    q(c(-1, -1, -1), c(-1, 1, -1), c(-1, 1, 1), c(-1, -1, 1)),
    q(c(1, -1, -1), c(1, -1, 1), c(1, 1, 1), c(1, 1, -1)),
    q(c(-1, 1, -1), c(1, 1, -1), c(1, 1, 1), c(-1, 1, 1)),
    q(c(-1, -1, -1), c(-1, -1, 1), c(1, -1, 1), c(1, -1, -1)),
  ];
}

export interface Cam { cx: number; cy: number; F: number; D: number; light?: V3; ambient?: number; dark?: string; sky?: string }
/** Rendu SVG des faces : perspective, tri du peintre, Lambert + spéculaire, élimination des faces arrière. */
export const Mesh: React.FC<{ faces: Face[]; cam: Cam; cull?: boolean }> = ({ faces, cam, cull = true }) => {
  const L = norm(cam.light ?? [-0.55, 0.75, -0.6]);
  const V: V3 = [0, 0, -1];
  const H = norm([L[0] + V[0], L[1] + V[1], L[2] + V[2]]);
  const amb = cam.ambient ?? 0.28;
  const proj = (p: V3): [number, number] => { const k = cam.F / (p[2] + cam.D); return [cam.cx + p[0] * k, cam.cy - p[1] * k]; };
  const items: { d: string; fill: string; z: number; g: number }[] = [];
  const gz = new Map<number, [number, number]>();
  for (const fc of faces) if (fc.g !== undefined) { const a = gz.get(fc.g) ?? [0, 0]; for (const q of fc.pts) { a[0] += q[2]; a[1]++; } gz.set(fc.g, a); }
  const gZ = (g: number) => { const a = gz.get(g); return a ? a[0] / a[1] : 0; };
  for (const fc of faces) {
    const p = fc.pts;
    let n = norm(cross(sub(p[1], p[0]), sub(p[p.length - 1], p[0])));
    const ctr: V3 = [0, 0, 0];
    for (const q of p) { ctr[0] += q[0] / p.length; ctr[1] += q[1] / p.length; ctr[2] += q[2] / p.length; }
    const toCam = norm([-ctr[0], -ctr[1], -cam.D - ctr[2]]);
    let facing = dot(n, toCam);
    if (facing < 0) {
      if (cull && !fc.twoSided) continue;
      n = [-n[0], -n[1], -n[2]]; facing = -facing;
    }
    const lam = Math.max(0, dot(n, L));
    const sp = Math.pow(Math.max(0, dot(n, H)), fc.gloss ?? 40) * (fc.spec ?? 0.7);
    const rim = Math.pow(1 - facing, 3);
    const dk = cam.dark ?? shade(fc.color, -0.75);
    let col = mix(dk, fc.color, clamp(amb + (1 - amb) * lam));
    if (fc.emissive) col = mix(col, shade(fc.color, 0.3), fc.emissive);
    if (fc.rim || cam.sky) col = mix(col, fc.rim ?? cam.sky!, clamp(rim * 0.55));
    col = mix(col, '#ffffff', clamp(sp));
    const pp = p.map(proj);
    items.push({ d: `M${pp.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')}Z`, fill: col, z: ctr[2], g: fc.g !== undefined ? gZ(fc.g) : ctr[2] });
  }
  items.sort((a, b) => (b.g - a.g) || (b.z - a.z));
  return (
    <g>
      {items.map((it, i) => <path key={i} d={it.d} fill={it.fill} stroke={it.fill} strokeWidth={0.7} strokeLinejoin="round" />)}
    </g>
  );
};
export const projectPt = (p: V3, cam: Cam): [number, number, number] => { const k = cam.F / (p[2] + cam.D); return [cam.cx + p[0] * k, cam.cy - p[1] * k, k]; };

// ---------------------------------------------------------------- Pixel art
/** Tampon de pixels → rectangles fusionnés par ligne (crispEdges). */
export class PixCanvas {
  w: number; h: number; buf: (string | null)[];
  constructor(w: number, h: number) { this.w = w; this.h = h; this.buf = new Array(w * h).fill(null); }
  set(x: number, y: number, c: string | null) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.buf[y * this.w + x] = c; }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.buf[y * this.w + x]; }
  rect(x: number, y: number, w: number, h: number, c: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  disc(cx: number, cy: number, r: number, c: string | ((x: number, y: number, d: number) => string | null)) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r) { const cc = typeof c === 'string' ? c : c(x, y, d / r); if (cc) this.set(x, y, cc); }
    }
  }
  sprite(x: number, y: number, rows: string[], pal: Record<string, string>, flip = false) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[flip ? row.length - 1 - i : i]; if (ch !== '.' && ch !== ' ' && pal[ch]) this.set(x + i, y + j, pal[ch]); } });
  }
  render(px: number, key = 'p') {
    const out: React.ReactNode[] = [];
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const c = this.buf[y * this.w + x];
        if (!c) { x++; continue; }
        let e = x + 1;
        while (e < this.w && this.buf[y * this.w + e] === c) e++;
        out.push(<rect key={`${key}${y}-${x}`} x={x * px} y={y * px} width={(e - x) * px} height={px} fill={c} />);
        x = e;
      }
    }
    return out;
  }
}
/** Tramage ordonné 4×4 (Bayer) : seuil 0..1. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// ---------------------------------------------------------------- Volumes doux
/** Calque « argile » : remplissage + dégradés (lumière haut-gauche, ombre propre bas-droite, reflet). À mettre dans un <g> qui porte la forme via children (clip). */
export const ClayDefs: React.FC<{ id: string; color: string; light?: number }> = ({ id, color, light = 1 }) => (
  <>
    <radialGradient id={`${id}-b`} cx="0.36" cy="0.3" r="0.85">
      <stop offset="0" stopColor={shade(color, 0.32 * light)} />
      <stop offset="0.45" stopColor={color} />
      <stop offset="0.85" stopColor={shade(color, -0.28)} />
      <stop offset="1" stopColor={shade(color, -0.42)} />
    </radialGradient>
    <radialGradient id={`${id}-h`} cx="0.33" cy="0.25" r="0.3">
      <stop offset="0" stopColor="#ffffff" stopOpacity={0.6} />
      <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
    </radialGradient>
    <radialGradient id={`${id}-r`} cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.7" stopColor={shade(color, 0.5)} stopOpacity={0} />
      <stop offset="1" stopColor={shade(color, 0.5)} stopOpacity={0.35} />
    </radialGradient>
  </>
);
export const ClayFill: React.FC<{ id: string; d?: string; ellipse?: [number, number, number, number]; rim?: boolean }> = ({ id, d, ellipse, rim = true }) => {
  const layers = [`url(#${id}-b)`, `url(#${id}-h)`, ...(rim ? [`url(#${id}-r)`] : [])];
  return (
    <>
      {layers.map((fill, i) => d ? <path key={i} d={d} fill={fill} /> : <ellipse key={i} cx={ellipse![0]} cy={ellipse![1]} rx={ellipse![2]} ry={ellipse![3]} fill={fill} />)}
    </>
  );
};
/** Ombre portée douce (dégradé radial, pas de filtre). */
export const SoftShadow: React.FC<{ id: string; cx: number; cy: number; rx: number; ry: number; color?: string; opacity?: number }> = ({ id, cx, cy, rx, ry, color = '#000', opacity = 0.35 }) => (
  <>
    <defs>
      <radialGradient id={id}><stop offset="0" stopColor={color} stopOpacity={opacity} /><stop offset="0.6" stopColor={color} stopOpacity={opacity * 0.45} /><stop offset="1" stopColor={color} stopOpacity={0} /></radialGradient>
    </defs>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
  </>
);
/** Rectangle arrondi en chemin (pour morphing / squash). */
export const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, w / 2, h / 2);
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
};
/** Fond avec halo radial doux. */
export const GlowBg: React.FC<{ id: string; bg: string; glow: string; cx?: string; cy?: string; r?: string; strength?: number }> = ({ id, bg, glow, cx = '50%', cy = '45%', r = '75%', strength = 1 }) => (
  <>
    <defs>
      <radialGradient id={id} cx={cx} cy={cy} r={r}>
        <stop offset="0" stopColor={mix(bg, glow, 0.35 * strength)} />
        <stop offset="0.55" stopColor={mix(bg, glow, 0.08 * strength)} />
        <stop offset="1" stopColor={shade(bg, -0.12)} />
      </radialGradient>
    </defs>
    <rect width={1280} height={720} fill={`url(#${id})`} />
  </>
);
