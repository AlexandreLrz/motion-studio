// Famille « logo » : marques géométriques inventées qui s'assemblent, se transforment puis se posent.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp, font, morphPath } from '../../kit';
import type { Generator, StyleSpec } from '../types';
import { acc, mix, rnd, shade } from '../types';
import { clamp01, ink, lum, sat } from './_b-utils';

const abs: React.CSSProperties = { position: 'absolute' };
const deg = Math.PI / 180;

/** Mot-symbole qui apparaît lettre par lettre (espacement qui se resserre). */
const Wordmark: React.FC<{ text: string; f: number; at: number; x: number; y: number; family: string; size: number; color: string; weight?: number; italic?: boolean; spread?: number; tag?: string; tagColor?: string }> = ({ text, f, at, x, y, family, size, color, weight = 700, italic, spread = 40, tag, tagColor }) => {
  const p = ramp(f, at, at + 26, EASE.out);
  return (
    <div style={{ ...abs, left: x, top: y - size * 0.62 }}>
      <div style={{ display: 'flex', letterSpacing: lerp(spread, size * 0.04, p) }}>
        {text.split('').map((ch, i) => {
          const q = ramp(f, at + i * 3, at + 16 + i * 3, EASE.out);
          return (
            <div key={i} style={{ overflow: 'hidden', height: size * 1.25 }}>
              <div style={{ fontFamily: family, fontWeight: weight, fontStyle: italic ? 'italic' : undefined, fontSize: size, lineHeight: `${size * 1.25}px`, color, transform: `translateY(${(1 - q) * size * 1.2}px)` }}>{ch}</div>
            </div>
          );
        })}
      </div>
      {tag ? <div style={{ fontFamily: font('Inter'), fontSize: 17, letterSpacing: 7, color: tagColor ?? color, opacity: ramp(f, at + 18, at + 34), transform: `translateX(${(1 - ramp(f, at + 18, at + 36)) * -20}px)`, marginTop: 4 }}>{tag}</div> : null}
    </div>
  );
};

const Glow: React.FC<{ c: string; x?: number; y?: number; r?: number; o?: number }> = ({ c, x = 640, y = 360, r = 520, o = 0.35 }) => (
  <div style={{ ...abs, inset: 0, background: `radial-gradient(circle ${r}px at ${x}px ${y}px, ${c}${Math.round(o * 255).toString(16).padStart(2, '0')}, transparent 70%)` }} />
);

// ---------- 0 : six triangles qui forment un hexagone-cube ----------
const HexCube: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const R = 120;
  const greys = [...s.accents].sort((a, b) => lum(b) - lum(a));
  const faceCol = (k: number) => (k === 5 || k === 0 ? greys[0] : k === 1 || k === 2 ? greys[1] ?? greys[0] : greys[2] ?? greys[1]);
  const lock = ramp(f, 70, 96, EASE.inOut);
  const mx = lerp(640, 430, lock);
  const breathe = ramp(f, 96, 120, EASE.inOut) * (1 - ramp(f, 132, 149, EASE.inOut));
  const spin = lerp(-60, 0, ramp(f, 30, 64, EASE.inOut));
  const sweep = ramp(f, 100, 130, EASE.inOut);
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Glow c={greys[2] ?? greys[0]} x={mx} o={0.35} />
      <svg width={1280} height={720} style={abs}>
        <defs>
          <linearGradient id="lg-sweep" x1="0" x2="1" y1="0" y2="0.3">
            <stop offset={Math.max(0, sweep * 1.4 - 0.3)} stopColor="#fff" stopOpacity={0} />
            <stop offset={sweep * 1.4 - 0.15} stopColor="#fff" stopOpacity={0.55} />
            <stop offset={Math.min(1, sweep * 1.4)} stopColor="#fff" stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* anneaux pointillés */}
        {[200, 260].map((r, i) => (
          <circle key={r} cx={mx} cy={360} r={r} fill="none" stroke={mix(s.bg, I, 0.14)} strokeWidth={1.5} strokeDasharray={i ? '2 10' : '40 14'} transform={`rotate(${f * (i ? -0.4 : 0.6) * e} ${mx} 360)`} opacity={ramp(f, 10, 40) * (1 - lock * 0.5)} />
        ))}
        <g transform={`translate(${mx} 360) rotate(${spin})`}>
          {Array.from({ length: 6 }, (_, k) => {
            const a0 = (-90 + 60 * k) * deg, a1 = (-90 + 60 * (k + 1)) * deg;
            const P0 = [Math.cos(a0) * R, Math.sin(a0) * R], P1 = [Math.cos(a1) * R, Math.sin(a1) * R];
            const cx = (P0[0] + P1[0]) / 3, cy = (P0[1] + P1[1]) / 3;
            const p = ramp(f, 4 + k * 4 / e, 34 + k * 4 / e, EASE.out);
            const dir = Math.atan2(cy, cx);
            const dist = (1 - p) * (520 + rnd(s, k) * 200) + breathe * 16;
            const rot = (1 - p) * (k % 2 ? 200 : -200);
            const d = `M 0 0 L ${P0[0]} ${P0[1]} L ${P1[0]} ${P1[1]} Z`;
            return (
              <g key={k} transform={`translate(${Math.cos(dir) * dist} ${Math.sin(dir) * dist}) rotate(${rot} ${cx} ${cy})`} opacity={clamp01(p * 2)}>
                <path d={d} fill={faceCol(k)} stroke={s.bg} strokeWidth={2} strokeLinejoin="round" />
              </g>
            );
          })}
          <path d={Array.from({ length: 6 }, (_, k) => { const a = (-90 + 60 * k) * deg; return `${k ? 'L' : 'M'} ${Math.cos(a) * R} ${Math.sin(a) * R}`; }).join(' ') + ' Z'} fill="url(#lg-sweep)" />
          {/* point central */}
          <circle r={10 * ramp(f, 40, 52, EASE.back)} fill={s.bg} />
        </g>
      </svg>
      <Wordmark text="NOVA" f={f} at={84} x={600} y={350} family={font('Sora')} size={130} weight={700} color={I} spread={60} tag="STUDIO  ·  EST. 24" tagColor={mix(s.bg, I, 0.55)} />
    </AbsoluteFill>
  );
};

// ---------- 1 : anneau tracé, comète, ouverture ----------
const Orbit: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const A = [...s.accents].sort((a, b) => lum(b) - lum(a))[0];
  const B = s.accents[s.accents.length - 1];
  const lock = ramp(f, 78, 104, EASE.inOut);
  const cx = lerp(640, 470, lock), cy = 360, R = 110;
  const draw = ramp(f, 2, 40, EASE.inOut);
  const gap = ramp(f, 44, 70, EASE.inOut);
  const cometA = -90 + ramp(f, 10, 72, EASE.inOut) * 540 + f * 0.6 * e;
  const tail = 18;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Glow c={A} x={cx} o={0.22} r={420} />
      <svg width={1280} height={720} style={abs}>
        <defs>
          <filter id="lo-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={8} /></filter>
        </defs>
        {/* orbites lointaines */}
        {[180, 250, 330].map((r, i) => (
          <g key={r} opacity={ramp(f, 6 + i * 6, 30 + i * 6) * 0.6}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={mix(s.bg, B, 0.9)} strokeWidth={1.5} />
            <circle cx={cx + Math.cos((f * (1.2 - i * 0.3) * e + i * 120) * deg) * r} cy={cy + Math.sin((f * (1.2 - i * 0.3) * e + i * 120) * deg) * r} r={4 - i} fill={A} />
          </g>
        ))}
        {/* anneau principal : deux arcs qui s'ouvrent */}
        {[0, 1].map((k) => {
          const rot = -90 + k * 180 + gap * (k ? 40 : 40) + f * 0.3 * e;
          return (
            <g key={k} transform={`rotate(${rot} ${cx} ${cy})`}>
              <circle cx={cx} cy={cy} r={R} fill="none" stroke={A} strokeWidth={26} pathLength={1} strokeDasharray={`${draw * (0.5 - gap * 0.09)} 1`} strokeLinecap="round" filter="url(#lo-glow)" opacity={0.6} />
              <circle cx={cx} cy={cy} r={R} fill="none" stroke={A} strokeWidth={22} pathLength={1} strokeDasharray={`${draw * (0.5 - gap * 0.09)} 1`} strokeLinecap="round" />
            </g>
          );
        })}
        {/* comète */}
        {Array.from({ length: tail }, (_, i) => {
          const a = (cometA - i * 4) * deg;
          const r = R - 52 + Math.sin(f * 0.1) * 4;
          return <circle key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={(14 - i * 0.7) * ramp(f, 8, 20)} fill={i === 0 ? I : A} opacity={(1 - i / tail) * (i === 0 ? 1 : 0.5)} />;
        })}
        <circle cx={cx} cy={cy} r={16 * ramp(f, 60, 76, EASE.back)} fill={I} />
      </svg>
      <Wordmark text="orbit" f={f} at={90} x={630} y={350} family={font('Outfit')} size={128} weight={500} color={I} spread={50} tag="MOTION · SYSTEMS" tagColor={A} />
    </AbsoluteFill>
  );
};

// ---------- 2 : grille 3×3 qui se réduit en motif puis pivote ----------
const Grid9: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const warm = [...s.accents].sort((a, b) => sat(b) * lum(b) - sat(a) * lum(a))[0];
  const cool = shade(s.accents[0], 0.35);
  const grey = mix(s.bg, I, 0.7);
  const cell = 64, g = 10;
  const keep = [1, 3, 4, 5, 7];
  const lock = ramp(f, 82, 108, EASE.inOut);
  const cx = lerp(640, 470, lock);
  const turn = ramp(f, 46, 72, EASE.inOut);
  const round = ramp(f, 62, 80, EASE.inOut);
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Glow c={cool} x={cx} o={0.25} />
      {/* repères de grille */}
      <svg width={1280} height={720} style={abs}>
        {Array.from({ length: 17 }, (_, i) => <line key={i} x1={i * 80} y1={0} x2={i * 80} y2={720} stroke={mix(s.bg, I, 0.05)} />)}
        {Array.from({ length: 10 }, (_, i) => <line key={i} x1={0} y1={i * 80} x2={1280} y2={i * 80} stroke={mix(s.bg, I, 0.05)} />)}
        <g transform={`translate(${cx} 360) rotate(${turn * 45 + ramp(f, 120, 149, EASE.inOut) * 90})`}>
          {Array.from({ length: 9 }, (_, i) => {
            const c = i % 3 - 1, r = Math.floor(i / 3) - 1;
            const inP = ramp(f, 2 + (c + r + 2) * 4 / e, 20 + (c + r + 2) * 4 / e, EASE.back);
            const kept = keep.includes(i);
            const out = kept ? 0 : ramp(f, 30 + i * 1.5, 46 + i * 1.5, EASE.in);
            const center = i === 4;
            const spread = kept && !center ? turn * 18 : 0;
            const x = c * (cell + g) + c * spread, y = r * (cell + g) + r * spread;
            const sc = inP * (1 - out);
            const col = center ? warm : kept ? (i % 2 ? cool : grey) : grey;
            const rr = center ? round * cell / 2 : 8 * round;
            const pulse = center ? 1 + 0.08 * Math.sin(f * 0.15 * e) * lock : 1;
            return (
              <rect key={i} x={x - cell / 2} y={y - cell / 2} width={cell} height={cell} rx={rr} fill={col} transform={`translate(${x} ${y}) scale(${sc * pulse}) rotate(${out * 90}) translate(${-x} ${-y})`} opacity={1 - out * 0.3} />
            );
          })}
        </g>
      </svg>
      <Wordmark text="KORA" f={f} at={94} x={640} y={340} family={font('Montserrat')} size={120} weight={800} color={I} spread={70} tag="GRID  ·  FORM  ·  CRAFT" tagColor={warm} />
    </AbsoluteFill>
  );
};

// ---------- 3 : formes rebondissantes qui deviennent des pétales ----------
const SHAPES = [
  'M 0 -60 A 60 60 0 1 1 -0.1 -60 Z',
  'M -55 -55 L 55 -55 L 55 55 L -55 55 Z',
  'M 0 -66 L 60 50 L -60 50 Z',
  'M -30 -66 A 30 30 0 0 1 30 -66 L 30 66 A 30 30 0 0 1 -30 66 Z',
];
const petal = (k: number) => {
  const a = k * 90 * deg;
  const rot = (x: number, y: number) => `${(x * Math.cos(a) - y * Math.sin(a)).toFixed(1)} ${(x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}`;
  return `M ${rot(6, 6)} L ${rot(120, 6)} A 114 114 0 0 1 ${rot(6, 120)} Z`;
};
const Bloom: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const cols = [0, 1, 2, 3].map((i) => acc(s, i));
  const gather = ramp(f, 52, 76, EASE.inOut);
  const lock = ramp(f, 92, 112, EASE.inOut);
  const cx = 640, cy = lerp(360, 250, lock), msc = lerp(1, 0.78, lock);
  const homes = [[-390, 0], [-130, 0], [130, 0], [390, 0]];
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        {/* confettis */}
        {Array.from({ length: 22 }, (_, i) => {
          const x = rnd(s, i) * 1280, y0 = rnd(s, i + 50) * 720;
          const y = ((y0 + f * (1.5 + rnd(s, i + 7) * 2) * e) % 760) - 20;
          return <rect key={i} x={x} y={y} width={10} height={10} rx={i % 2 ? 5 : 1} fill={cols[i % 4]} opacity={0.35} transform={`rotate(${f * 3 + i * 40} ${x + 5} ${y + 5})`} />;
        })}
        <g transform={`translate(${cx} ${cy}) scale(${msc}) rotate(${gather * 45 + lock * 45 + ramp(f, 112, 149, EASE.inOut) * 90})`}>
          {[0, 1, 2, 3].map((k) => {
            const t0 = -8 + k * 6;
            const drop = ramp(f, t0, t0 + 16, EASE.in);
            const land = f - (t0 + 16);
            const bounce = land > 0 ? Math.abs(Math.sin(land * 0.35 * e)) * 70 * Math.exp(-land * 0.08) : 0;
            const squash = land > 0 && land < 6 ? 1 - 0.25 * Math.sin((land / 6) * Math.PI) : 1;
            const hx = homes[k][0], hy = homes[k][1] - (1 - drop) * 520 - bounce;
            const x = lerp(hx, 0, gather), y = lerp(hy, 0, gather);
            const d = morphPath(SHAPES[k], petal(k), gather, 120);
            const spin = (1 - gather) * Math.sin(f * 0.08 + k) * 10;
            return (
              <g key={k} transform={`translate(${x} ${y}) rotate(${spin - (gather * 45 + lock * 45) * (1 - gather)}) scale(${1 / squash} ${squash})`}>
                <path d={d} fill={cols[k]} transform={`translate(4 6)`} opacity={0.18} />
                <path d={d} fill={cols[k]} />
              </g>
            );
          })}
          <circle r={22 * ramp(f, 72, 86, EASE.back)} fill={s.bg} />
        </g>
      </svg>
      <div style={{ ...abs, left: 0, right: 0, top: 410, display: 'flex', justifyContent: 'center' }}>
        {'lumo'.split('').map((ch, i) => {
          const q = ramp(f, 100 + i * 4, 116 + i * 4, EASE.back);
          const hop = Math.max(0, Math.sin((f - 120 - i * 5) * 0.2)) * 14 * (f > 120 ? 1 : 0);
          return <div key={i} style={{ fontFamily: font('Poppins'), fontWeight: 800, fontSize: 150, lineHeight: 1, color: i === 1 ? cols[0] : I, transform: `translateY(${(1 - q) * 80 - hop}px) scale(${q})`, opacity: clamp01(q * 3) }}>{ch}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 4 : un seul trait continu (nœud) qui se trace puis se remplit ----------
const knot = (sc: number) => Array.from({ length: 241 }, (_, i) => {
  const t = (i / 240) * Math.PI * 2;
  const x = Math.sin(t) + 2 * Math.sin(2 * t), y = Math.cos(t) - 2 * Math.cos(2 * t);
  return `${i ? 'L' : 'M'} ${(x * sc).toFixed(1)} ${(y * sc).toFixed(1)}`;
}).join(' ') + ' Z';
const SCR = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&/';
const LineKnot: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const greys = [...s.accents].sort((a, b) => lum(b) - lum(a));
  const lock = ramp(f, 76, 100, EASE.inOut);
  const cx = lerp(640, 450, lock);
  const d = knot(40);
  const word = 'VECTA';
  const scan = (f * 6 * e) % 720;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        {/* trame de points */}
        {Array.from({ length: 32 * 18 }, (_, i) => {
          const x = (i % 32) * 40 + 20, y = Math.floor(i / 32) * 40 + 20;
          const near = Math.max(0, 1 - Math.abs(y - scan) / 80);
          return <circle key={i} cx={x} cy={y} r={1.2 + near * 1.5} fill={mix(s.bg, I, 0.1 + near * 0.35)} />;
        })}
        <g transform={`translate(${cx} 372) rotate(${lerp(-30, 0, ramp(f, 0, 70, EASE.inOut))}) scale(${1 + 0.03 * Math.sin(f * 0.1)})`}>
          {[0, 1, 2].map((k) => (
            <path key={k} d={d} fill="none" stroke={greys[k + 1] ?? greys[0]} strokeWidth={2} pathLength={1} strokeDasharray={`${ramp(f, 4 + k * 8, 50 + k * 8, EASE.inOut)} 1`} transform={`scale(${1 + (k + 1) * 0.09 * (1 - ramp(f, 56, 80, EASE.inOut))})`} opacity={0.8} />
          ))}
          <path d={d} fill="none" stroke={greys[0]} strokeWidth={18} strokeLinejoin="round" pathLength={1} strokeDasharray={`${ramp(f, 14, 66, EASE.inOut)} 1`} />
          <path d={d} fill="none" stroke={s.bg} strokeWidth={4} pathLength={1} strokeDasharray="0.02 0.03" strokeDashoffset={-f * 0.004 * e} opacity={ramp(f, 66, 80)} />
          {/* tête du trait */}
          {(() => {
            const t = ramp(f, 14, 66, EASE.inOut) * Math.PI * 2;
            const x = (Math.sin(t) + 2 * Math.sin(2 * t)) * 40, y = (Math.cos(t) - 2 * Math.cos(2 * t)) * 40;
            return <circle cx={x} cy={y} r={14 * (1 - ramp(f, 64, 72))} fill={I} />;
          })()}
        </g>
        <line x1={cx - 160} y1={560} x2={cx - 160 + 320 * ramp(f, 30, 60, EASE.inOut)} y2={560} stroke={mix(s.bg, I, 0.3)} strokeWidth={1.5} />
        <text x={cx - 160} y={590} fontFamily={font('Space Grotesk')} fontSize={15} letterSpacing={3} fill={mix(s.bg, I, 0.5)} opacity={ramp(f, 40, 56)}>{`PATH ${String(Math.round(ramp(f, 14, 66) * 100)).padStart(3, '0')}%`}</text>
      </svg>
      <div style={{ ...abs, left: 640, top: 270, display: 'flex', fontFamily: font('Space Grotesk'), fontWeight: 700, fontSize: 124, letterSpacing: 10, color: I }}>
        {word.split('').map((ch, i) => {
          const st = 86 + i * 4;
          const p = clamp01((f - st) / 14);
          const c = f < st ? '' : p >= 1 ? ch : SCR[Math.floor(rnd(s, i * 13 + Math.floor(f / 2)) * SCR.length)];
          return <span key={i} style={{ display: 'inline-block', width: 96, color: p >= 1 ? I : greys[1] }}>{c}</span>;
        })}
      </div>
      <div style={{ ...abs, left: 646, top: 432, height: 3, width: 420 * ramp(f, 108, 130, EASE.inOut), background: greys[0] }} />
    </AbsoluteFill>
  );
};

// ---------- 5 : graine, ondes, trois feuilles en triskèle ----------
const LEAF = 'M 0 0 C 46 -36 50 -108 0 -160 C -50 -108 -46 -36 0 0 Z';
const Sprout: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const greens = [s.accents[0], s.accents[3] ?? s.accents[0], mix(s.accents[0], s.bg, 0.35)];
  const warm = s.accents[1] ?? s.accents[0];
  const lock = ramp(f, 88, 112, EASE.inOut);
  const cx = lerp(640, 470, lock);
  const drop = ramp(f, 0, 16, EASE.in);
  const grow = ramp(f, 22, 58, EASE.out);
  const twist = ramp(f, 46, 86, EASE.inOut);
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Glow c={greens[0]} x={cx} o={0.12} r={460} />
      <svg width={1280} height={720} style={abs}>
        {/* ondes */}
        {[0, 1, 2, 3].map((k) => {
          const t = f - 16 - k * 9;
          const r = t > 0 ? t * 5.5 * e + 20 : 0;
          return <circle key={k} cx={cx} cy={372} r={r} fill="none" stroke={greens[0]} strokeWidth={2} opacity={t > 0 ? Math.max(0, 0.6 - t / 60) : 0} />;
        })}
        <circle cx={cx} cy={372} r={190} fill="none" stroke={mix(s.bg, I, 0.12)} strokeWidth={1.5} strokeDasharray="3 9" transform={`rotate(${f * 0.4 * e} ${cx} 372)`} opacity={ramp(f, 50, 80)} />
        <g transform={`translate(${cx} 372) rotate(${twist * 120 + f * 0.15 * e})`}>
          {[0, 1, 2].map((k) => {
            const g = ramp(f, 22 + k * 6, 58 + k * 6, EASE.back);
            return (
              <g key={k} transform={`rotate(${k * 120 + (1 - twist) * 25}) translate(0 ${-14 * twist}) scale(${g * 0.95} ${g})`}>
                <path d={LEAF} fill={greens[k]} />
                <path d="M 0 -6 Q 6 -80 0 -150" stroke={s.bg} strokeWidth={3} fill="none" opacity={0.45} pathLength={1} strokeDasharray={`${ramp(f, 50 + k * 4, 80 + k * 4)} 1`} />
              </g>
            );
          })}
          <circle r={lerp(16, 22, grow) * (1 + 0.1 * Math.sin(f * 0.2))} fill={warm} />
        </g>
        {/* graine qui tombe */}
        <circle cx={cx} cy={lerp(-30, 372, drop)} r={16 * (1 - ramp(f, 16, 22))} fill={warm} />
      </svg>
      <Wordmark text="sylva" f={f} at={100} x={660} y={340} family={font('Fraunces')} size={132} weight={600} italic color={I} spread={44} tag="GROWN · NOT MADE" tagColor={greens[0]} />
    </AbsoluteFill>
  );
};

const VARIANTS = [HexCube, Orbit, Grid9, Bloom, LineKnot, Sprout];
export const Gen: Generator = ({ s, f }) => {
  const V = VARIANTS[((s.variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  return <V s={s} f={f} />;
};
export type { StyleSpec };
