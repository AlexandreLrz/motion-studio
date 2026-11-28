// Famille « retro-grain » : impression vintage 70s/80s (trames, grain, rayons, décalage de repérage).
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp, font } from '../../kit';
import type { Generator, StyleSpec } from '../types';
import { mix, rnd } from '../types';
import { GrainLayer, ink, lum } from './_b-utils';

const abs: React.CSSProperties = { position: 'absolute' };

const Rays: React.FC<{ cx: number; cy: number; n: number; r: number; rot: number; a: string; b: string }> = ({ cx, cy, n, r, rot, a, b }) => (
  <g transform={`rotate(${rot} ${cx} ${cy})`}>
    <circle cx={cx} cy={cy} r={r} fill={b} />
    {Array.from({ length: n }, (_, i) => {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.5) / n) * Math.PI * 2;
      return <path key={i} d={`M ${cx} ${cy} L ${cx + Math.cos(a0) * r} ${cy + Math.sin(a0) * r} L ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} Z`} fill={a} />;
    })}
  </g>
);

/** Champ de points de trame : rayon = fn(x, y) ∈ [0,1]. */
const Halftone: React.FC<{ x0: number; y0: number; w: number; h: number; step: number; fn: (x: number, y: number) => number; color: string; angle?: number }> = ({ x0, y0, w, h, step, fn, color, angle = 0 }) => {
  const out: React.ReactNode[] = [];
  let k = 0;
  for (let y = y0; y <= y0 + h; y += step) for (let x = x0 + ((Math.round((y - y0) / step) % 2) * step) / 2; x <= x0 + w; x += step) {
    const r = fn(x, y);
    if (r > 0.04) out.push(<circle key={k++} cx={x} cy={y} r={r * step * 0.55} fill={color} />);
  }
  return <g transform={angle ? `rotate(${angle} ${x0 + w / 2} ${y0 + h / 2})` : undefined}>{out}</g>;
};

// ---------- 0 : coucher de soleil rayé, rayons, arcs arc-en-ciel ----------
const Sunset: Generator = ({ s, f }) => {
  const e = s.energy;
  const [deep, pink, cream, orange, salmon] = [s.accents[0], s.accents[1] ?? s.fg, s.accents[2] ?? s.fg, s.accents[3] ?? s.accents[0], s.accents[4] ?? s.accents[0]];
  const sunY = lerp(600, 410, ramp(f, 0, 60, EASE.out));
  const bands = [orange, salmon, pink, cream];
  const arcP = ramp(f, 30, 80, EASE.out);
  const off = 4 + 3 * Math.sin(f * 0.3);
  const word = 'GOOD DAYS';
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        <defs>
          <linearGradient id="rg-sun" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={cream} /><stop offset="0.5" stopColor={pink} /><stop offset="1" stopColor={orange} /></linearGradient>
          <clipPath id="rg-cut">
            {Array.from({ length: 14 }, (_, i) => {
              const y = i * 22 - ((f * 0.6 * e) % 22);
              const gap = Math.max(0, (y - 120) / 22) * 1.6;
              return <rect key={i} x={0} y={sunY - 190 + y} width={1280} height={Math.max(0, 22 - gap)} />;
            })}
          </clipPath>
          <radialGradient id="rg-vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.6} /></radialGradient>
        </defs>
        <Rays cx={640} cy={sunY} n={28} r={1100} rot={f * 0.25 * e} a={mix(s.bg, deep, 0.7)} b={s.bg} />
        <Halftone x0={0} y0={420} w={1280} h={300} step={16} fn={(x, y) => ((y - 420) / 300) * (0.7 + 0.3 * Math.sin(x * 0.01 + f * 0.05))} color={mix(s.bg, deep, 0.9)} />
        <circle cx={640 + off} cy={sunY} r={190} fill={salmon} opacity={0.6} clipPath="url(#rg-cut)" />
        <circle cx={640} cy={sunY} r={190} fill="url(#rg-sun)" clipPath="url(#rg-cut)" />
        {/* arcs arc-en-ciel qui roulent depuis les coins */}
        {[0, 1].map((side) => (
          <g key={side} transform={`translate(${side ? 1280 : 0} 720) scale(${side ? -1 : 1} 1)`}>
            {bands.map((c, i) => {
              const r = (380 - i * 52) * arcP;
              return r > 4 ? <path key={i} d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0`} fill="none" stroke={c} strokeWidth={46} transform={`rotate(${(1 - arcP) * -90})`} /> : null;
            })}
          </g>
        ))}
        <rect width={1280} height={720} fill="url(#rg-vig)" />
      </svg>
      {/* titre avec décalage de repérage */}
      <div style={{ ...abs, left: 0, right: 0, top: 70, display: 'flex', justifyContent: 'center' }}>
        {word.split('').map((ch, i) => {
          const p = ramp(f, 40 + i * 3, 58 + i * 3, EASE.back);
          const wob = Math.sin(f * 0.12 * e + i * 0.8) * 5;
          const st: React.CSSProperties = { fontFamily: font('Fraunces'), fontWeight: 900, fontStyle: 'italic', fontSize: 112, lineHeight: 1, display: 'inline-block', whiteSpace: 'pre' };
          return (
            <div key={i} style={{ position: 'relative', transform: `translateY(${(1 - p) * -60 + wob}px) scale(${p})`, opacity: Math.min(1, p * 2) }}>
              <span style={{ ...st, ...abs, left: off, top: off * 0.7, color: orange, mixBlendMode: 'screen' }}>{ch}</span>
              <span style={{ ...st, position: 'relative', color: cream }}>{ch}</span>
            </div>
          );
        })}
      </div>
      <GrainLayer f={f} id="rg0" opacity={0.35} />
    </AbsoluteFill>
  );
};

// ---------- 1 : soleil tramé 80s, grille en perspective, montagnes filaires ----------
const Synth: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const [vio, , , blue] = [s.accents[0], s.accents[1], s.accents[2], s.accents[3] ?? s.accents[0]];
  const grey = s.palette.find((c) => lum(c) > 0.15 && lum(c) < 0.5) ?? mix(s.bg, I, 0.5);
  const hz = 420;
  const sunR = 170;
  const rise = ramp(f, 0, 50, EASE.out);
  const sunY = hz - 40 + (1 - rise) * 180;
  const scroll = (f * 0.035 * e) % 1;
  const sunFn = (x: number, y: number) => {
    const d = Math.hypot(x - 640, y - sunY);
    if (d > sunR || y > hz) return 0;
    return 0.35 + 0.65 * ((y - (sunY - sunR)) / (sunR * 2)) * (0.85 + 0.15 * Math.sin(f * 0.2 + x * 0.05));
  };
  const mount = (seed: number, amp: number, base: number) => Array.from({ length: 33 }, (_, i) => {
    const x = i * 40;
    const y = base - amp * Math.abs(Math.sin(i * 0.5 + seed) + 0.6 * Math.sin(i * 1.3 + seed * 2)) * (Math.abs(x - 640) > 260 ? 1 : 0.25);
    return [x, y] as [number, number];
  });
  const m1 = mount(1.3, 70, hz), m2 = mount(4.1, 120, hz);
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        <defs>
          <linearGradient id="rs-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={s.bg} /><stop offset="1" stopColor={mix(s.bg, s.accents[2] ?? vio, 0.8)} /></linearGradient>
          <linearGradient id="rs-floor" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={mix(s.bg, s.accents[2] ?? vio, 0.6)} /><stop offset="1" stopColor={s.bg} /></linearGradient>
          <linearGradient id="rs-chrome" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="0.48" stopColor={mix(vio, '#ffffff', 0.5)} /><stop offset="0.52" stopColor={blue} /><stop offset="1" stopColor={mix(vio, '#ffffff', 0.3)} /></linearGradient>
        </defs>
        <rect width={1280} height={hz} fill="url(#rs-sky)" />
        {Array.from({ length: 50 }, (_, i) => {
          const tw = 0.5 + 0.5 * Math.sin(f * 0.15 + i * 1.7);
          return <circle key={i} cx={rnd(s, i) * 1280} cy={rnd(s, i + 70) * (hz - 120)} r={0.8 + tw * 1.4} fill={I} opacity={0.3 + 0.6 * tw} />;
        })}
        <g style={{ mixBlendMode: 'screen' }}>
          <g transform="translate(6 0)"><Halftone x0={450} y0={sunY - sunR} w={380} h={sunR * 2} step={11} fn={sunFn} color={blue} /></g>
          <g transform="translate(-4 2)"><Halftone x0={450} y0={sunY - sunR} w={380} h={sunR * 2} step={11} fn={sunFn} color={vio} /></g>
          <Halftone x0={450} y0={sunY - sunR} w={380} h={sunR * 2} step={11} fn={(x, y) => sunFn(x, y) * 0.7} color={mix(vio, '#ffffff', 0.55)} />
        </g>
        <path d={`M 0 ${hz} ${m2.map(([x, y]) => `L ${x} ${y}`).join(' ')} L 1280 ${hz} Z`} fill={s.bg} stroke={vio} strokeWidth={2} opacity={ramp(f, 10, 40)} />
        <path d={`M 0 ${hz} ${m1.map(([x, y]) => `L ${x} ${y}`).join(' ')} L 1280 ${hz} Z`} fill={s.bg} stroke={grey} strokeWidth={1.5} opacity={ramp(f, 16, 46)} />
        {m2.map(([x, y], i) => (i % 2 ? <line key={i} x1={x} y1={y} x2={x + (x - 640) * 0.05} y2={hz} stroke={vio} strokeWidth={1} opacity={0.4 * ramp(f, 10, 40)} /> : null))}
        <rect y={hz} width={1280} height={720 - hz} fill="url(#rs-floor)" />
        {/* grille au sol */}
        {Array.from({ length: 12 }, (_, i) => {
          const z = (i + scroll) / 12;
          const y = hz + (720 - hz) * z * z;
          return <line key={i} x1={0} x2={1280} y1={y} y2={y} stroke={vio} strokeWidth={1 + z * 2.5} opacity={0.3 + z * 0.7} />;
        })}
        {Array.from({ length: 25 }, (_, i) => {
          const xb = -1400 + i * 166;
          return <line key={i} x1={640 + (xb - 640) * 0.04} y1={hz} x2={xb} y2={720} stroke={vio} strokeWidth={2} opacity={0.8 * ramp(f, i * 0.6, 20 + i * 0.6)} />;
        })}
        <line x1={0} x2={1280} y1={hz} y2={hz} stroke={mix(vio, '#ffffff', 0.5)} strokeWidth={3} />
        {/* lignes de balayage */}
        {Array.from({ length: 180 }, (_, i) => <rect key={i} y={i * 4} width={1280} height={1.4} fill="#000" opacity={0.18} />)}
      </svg>
      <div style={{ ...abs, left: 0, right: 0, top: 46, textAlign: 'center' }}>
        <div style={{ position: 'relative', display: 'inline-block', fontFamily: font('Bebas Neue'), fontSize: 140, letterSpacing: 16, lineHeight: 1, transform: `skewX(-12deg) scale(${lerp(1.3, 1, ramp(f, 26, 50, EASE.out))})`, opacity: ramp(f, 26, 40) }}>
          <span style={{ ...abs, left: 5, top: 4, color: blue, whiteSpace: 'nowrap' }}>AFTER DARK</span>
          <span style={{ position: 'relative', background: 'linear-gradient(#ffffff, #ffffff 46%, ' + vio + ' 50%, ' + mix(vio, '#ffffff', 0.6) + ')', WebkitBackgroundClip: 'text', color: 'transparent' }}>AFTER DARK</span>
        </div>
      </div>
      <GrainLayer f={f} id="rg1" opacity={0.3} />
    </AbsoluteFill>
  );
};

// ---------- 2 : affiche « groovy » : bandes ondulées, trame, badge étoile ----------
const Groovy: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const [red, sand, dark, brown, plum] = [s.accents[0], s.accents[1] ?? s.accents[0], s.accents[2] ?? I, s.accents[3] ?? s.accents[0], s.accents[4] ?? I];
  const bands = [red, brown, sand, plum, dark];
  const bw = 46;
  const wave = (i: number, x: number) => 360 + (i - 2) * bw + Math.sin(x * 0.006 - f * 0.08 * e + i * 0.15) * 70 * ramp(f, 0, 30, EASE.out);
  const bandPath = (i: number) => {
    const top = Array.from({ length: 33 }, (_, k) => `${k ? 'L' : 'M'} ${k * 40} ${wave(i, k * 40) - bw / 2}`).join(' ');
    const bot = Array.from({ length: 33 }, (_, k) => `L ${(32 - k) * 40} ${wave(i, (32 - k) * 40) + bw / 2}`).join(' ');
    return top + ' ' + bot + ' Z';
  };
  const reveal = ramp(f, 0, 26, EASE.out);
  const star = (r1: number, r2: number, n: number) => Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * Math.PI * 2; const r = k % 2 ? r2 : r1; return `${k ? 'L' : 'M'} ${Math.cos(a) * r} ${Math.sin(a) * r}`; }).join(' ') + ' Z';
  const word = 'FEEL GOOD';
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        <defs><clipPath id="rg2-rev"><rect x={0} y={0} width={1280 * reveal} height={720} /></clipPath></defs>
        <Halftone x0={-40} y0={-40} w={1360} h={800} step={26} color={mix(s.bg, sand, 0.7)} angle={15}
          fn={(x, y) => 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(Math.hypot(x - 1100, y - 120) * 0.02 - f * 0.15 * e)) * Math.max(0, 1 - Math.hypot(x - 1100, y - 120) / 900)} />
        <g clipPath="url(#rg2-rev)">
          {bands.map((c, i) => <path key={i} d={bandPath(i)} fill={c} transform={`translate(${i % 2 ? 3 : -3} 0)`} />)}
        </g>
        {/* badge étoile */}
        <g transform={`translate(1090 560) rotate(${f * 1.2 * e}) scale(${ramp(f, 30, 50, EASE.back)})`}>
          <path d={star(118, 98, 18)} fill={red} />
          <circle r={84} fill="none" stroke={s.bg} strokeWidth={3} strokeDasharray="6 6" />
          <g transform={`rotate(${-f * 1.2 * e})`}>
            <text y={-6} textAnchor="middle" fontFamily={font('Anton')} fontSize={44} fill={s.bg}>100%</text>
            <text y={30} textAnchor="middle" fontFamily={font('Anton')} fontSize={24} letterSpacing={3} fill={s.bg}>FRESH</text>
          </g>
        </g>
        {/* petites étoiles qui scintillent */}
        {Array.from({ length: 6 }, (_, i) => {
          const tw = 0.5 + 0.5 * Math.sin(f * 0.2 * e + i * 2);
          return <path key={i} d={star(16 * tw + 4, 4, 4)} fill={dark} transform={`translate(${80 + rnd(s, i) * 500} ${560 + rnd(s, i + 9) * 120})`} />;
        })}
      </svg>
      {/* titre empilé en ombres décalées */}
      <div style={{ ...abs, left: 70, top: 70, display: 'flex' }}>
        {word.split('').map((ch, i) => {
          const p = ramp(f, 20 + i * 3, 38 + i * 3, EASE.back);
          const r = Math.sin(f * 0.15 * e + i * 0.9) * 6;
          const st: React.CSSProperties = { fontFamily: font('Fraunces'), fontWeight: 900, fontSize: 120, lineHeight: 1, whiteSpace: 'pre' };
          return (
            <div key={i} style={{ position: 'relative', transform: `translateY(${(1 - p) * 80}px) rotate(${r}deg)`, opacity: Math.min(1, p * 2) }}>
              {[dark, sand].map((c, k) => <span key={k} style={{ ...st, ...abs, left: (2 - k) * 6, top: (2 - k) * 6, color: c }}>{ch}</span>)}
              <span style={{ ...st, position: 'relative', color: red, WebkitTextStroke: `2px ${dark}` }}>{ch}</span>
            </div>
          );
        })}
      </div>
      <div style={{ ...abs, left: 76, top: 214, fontFamily: font('Space Grotesk'), fontWeight: 700, fontSize: 22, letterSpacing: 8, color: dark, opacity: ramp(f, 46, 60) }}>VOL. 7 ✦ SIDE A</div>
      <GrainLayer f={f} id="rg2" opacity={0.45} blend="multiply" freq={0.7} />
    </AbsoluteFill>
  );
};

const VARIANTS = [Sunset, Synth, Groovy];
export const Gen: Generator = ({ s, f }) => {
  const V = VARIANTS[((s.variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  return <V s={s} f={f} />;
};
export type { StyleSpec };
