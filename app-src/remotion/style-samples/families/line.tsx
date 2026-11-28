// Famille « line » : tracé continu, révélation de traits, réseaux, spirales, lignes de niveau.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Generator, StyleSpec } from '../types';
import { W, H, FRAMES, acc, rnd, mix, shade } from '../types';
import { ramp, EASE } from '../../kit';
import { TAU, ids, url, Blur, NeonGlow, Svg, Grain, bright, closedSmooth, openSmooth, polyline, type P } from './_c-utils';

type V = React.FC<{ s: StyleSpec; f: number }>;
const loopK = (s: StyleSpec) => Math.max(1, Math.round(s.energy));

// 0 — Harmonographe : une seule ligne amortie se dessine en continu, pointe lumineuse.
const Harmono: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES;
  const c1 = bright(acc(s, 0), 0.5), c2 = acc(s, 3);
  const N = 900; const ph = s.seed % 7;
  const pts: P[] = Array.from({ length: N }, (_, i) => {
    const u = (i / N) * 60; const d = Math.exp(-u * 0.035);
    return [W / 2 + d * (230 * Math.sin(u * 2.01 + ph) + 90 * Math.sin(u * 3.0)), H / 2 + d * (220 * Math.sin(u * 3.02 + 1.3) + 60 * Math.sin(u * 2.0 + ph))];
  });
  const prog = 0.06 + 0.94 * EASE.inOut(Math.min(1, t * 1.02));
  const cum = [0]; for (let i = 1; i < N; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const target = prog * cum[N - 1]; let ti = 0; while (ti < N - 1 && cum[ti] < target) ti++;
  const tip = pts[ti];
  const d = polyline(pts);
  const rot = t * 20;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, ${mix(s.bg, acc(s, 2), 0.35)}, ${s.bg} 70%)` }}>
      <Svg>
        <defs><NeonGlow id={id('g')} a={10} b={2} /><Blur id={id('b')} sd={30} /></defs>
        <g transform={`rotate(${rot} ${W / 2} ${H / 2})`}>
          <path d={d} fill="none" stroke={c2} strokeOpacity={0.08} strokeWidth={1} />
          <path d={d} fill="none" stroke={mix(c2, c1, 0.35)} strokeWidth={1.4} strokeOpacity={0.8} pathLength={1} strokeDasharray={`${prog} 1`} />
          <path d={d} fill="none" stroke={c1} strokeWidth={2.2} pathLength={1} strokeDasharray={`0.12 1`} strokeDashoffset={-(prog - 0.12)} filter={url(id('g'))} />
          <circle cx={tip[0]} cy={tip[1]} r={28} fill={c1} opacity={0.35} filter={url(id('b'))} />
          <circle cx={tip[0]} cy={tip[1]} r={5} fill="#fff" />
        </g>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} />
    </AbsoluteFill>
  );
};

// 1 — Lignes de niveau : une carte topographique respire, une courbe accentuée monte de niveau en niveau.
const Topo: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const peaks = [{ x: 470, y: 330, n: 13 }, { x: 900, y: 420, n: 9 }];
  const ink = acc(s, 0), hi = acc(s, 1);
  const level = ((f / FRAMES) * loopK(s) * 13) % 13;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        {peaks.map((pk, pi) => Array.from({ length: pk.n }, (_, i) => {
          const r = 24 + i * 30;
          const pts: P[] = Array.from({ length: 28 }, (_, j) => {
            const th = (j / 28) * TAU;
            const m = 1 + 0.18 * Math.sin(th * 3 + i * 0.3 + a * 0.5 + pi) + 0.08 * Math.sin(th * 5 - a + i * 0.2) + 0.05 * i * Math.sin(th + pi * 2);
            return [pk.x + Math.cos(th) * r * m * 1.25, pk.y + Math.sin(th) * r * m];
          });
          const draw = ramp(f, i * 1.5 + pi * 4 - 4, i * 1.5 + pi * 4 + 22, EASE.inOut);
          const isHi = pi === 0 && Math.abs(i - level) < 0.5;
          return <path key={`${pi}-${i}`} d={closedSmooth(pts)} fill="none" stroke={isHi ? hi : ink} strokeWidth={isHi ? 3.5 : i % 4 === 0 ? 1.8 : 1} strokeOpacity={isHi ? 1 : i % 4 === 0 ? 0.75 : 0.4} pathLength={1} strokeDasharray={`${draw} 1`} />;
        }))}
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1={80 + i * 100} x2={80 + i * 100} y1={H - 60} y2={H - 50 - (i % 5 ? 0 : 10)} stroke={ink} strokeOpacity={0.5} />)}
        <line x1={80} x2={1180} y1={H - 60} y2={H - 60} stroke={ink} strokeOpacity={0.3} />
        {peaks.map((pk, i) => <g key={i} transform={`translate(${pk.x} ${pk.y})`}><path d="M-8,0H8M0,-8V8" stroke={hi} strokeWidth={2} /></g>)}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.06} blend="multiply" />
    </AbsoluteFill>
  );
};

// 2 — Constellation : des nœuds dérivent, les liens apparaissent et disparaissent selon la distance.
const Network: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const c1 = acc(s, 2), c2 = acc(s, 3), c0 = acc(s, 1);
  const nodes = Array.from({ length: 42 }, (_, i) => {
    const bx = 80 + rnd(s, i) * (W - 160), by = 70 + rnd(s, i + 100) * (H - 140);
    return { x: bx + Math.sin(a + i) * 40 * rnd(s, i + 7), y: by + Math.cos(a * (i % 2 ? 1 : -1) + i * 1.7) * 34 * rnd(s, i + 8), big: rnd(s, i + 3) > 0.82 };
  });
  const edges: { i: number; j: number; o: number }[] = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
    if (d < 215) edges.push({ i, j, o: 1 - d / 215 });
  }
  const reveal = ramp(f, 0, 40, EASE.out);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${shade(s.bg, 0.08)}, ${s.bg} 75%)` }}>
      <Svg>
        <defs><Blur id={id('b')} sd={6} /></defs>
        {edges.map((e, k) => {
          const A = nodes[e.i], B = nodes[e.j]; const p = ramp(f, (k % 30) * 1.2, (k % 30) * 1.2 + 24, EASE.out);
          return <line key={k} x1={A.x} y1={A.y} x2={A.x + (B.x - A.x) * p} y2={A.y + (B.y - A.y) * p} stroke={e.o > 0.55 ? c2 : c0} strokeOpacity={0.15 + e.o * 0.85} strokeWidth={0.8 + e.o * 1.6} />;
        })}
        {edges.filter((_, k) => k % 7 === 0).map((e, k) => {
          const A = nodes[e.i], B = nodes[e.j]; const q = ((f / FRAMES) * 3 * s.energy + k * 0.13) % 1;
          return <circle key={k} cx={A.x + (B.x - A.x) * q} cy={A.y + (B.y - A.y) * q} r={2.4} fill={c2} opacity={reveal * e.o} />;
        })}
        {nodes.map((n, i) => {
          const pulse = n.big ? ((f / FRAMES) * 2 * s.energy + rnd(s, i)) % 1 : 0;
          return (
            <g key={i} opacity={ramp(f, i * 0.8, i * 0.8 + 12)}>
              {n.big && <circle cx={n.x} cy={n.y} r={6 + pulse * 30} fill="none" stroke={c2} strokeOpacity={1 - pulse} />}
              {n.big && <circle cx={n.x} cy={n.y} r={9} fill={c2} opacity={0.5} filter={url(id('b'))} />}
              <circle cx={n.x} cy={n.y} r={n.big ? 5 : 2.6} fill={n.big ? c2 : c1} />
            </g>
          );
        })}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} />
    </AbsoluteFill>
  );
};

// 3 — Spirographe : trois rosaces de traits se dessinent puis tournent en sens opposés.
const Spiro: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const e = s.energy;
  const cols = [bright(acc(s, 0), 0.45), bright(acc(s, 1), 0.35), bright(acc(s, 3), 0.4)];
  const curve = (R: number, r: number, d: number, sc: number) => {
    const pts: P[] = []; const turns = r / gcd(R, r); const N = 520;
    for (let i = 0; i <= N; i++) { const u = (i / N) * TAU * turns; pts.push([((R - r) * Math.cos(u) + d * Math.cos(((R - r) / r) * u)) * sc, ((R - r) * Math.sin(u) - d * Math.sin(((R - r) / r) * u)) * sc]); }
    return polyline(pts);
  };
  const specs = [{ R: 7, r: 3, d: 4.4, sc: 30, c: 0, dir: 1 }, { R: 11, r: 4, d: 5, sc: 19, c: 1, dir: -1 }, { R: 5, r: 2, d: 0.9, sc: 18, c: 2, dir: 1 }];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${mix(s.bg, acc(s, 1), 0.2)}, ${s.bg} 65%)` }}>
      <Svg>
        <defs><NeonGlow id={id('g')} a={8} b={2} /></defs>
        {specs.map((sp, i) => {
          const draw = 0.05 + 0.95 * ramp(f, i * 5 - 4, 50 + i * 5, EASE.inOut);
          return (
            <g key={i} transform={`translate(${W / 2} ${H / 2}) rotate(${t * 90 * e * sp.dir + i * 20})`} filter={i === 0 ? url(id('g')) : undefined}>
              <path d={curve(sp.R, sp.r, sp.d, sp.sc)} fill="none" stroke={cols[sp.c]} strokeWidth={i === 0 ? 2 : 1.6} strokeOpacity={0.95} pathLength={1} strokeDasharray={`${draw} 1`} />
            </g>
          );
        })}
        <circle cx={W / 2} cy={H / 2} r={3} fill="#fff" />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} />
    </AbsoluteFill>
  );
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

// 4 — Courant : des lignes horizontales s'écartent autour de deux lentilles invisibles qui dérivent.
const Flow: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU;
  const c1 = mix(acc(s, 0), '#ffffff', 0.35), c2 = '#ffffff';
  const obs = [
    { x: W / 2 + Math.cos(a) * 300, y: H / 2 + Math.sin(a * 2) * 90, r: 165 },
    { x: W / 2 + Math.cos(a + Math.PI) * 360, y: H / 2 + Math.sin(a * 2 + 1.5) * 120, r: 115 },
  ];
  const n = 36;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${shade(s.bg, 0.12)}, ${shade(s.bg, -0.25)})` }}>
      <Svg>
        <defs><Blur id={id('b')} sd={40} /></defs>
        {obs.map((o, i) => <circle key={i} cx={o.x} cy={o.y} r={o.r * 0.8} fill={c1} opacity={0.12} filter={url(id('b'))} />)}
        {Array.from({ length: n }, (_, j) => {
          const y0 = 40 + (j / (n - 1)) * (H - 80);
          const pts: P[] = Array.from({ length: 64 }, (_, i) => {
            const x = -20 + (i / 63) * (W + 40); let y = y0 + Math.sin(i * 0.2 + a * 2 + j * 0.3) * 4;
            for (const o of obs) { const dx = x - o.x, dy = y0 - o.y; const g = Math.exp(-(dx * dx) / (2 * o.r * o.r)); const sgn = dy >= 0 ? 1 : -1; y += sgn * g * Math.max(0, o.r * 1.15 - Math.abs(dy)) * 1.05; }
            return [x, y];
          });
          const draw = 0.1 + 0.9 * ramp(f, j * 0.6 - 4, j * 0.6 + 22, EASE.inOut);
          return <path key={j} d={openSmooth(pts)} fill="none" stroke={j % 5 === 2 ? c2 : c1} strokeOpacity={j % 5 === 2 ? 0.9 : 0.45} strokeWidth={j % 5 === 2 ? 2 : 1.2} pathLength={1} strokeDasharray={`${draw} 1`} />;
        })}
        {obs.map((o, i) => <circle key={i} cx={o.x} cy={o.y} r={6} fill={c2} opacity={0.9} />)}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 5 — Construction au compas : cercles, rayons et polygone étoilé se tracent étape par étape, puis la figure tourne.
const Compass: V = ({ s, f }) => {
  const id = ids(s); const sp = 0.8 + s.energy * 0.25;
  const fr = 8 + f * sp;
  const cx = W / 2, cy = H / 2, R = 120;
  const ink = shade(acc(s, 0), -0.1), warm = acc(s, 1), pale = acc(s, 3), mid = acc(s, 2);
  const rot = ramp(fr, 90, 200, EASE.inOut) * 60 + fr * 0.08;
  const circ = (x: number, y: number, r: number) => `M${x + r},${y}A${r},${r} 0 1 1 ${x - r},${y}A${r},${r} 0 1 1 ${x + r},${y}`;
  const six = Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i / 6) * TAU) * R, cy + Math.sin((i / 6) * TAU) * R] as P);
  const star = Array.from({ length: 13 }, (_, i) => { const k = (i * 5) % 12; return [cx + Math.cos((k / 12) * TAU - Math.PI / 2) * R * 2, cy + Math.sin((k / 12) * TAU - Math.PI / 2) * R * 2] as P; });
  const dr = (a: number, b: number) => ramp(fr, a, b, EASE.inOut);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, ${shade(s.bg, 0.25)}, ${s.bg} 75%)` }}>
      <Svg>
        <g transform={`rotate(${rot} ${cx} ${cy})`}>
          <line x1={cx - 330} x2={cx + 330} y1={cy} y2={cy} stroke={mid} strokeOpacity={0.6} strokeWidth={1} pathLength={1} strokeDasharray={`${dr(0, 16)} 1`} />
          <line y1={cy - 330} y2={cy + 330} x1={cx} x2={cx} stroke={mid} strokeOpacity={0.6} strokeWidth={1} pathLength={1} strokeDasharray={`${dr(4, 20)} 1`} />
          <path d={circ(cx, cy, R)} fill="none" stroke={ink} strokeWidth={2} pathLength={1} strokeDasharray={`${dr(6, 30)} 1`} />
          {six.map((p, i) => <path key={i} d={circ(p[0], p[1], R)} fill="none" stroke={ink} strokeOpacity={0.75} strokeWidth={1.4} pathLength={1} strokeDasharray={`${dr(18 + i * 6, 44 + i * 6)} 1`} />)}
          <path d={circ(cx, cy, R * 2)} fill="none" stroke={warm} strokeWidth={2.5} pathLength={1} strokeDasharray={`${dr(50, 80)} 1`} />
          <path d={polyline(star)} fill="none" stroke={warm} strokeWidth={1.6} strokeLinejoin="round" pathLength={1} strokeDasharray={`${dr(70, 120)} 1`} />
          <path d={circ(cx, cy, R * 2.35)} fill="none" stroke={pale} strokeWidth={1} strokeDasharray="2 8" opacity={dr(80, 100)} />
          {six.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={5 * dr(24 + i * 6, 32 + i * 6)} fill={warm} />)}
          {star.slice(0, 12).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4 * dr(80 + i * 3, 90 + i * 3)} fill={ink} />)}
        </g>
        <circle cx={cx} cy={cy} r={6} fill={warm} />
        <circle cx={cx} cy={cy} r={14} fill="none" stroke={warm} strokeOpacity={0.6} />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.07} blend="multiply" />
    </AbsoluteFill>
  );
};

const VARIANTS: V[] = [Harmono, Topo, Network, Spiro, Flow, Compass];
export const Gen: Generator = ({ s, f }) => { const C = VARIANTS[((s.variant % 6) + 6) % 6]; return <C s={s} f={f} />; };
