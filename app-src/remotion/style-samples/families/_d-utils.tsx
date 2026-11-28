// Outils partagés des familles explainer-2d, characters-2d, flat, paper, collage.
import React from 'react';
import { FRAMES, mix, shade, type StyleSpec } from '../types';

export type V2 = [number, number];
export const TAU = Math.PI * 2;

/** Nombre de cycles entiers sur les 5 s (boucle parfaite), proportionnel à l'énergie. */
export const cyc = (s: StyleSpec, n: number) => Math.max(1, Math.round(n * s.energy));
/** Phase bouclée (radians) : `n` cycles de base sur le clip, modulés par l'énergie. */
export const ph = (s: StyleSpec, f: number, n: number, off = 0) => (TAU * cyc(s, n) * f) / FRAMES + off;
export const osc = (s: StyleSpec, f: number, n: number, off = 0) => Math.sin(ph(s, f, n, off));
/** Bruit déterministe. */
export const hash = (a: number, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Lisibilité : couleur la plus contrastée entre a et b par rapport au fond. */
export const lum = (h: string) => { const p = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };
export const contrast = (bg: string, a: string, b: string) => (Math.abs(lum(a) - lum(bg)) > Math.abs(lum(b) - lum(bg)) ? a : b);
/** Couleur d'accent distincte du fond (évite un accent qui disparaît dans le fond). */
export const pick = (s: StyleSpec, i: number, minDiff = 0.12) => {
  const list = [...s.accents, ...s.palette.filter((c) => !s.accents.includes(c) && c !== s.bg)];
  const ok = list.filter((c) => Math.abs(lum(c) - lum(s.bg)) >= minDiff);
  const L = ok.length ? ok : [s.fg];
  return L[((i % L.length) + L.length) % L.length];
};
export { mix, shade };

/** IK à deux segments (coude/genou). */
export function ik(s: V2, t: V2, l1: number, l2: number, bend: number): { e: V2; h: V2 } {
  const dx = t[0] - s[0], dy = t[1] - s[1];
  const dist = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 0.5, dist));
  const a = Math.atan2(dy, dx);
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const ang = a + bend * Math.acos(c);
  const e: V2 = [s[0] + Math.cos(ang) * l1, s[1] + Math.sin(ang) * l1];
  const h: V2 = [s[0] + (dx / (dist || 1)) * d, s[1] + (dy / (dist || 1)) * d];
  return { e, h };
}

/** Rectangle arrondi (coin haut-gauche). */
export const rr = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, w / 2, h / 2);
  return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
};
/** Polygone fermé lissé (Catmull-Rom → Bézier). */
export const smooth = (pts: V2[]) => {
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: V2 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: V2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + ' Z';
};
export const poly = (pts: V2[]) => `M ${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')} Z`;
/** Blob organique. */
export const blob = (cx: number, cy: number, r: number, seed: number, amp = 0.12, k = 7, t = 0) => {
  const pts: V2[] = [];
  for (let i = 0; i < k; i++) {
    const a = (i / k) * TAU;
    const rr2 = r * (1 + amp * Math.sin(t + seed * 3.1 + i * 2.3) + amp * 0.6 * (hash(seed, i) - 0.5));
    pts.push([cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2]);
  }
  return smooth(pts);
};
/** Rectangle aux bords déchirés. */
export const torn = (x: number, y: number, w: number, h: number, seed: number, amp = 5, step = 12) => {
  const pts: V2[] = [];
  let k = 0;
  const edge = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
    const L = Math.hypot(bx - ax, by - ay); const n = Math.max(2, Math.round(L / step));
    for (let i = 0; i < n; i++) {
      const t = i / n; const j = (hash(seed, k++) - 0.5) * 2 * amp;
      pts.push([ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j]);
    }
  };
  edge(x, y, x + w, y, 0, 1); edge(x + w, y, x + w, y + h, 1, 0); edge(x + w, y + h, x, y + h, 0, 1); edge(x, y + h, x, y, 1, 0);
  return poly(pts);
};
/** Cercle aux bords déchirés. */
export const tornCircle = (cx: number, cy: number, r: number, seed: number, amp = 5) => {
  const n = Math.max(24, Math.round((TAU * r) / 10));
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const q = r + (hash(seed, i) - 0.5) * 2 * amp; pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  return poly(pts);
};
/** Étoile. */
export const star = (cx: number, cy: number, R: number, r: number, n = 5, rot = -90) => {
  const pts: V2[] = [];
  for (let i = 0; i < n * 2; i++) { const a = ((rot + (i * 180) / n) * Math.PI) / 180; const q = i % 2 ? r : R; pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  return poly(pts);
};
/** Ombre portée longue (45°) d'un cercle : bande qui part du cercle. */
export const longShadowCircle = (cx: number, cy: number, r: number, len: number) => {
  const a = Math.PI / 4; const ox = Math.cos(a + Math.PI / 2) * r, oy = Math.sin(a + Math.PI / 2) * r;
  const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
  return `M ${cx + ox} ${cy + oy} L ${cx + ox + dx} ${cy + oy + dy} L ${cx - ox + dx} ${cy - oy + dy} L ${cx - ox} ${cy - oy} Z`;
};

/** Filtres papier : ombre portée douce (+ texture fibreuse). */
export const PaperDefs: React.FC<{ id: string; shadow?: string; dark?: boolean; blur?: number; dy?: number }> = ({ id, shadow = '#000', dark, blur = 6, dy = 6 }) => (
  <defs>
    <filter id={`${id}-sh`} x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx={0} dy={dy} stdDeviation={blur} floodColor={shadow} floodOpacity={dark ? 0.55 : 0.28} />
    </filter>
    <filter id={`${id}-shs`} x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx={0} dy={dy * 0.45} stdDeviation={blur * 0.45} floodColor={shadow} floodOpacity={dark ? 0.5 : 0.25} />
    </filter>
    <filter id={`${id}-tex`} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={3} seed={3} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0" />
    </filter>
    <pattern id={`${id}-dots`} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
      <circle cx={4.5} cy={4.5} r={2.2} fill="#000" />
    </pattern>
  </defs>
);
/** Grain papier plein cadre (overlay). */
export const PaperGrain: React.FC<{ id: string; opacity?: number }> = ({ id, opacity = 0.18 }) => (
  <rect x={0} y={0} width={1280} height={720} filter={`url(#${id}-tex)`} opacity={opacity} style={{ mixBlendMode: 'overlay' }} />
);

// ---------- Personnage 2D paramétrable ----------
export type Kind = 'bean' | 'tall' | 'round' | 'block' | 'hose';
export interface ToonLook {
  kind: Kind;
  top: string; bottom: string; skin: string; hair: string; shoe: string;
  outline?: string; // trait de contour (style « line ») ou rien (flat)
  hairStyle?: number; // 0..4
  accent?: string;
}
export interface ToonPose {
  handL?: V2; handR?: V2; footL?: V2; footR?: V2;
  lean?: number; headTilt?: number; bob?: number; facing?: number; // -1..1 (3/4)
  mouth?: number; smile?: number; blink?: number; squash?: number; brow?: number;
}
const PROP: Record<Kind, { leg: number; hipW: number; torsoH: number; torsoW: number; headR: number; arm: number; sh: number; limbW: number; neck: number }> = {
  bean: { leg: 92, hipW: 22, torsoH: 150, torsoW: 96, headR: 50, arm: 62, sh: 40, limbW: 20, neck: 6 },
  tall: { leg: 150, hipW: 16, torsoH: 140, torsoW: 66, headR: 36, arm: 78, sh: 30, limbW: 13, neck: 14 },
  round: { leg: 42, hipW: 30, torsoH: 150, torsoW: 150, headR: 0, arm: 44, sh: 66, limbW: 16, neck: 0 },
  block: { leg: 104, hipW: 26, torsoH: 120, torsoW: 110, headR: 52, arm: 66, sh: 54, limbW: 24, neck: 4 },
  hose: { leg: 110, hipW: 20, torsoH: 120, torsoW: 92, headR: 58, arm: 124, sh: 40, limbW: 12, neck: 0 },
};
export const toonDims = (k: Kind) => {
  const P = PROP[k];
  const hipY = -P.leg; const shY = hipY - P.torsoH * 0.82; const headY = hipY - P.torsoH - P.neck - (P.headR || 0) * 0.85;
  return { ...P, hipY, shY, headY };
};

/** Personnage : pieds en (0,0), mains/pieds en repère local. */
export const Toon: React.FC<{ x: number; y: number; sc?: number; flip?: boolean; look: ToonLook; pose?: ToonPose; legsOnly?: boolean; oneLeg?: boolean }> = ({ x, y, sc = 1, flip, look: L, pose = {}, legsOnly, oneLeg }) => {
  const D = toonDims(L.kind);
  const ol = L.outline; const ow = ol ? 5 : 0;
  const bob = pose.bob ?? 0; const fac = pose.facing ?? 0; const sq = pose.squash ?? 0;
  const hipY = D.hipY + bob; const shY = D.shY + bob;
  const hands: [V2, V2] = [pose.handL ?? [-D.sh - 20, hipY + 10], pose.handR ?? [D.sh + 20, hipY + 10]];
  const feet: [V2, V2] = [pose.footL ?? [-D.hipW - 4, 0], pose.footR ?? [D.hipW + 4, 0]];
  const limb = (a: V2, b: V2, l1: number, l2: number, bend: number, col: string, w: number) => {
    const k = ik(a, b, l1, l2, bend);
    const d = L.kind === 'hose' ? `M ${a[0]} ${a[1]} Q ${k.e[0]} ${k.e[1]} ${k.h[0]} ${k.h[1]}` : `M ${a[0]} ${a[1]} L ${k.e[0]} ${k.e[1]} L ${k.h[0]} ${k.h[1]}`;
    return { k, el: (
      <g>
        {ol && <path d={d} fill="none" stroke={ol} strokeWidth={w + ow * 2} strokeLinecap="round" strokeLinejoin="round" />}
        <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ) };
  };
  const legL = limb([-D.hipW, hipY], feet[0], D.leg * 0.52, D.leg * 0.52, -1, L.bottom, D.limbW + 4);
  const legR = limb([D.hipW, hipY], feet[1], D.leg * 0.52, D.leg * 0.52, -1, shade(L.bottom, -0.08), D.limbW + 4);
  const armL = limb([-D.sh * 0.8, shY], hands[0], D.arm * 0.52, D.arm * 0.5, 1, shade(L.top, -0.1), D.limbW);
  const armR = limb([D.sh * 0.8, shY], hands[1], D.arm * 0.52, D.arm * 0.5, -1, L.top, D.limbW);
  const shoe = (p: V2, i: number) => <ellipse key={i} cx={p[0] + 8} cy={p[1] - 7} rx={D.limbW + 9} ry={9} fill={L.shoe} stroke={ol} strokeWidth={ow * 0.8} />;
  const hand = (p: V2, i: number) => <circle key={i} cx={p[0]} cy={p[1]} r={D.limbW * 0.72 + 3} fill={L.kind === 'hose' ? '#fff' : L.skin} stroke={ol} strokeWidth={ow * 0.8} />;
  // torse
  const tw = D.torsoW * (1 + sq * 0.18), th = D.torsoH * (1 - sq * 0.16);
  const tTop = hipY - th + 8;
  let torso: string;
  if (L.kind === 'round') torso = `M ${-tw / 2} ${hipY - th * 0.45} C ${-tw / 2} ${tTop - 10} ${tw / 2} ${tTop - 10} ${tw / 2} ${hipY - th * 0.45} C ${tw / 2} ${hipY + 14} ${-tw / 2} ${hipY + 14} ${-tw / 2} ${hipY - th * 0.45} Z`;
  else if (L.kind === 'block') torso = rr(-tw / 2, tTop, tw, th, 18);
  else if (L.kind === 'tall') torso = `M ${-tw * 0.5} ${tTop + 10} Q ${-tw * 0.55} ${tTop} ${-tw * 0.3} ${tTop} L ${tw * 0.3} ${tTop} Q ${tw * 0.55} ${tTop} ${tw * 0.5} ${tTop + 10} L ${tw * 0.38} ${hipY + 6} L ${-tw * 0.38} ${hipY + 6} Z`;
  else torso = `M ${-tw / 2} ${hipY - 20} C ${-tw / 2} ${tTop + 10} ${-tw * 0.3} ${tTop} 0 ${tTop} C ${tw * 0.3} ${tTop} ${tw / 2} ${tTop + 10} ${tw / 2} ${hipY - 20} Q ${tw / 2} ${hipY + 8} ${tw * 0.3} ${hipY + 8} L ${-tw * 0.3} ${hipY + 8} Q ${-tw / 2} ${hipY + 8} ${-tw / 2} ${hipY - 20} Z`;
  // tête
  const isRound = L.kind === 'round';
  const hr = isRound ? 0 : D.headR;
  const hx = fac * 4, hy = (isRound ? hipY - th * 0.5 : D.headY + bob - sq * 10);
  const faceX = hx + fac * (isRound ? 26 : hr * 0.32);
  const faceY = isRound ? hipY - th * 0.62 : hy;
  const er = isRound ? 9 : Math.max(5, hr * 0.13);
  const eg = isRound ? 30 : hr * 0.42;
  const blink = pose.blink ?? 1; const mo = pose.mouth ?? 0; const sm = pose.smile ?? 0.6;
  const ink = ol ?? shade(L.hair, -0.5);
  const hs = L.hairStyle ?? 0;
  const hair = () => {
    if (isRound) return <path d={`M ${-30} ${tTop + 4} Q -10 ${tTop - 30} 8 ${tTop + 2} Q 22 ${tTop - 24} 30 ${tTop + 6}`} fill="none" stroke={L.hair} strokeWidth={9} strokeLinecap="round" />;
    if (hs === 1) return <path d={`M ${hx - hr * 1.02} ${hy + hr * 0.1} C ${hx - hr * 1.2} ${hy - hr * 1.3} ${hx + hr * 1.2} ${hy - hr * 1.3} ${hx + hr * 1.02} ${hy + hr * 0.1} C ${hx + hr * 1.1} ${hy + hr * 0.9} ${hx + hr * 0.95} ${hy + hr * 1.3} ${hx + hr * 0.7} ${hy + hr * 1.35} L ${hx + hr * 0.75} ${hy - hr * 0.3} Q ${hx} ${hy - hr * 0.55} ${hx - hr * 0.75} ${hy - hr * 0.3} L ${hx - hr * 0.7} ${hy + hr * 1.35} C ${hx - hr * 0.95} ${hy + hr * 1.3} ${hx - hr * 1.1} ${hy + hr * 0.9} ${hx - hr * 1.02} ${hy + hr * 0.1} Z`} fill={L.hair} stroke={ol} strokeWidth={ow * 0.8} />;
    if (hs === 2) return <g fill={L.hair} stroke={ol} strokeWidth={ow * 0.8}><circle cx={hx} cy={hy - hr * 1.05} r={hr * 0.42} /><path d={`M ${hx - hr} ${hy - hr * 0.05} C ${hx - hr} ${hy - hr * 1.15} ${hx + hr} ${hy - hr * 1.15} ${hx + hr} ${hy - hr * 0.05} Q ${hx} ${hy - hr * 0.6} ${hx - hr} ${hy - hr * 0.05} Z`} /></g>;
    if (hs === 3) return <path d={`M ${hx - hr * 1.0} ${hy - hr * 0.1} C ${hx - hr * 1.05} ${hy - hr * 1.2} ${hx + hr * 1.05} ${hy - hr * 1.2} ${hx + hr * 1.0} ${hy - hr * 0.1} L ${hx + hr * 0.6} ${hy - hr * 0.55} L ${hx + hr * 0.3} ${hy - hr * 0.35} L ${hx} ${hy - hr * 0.6} L ${hx - hr * 0.35} ${hy - hr * 0.4} L ${hx - hr * 0.65} ${hy - hr * 0.6} Z`} fill={L.hair} stroke={ol} strokeWidth={ow * 0.8} />;
    if (hs === 4) return <path d={`M ${hx - hr * 1.05} ${hy - hr * 0.35} Q ${hx} ${hy - hr * 1.0} ${hx + hr * 1.05} ${hy - hr * 0.35} L ${hx + hr * 0.95} ${hy - hr * 0.78} Q ${hx} ${hy - hr * 1.45} ${hx - hr * 0.95} ${hy - hr * 0.78} Z M ${hx - hr * 1.5} ${hy - hr * 0.42} L ${hx + hr * 1.5} ${hy - hr * 0.42}`} fill={L.accent ?? L.hair} stroke={ol ?? shade(L.accent ?? L.hair, -0.3)} strokeWidth={ow * 0.8 + (ol ? 0 : 7)} strokeLinecap="round" />;
    return <path d={`M ${hx - hr * 1.02} ${hy} C ${hx - hr * 1.1} ${hy - hr * 1.25} ${hx + hr * 1.15} ${hy - hr * 1.25} ${hx + hr * 1.02} ${hy - hr * 0.05} Q ${hx + hr * 0.2} ${hy - hr * 0.75} ${hx - hr * 0.7} ${hy - hr * 0.45} Q ${hx - hr * 0.9} ${hy - hr * 0.2} ${hx - hr * 1.02} ${hy} Z`} fill={L.hair} stroke={ol} strokeWidth={ow * 0.8} />;
  };
  const eyes = L.kind === 'hose'
    ? [-1, 1].map((k) => <g key={k}><ellipse cx={faceX + k * eg * 0.55} cy={faceY - 6} rx={hr * 0.17} ry={hr * 0.26 * blink + 1} fill="#fff" stroke={ink} strokeWidth={4} /><ellipse cx={faceX + k * eg * 0.55 + fac * 4} cy={faceY - 2} rx={hr * 0.08} ry={hr * 0.14 * blink + 0.5} fill={ink} /></g>)
    : [-1, 1].map((k) => <ellipse key={k} cx={faceX + k * eg} cy={faceY - er * 0.4} rx={er} ry={Math.max(1.2, er * 1.15 * blink)} fill={ink} />);
  const mY = faceY + (isRound ? 30 : hr * 0.38);
  const mW = isRound ? 22 : hr * 0.34;
  const mouth = mo > 0.15
    ? <ellipse cx={faceX} cy={mY + mo * 4} rx={mW * (0.6 + mo * 0.2)} ry={4 + mo * (isRound ? 14 : hr * 0.2)} fill={shade(ink, 0.15)} />
    : <path d={`M ${faceX - mW} ${mY - sm * 3} Q ${faceX} ${mY + sm * 16} ${faceX + mW} ${mY - sm * 3}`} fill="none" stroke={ink} strokeWidth={isRound ? 6 : Math.max(3.5, hr * 0.08)} strokeLinecap="round" />;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -sc : sc} ${sc})`}>
      <ellipse cx={0} cy={2} rx={D.torsoW * 0.62} ry={10} fill="#000" opacity={0.12} />
      {legL.el}{!oneLeg && legR.el}
      {shoe(legL.k.h, 0)}{!oneLeg && shoe(legR.k.h, 1)}
      {!legsOnly && (
      <g transform={`rotate(${pose.lean ?? 0} 0 ${hipY})`}>
        {armL.el}{hand(armL.k.h, 0)}
        <path d={torso} fill={L.top} stroke={ol} strokeWidth={ow} />
        {!ol && <path d={torso} fill="#fff" opacity={0.08} transform={`translate(${-tw * 0.12} 0) scale(0.7 1)`} />}
        {L.kind === 'block' && <rect x={-tw / 2} y={hipY - th * 0.28} width={tw} height={th * 0.12} fill={L.accent ?? shade(L.top, -0.2)} />}
        {L.kind === 'bean' && <path d={`M ${-16} ${tTop + 2} L 0 ${tTop + 24} L 16 ${tTop + 2}`} fill={L.skin} stroke={ol} strokeWidth={ow * 0.6} />}
        <g transform={`rotate(${pose.headTilt ?? 0} 0 ${isRound ? hipY - th * 0.5 : D.headY + hr * 0.8 + bob})`}>
          {!isRound && D.neck > 2 && <rect x={-hr * 0.22} y={hy + hr * 0.6} width={hr * 0.44} height={D.neck + hr * 0.4} fill={shade(L.skin, -0.12)} stroke={ol} strokeWidth={ow * 0.6} />}
          {!isRound && (L.kind === 'block'
            ? <path d={rr(hx - hr, hy - hr, hr * 2, hr * 2, hr * 0.45)} fill={L.skin} stroke={ol} strokeWidth={ow} />
            : <ellipse cx={hx} cy={hy} rx={hr} ry={hr * (L.kind === 'tall' ? 1.12 : 1)} fill={L.skin} stroke={ol} strokeWidth={ow} />)}
          {hair()}
          {(pose.brow ?? 0) !== 0 && [-1, 1].map((k) => <path key={k} d={`M ${faceX + k * eg - 9} ${faceY - er * 2.6 - (pose.brow ?? 0) * 6} l 18 ${k * -(pose.brow ?? 0) * 2}`} stroke={ink} strokeWidth={4} strokeLinecap="round" />)}
          {eyes}
          {!ol && <g opacity={0.35}>{[-1, 1].map((k) => <ellipse key={k} cx={faceX + k * eg * 1.35} cy={faceY + er * 1.6} rx={er * 1.2} ry={er * 0.7} fill="#ff6a6a" />)}</g>}
          {mouth}
        </g>
        {armR.el}{hand(armR.k.h, 1)}
      </g>
      )}
    </g>
  );
};

/** Cycle de marche (phase p en radians) → pieds, mains, bob. */
export const walkPose = (k: Kind, p: number, stride = 1): ToonPose => {
  const D = toonDims(k);
  const A = D.leg * 0.42 * stride, lift = D.leg * 0.22 * stride;
  const fp = (q: number): V2 => [-Math.cos(q) * A + 6, -Math.max(0, Math.sin(q)) * lift];
  const hp = (q: number, side: number): V2 => [side * (D.sh * 0.7) + Math.cos(q) * D.arm * 0.55, D.shY + D.arm * 0.9 - Math.abs(Math.sin(q)) * 4];
  return { footL: fp(p), footR: fp(p + Math.PI), handL: hp(p, -0.3), handR: hp(p + Math.PI, 0.3), bob: -Math.abs(Math.cos(p)) * D.leg * 0.06 + D.leg * 0.03, lean: 4 * stride, facing: 0.8 };
};

/** Cadre SVG plein écran 1280×720. */
export const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1280} height={720} viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0 }}>{children}</svg>
);
/** Point + angle à l'abscisse t (0..1) d'une polyligne. */
export const along = (pts: V2[], t: number): { p: V2; a: number } => {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const tot = seg.reduce((a, b) => a + b, 0); let d = Math.max(0, Math.min(1, t)) * tot;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) { const u = seg[i] ? Math.min(1, d / seg[i]) : 0; const A = pts[i], B = pts[i + 1]; return { p: [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u], a: Math.atan2(B[1] - A[1], B[0] - A[0]) }; }
    d -= seg[i];
  }
  return { p: pts[0], a: 0 };
};
export const polyLen = (pts: V2[]) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
/** Engrenage. */
export const gear = (r: number, teeth: number, depth = 0.18) => {
  const pts: V2[] = [];
  for (let i = 0; i < teeth * 4; i++) { const a = (i / (teeth * 4)) * TAU; const q = i % 4 < 2 ? r : r * (1 - depth); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  return poly(pts);
};
