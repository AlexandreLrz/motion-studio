// Famille « neon » : tubes lumineux, traînées, grilles, anneaux HUD — scène sombre, lueurs superposées.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Generator, StyleSpec } from '../types';
import { W, H, FRAMES, acc, rnd, mix, shade } from '../types';
import { ramp, EASE } from '../../kit';
import { TAU, ids, url, Blur, NeonGlow, Svg, Grain, bright, vivid, closedSmooth, openSmooth, ngon, type P } from './_c-utils';

type V = React.FC<{ s: StyleSpec; f: number }>;
const loopK = (s: StyleSpec) => Math.max(1, Math.round(s.energy));
const neon = (c: string) => vivid(bright(c, 0.42), 0.5);
/** Allumage façon néon : quelques clignotements puis stable. */
const flick = (f: number, start: number, seed: number) => {
  const x = f - start; if (x < 0) return 0; if (x > 18) return 1;
  return [1, 0, 0.6, 0, 0, 1, 0.3, 1, 1, 0, 1, 1, 0.7, 1, 1, 1, 0.8, 1, 1][(Math.floor(x) + seed) % 19];
};

/** Tube néon : lueur colorée (filtre) + âme claire. */
const Tube: React.FC<{ d: string; c: string; glow: string; w?: number; o?: number; dash?: string; off?: number; pl?: number }> = ({ d, c, glow, w = 6, o = 1, dash, off, pl }) => (
  <g opacity={o}>
    <path d={d} fill="none" stroke={c} strokeWidth={w * 1.6} strokeLinecap="round" strokeLinejoin="round" filter={url(glow)} strokeDasharray={dash} strokeDashoffset={off} pathLength={pl} />
    <path d={d} fill="none" stroke={mix(c, '#ffffff', 0.7)} strokeWidth={w * 0.45} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={off} pathLength={pl} />
  </g>
);

// 0 — Enseigne : une boucle de tube sur un mur sombre, une impulsion lumineuse la parcourt, reflet au sol.
const Sign: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const k = loopK(s);
  const c1 = neon(acc(s, 0)), c2 = neon(acc(s, 2));
  const cx = W / 2, cy = 330;
  const knot = closedSmooth(Array.from({ length: 40 }, (_, i): P => { const u = (i / 40) * TAU; return [cx + Math.sin(u) * 320, cy + Math.sin(u * 2) * 130 + Math.cos(u * 3) * 14]; }));
  const ring = closedSmooth(Array.from({ length: 24 }, (_, i): P => { const u = (i / 24) * TAU; return [cx + Math.cos(u) * 120, cy + Math.sin(u) * 150]; }));
  const fl1 = flick(f, 4, 3), fl2 = flick(f, 14, 7);
  const scene = (
    <>
      <Tube d={ring} c={c2} glow={id('g')} w={5} o={0.85 * fl2} />
      <Tube d={knot} c={c1} glow={id('g')} w={7} o={0.25 + 0.4 * fl1} />
      <Tube d={knot} c={c1} glow={id('g')} w={9} o={fl1} pl={1} dash="0.07 0.93" off={-t * k * 2} />
      <Tube d={knot} c={c1} glow={id('g')} w={9} o={fl1} pl={1} dash="0.04 0.96" off={-t * k * 2 - 0.5} />
      {[[-300, -40], [300, -40], [-300, 40], [300, 40]].map(([dx, dy], i) => <circle key={i} cx={cx + dx * 1.05} cy={cy + dy * 3.2} r={5} fill={shade(acc(s, 3), 0.2)} />)}
    </>
  );
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <NeonGlow id={id('g')} a={18} b={5} />
          <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={shade(s.bg, -0.4)} /><stop offset="0.736" stopColor={mix(s.bg, acc(s, 3), 0.5)} /><stop offset="0.736" stopColor={shade(s.bg, -0.3)} /><stop offset="1" stopColor={s.bg} /></linearGradient>
          <radialGradient id={id('spill')} cx="50%" cy="42%" r="45%"><stop offset="0" stopColor={c1} stopOpacity={0.22 * fl1} /><stop offset="1" stopColor={c1} stopOpacity="0" /></radialGradient>
          <linearGradient id={id('fd')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.45" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id={id('fm')}><rect x={0} y={530} width={W} height={190} fill={url(id('fd'))} /></mask>
          <Blur id={id('rb')} sd={5} />
        </defs>
        <rect width={W} height={H} fill={url(id('wall'))} />
        {Array.from({ length: 16 }, (_, i) => <rect key={i} x={i * 80} y={0} width={1} height={530} fill={s.fg} opacity={0.03} />)}
        <rect width={W} height={H} fill={url(id('spill'))} />
        {scene}
        <g mask={url(id('fm'))}><g transform={`translate(0 ${530 * 2}) scale(1 -1)`} filter={url(id('rb'))}>{scene}</g></g>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 1 — Tunnel : traînées de lumière rapides jaillissent du point de fuite, anneaux hexagonaux en zoom.
const Tunnel: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const e = s.energy;
  const cx = W / 2, cy = H / 2;
  const cols = [0, 1, 2, 3].map((i) => neon(acc(s, i)));
  const streaks = Array.from({ length: 46 }, (_, i) => {
    const ang = rnd(s, i) * TAU; const sp = 0.6 + rnd(s, i + 50);
    const p = (t * e * sp * 1.6 + rnd(s, i + 100)) % 1; const q = p * p;
    const r0 = 40 + q * 900, r1 = r0 + 30 + q * 380;
    return { x0: cx + Math.cos(ang) * r0, y0: cy + Math.sin(ang) * r0 * 0.62, x1: cx + Math.cos(ang) * r1, y1: cy + Math.sin(ang) * r1 * 0.62, w: 1 + q * 5, c: cols[i % 4], o: Math.min(1, p * 4) };
  });
  const rings = Array.from({ length: 6 }, (_, i) => { const p = (t * e * 0.8 + i / 6) % 1; return { r: 20 + Math.pow(p, 2.2) * 1000, o: Math.sin(p * Math.PI), rot: t * 60 + i * 10 }; });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, ${mix(s.bg, cols[0], 0.18)}, ${s.bg} 60%)` }}>
      <Svg>
        <defs><NeonGlow id={id('g')} a={10} b={3} /><Blur id={id('b')} sd={40} /></defs>
        <circle cx={cx} cy={cy} r={90} fill={cols[0]} opacity={0.5} filter={url(id('b'))} />
        <g filter={url(id('g'))}>
          {rings.map((r, i) => <path key={i} d={ngon(cx, cy, r.r, 6, (r.rot * Math.PI) / 180)} fill="none" stroke={i % 2 ? cols[3] : cols[0]} strokeWidth={2 + r.r / 200} opacity={r.o * 0.8} transform={`translate(0 ${cy * 0.38}) scale(1 0.62)`} />)}
          {streaks.map((k, i) => <line key={i} x1={k.x0} y1={k.y0} x2={k.x1} y2={k.y1} stroke={k.c} strokeWidth={k.w} strokeLinecap="round" opacity={k.o} />)}
        </g>
        {streaks.map((k, i) => <line key={i} x1={k.x0} y1={k.y0} x2={k.x1} y2={k.y1} stroke="#fff" strokeWidth={k.w * 0.3} strokeLinecap="round" opacity={k.o * 0.8} />)}
        <circle cx={cx} cy={cy} r={6} fill="#fff" />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} />
    </AbsoluteFill>
  );
};

// 2 — Cadran : anneaux d'arcs lumineux qui tournent à des vitesses différentes dans une brume bleutée.
const Dial: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const k = loopK(s);
  const cx = W / 2, cy = H / 2;
  const c1 = neon(acc(s, 0)), c2 = neon(acc(s, 2)), c3 = neon(acc(s, 3));
  const arc = (r: number, a0: number, a1: number) => { const p = (a: number) => `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; return `M${p(a0)}A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`; };
  const rings = [
    { r: 80, segs: 1, len: 0.7, sp: 1, c: c1, w: 6 },
    { r: 130, segs: 3, len: 0.22, sp: -0.6, c: c2, w: 4 },
    { r: 185, segs: 2, len: 0.36, sp: 0.4, c: c1, w: 8 },
    { r: 240, segs: 6, len: 0.1, sp: -0.25, c: c3, w: 3 },
    { r: 290, segs: 1, len: 0.55, sp: 0.15, c: c2, w: 5 },
  ];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, ${shade(s.bg, 0.12)}, ${shade(s.bg, -0.55)} 75%)` }}>
      <Svg>
        <defs><NeonGlow id={id('g')} a={14} b={4} /><Blur id={id('b')} sd={60} /></defs>
        <circle cx={cx} cy={cy} r={230} fill={c1} opacity={0.12} filter={url(id('b'))} />
        {Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * TAU + t * 0.4; const L = i % 6 ? 8 : 18; return <line key={i} x1={cx + Math.cos(a) * 320} y1={cy + Math.sin(a) * 320} x2={cx + Math.cos(a) * (320 + L)} y2={cy + Math.sin(a) * (320 + L)} stroke={s.fg} strokeOpacity={0.25} strokeWidth={1.5} />; })}
        {rings.map((r, ri) => {
          const reveal = ramp(f, ri * 6, 30 + ri * 6, EASE.out);
          const base = t * TAU * k * r.sp + ri;
          return (
            <g key={ri}>
              <circle cx={cx} cy={cy} r={r.r} fill="none" stroke={r.c} strokeOpacity={0.12} strokeWidth={1} />
              {Array.from({ length: r.segs }, (_, j) => { const a0 = base + (j / r.segs) * TAU; return <Tube key={j} d={arc(r.r, a0, a0 + r.len * TAU * reveal / Math.max(1, r.segs / 2))} c={r.c} glow={id('g')} w={r.w} />; })}
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={14 + Math.sin(t * TAU * k * 2) * 4} fill={c1} filter={url(id('g'))} />
        <circle cx={cx} cy={cy} r={6} fill="#fff" />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 3 — Portail : un triangle lumineux tourne au-dessus d'une grille en perspective qui défile.
const Portal: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const e = s.energy;
  const c1 = neon(acc(s, 0)), c2 = neon(acc(s, 3)), c3 = neon(acc(s, 2));
  const hz = 400, cx = W / 2;
  const scroll = (t * e * 3) % 1;
  const rows = Array.from({ length: 14 }, (_, i) => { const z = (i + 1 - scroll); const y = hz + 320 / z * 0.9; return y; }).filter((y) => y < H + 10);
  const cols = Array.from({ length: 25 }, (_, i) => i - 12);
  const spin = Math.cos(t * TAU * Math.max(1, Math.round(e))) ;
  const tri = (sc: number) => { const r = 150 * sc; return [0, 1, 2].map((i) => { const a = -Math.PI / 2 + (i / 3) * TAU; return [cx + Math.cos(a) * r * spin, 230 + Math.sin(a) * r] as P; }); };
  const triD = (sc: number) => tri(sc).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('') + 'Z';
  const on = flick(f, 6, 2);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${shade(s.bg, -0.3)} 0%, ${mix(s.bg, acc(s, 3), 0.35)} 55%, ${s.bg} 56%, ${shade(s.bg, -0.4)} 100%)` }}>
      <Svg>
        <defs><NeonGlow id={id('g')} a={14} b={4} /><Blur id={id('b')} sd={50} /><Blur id={id('rb')} sd={6} />
          <linearGradient id={id('fd')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.25" stopColor="#fff" stopOpacity="1" /></linearGradient>
          <mask id={id('gm')}><rect x={0} y={hz} width={W} height={H - hz} fill={url(id('fd'))} /></mask>
        </defs>
        <ellipse cx={cx} cy={hz} rx={600} ry={70} fill={c2} opacity={0.35} filter={url(id('b'))} />
        <g mask={url(id('gm'))} filter={url(id('g'))}>
          {rows.map((y, i) => <line key={i} x1={0} x2={W} y1={y} y2={y} stroke={c2} strokeWidth={1.5 + (y - hz) / 140} />)}
          {cols.map((c) => <line key={c} x1={cx + c * 14} y1={hz} x2={cx + c * 190} y2={H + 40} stroke={c2} strokeWidth={1.6} />)}
        </g>
        <line x1={0} x2={W} y1={hz} y2={hz} stroke={c1} strokeWidth={2} filter={url(id('g'))} />
        <g opacity={0.35} filter={url(id('rb'))} transform={`translate(0 ${hz * 2 - 30}) scale(1 -1)`}>
          <Tube d={triD(1)} c={c1} glow={id('g')} w={8} o={on} />
        </g>
        <Tube d={triD(1.35)} c={c3} glow={id('g')} w={3} o={0.6 * on} dash="10 14" off={-f * 2 * e} />
        <Tube d={triD(1)} c={c1} glow={id('g')} w={9} o={on} />
        {Array.from({ length: 30 }, (_, i) => { const p = (t * e + rnd(s, i)) % 1; return <circle key={i} cx={cx + (rnd(s, i + 9) - 0.5) * 700} cy={hz - p * 360} r={1 + rnd(s, i + 3) * 2} fill={c1} opacity={(1 - p) * 0.8} />; })}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 4 — Oscilloscope : plusieurs ondes lumineuses se croisent et se déphasent dans un cadre de tube.
const Scope: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const k = loopK(s);
  const cols = [neon(acc(s, 1)), neon(acc(s, 2)), neon(acc(s, 0))];
  const fx0 = 140, fx1 = W - 140, fy0 = 120, fy1 = H - 120;
  const waves = [0, 1, 2, 3, 4].map((w) => {
    const pts: P[] = Array.from({ length: 70 }, (_, i) => {
      const u = i / 69; const env = Math.sin(u * Math.PI);
      return [fx0 + 40 + u * (fx1 - fx0 - 80), H / 2 + env * (90 + w * 18) * Math.sin(u * TAU * (1.5 + w * 0.5) + t * TAU * k * (w % 2 ? 1 : -1) + w) * Math.cos(t * TAU + w * 0.8)];
    });
    return { d: openSmooth(pts), c: cols[w % 3], w: w === 0 ? 5 : 2.5 };
  });
  const draw = ramp(f, 0, 26, EASE.inOut);
  const frame = `M${fx0 + 30},${fy0}H${fx1 - 30}Q${fx1},${fy0} ${fx1},${fy0 + 30}V${fy1 - 30}Q${fx1},${fy1} ${fx1 - 30},${fy1}H${fx0 + 30}Q${fx0},${fy1} ${fx0},${fy1 - 30}V${fy0 + 30}Q${fx0},${fy0} ${fx0 + 30},${fy0}Z`;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, ${mix(s.bg, acc(s, 0), 0.25)}, ${s.bg} 70%)` }}>
      <Svg>
        <defs><NeonGlow id={id('g')} a={12} b={3} /></defs>
        {Array.from({ length: 11 }, (_, i) => <line key={i} x1={fx0 + (i / 10) * (fx1 - fx0)} x2={fx0 + (i / 10) * (fx1 - fx0)} y1={fy0} y2={fy1} stroke={s.fg} strokeOpacity={0.05} />)}
        {Array.from({ length: 7 }, (_, i) => <line key={i} y1={fy0 + (i / 6) * (fy1 - fy0)} y2={fy0 + (i / 6) * (fy1 - fy0)} x1={fx0} x2={fx1} stroke={s.fg} strokeOpacity={0.05} />)}
        <Tube d={frame} c={cols[2]} glow={id('g')} w={5} pl={1} dash={`${draw} 1`} />
        {waves.map((w, i) => <Tube key={i} d={w.d} c={w.c} glow={id('g')} w={w.w} o={i === 0 ? 1 : 0.7} pl={1} dash={`${ramp(f, 3 + i * 3, 30 + i * 4, EASE.inOut)} 1`} />)}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 5 — Primitives : cercle, triangle, carré en tubes flottent et pivotent au-dessus d'un sol miroir.
const Prims: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const k = loopK(s);
  const cols = [neon(acc(s, 0)), neon(acc(s, 1)), neon(acc(s, 2))];
  const floor = 520;
  const items = [0, 1, 2].map((i) => {
    const x = W / 2 + (i - 1) * 340, y = 300 + Math.sin(t * TAU * k + i * 2) * 26;
    const sx = 0.72 + 0.28 * Math.cos(t * TAU * (i % 2 ? -1 : 1) + i * 2);
    const r = 128;
    const d = i === 0 ? closedSmooth(Array.from({ length: 16 }, (_, j): P => [x + Math.cos((j / 16) * TAU) * r * sx, y + Math.sin((j / 16) * TAU) * r]))
      : i === 1 ? Array.from({ length: 3 }, (_, j) => { const a = -Math.PI / 2 + (j / 3) * TAU; return `${j ? 'L' : 'M'}${(x + Math.cos(a) * r * 1.15 * sx).toFixed(1)},${(y + 18 + Math.sin(a) * r * 1.15).toFixed(1)}`; }).join('') + 'Z'
        : Array.from({ length: 4 }, (_, j) => { const a = Math.PI / 4 + (j / 4) * TAU + t * TAU * 0.25; return `${j ? 'L' : 'M'}${(x + Math.cos(a) * r * 1.1 * sx).toFixed(1)},${(y + Math.sin(a) * r * 1.1).toFixed(1)}`; }).join('') + 'Z';
    return { d, c: cols[i], o: flick(f, 2 + i * 4, i * 5) * (i === 2 && f > 90 && f < 100 && f % 3 === 0 ? 0.3 : 1) };
  });
  const scene = <>{items.map((it, i) => <Tube key={i} d={it.d} c={it.c} glow={id('g')} w={7} o={it.o} />)}</>;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <NeonGlow id={id('g')} a={16} b={4} /><Blur id={id('b')} sd={70} /><Blur id={id('rb')} sd={4} />
          <linearGradient id={id('fd')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.5" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id={id('fm')}><rect x={0} y={floor} width={W} height={H - floor} fill={url(id('fd'))} /></mask>
          <linearGradient id={id('fl')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mix(s.bg, cols[0], 0.12)} /><stop offset="1" stopColor={s.bg} /></linearGradient>
        </defs>
        {items.map((it, i) => <circle key={i} cx={W / 2 + (i - 1) * 340} cy={300} r={190} fill={it.c} opacity={0.12 * it.o} filter={url(id('b'))} />)}
        <rect x={0} y={floor} width={W} height={H - floor} fill={url(id('fl'))} />
        <line x1={0} x2={W} y1={floor} y2={floor} stroke={cols[0]} strokeOpacity={0.3} />
        {[0, 1].map((j) => <Tube key={j} d={`M60,${150 + j * 330}H${W - 60}`} c={cols[j]} glow={id('g')} w={2.5} o={0.55} pl={1} dash="0.18 0.82" off={-(t * k * (j ? -1 : 1) + j * 0.4)} />)}
        {scene}
        <g mask={url(id('fm'))}><g transform={`translate(0 ${floor * 2}) scale(1 -1)`} filter={url(id('rb'))}>{scene}</g></g>
        {Array.from({ length: 8 }, (_, i) => <line key={i} x1={0} x2={W} y1={floor + 14 + i * 20 + Math.sin(f * 0.1 + i) * 3} y2={floor + 14 + i * 20 + Math.sin(f * 0.1 + i) * 3} stroke={s.bg} strokeWidth={3} opacity={0.6} />)}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} />
    </AbsoluteFill>
  );
};

const VARIANTS: V[] = [Sign, Tunnel, Dial, Portal, Scope, Prims];
export const Gen: Generator = ({ s, f }) => { const C = VARIANTS[((s.variant % 6) + 6) % 6]; return <C s={s} f={f} />; };
