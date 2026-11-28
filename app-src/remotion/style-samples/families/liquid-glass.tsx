// Famille « liquid-glass » : métaballes brillantes, verre réfractant, gouttes.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Generator, StyleSpec } from '../types';
import { W, H, FRAMES, acc, rnd, mix, shade } from '../types';
import { ramp, EASE } from '../../kit';
import { TAU, ids, url, rgba, blob, GlossGoo, Goo, Blur, Svg, Grain, bright } from './_c-utils';

type V = React.FC<{ s: StyleSpec; f: number }>;
const loopK = (s: StyleSpec) => Math.max(1, Math.round(s.energy));

// 0 — Mercure : bassin central et gouttes en orbite qui s'en détachent et y replongent.
const Mercury: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const cx = W / 2, cy = 360;
  const intro = ramp(f, 0, 30, EASE.out);
  const drops = Array.from({ length: 7 }, (_, i) => {
    const ph = a + (i / 7) * TAU;
    const reach = 90 + (130 + rnd(s, i) * 110) * (0.5 + 0.5 * Math.sin(ph * 1 + i * 1.3)) * intro;
    const ang = (i / 7) * TAU + a * 0.35 * (i % 2 ? 1 : -1);
    return { x: cx + Math.cos(ang) * reach * 1.5, y: cy + Math.sin(ang) * reach * 0.75, r: 34 + rnd(s, i + 10) * 34 };
  });
  const metal = (
    <>
      <path d={blob(cx, cy, 165 * (0.6 + 0.4 * intro), a, 0.1, 10, s.seed)} fill={url(id('m'))} />
      {drops.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={url(id('m'))} />)}
      {drops.map((d, i) => <circle key={`b${i}`} cx={(d.x + cx) / 2} cy={(d.y + cy) / 2} r={d.r * 0.75 * (1 - Math.min(1, Math.hypot(d.x - cx, d.y - cy) / 380))} fill={url(id('m'))} />)}
    </>
  );
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <radialGradient id={id('bg')} cx="50%" cy="45%" r="70%"><stop offset="0" stopColor={mix(s.bg, acc(s, 2), 0.7)} /><stop offset="1" stopColor={s.bg} /></radialGradient>
          <linearGradient id={id('m')} gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="580"><stop offset="0" stopColor={shade(acc(s, 3), 0.6)} /><stop offset="0.42" stopColor={acc(s, 1)} /><stop offset="0.55" stopColor={shade(acc(s, 2), -0.3)} /><stop offset="1" stopColor={acc(s, 1)} /></linearGradient>
          <linearGradient id={id('fade')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id={id('fm')}><rect x="0" y="600" width={W} height="120" fill={url(id('fade'))} /></mask>
          <GlossGoo id={id('g')} blur={14} light={[cx - 260 + Math.sin(a) * 120, 120]} lightZ={320} spec={1.4} rim={0.35} exp={22} />
          <Blur id={id('bl')} sd={30} />
        </defs>
        <rect width={W} height={H} fill={url(id('bg'))} />
        <ellipse cx={cx} cy={600} rx={460} ry={26} fill="#000" opacity={0.6} filter={url(id('bl'))} />
        <line x1={0} y1={600} x2={W} y2={600} stroke={rgba(s.fg, 0.08)} />
        <g mask={url(id('fm'))}><g transform={`translate(0 1200) scale(1 -1)`} filter={url(id('g'))}>{metal}</g></g>
        <g filter={url(id('g'))}>{metal}</g>
        {Array.from({ length: 24 }, (_, i) => {
          const y = (rnd(s, i + 40) * H - f * (0.4 + rnd(s, i) * 0.8) * s.energy + H * 2) % H;
          return <circle key={i} cx={rnd(s, i + 70) * W} cy={y} r={1 + rnd(s, i + 90) * 1.6} fill={s.fg} opacity={0.15 + 0.25 * rnd(s, i + 5)} />;
        })}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} />
    </AbsoluteFill>
  );
};

// 1 — Lentille : une goutte de verre dérive sur un champ de fines rayures et les réfracte.
const Lens: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const lines = (ang: number, gap: number, w: number, col: string, off: number) => (
    <g transform={`rotate(${ang} ${W / 2} ${H / 2})`}>
      {Array.from({ length: Math.ceil(2200 / gap) }, (_, i) => <rect key={i} x={-460 + i * gap + (off % gap)} y={-500} width={w} height={1720} fill={col} />)}
    </g>
  );
  const bx = W / 2 + Math.cos(a) * 160, by = H / 2 + Math.sin(a * 2) * 40;
  const blobs = [
    { x: bx, y: by, r: 170 },
    { x: bx + Math.cos(a + 1) * 210, y: by + Math.sin(a + 1) * 110, r: 70 },
    { x: bx + Math.cos(-a * 1 + 3) * 250, y: by + Math.sin(-a + 3) * 150, r: 46 },
    { x: bx + Math.cos(a + 4.4) * 150, y: by + Math.sin(a + 4.4) * 170, r: 34 },
  ];
  const shapes = blobs.map((b, i) => <path key={i} d={blob(b.x, b.y, b.r, a * (i % 2 ? -1 : 1), 0.08, 9, i)} fill="#fff" />);
  const drift = f * 0.6 * s.energy;
  const field = (k: number) => (
    <>
      <rect x={-200} y={-200} width={W + 400} height={H + 400} fill={k ? mix(s.bg, acc(s, 1), 0.35) : s.bg} />
      {lines(-28, 26, k ? 7 : 3, k ? acc(s, 0) : mix(s.bg, acc(s, 1), 0.8), drift)}
      {lines(-28, 26, 2, k ? shade(acc(s, 0), -0.25) : mix(s.bg, acc(s, 3), 0.35), drift + 13)}
      <circle cx={W * 0.78} cy={H * 0.3} r={k ? 120 : 90} fill={k ? acc(s, 0) : mix(s.bg, acc(s, 0), 0.6)} opacity={0.9} />
      <circle cx={W * 0.2} cy={H * 0.72} r={k ? 90 : 64} fill={k ? shade(acc(s, 1), -0.1) : mix(s.bg, acc(s, 1), 0.7)} />
    </>
  );
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <Goo id={id('goo')} blur={18} />
          <GlossGoo id={id('gg')} blur={18} fill={0.08} light={[bx - 180, by - 260]} lightZ={180} spec={1.2} rim={0.9} exp={18} />
          <mask id={id('mk')}><g filter={url(id('goo'))}>{shapes}</g></mask>
          <Blur id={id('sh')} sd={26} />
        </defs>
        {field(0)}
        <g transform="translate(26 40)" opacity={0.22} filter={url(id('sh'))}><g filter={url(id('goo'))}>{blobs.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={shade(acc(s, 0), -0.4)} />)}</g></g>
        <g mask={url(id('mk'))}>
          <g transform={`translate(${bx} ${by}) scale(1.35) rotate(18) translate(${-bx} ${-by})`}>{field(1)}</g>
        </g>
        <g filter={url(id('gg'))}>{shapes}</g>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.05} blend="multiply" />
    </AbsoluteFill>
  );
};

// 2 — Miel : une nappe en haut laisse s'étirer des gouttes qui tombent dans un bassin.
const Honey: V = ({ s, f }) => {
  const id = ids(s); const k = loopK(s); const t = f / FRAMES;
  const cols = 10;
  const parts: React.ReactNode[] = [];
  for (let i = 0; i < cols; i++) {
    const x = 90 + i * ((W - 180) / (cols - 1)) + (rnd(s, i) - 0.5) * 40;
    const p = (t * k + rnd(s, i + 20)) % 1;
    const r = 22 + rnd(s, i + 30) * 16;
    if (p < 0.7) {
      const g = EASE.inOut(p / 0.7); const hy = 80 + g * 170;
      for (let j = 0; j <= 6; j++) { const u = j / 6; parts.push(<circle key={`${i}-${j}`} cx={x} cy={lerpN(70, hy, u)} r={lerpN(r * 0.8, r * (0.55 + 0.45 * g), u) * (u < 0.9 ? 0.55 + 0.45 * (1 - g) : 1)} />); }
    } else {
      const q = (p - 0.7) / 0.3; const hy = 250 + q * q * 470;
      parts.push(<ellipse key={`${i}-d`} cx={x} cy={hy} rx={r * (1 - q * 0.15)} ry={r * (1 + q * 0.4)} />);
      const back = 1 - EASE.out(Math.min(1, q * 2));
      for (let j = 0; j < 4; j++) parts.push(<circle key={`${i}-n${j}`} cx={x} cy={70 + j * 30 * back} r={r * 0.6 * back + 6} />);
      if (q > 0.85) parts.push(<circle key={`${i}-sp`} cx={x} cy={640 - (q - 0.85) * 300} r={r * 0.8} />);
    }
  }
  const waves = Array.from({ length: 22 }, (_, i) => { const x = i * 62; return <circle key={i} cx={x} cy={660 + Math.sin(i * 0.9 + t * TAU * k) * 10} r={46} />; });
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <linearGradient id={id('hon')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={H}><stop offset="0" stopColor={bright(acc(s, 1), 0.6)} /><stop offset="0.5" stopColor={acc(s, 1)} /><stop offset="1" stopColor={acc(s, 0)} /></linearGradient>
          <radialGradient id={id('bg')} cx="50%" cy="30%" r="80%"><stop offset="0" stopColor={mix(s.bg, acc(s, 0), 0.35)} /><stop offset="1" stopColor={shade(s.bg, -0.4)} /></radialGradient>
          <GlossGoo id={id('g')} blur={13} light={[W * 0.25 + Math.sin(t * TAU) * 200, -40]} lightZ={300} spec={1.5} rim={0.4} exp={20} />
          <Blur id={id('bl')} sd={40} />
        </defs>
        <rect width={W} height={H} fill={url(id('bg'))} />
        <rect x={0} y={560} width={W} height={160} fill={acc(s, 0)} opacity={0.25} filter={url(id('bl'))} />
        <g filter={url(id('g'))} fill={url(id('hon'))}>
          <rect x={-40} y={-40} width={W + 80} height={110} />
          {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={i * 100 + 40} cy={70 + Math.sin(i * 1.7 + t * TAU) * 6} r={26} />)}
          {parts}
          {waves}
          <rect x={-40} y={672} width={W + 80} height={100} />
        </g>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.06} />
    </AbsoluteFill>
  );
};
const lerpN = (a: number, b: number, u: number) => a + (b - a) * u;

// 3 — Bulles-loupes : une grille de bulles de verre grossit un fond coloré mouvant.
const Bubbles: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const orbs = [
    { x: W / 2 + Math.cos(a) * 330, y: H / 2 + Math.sin(a * 2) * 160, r: 260, c: acc(s, 0) },
    { x: W / 2 + Math.cos(a + 2.4) * 280, y: H / 2 + Math.sin(a + 1) * 200, r: 220, c: acc(s, 1) },
    { x: W / 2 + Math.cos(-a + 4) * 360, y: H / 2 + Math.sin(-a * 2 + 4) * 120, r: 200, c: shade(acc(s, 0), 0.35) },
  ];
  const bg = (sc: number) => (
    <>
      <rect x={-300} y={-300} width={W + 600} height={H + 600} fill={s.bg} />
      {orbs.map((o, i) => <circle key={i} cx={o.x} cy={o.y} r={o.r * sc} fill={url(id(`o${i}`))} />)}
    </>
  );
  const nx = 6, ny = 3, gap = 190;
  const cells: { x: number; y: number; r: number; i: number }[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const idx = j * nx + i; const w = Math.sin(a - i * 0.6 - j * 0.9);
    const pop = ramp(f, 4 + idx * 2, 26 + idx * 2, EASE.back);
    cells.push({ x: W / 2 + (i - (nx - 1) / 2) * gap, y: H / 2 + (j - (ny - 1) / 2) * gap + w * 10, r: (62 + w * 12) * pop, i: idx });
  }
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          {orbs.map((o, i) => <radialGradient key={i} id={id(`o${i}`)}><stop offset="0" stopColor={shade(o.c, 0.15)} stopOpacity="1" /><stop offset="0.55" stopColor={o.c} stopOpacity="0.9" /><stop offset="0.8" stopColor={o.c} stopOpacity="0.3" /><stop offset="1" stopColor={o.c} stopOpacity="0" /></radialGradient>)}
          <radialGradient id={id('hl')} cx="35%" cy="28%" r="60%"><stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="0.25" stopColor="#fff" stopOpacity="0.2" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <radialGradient id={id('edge')} r="50%"><stop offset="0.72" stopColor={s.fg} stopOpacity="0" /><stop offset="1" stopColor={s.fg} stopOpacity="0.28" /></radialGradient>
          {cells.map((c) => <clipPath key={c.i} id={id(`c${c.i}`)}><path d={blob(c.x, c.y, Math.max(1, c.r), a + c.i, 0.06, 8, c.i)} /></clipPath>)}
        </defs>
        {bg(1)}
        {cells.map((c) => c.r > 1 && (
          <g key={c.i}>
            <ellipse cx={c.x + 10} cy={c.y + c.r + 16} rx={c.r * 0.8} ry={8} fill={s.fg} opacity={0.06} />
            <g clipPath={url(id(`c${c.i}`))}>
              <g transform={`translate(${c.x} ${c.y}) scale(-1.6 1.6) translate(${-c.x} ${-c.y})`}>{bg(1)}</g>
              <circle cx={c.x} cy={c.y} r={c.r * 1.1} fill={url(id('edge'))} />
              <circle cx={c.x} cy={c.y} r={c.r} fill={url(id('hl'))} />
            </g>
            <path d={blob(c.x, c.y, c.r, a + c.i, 0.06, 8, c.i)} fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.5} />
            <ellipse cx={c.x - c.r * 0.35} cy={c.y - c.r * 0.5} rx={c.r * 0.22} ry={c.r * 0.09} transform={`rotate(-30 ${c.x - c.r * 0.35} ${c.y - c.r * 0.5})`} fill="#fff" opacity={0.9} />
          </g>
        ))}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.05} blend="multiply" />
    </AbsoluteFill>
  );
};

// 4 — Couronne : une goutte centrale projette un anneau de gouttelettes qui reviennent s'y fondre.
const Crown: V = ({ s, f }) => {
  const id = ids(s); const k = loopK(s); const a = (f / FRAMES) * TAU * k;
  const cx = W / 2, cy = H / 2; const n = 12;
  const pulse = Math.pow(0.5 + 0.5 * Math.sin((f / FRAMES) * TAU + 0.4), 0.6);
  const drops = Array.from({ length: n }, (_, i) => {
    const ang = (i / n) * TAU + a * 0.25;
    const rr = 90 + pulse * (170 + 60 * Math.sin(i * 2.1 + s.seed));
    return { x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr * 0.92, r: 24 + 22 * rnd(s, i) * (1 - pulse * 0.3) };
  });
  const ripples = Array.from({ length: 4 }, (_, i) => ((f / FRAMES) * k * 2 + i / 4) % 1);
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <radialGradient id={id('bg')} cx="50%" cy="50%" r="70%"><stop offset="0" stopColor={mix(s.bg, acc(s, 3), 0.6)} /><stop offset="1" stopColor={s.bg} /></radialGradient>
          <linearGradient id={id('w')} gradientUnits="userSpaceOnUse" x1={cx - 300} y1={cy - 300} x2={cx + 300} y2={cy + 300}><stop offset="0" stopColor={acc(s, 2)} /><stop offset="0.5" stopColor={acc(s, 0)} /><stop offset="1" stopColor={acc(s, 1)} /></linearGradient>
          <GlossGoo id={id('g')} blur={15} fill={0.92} light={[cx - 200, cy - 260]} lightZ={220} spec={1.3} rim={0.6} exp={24} />
          <Blur id={id('bl')} sd={36} />
        </defs>
        <rect width={W} height={H} fill={url(id('bg'))} />
        {ripples.map((p, i) => <ellipse key={i} cx={cx} cy={cy} rx={140 + p * 520} ry={(140 + p * 520) * 0.92} fill="none" stroke={acc(s, 1)} strokeWidth={2} opacity={(1 - p) * 0.4} />)}
        <circle cx={cx} cy={cy + 30} r={200 + pulse * 80} fill={acc(s, 0)} opacity={0.18} filter={url(id('bl'))} />
        <g filter={url(id('g'))} fill={url(id('w'))}>
          <path d={blob(cx, cy, 120 - pulse * 30, a * 2, 0.08 + pulse * 0.1, 12, s.seed)} />
          {drops.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} />)}
          {drops.map((d, i) => <circle key={`m${i}`} cx={lerpN(cx, d.x, 0.55)} cy={lerpN(cy, d.y, 0.55)} r={d.r * 0.6 * (1 - pulse)} />)}
        </g>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.04} blend="multiply" />
    </AbsoluteFill>
  );
};

// 5 — Capsule : une colonne de verre où des bulles colorées montent et fusionnent, flanquée de perles flottantes.
const Capsule: V = ({ s, f }) => {
  const id = ids(s); const k = loopK(s); const t = f / FRAMES;
  const cx = W / 2, top = 90, bot = 630, cw = 250;
  const blobs = Array.from({ length: 9 }, (_, i) => {
    const p = (t * k * (0.6 + 0.4 * rnd(s, i)) + rnd(s, i + 9)) % 1;
    const y = bot - 40 - p * (bot - top - 80);
    return { x: cx + Math.sin(p * TAU + i) * 50, y, r: 30 + rnd(s, i + 3) * 34 * (0.6 + 0.4 * Math.sin(p * Math.PI)), c: i % 3 === 0 ? acc(s, 1) : acc(s, 0) };
  });
  const pearls = Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const p = (t * k * 0.5 + rnd(s, i + 50)) % 1;
    return { x: cx + side * (260 + rnd(s, i + 60) * 300) + Math.sin(p * TAU * 2 + i) * 20, y: H + 60 - p * (H + 120), r: 10 + rnd(s, i + 70) * 26 };
  });
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(s.bg, 0.3)} /><stop offset="1" stopColor={mix(s.bg, acc(s, 2), 0.5)} /></linearGradient>
          <clipPath id={id('cap')}><rect x={cx - cw / 2} y={top} width={cw} height={bot - top} rx={cw / 2} /></clipPath>
          <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.18" stopColor="#fff" stopOpacity="0.05" /><stop offset="0.75" stopColor="#fff" stopOpacity="0" /><stop offset="0.9" stopColor="#fff" stopOpacity="0.35" /><stop offset="1" stopColor="#fff" stopOpacity="0.1" /></linearGradient>
          <linearGradient id={id('liq')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mix(acc(s, 3), s.bg, 0.4)} /><stop offset="1" stopColor={acc(s, 4)} /></linearGradient>
          <GlossGoo id={id('g')} blur={14} light={[cx - 160, top - 40]} lightZ={260} spec={1.2} rim={0.45} />
          <radialGradient id={id('pl')} cx="35%" cy="30%"><stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="0.3" stopColor="#fff" stopOpacity="0.25" /><stop offset="1" stopColor={acc(s, 0)} stopOpacity="0.35" /></radialGradient>
          <Blur id={id('bl')} sd={22} />
        </defs>
        <rect width={W} height={H} fill={url(id('bg'))} />
        <ellipse cx={cx + 30} cy={bot + 22} rx={170} ry={16} fill={acc(s, 4)} opacity={0.35} filter={url(id('bl'))} />
        <g clipPath={url(id('cap'))}>
          <rect x={cx - cw / 2} y={top} width={cw} height={bot - top} fill={url(id('liq'))} />
          <g filter={url(id('g'))}>
            {blobs.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={b.c} />)}
            <rect x={cx - cw} y={bot - 60} width={cw * 2} height={120} fill={acc(s, 0)} />
            <rect x={cx - cw} y={top - 60} width={cw * 2} height={80} fill={acc(s, 1)} />
          </g>
          <rect x={cx - cw / 2} y={top} width={cw} height={bot - top} fill={url(id('glass'))} />
        </g>
        <rect x={cx - cw / 2} y={top} width={cw} height={bot - top} rx={cw / 2} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} />
        <rect x={cx - cw / 2 + 22} y={top + 70} width={10} height={bot - top - 200} rx={5} fill="#fff" opacity={0.55} />
        {pearls.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={p.r} fill={url(id('pl'))} />
            <circle cx={p.x} cy={p.y} r={p.r} fill="none" stroke="#fff" strokeOpacity={0.6} />
          </g>
        ))}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.05} blend="multiply" />
    </AbsoluteFill>
  );
};

const VARIANTS: V[] = [Mercury, Lens, Honey, Bubbles, Crown, Capsule];
export const Gen: Generator = ({ s, f }) => { const C = VARIANTS[((s.variant % 6) + 6) % 6]; return <C s={s} f={f} />; };
