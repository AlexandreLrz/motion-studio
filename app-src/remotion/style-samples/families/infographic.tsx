// Famille « infographic » : visualisation de données animée (étiquettes = nombres courts uniquement).
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp, font } from '../../kit';
import type { Generator, StyleSpec } from '../types';
import { acc, mix, rnd } from '../types';
import { clamp01, ink, lum, sat, smooth, type P } from './_b-utils';

const abs: React.CSSProperties = { position: 'absolute' };
const fmt = (n: number, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const vivid = (s: StyleSpec) => [...s.accents].sort((a, b) => sat(b) - sat(a));
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
};

// ---------- 0 : histogramme vivant + moyenne mobile ----------
const Bars: Generator = ({ s, f }) => {
  const ff = font('Inter');
  const e = s.energy;
  const I = ink(s);
  const [A, B] = [s.accents[1] ?? s.accents[0], s.accents[3] ?? acc(s, 2)];
  const n = 12;
  const x0 = 140, x1 = 1180, yb = 600, hmax = 380;
  const bw = (x1 - x0) / n;
  const base = Array.from({ length: n }, (_, i) => 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(i * 0.7 + s.seed)) * (0.6 + 0.4 * rnd(s, i)));
  const vals = base.map((v, i) => clamp01(v + 0.06 * Math.sin(f * 0.09 * e + i * 1.3) * ramp(f, 50, 70)));
  const grow = vals.map((v, i) => v * ramp(f, 6 + i * 2.5, 34 + i * 2.5, EASE.back));
  const top = grow.indexOf(Math.max(...grow));
  const pts: P[] = grow.map((v, i) => [x0 + bw * (i + 0.5), yb - (grow.slice(Math.max(0, i - 1), i + 2).reduce((a, b) => a + b, 0) / grow.slice(Math.max(0, i - 1), i + 2).length) * hmax - 30]);
  const total = Math.round(2480 * ramp(f, 4, 70, EASE.out) + Math.sin(f * 0.2) * 3 * ramp(f, 70, 80));
  return (
    <AbsoluteFill style={{ background: s.bg, fontFamily: ff }}>
      <svg width={1280} height={720} style={abs}>
        <defs>
          <linearGradient id="ib-a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={A} /><stop offset="1" stopColor={mix(A, s.bg, 0.6)} /></linearGradient>
          <linearGradient id="ib-b" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={B} /><stop offset="1" stopColor={mix(B, s.bg, 0.6)} /></linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => {
          const y = yb - (k / 4) * hmax;
          return (
            <g key={k} opacity={ramp(f, k * 2, 14 + k * 2)}>
              <line x1={x0} x2={x0 + (x1 - x0) * ramp(f, k * 2, 24 + k * 2, EASE.inOut)} y1={y} y2={y} stroke={mix(s.bg, I, k ? 0.1 : 0.35)} strokeDasharray={k ? '4 8' : undefined} />
              <text x={x0 - 20} y={y + 6} textAnchor="end" fontSize={16} fill={mix(s.bg, I, 0.5)}>{k * 25}</text>
            </g>
          );
        })}
        {grow.map((v, i) => {
          const h = v * hmax;
          const hi = i === top;
          return (
            <g key={i}>
              <rect x={x0 + bw * i + bw * 0.18} y={yb - h} width={bw * 0.64} height={h} rx={8} fill={hi ? 'url(#ib-a)' : i % 3 === 1 ? 'url(#ib-b)' : mix(s.bg, I, 0.18)} />
              <text x={x0 + bw * (i + 0.5)} y={yb + 32} textAnchor="middle" fontSize={15} fill={mix(s.bg, I, 0.5)}>{String(i + 1).padStart(2, '0')}</text>
            </g>
          );
        })}
        <path d={smooth(pts)} fill="none" stroke={I} strokeWidth={3} pathLength={1} strokeDasharray={`${ramp(f, 34, 70, EASE.inOut)} 1`} />
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5 * ramp(f, 34 + i * 3, 42 + i * 3, EASE.back)} fill={s.bg} stroke={I} strokeWidth={2.5} />)}
        {/* bulle sur la barre max */}
        {(() => {
          const x = x0 + bw * (top + 0.5), y = yb - grow[top] * hmax - 70;
          const p = ramp(f, 40, 54, EASE.back);
          return (
            <g transform={`translate(${x} ${y}) scale(${p})`}>
              <rect x={-52} y={-26} width={104} height={44} rx={22} fill={A} />
              <path d="M -8 18 L 0 28 L 8 18 Z" fill={A} />
              <text y={5} textAnchor="middle" fontSize={20} fontWeight={700} fill={lum(A) > 0.4 ? '#1d1d1f' : '#fff'}>{Math.round(grow[top] * 100)}%</text>
            </g>
          );
        })()}
      </svg>
      <div style={{ ...abs, left: 140, top: 56, display: 'flex', alignItems: 'baseline', gap: 18 }}>
        <div style={{ fontSize: 76, fontWeight: 800, color: I, fontVariantNumeric: 'tabular-nums', letterSpacing: -2 }}>{fmt(total)}</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: B }}>▲ {fmt(12.4 * ramp(f, 10, 60), 1)}%</div>
      </div>
      <div style={{ ...abs, right: 100, top: 80, display: 'flex', gap: 10 }}>
        {[A, B, mix(s.bg, I, 0.18)].map((c, i) => <div key={i} style={{ width: 44, height: 10, borderRadius: 5, background: c, opacity: ramp(f, 10 + i * 4, 24 + i * 4) }} />)}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 1 : donut segmenté + légende ----------
const Donut: Generator = ({ s, f }) => {
  const ff = font('DM Sans');
  const e = s.energy;
  const I = ink(s);
  const cols = [s.accents[0], s.accents[1], s.accents[2] ?? I, s.accents[3] ?? I, s.accents[4] ?? mix(s.bg, I, 0.4)];
  const vals = [34, 24, 18, 14, 10];
  const cx = 420, cy = 370, R = 190, w = 52;
  const sweep = ramp(f, 4, 60, EASE.inOut);
  const spin = -90 + ramp(f, 0, 70, EASE.out) * 90 + f * 0.15 * e;
  const focus = Math.floor(Math.max(0, f - 66) / 17) % 5;
  let acc0 = 0;
  return (
    <AbsoluteFill style={{ background: s.bg, fontFamily: ff }}>
      <svg width={1280} height={720} style={abs}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={mix(s.bg, I, 0.07)} strokeWidth={w} />
        <circle cx={cx} cy={cy} r={R - 62} fill="none" stroke={mix(s.bg, I, 0.1)} strokeWidth={2} strokeDasharray="2 8" transform={`rotate(${-f * 0.5} ${cx} ${cy})`} />
        <circle cx={cx} cy={cy} r={R + 46} fill="none" stroke={cols[0]} strokeWidth={4} pathLength={1} strokeDasharray={`${0.72 * ramp(f, 20, 80, EASE.inOut)} 1`} strokeLinecap="round" transform={`rotate(-90 ${cx} ${cy})`} />
        {vals.map((v, i) => {
          const a0 = (acc0 / 100) * Math.PI * 2 * sweep;
          acc0 += v;
          const a1 = (acc0 / 100) * Math.PI * 2 * sweep;
          const mid = (a0 + a1) / 2 + spin * Math.PI / 180;
          const on = f > 66 && i === focus;
          const pop = on ? Math.sin(clamp01(((f - 66) % 17) / 17) * Math.PI) : 0;
          const off = pop * 16;
          if (a1 - a0 < 0.005) return null;
          return (
            <g key={i} transform={`translate(${Math.cos(mid) * off} ${Math.sin(mid) * off}) rotate(${spin} ${cx} ${cy})`}>
              <path d={arc(cx, cy, R, a0 + 0.02, Math.max(a0 + 0.021, a1 - 0.02))} fill="none" stroke={cols[i]} strokeWidth={w + pop * 10} />
            </g>
          );
        })}
      </svg>
      <div style={{ ...abs, left: cx - 140, top: cy - 70, width: 280, textAlign: 'center' }}>
        <div style={{ fontSize: 108, fontWeight: 700, color: I, lineHeight: 1, letterSpacing: -3, fontVariantNumeric: 'tabular-nums' }}>{Math.round(72 * ramp(f, 20, 80, EASE.out))}<span style={{ fontSize: 50, color: cols[0] }}>%</span></div>
        <div style={{ fontSize: 22, color: mix(s.bg, I, 0.5), marginTop: 6 }}>{fmt(1840 * ramp(f, 20, 80), 0)} / 2,560</div>
      </div>
      {/* légende */}
      <div style={{ ...abs, left: 760, top: 170, display: 'flex', flexDirection: 'column', gap: 26 }}>
        {vals.map((v, i) => {
          const p = ramp(f, 16 + i * 6, 34 + i * 6, EASE.out);
          const on = f > 66 && i === focus;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
              <div style={{ width: 22, height: 22, borderRadius: 6, background: cols[i], transform: `scale(${on ? 1.25 : 1})` }} />
              <div style={{ width: 96, fontSize: 34, fontWeight: 700, color: on ? cols[i] : I, fontVariantNumeric: 'tabular-nums' }}>{Math.round(v * ramp(f, 16 + i * 6, 60 + i * 6))}%</div>
              <div style={{ width: 240, height: 10, borderRadius: 5, background: mix(s.bg, I, 0.08) }}>
                <div style={{ width: `${(v / 34) * 100 * ramp(f, 24 + i * 6, 60 + i * 6, EASE.out)}%`, height: '100%', borderRadius: 5, background: on ? cols[i] : mix(s.bg, I, 0.35) }} />
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 2 : courbes + aire + curseur ----------
const Lines: Generator = ({ s, f }) => {
  const ff = font('Manrope');
  const e = s.energy;
  const I = ink(s);
  const v = vivid(s);
  const A = v[0], B = v[1] ?? A;
  const x0 = 120, x1 = 1160, y0 = 170, y1 = 590;
  const n = 12;
  const serie = (k: number) => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [x0 + t * (x1 - x0), y1 - (0.15 + 0.6 * t * (k ? 0.6 : 1) + 0.15 * Math.sin(i * 1.3 + k * 2 + s.seed)) * (y1 - y0)] as P;
  });
  const sA = serie(0), sB = serie(1);
  const draw = ramp(f, 4, 56, EASE.inOut);
  const cur = f < 56 ? draw : 0.5 + 0.45 * Math.sin((f - 56) * 0.045 * e - Math.PI / 2 + Math.PI / 2 + 0.11);
  const cxp = x0 + cur * (x1 - x0);
  const at = (pts: P[]) => { const u = cur * (n - 1); const i = Math.min(n - 2, Math.floor(u)); const t = u - i; return lerp(pts[i][1], pts[i + 1][1], t); };
  const ya = at(sA), yb = at(sB);
  const val = Math.round(((y1 - ya) / (y1 - y0)) * 1000);
  const areaD = smooth(sA) + ` L ${x1} ${y1} L ${x0} ${y1} Z`;
  return (
    <AbsoluteFill style={{ background: s.bg, fontFamily: ff }}>
      <svg width={1280} height={720} style={abs}>
        <defs>
          <linearGradient id="il-a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={A} stopOpacity={0.45} /><stop offset="1" stopColor={A} stopOpacity={0} /></linearGradient>
          <clipPath id="il-c"><rect x={0} y={0} width={x0 + draw * (x1 - x0)} height={720} /></clipPath>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line x1={x0} x2={x1} y1={y1 - (k / 4) * (y1 - y0)} y2={y1 - (k / 4) * (y1 - y0)} stroke={mix(s.bg, I, k ? 0.1 : 0.4)} />
            <text x={x0 - 16} y={y1 - (k / 4) * (y1 - y0) + 5} textAnchor="end" fontSize={15} fill={mix(s.bg, I, 0.5)}>{k * 250}</text>
          </g>
        ))}
        {Array.from({ length: n }, (_, i) => <text key={i} x={x0 + (i / (n - 1)) * (x1 - x0)} y={y1 + 32} textAnchor="middle" fontSize={15} fill={mix(s.bg, I, 0.5)}>{String(i + 1).padStart(2, '0')}</text>)}
        <g clipPath="url(#il-c)">
          <path d={areaD} fill="url(#il-a)" />
          <path d={smooth(sB)} fill="none" stroke={B} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={-f * 1.5 * e} />
          <path d={smooth(sA)} fill="none" stroke={A} strokeWidth={6} strokeLinecap="round" />
          {sA.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill={s.bg} stroke={A} strokeWidth={3} />)}
        </g>
        <line x1={cxp} x2={cxp} y1={y0 - 20} y2={y1} stroke={I} strokeWidth={1.5} strokeDasharray="3 5" opacity={0.6} />
        <circle cx={cxp} cy={yb} r={8} fill={B} />
        <circle cx={cxp} cy={ya} r={14 + 3 * Math.sin(f * 0.3)} fill={A} opacity={0.3} />
        <circle cx={cxp} cy={ya} r={9} fill={A} stroke={s.bg} strokeWidth={3} />
        <g transform={`translate(${Math.min(x1 - 80, Math.max(x0 + 80, cxp))} ${ya - 62})`} opacity={ramp(f, 8, 18)}>
          <rect x={-74} y={-30} width={148} height={50} rx={12} fill={I} />
          <text y={4} textAnchor="middle" fontSize={24} fontWeight={800} fill={s.bg}>{val}</text>
        </g>
      </svg>
      <div style={{ ...abs, left: 120, top: 60, display: 'flex', gap: 60, opacity: ramp(f, 0, 14) }}>
        {[[A, `+${fmt(38 * ramp(f, 0, 60), 0)}%`], [B, `+${fmt(17 * ramp(f, 0, 60), 0)}%`]].map(([c, t], i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 36, height: 6, borderRadius: 3, background: c }} />
            <div style={{ fontSize: 40, fontWeight: 800, color: I }}>{t}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 3 : carte en points + arcs entre foyers ----------
const DotMap: Generator = ({ s, f }) => {
  const ff = font('Space Grotesk');
  const e = s.energy;
  const I = ink(s);
  const blue = s.palette.find((c) => c !== s.bg && c !== I) ?? mix(s.bg, I, 0.3);
  const cols = 46, rows = 22, gx = 24, ox = 90, oy = 110;
  const blobs = [[0.22, 0.35, 0.16, 0.3], [0.3, 0.72, 0.08, 0.22], [0.52, 0.3, 0.1, 0.2], [0.55, 0.62, 0.09, 0.28], [0.75, 0.38, 0.18, 0.3], [0.85, 0.78, 0.07, 0.12]];
  const land = (c: number, r: number) => blobs.some(([bx, by, rx, ry]) => ((c / cols - bx) / rx) ** 2 + ((r / rows - by) / ry) ** 2 < 1 + 0.25 * Math.sin(c * 1.7 + r * 2.3));
  const hubs: P[] = [[9, 7], [24, 6], [35, 9], [25, 13], [14, 16], [39, 17]].map(([c, r]) => [ox + c * gx, oy + r * gx]);
  const routes = [[0, 1], [1, 2], [1, 3], [0, 4], [2, 5], [3, 5]];
  const count = Math.round(8640 * ramp(f, 10, 90, EASE.out));
  return (
    <AbsoluteFill style={{ background: s.bg, fontFamily: ff }}>
      <svg width={1280} height={720} style={abs}>
        {Array.from({ length: cols * rows }, (_, i) => {
          const c = i % cols, r = Math.floor(i / cols);
          const on = land(c, r);
          const p = ramp(f, c * 0.9 + r * 0.3, c * 0.9 + r * 0.3 + 14, EASE.back);
          const x = ox + c * gx, y = oy + r * gx;
          const near = Math.min(...hubs.map(([hx, hy]) => Math.hypot(hx - x, hy - y)));
          const wave = Math.max(0, Math.sin(near / 30 - f * 0.18 * e)) * Math.max(0, 1 - near / 160) * ramp(f, 40, 60);
          return <circle key={i} cx={x} cy={y} r={(on ? 4.5 + wave * 3 : 1.6) * p} fill={on ? mix(blue, I, 0.25 + wave * 0.75) : mix(s.bg, I, 0.15)} />;
        })}
        {routes.map(([a, b], k) => {
          const [ax, ay] = hubs[a], [bx, by] = hubs[b];
          const mx = (ax + bx) / 2, my = (ay + by) / 2 - Math.hypot(bx - ax, by - ay) * 0.35;
          const d = `M ${ax} ${ay} Q ${mx} ${my} ${bx} ${by}`;
          const p = ramp(f, 40 + k * 8, 70 + k * 8, EASE.inOut);
          const tt = ((f * 0.015 * e + k * 0.17) % 1);
          const qx = (1 - tt) ** 2 * ax + 2 * (1 - tt) * tt * mx + tt * tt * bx, qy = (1 - tt) ** 2 * ay + 2 * (1 - tt) * tt * my + tt * tt * by;
          return (
            <g key={k}>
              <path d={d} fill="none" stroke={I} strokeWidth={2} pathLength={1} strokeDasharray={`${p} 1`} />
              {p >= 1 ? <circle cx={qx} cy={qy} r={5} fill={I} /> : null}
            </g>
          );
        })}
        {hubs.map(([x, y], k) => {
          const p = ramp(f, 30 + k * 5, 44 + k * 5, EASE.back);
          const ring = ((f + k * 11) % 40) / 40;
          return (
            <g key={k}>
              <circle cx={x} cy={y} r={10 + ring * 30} fill="none" stroke={I} strokeWidth={2} opacity={(1 - ring) * p} />
              <circle cx={x} cy={y} r={10 * p} fill={I} stroke={s.bg} strokeWidth={3} />
              <g opacity={ramp(f, 60 + k * 5, 72 + k * 5)}>
                <rect x={x + 16} y={y - 34} width={64} height={28} rx={6} fill={s.bg} stroke={I} strokeWidth={1.5} />
                <text x={x + 48} y={y - 14} textAnchor="middle" fontSize={16} fontWeight={700} fill={I}>{Math.round((12 + rnd(s, k) * 80) * ramp(f, 60 + k * 5, 90 + k * 5))}</text>
              </g>
            </g>
          );
        })}
      </svg>
      <div style={{ ...abs, left: 90, top: 34, fontSize: 56, fontWeight: 700, color: I, letterSpacing: -1, fontVariantNumeric: 'tabular-nums' }}>{fmt(count)}</div>
      <div style={{ ...abs, right: 90, top: 50, display: 'flex', gap: 30, fontSize: 22, color: mix(s.bg, I, 0.6) }}>
        <span>{String(6 * ramp(f, 30, 60) | 0).padStart(2, '0')} ●</span>
        <span>{String(6 * ramp(f, 40, 100) | 0).padStart(2, '0')} ⌒</span>
      </div>
      <div style={{ ...abs, left: 90, right: 90, bottom: 60, height: 3, background: mix(s.bg, I, 0.1) }}>
        <div style={{ width: `${ramp(f, 10, 140, EASE.inOut) * 100}%`, height: '100%', background: I }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- 4 : tableau de bord en cartes (jauge, gaufre, sparkline) ----------
const Dashboard: Generator = ({ s, f }) => {
  const ff = font('Outfit');
  const e = s.energy;
  const I = ink(s);
  const [A, B, C] = [s.accents[0], s.accents[1] ?? s.accents[0], s.accents[3] ?? I];
  const card = (i: number): React.CSSProperties => {
    const p = ramp(f, i * 5, 22 + i * 5, EASE.back);
    return { ...abs, top: 120, width: 340, height: 480, left: 90 + i * 380, borderRadius: 28, background: mix(s.bg, '#ffffff', 0.55), boxShadow: `0 20px 50px ${mix(s.bg, '#000000', 0.25)}55`, transform: `translateY(${(1 - p) * 80}px) scale(${0.9 + 0.1 * p})`, opacity: clamp01(p * 2), overflow: 'hidden' };
  };
  const g = ramp(f, 20, 70, EASE.out) * 0.78 + 0.03 * Math.sin(f * 0.25 * e) * ramp(f, 70, 80);
  const filled = Math.round(64 * ramp(f, 24, 90, EASE.inOut));
  const spark = Array.from({ length: 16 }, (_, i) => [24 + i * 19, 110 - (0.3 + 0.5 * (i / 15) + 0.18 * Math.sin(i * 1.4 + s.seed)) * 90] as P);
  const sd = ramp(f, 30, 80, EASE.inOut);
  return (
    <AbsoluteFill style={{ background: s.bg, fontFamily: ff }}>
      {/* jauge */}
      <div style={card(0)}>
        <svg width={340} height={300} style={abs}>
          <path d={arc(170, 200, 120, Math.PI * 0.75, Math.PI * 2.25)} fill="none" stroke={mix(s.bg, I, 0.1)} strokeWidth={26} strokeLinecap="round" />
          <path d={arc(170, 200, 120, Math.PI * 0.75, Math.PI * 0.75 + Math.max(0.01, g) * Math.PI * 1.5)} fill="none" stroke={A} strokeWidth={26} strokeLinecap="round" />
          {Array.from({ length: 11 }, (_, k) => { const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5; return <line key={k} x1={170 + Math.cos(a) * 88} y1={200 + Math.sin(a) * 88} x2={170 + Math.cos(a) * 96} y2={200 + Math.sin(a) * 96} stroke={mix(s.bg, I, 0.4)} strokeWidth={2} />; })}
          <g transform={`rotate(${135 + g * 270} 170 200)`}><path d="M 170 192 L 250 200 L 170 208 Z" fill={I} /></g>
          <circle cx={170} cy={200} r={14} fill={I} />
        </svg>
        <div style={{ ...abs, left: 0, right: 0, top: 300, textAlign: 'center', fontSize: 84, fontWeight: 700, color: I, fontVariantNumeric: 'tabular-nums' }}>{Math.round(g * 100)}<span style={{ fontSize: 40, color: A }}>%</span></div>
        <div style={{ ...abs, left: 0, right: 0, top: 410, textAlign: 'center', fontSize: 22, color: mix(s.bg, I, 0.5) }}>0 — 100</div>
      </div>
      {/* gaufre */}
      <div style={card(1)}>
        <div style={{ ...abs, left: 40, top: 40, display: 'grid', gridTemplateColumns: 'repeat(10, 22px)', gap: 4 }}>
          {Array.from({ length: 100 }, (_, i) => {
            const on = i < filled;
            const just = on && i > filled - 6;
            return <div key={i} style={{ width: 22, height: 22, borderRadius: i % 2 ? 11 : 5, background: on ? (i < 40 ? A : B) : mix(s.bg, I, 0.08), transform: `scale(${just ? 1.2 : 1})` }} />;
          })}
        </div>
        <div style={{ ...abs, left: 40, top: 330, fontSize: 84, fontWeight: 700, color: I, fontVariantNumeric: 'tabular-nums' }}>{filled}<span style={{ fontSize: 34, color: mix(s.bg, I, 0.4) }}>/100</span></div>
        <div style={{ ...abs, left: 40, top: 430, display: 'flex', gap: 20, fontSize: 22, color: I }}>
          <span><span style={{ color: A }}>●</span> {Math.min(40, filled)}</span><span><span style={{ color: B }}>●</span> {Math.max(0, filled - 40)}</span>
        </div>
      </div>
      {/* sparkline */}
      <div style={card(2)}>
        <div style={{ ...abs, left: 36, top: 40, fontSize: 84, fontWeight: 700, color: I, fontVariantNumeric: 'tabular-nums' }}>{fmt(4.8 * ramp(f, 30, 80, EASE.out), 1)}k</div>
        <div style={{ ...abs, left: 40, top: 150, padding: '6px 16px', borderRadius: 20, background: C, color: lum(C) > 0.4 ? '#1d1d1f' : '#fff', fontSize: 22, fontWeight: 600, transform: `scale(${ramp(f, 60, 72, EASE.back)})` }}>▲ 21%</div>
        <svg width={340} height={200} style={{ ...abs, left: 0, top: 230 }}>
          <path d={smooth(spark) + ` L ${spark[15][0]} 140 L 24 140 Z`} fill={B} opacity={0.25 * sd} />
          <path d={smooth(spark)} fill="none" stroke={B} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={`${sd} 1`} />
          <circle cx={spark[15][0]} cy={spark[15][1]} r={9 * ramp(f, 78, 88, EASE.back) * (1 + 0.2 * Math.sin(f * 0.3))} fill={B} />
          {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={24 + k * 50} y={160 - 30 * (0.4 + 0.6 * rnd(s, k)) * ramp(f, 40 + k * 4, 60 + k * 4, EASE.back)} width={30} height={30 * (0.4 + 0.6 * rnd(s, k)) * ramp(f, 40 + k * 4, 60 + k * 4, EASE.back)} rx={4} fill={mix(s.bg, I, 0.18)} />)}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 5 : course de barres horizontales qui se reclassent ----------
const Race: Generator = ({ s, f }) => {
  const ff = font('Barlow Condensed');
  const I = ink(s);
  const cols = [s.accents[0], s.accents[1], s.accents[2] ?? I, s.accents[3] ?? I, s.accents[4] ?? I, mix(s.bg, I, 0.35)];
  const n = 6;
  const t = clamp01(f / 140) * 5;
  const val = (i: number, tt: number) => 20 + i * 7 + tt * (8 + rnd(s, i) * 14) + 6 * Math.sin(tt * (0.8 + rnd(s, i + 9)) + i * 2);
  const vs = Array.from({ length: n }, (_, i) => val(i, t));
  const rank = vs.map((v) => vs.filter((w) => w > v).length);
  // position lissée : moyenne de rangs proches dans le temps
  const smoothRank = (i: number) => {
    let sum = 0, k = 0;
    for (let d = -4; d <= 4; d++) { const tt = clamp01((f + d) / 140) * 5; const v = Array.from({ length: n }, (_, j) => val(j, tt)); sum += v.filter((w) => w > v[i]).length; k++; }
    return sum / k;
  };
  const max = Math.max(...vs);
  const year = 2019 + Math.floor(t);
  return (
    <AbsoluteFill style={{ background: s.bg, fontFamily: ff }}>
      {[0, 1, 2, 3, 4].map((k) => (
        <div key={k} style={{ ...abs, left: 160 + k * 230, top: 110, bottom: 90, width: 1, background: mix(s.bg, I, 0.1) }} />
      ))}
      {vs.map((v, i) => {
        const r = smoothRank(i);
        const y = 130 + r * 80;
        const inP = ramp(f, i * 3, 20 + i * 3, EASE.out);
        const w = (v / max) * 860 * inP;
        return (
          <div key={i} style={{ ...abs, left: 70, top: y, height: 60, display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 60, fontSize: 30, fontWeight: 600, color: mix(s.bg, I, 0.5), textAlign: 'right' }}>{String(rank[i] + 1).padStart(2, '0')}</div>
            <div style={{ width: w, height: 52, borderRadius: 6, background: cols[i], position: 'relative', boxShadow: rank[i] === 0 ? `0 10px 30px ${mix(cols[i], s.bg, 0.3)}66` : undefined }}>
              <div style={{ ...abs, right: 14, top: 8, width: 36, height: 36, borderRadius: 18, border: `3px solid ${lum(cols[i]) > 0.4 ? '#1d1d1f' : '#fff'}`, opacity: 0.8 }} />
            </div>
            <div style={{ fontSize: 40, fontWeight: 700, color: I, fontVariantNumeric: 'tabular-nums' }}>{fmt(v * 10 * inP, 0)}</div>
          </div>
        );
      })}
      <div style={{ ...abs, right: 80, bottom: 60, fontSize: 150, fontWeight: 700, lineHeight: 1, color: mix(s.bg, I, 0.14), fontVariantNumeric: 'tabular-nums' }}>{year}</div>
      <div style={{ ...abs, left: 150, right: 80, top: 60, height: 6, borderRadius: 3, background: mix(s.bg, I, 0.08) }}>
        <div style={{ width: `${(t / 5) * 100}%`, height: '100%', borderRadius: 3, background: cols[0] }} />
        {[0, 1, 2, 3, 4, 5].map((k) => <div key={k} style={{ ...abs, left: `${k * 20}%`, top: -5, width: 16, height: 16, marginLeft: -8, borderRadius: 8, background: t >= k ? cols[0] : s.bg, border: `2px solid ${cols[0]}` }} />)}
      </div>
    </AbsoluteFill>
  );
};

const VARIANTS = [Bars, Donut, Lines, DotMap, Dashboard, Race];
export const Gen: Generator = ({ s, f }) => {
  const V = VARIANTS[((s.variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  return <V s={s} f={f} />;
};
