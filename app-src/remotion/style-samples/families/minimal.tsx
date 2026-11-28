// Famille « minimal » : noir pur, blanc chaud, traits fins lumineux, un seul sujet, beaucoup de vide.
// Un point s'allume → trace une ligne → la ligne s'enroule en cercle (un point en orbite) → le cercle devient carré → retour au point.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { EASE, lerp, morphPath, ramp } from '../../kit';
import { H, W, type Generator } from '../types';

const CX = W / 2, CY = H / 2, R = 150;
const N = 160;
const pts = (fn: (t: number) => [number, number]) => `M ${Array.from({ length: N }, (_, i) => fn(i / N).map((v) => v.toFixed(2)).join(' ')).join(' L ')} Z`;
// Ligne horizontale « fermée » (aller-retour) pour pouvoir se transformer en contour.
const LINE = pts((t) => { const u = t < 0.5 ? t * 2 : 2 - t * 2; return [CX - R * 1.6 + u * R * 3.2, CY + (t < 0.5 ? -0.5 : 0.5)]; });
const CIRCLE = pts((t) => { const a = -Math.PI + t * Math.PI * 2; return [CX + Math.cos(a) * R, CY + Math.sin(a) * R]; });
const SQUARE = pts((t) => {
  const s = R * 0.92, p = (t * 4) % 1, side = Math.floor(t * 4);
  const c = [[-s, -s], [s, -s], [s, s], [-s, s]] as const;
  const a = c[side % 4], b = c[(side + 1) % 4];
  return [CX + lerp(a[0], b[0], p), CY + lerp(a[1], b[1], p)];
});
const DOT = pts((t) => { const a = t * Math.PI * 2; return [CX + Math.cos(a) * 1.5, CY + Math.sin(a) * 1.5]; });

export const Gen: Generator = ({ s, f: f0 }) => {
  const f = ((f0 % 150) + 150) % 150; // boucle continue
  const ink = '#f4f3ef', mid = '#6e6e6e', faint = '#2a2a2a';
  const e = Math.max(0.7, Math.min(1.2, s.energy));
  const k = (x: number) => x / e; // calme : les durées s'allongent si l'énergie est faible
  const draw = ramp(f, 6, 6 + k(24), EASE.inOut); // la ligne se trace
  const toCircle = ramp(f, 34, 34 + k(26), EASE.inOut);
  const toSquare = ramp(f, 86, 86 + k(18), EASE.inOut);
  const back = ramp(f, 118, 146, EASE.inOut);
  let d: string;
  if (f < 34) d = LINE;
  else if (f < 86) d = morphPath(LINE, CIRCLE, toCircle);
  else if (f < 118) d = morphPath(CIRCLE, SQUARE, toSquare);
  else d = morphPath(SQUARE, DOT, back);
  const rot = f < 86 ? 0 : 90 * ramp(f, 86, 118, EASE.inOut);
  const lineVisible = f < 34 ? draw : 1;
  const dotGlow = 1 - ramp(f, 10, 30) + ramp(f, 132, 148);
  const orbit = ramp(f, 54, 64) * (1 - ramp(f, 84, 92));
  const oa = -Math.PI / 2 + ((f - 54) / 30) * Math.PI * 2 * e;
  const guides = 0.6 * ramp(f, 0, 20) * (1 - ramp(f, 130, 150));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
        <defs>
          <filter id={`glow-${s.id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <clipPath id={`reveal-${s.id}`}><rect x={CX - R * 1.6 - 4} y={0} width={(R * 3.2 + 8) * lineVisible} height={H} /></clipPath>
          <filter id={`grain-${s.id}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 7} /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.04 0" /></filter>
        </defs>
        {/* repères discrets */}
        <g stroke={faint} strokeWidth={1} opacity={guides}>
          <line x1={CX} y1={CY - 260} x2={CX} y2={CY + 260} />
          <line x1={CX - 420} y1={CY} x2={CX + 420} y2={CY} />
          <circle cx={CX} cy={CY} r={R * 1.6} fill="none" strokeDasharray="2 8" />
        </g>
        <text x={CX - 420} y={CY + 236} fill={mid} fontSize={12} letterSpacing={4} fontFamily="Inter, sans-serif" opacity={guides}>0{Math.min(4, 1 + Math.floor(f / 38))} / 04</text>
        {/* le sujet */}
        <g filter={`url(#glow-${s.id})`} transform={`rotate(${rot} ${CX} ${CY})`}>
          <g clipPath={f < 34 ? `url(#reveal-${s.id})` : undefined}>
            <path d={d} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
          </g>
        </g>
        <circle cx={CX} cy={CY} r={5} fill={ink} opacity={Math.min(1, dotGlow)} filter={`url(#glow-${s.id})`} />
        {orbit > 0 && <circle cx={CX + Math.cos(oa) * R} cy={CY + Math.sin(oa) * R} r={5} fill={ink} opacity={orbit} filter={`url(#glow-${s.id})`} />}
        <rect x={0} y={0} width={W} height={H} filter={`url(#grain-${s.id})`} opacity={1} />
      </svg>
    </AbsoluteFill>
  );
};
