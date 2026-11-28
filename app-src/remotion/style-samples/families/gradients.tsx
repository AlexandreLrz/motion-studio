// Famille « gradients » : champs de dégradés fluides, aurores, orbes, plis de soie.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Generator, StyleSpec } from '../types';
import { W, H, FRAMES, acc, rnd, mix, shade } from '../types';
import { ramp, EASE } from '../../kit';
import { TAU, ids, url, rgba, Blur, Svg, Grain, bright, openSmooth, vivid, type P } from './_c-utils';

type V = React.FC<{ s: StyleSpec; f: number }>;
const loopK = (s: StyleSpec) => Math.max(1, Math.round(s.energy));

// 0 — Soie : des rubans empilés ondulent comme un tissu, ombrés en dégradé.
const Silk: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const n = 8;
  const edge = (j: number): P[] => Array.from({ length: 15 }, (_, i) => {
    const x = -80 + (i / 14) * (W + 160);
    const y = -60 + (j / n) * (H + 120) + Math.sin(i * 0.55 + a + j * 0.7) * 46 + Math.sin(i * 0.23 - a * 0.5 + j) * 38;
    return [x, y];
  });
  const cols = [s.bg, acc(s, 1), acc(s, 2), acc(s, 3), acc(s, 0)];
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          {Array.from({ length: n + 1 }, (_, j) => {
            const c = cols[j % cols.length];
            return (
              <linearGradient key={j} id={id(`r${j}`)} x1="0" y1="0" x2="1" y2="0.3">
                <stop offset="0" stopColor={shade(c, 0.35)} /><stop offset={0.35 + 0.15 * Math.sin(a + j)} stopColor={c} />
                <stop offset={0.6 + 0.1 * Math.sin(a * 0.7 + j)} stopColor={shade(c, 0.55)} /><stop offset="1" stopColor={shade(c, -0.15)} />
              </linearGradient>
            );
          })}
          <Blur id={id('sh')} sd={16} />
        </defs>
        {Array.from({ length: n + 1 }, (_, j) => {
          const top = edge(j - 0.5); const d = openSmooth(top) + `L${W + 80},${H + 200}L-80,${H + 200}Z`;
          return (
            <g key={j}>
              <path d={d} transform="translate(0 -14)" fill="#000" opacity={0.28} filter={url(id('sh'))} />
              <path d={d} fill={url(id(`r${j}`))} />
              <path d={openSmooth(top)} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.5} />
            </g>
          );
        })}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.12} />
    </AbsoluteFill>
  );
};

// 1 — Aurore : rideaux de lumière ondulants au-dessus d'une ligne d'horizon.
const Aurora: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const curtains = [0, 1, 0].map((ci, c) => {
    const base = 300 + c * 60;
    const pts = (off: number, amp: number): P[] => Array.from({ length: 12 }, (_, i) => [-100 + (i / 11) * (W + 200), base + off + (i - 5.5) * (c === 1 ? -14 : 12) + Math.sin(i * 0.8 + a * (c % 2 ? 1 : -1) + c * 2) * amp + Math.sin(i * 0.35 + a * 0.5 + c) * 70]);
    const top = pts(-230 + c * 30, 60), bot = pts(10, 30);
    const d = openSmooth(top) + 'L' + openSmooth([...bot].reverse()).slice(1) + 'Z';
    return { d, col: c === 2 ? shade(vivid(bright(acc(s, ci), 0.5), 0.6), 0.25) : vivid(bright(acc(s, ci), 0.4), 0.6), c };
  });
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={shade(s.bg, -0.5)} /><stop offset="0.7" stopColor={mix(s.bg, acc(s, 0), 0.12)} /><stop offset="1" stopColor={s.bg} /></linearGradient>
          {curtains.map((c) => (
            <linearGradient key={c.c} id={id(`c${c.c}`)} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={c.col} stopOpacity="0" /><stop offset="0.6" stopColor={c.col} stopOpacity="0.35" /><stop offset="0.88" stopColor={shade(c.col, 0.3)} stopOpacity="0.7" /><stop offset="1" stopColor={c.col} stopOpacity="0" />
            </linearGradient>
          ))}
          <pattern id={id('rays')} width="18" height={H} patternUnits="userSpaceOnUse" patternTransform={`translate(${(f * 0.8 * s.energy) % 18} 0)`}>
            <rect width="18" height={H} fill="#fff" fillOpacity="0.15" /><rect width="5" height={H} fill="#fff" /><rect x="10" width="2" height={H} fill="#fff" fillOpacity="0.7" />
          </pattern>
          <mask id={id('rm')}><rect width={W} height={H} fill={url(id('rays'))} /></mask>
          <Blur id={id('b1')} sd={26} /><Blur id={id('b2')} sd={6} />
          <linearGradient id={id('hz')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={shade(s.bg, 0.06)} /><stop offset="1" stopColor={shade(s.bg, -0.6)} /></linearGradient>
        </defs>
        <rect width={W} height={H} fill={url(id('sky'))} />
        {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={rnd(s, i) * W} cy={rnd(s, i + 99) * 420} r={0.6 + rnd(s, i + 7) * 1.2} fill={s.fg} opacity={0.2 + 0.5 * Math.abs(Math.sin(f * 0.05 + i))} />)}
        <g style={{ mixBlendMode: 'screen' }}>
          {curtains.map((c) => <path key={c.c} d={c.d} fill={url(id(`c${c.c}`))} filter={url(id('b1'))} />)}
          <g mask={url(id('rm'))}>{curtains.map((c) => <path key={c.c} d={c.d} fill={url(id(`c${c.c}`))} filter={url(id('b2'))} opacity={0.8} />)}</g>
        </g>
        <path d={openSmooth(Array.from({ length: 9 }, (_, i): P => [-40 + i * 170, 590 + Math.sin(i * 1.9 + s.seed) * 24])) + `L${W + 40},${H}L-40,${H}Z`} fill={url(id('hz'))} />
        <path d={openSmooth(Array.from({ length: 9 }, (_, i): P => [-40 + i * 170, 590 + Math.sin(i * 1.9 + s.seed) * 24]))} fill="none" stroke={bright(acc(s, 0), 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 2 — Volets : un champ de dégradé maillé vu à travers des panneaux verticaux décalés qui glissent.
const Shutters: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const oc = [acc(s, 1), shade(acc(s, 1), 0.55), acc(s, 0), '#ffffff', mix(acc(s, 1), acc(s, 3), 0.5)];
  const orbs = [0, 1, 2, 3, 4].map((i) => ({ x: W / 2 + Math.cos(a + i * 1.3) * (260 + i * 40), y: H / 2 + Math.sin(a * (i % 2 ? 1 : -1) + i * 2) * 220, r: 260 + rnd(s, i) * 120, c: oc[i] }));
  const field = (
    <>
      <rect x={-400} y={-200} width={W + 800} height={H + 400} fill={s.bg} />
      <g filter={url(id('bl'))}>{orbs.map((o, i) => <circle key={i} cx={o.x} cy={o.y} r={o.r} fill={o.c} opacity={0.85} />)}</g>
    </>
  );
  const nP = 5, pw = 200, gap = 26, x0 = (W - nP * pw - (nP - 1) * gap) / 2;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <Blur id={id('bl')} sd={70} />
          {Array.from({ length: nP }, (_, i) => {
            const rise = ramp(f, i * 5, 34 + i * 5, EASE.out);
            const y = 90 + (1 - rise) * 600 + Math.sin(a + i * 0.9) * 26;
            return <clipPath key={i} id={id(`p${i}`)}><rect x={x0 + i * (pw + gap)} y={y} width={pw} height={540} rx={pw / 2} /></clipPath>;
          })}
          <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="0.3" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.12" /></linearGradient>
        </defs>
        <g opacity={0.5}>{field}</g>
        <rect width={W} height={H} fill={s.bg} opacity={0.35} />
        {Array.from({ length: nP }, (_, i) => (
          <g key={i} clipPath={url(id(`p${i}`))}>
            <g transform={`translate(${Math.sin(a + i) * 120 + (i - 2) * 60} ${Math.cos(a * 0.5 + i) * 60})`}>{field}</g>
            <rect x={x0 + i * (pw + gap)} y={0} width={pw} height={H} fill={url(id('sheen'))} />
          </g>
        ))}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.1} />
    </AbsoluteFill>
  );
};

// 3 — Orbe chromatique : une sphère à dégradé conique tourne dans son halo, satellites en orbite.
const Orb: V = ({ s, f }) => {
  const id = ids(s); const k = loopK(s); const t = f / FRAMES; const rot = t * 360 * k;
  const c = [0, 1, 2, 3, 4].map((i) => vivid(bright(acc(s, i), 0.3), 0.3));
  const conic = (deg: number) => `conic-gradient(from ${deg}deg, ${c[0]}, ${c[1]}, ${c[2]}, ${c[4]}, ${c[0]})`;
  const R = 210 * (0.85 + 0.15 * ramp(f, 0, 40, EASE.out));
  const sats = [0, 1, 2].map((i) => { const ang = t * TAU * k * (i % 2 ? -1 : 1) + i * 2.1; return { x: Math.cos(ang) * (330 + i * 40), y: Math.sin(ang) * (110 + i * 25), r: 34 - i * 8, back: Math.sin(ang) < 0 }; });
  const sat = (p: (typeof sats)[0], i: number) => (
    <div key={i} style={{ position: 'absolute', left: W / 2 + p.x - p.r, top: H / 2 + p.y - p.r, width: p.r * 2, height: p.r * 2, borderRadius: '50%', background: conic(-rot * 2 + i * 90), boxShadow: `0 0 40px ${rgba(c[i], 0.6)}`, opacity: p.back ? 0.55 : 1, transform: `scale(${p.back ? 0.8 : 1})` }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.8), rgba(255,255,255,0) 40%, rgba(0,0,0,0.45) 100%)' }} />
    </div>
  );
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 55%, ${mix(s.bg, c[3], 0.35)}, ${s.bg} 70%)` }}>
      <div style={{ position: 'absolute', left: W / 2 - R * 1.7, top: H / 2 - R * 1.7, width: R * 3.4, height: R * 3.4, borderRadius: '50%', background: conic(rot * 0.6), filter: 'blur(90px)', opacity: 0.55 }} />
      {sats.filter((p) => p.back).map((p) => sat(p, sats.indexOf(p)))}
      <div style={{ position: 'absolute', left: W / 2 - R, top: H / 2 - R, width: R * 2, height: R * 2, borderRadius: '50%', overflow: 'hidden', boxShadow: `0 40px 120px ${rgba(c[0], 0.35)}` }}>
        <div style={{ position: 'absolute', inset: -40, background: conic(rot), filter: 'blur(18px)' }} />
        <div style={{ position: 'absolute', inset: 0, background: `conic-gradient(from ${-rot * 1.5}deg, transparent, ${rgba(c[1], 0.7)}, transparent 40%)`, filter: 'blur(30px)', mixBlendMode: 'screen' }} />
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 34% 28%, rgba(255,255,255,0.75), rgba(255,255,255,0.08) 30%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
      </div>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <ellipse cx={W / 2} cy={H / 2} rx={360} ry={124} fill="none" stroke={rgba(s.fg, 0.14)} strokeDasharray="2 10" transform={`rotate(${-6} ${W / 2} ${H / 2})`} />
      </svg>
      {sats.filter((p) => !p.back).map((p) => sat(p, sats.indexOf(p)))}
      <Grain id={id('gr')} f={f} opacity={0.1} />
    </AbsoluteFill>
  );
};

// 4 — Respiration : anneaux concentriques flous qui s'ouvrent et un balayage de lumière tournant.
const Breath: V = ({ s, f }) => {
  const id = ids(s); const t = f / FRAMES; const k = loopK(s);
  const base = acc(s, 0); const hi = mix(base, s.fg, 0.55);
  const rings = 9;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs>
          <Blur id={id('b')} sd={14} /><Blur id={id('b2')} sd={50} />
          <radialGradient id={id('core')}><stop offset="0" stopColor={hi} stopOpacity="0.7" /><stop offset="1" stopColor={base} stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={W / 2} cy={H / 2} r={300} fill={url(id('core'))} filter={url(id('b2'))} />
        {Array.from({ length: rings }, (_, i) => {
          const p = (t * k + i / rings) % 1; const r = 30 + EASE.soft(p) * 620;
          const o = Math.sin(p * Math.PI);
          return <circle key={i} cx={W / 2} cy={H / 2} r={r} fill="none" stroke={i % 3 === 0 ? hi : base} strokeWidth={10 + p * 40} opacity={o * 0.8} filter={url(id('b'))} />;
        })}
        <g transform={`rotate(${t * 360} ${W / 2} ${H / 2})`} style={{ mixBlendMode: 'screen' }}>
          <path d={`M${W / 2},${H / 2} L${W / 2 + 900},${H / 2 - 160} L${W / 2 + 900},${H / 2 + 160}Z`} fill={hi} opacity={0.18} filter={url(id('b2'))} />
        </g>
        <circle cx={W / 2} cy={H / 2} r={46 + Math.sin(t * TAU * k) * 6} fill={hi} opacity={0.5} filter={url(id('b'))} />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.12} />
    </AbsoluteFill>
  );
};

// 5 — Colonnes : des piliers arrondis aux dégradés doux montent et descendent en vague, avec reflet.
const Pillars: V = ({ s, f }) => {
  const id = ids(s); const a = (f / FRAMES) * TAU * loopK(s);
  const n = 9, pw = 74, gap = 34, x0 = (W - n * pw - (n - 1) * gap) / 2, floor = 520;
  const hs = Array.from({ length: n }, (_, i) => (150 + 190 * (0.5 + 0.5 * Math.sin(a - i * 0.55))) * ramp(f, i * 3, 30 + i * 3, EASE.out));
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${s.bg}, ${mix(s.bg, acc(s, 0), 0.35)})` }}>
      <Svg>
        <defs>
          <linearGradient id={id('p')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={shade(acc(s, 0), 0.5)} /><stop offset="0.45" stopColor={acc(s, 1)} /><stop offset="1" stopColor={acc(s, 2)} /></linearGradient>
          <linearGradient id={id('sh')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="0.4" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor={acc(s, 2)} stopOpacity="0.4" /></linearGradient>
          <linearGradient id={id('rf')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.4" /><stop offset="0.6" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id={id('rm')}><rect x={0} y={floor} width={W} height={H - floor} fill={url(id('rf'))} /></mask>
          <Blur id={id('bl')} sd={40} />
        </defs>
        {hs.map((h, i) => <ellipse key={`g${i}`} cx={x0 + i * (pw + gap) + pw / 2} cy={floor - h / 2} rx={pw} ry={h / 2 + 40} fill={acc(s, i % 3)} opacity={0.35} filter={url(id('bl'))} />)}
        <g mask={url(id('rm'))}><g transform={`translate(0 ${floor * 2}) scale(1 -1)`}>{hs.map((h, i) => <rect key={i} x={x0 + i * (pw + gap)} y={floor - h} width={pw} height={h} rx={pw / 2} fill={url(id('p'))} />)}</g></g>
        {hs.map((h, i) => (
          <g key={i}>
            <rect x={x0 + i * (pw + gap)} y={floor - h} width={pw} height={h} rx={pw / 2} fill={url(id('p'))} />
            <rect x={x0 + i * (pw + gap)} y={floor - h} width={pw} height={h} rx={pw / 2} fill={url(id('sh'))} />
            <circle cx={x0 + i * (pw + gap) + pw / 2} cy={floor - h + pw / 2} r={pw / 2 - 8} fill="#fff" opacity={0.25} />
          </g>
        ))}
        <line x1={x0 - 60} x2={W - x0 + 60} y1={floor} y2={floor} stroke={acc(s, 2)} strokeOpacity={0.25} />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.06} blend="multiply" />
    </AbsoluteFill>
  );
};

const VARIANTS: V[] = [Silk, Aurora, Shutters, Orb, Breath, Pillars];
export const Gen: Generator = ({ s, f }) => { const C = VARIANTS[((s.variant % 6) + 6) % 6]; return <C s={s} f={f} />; };
