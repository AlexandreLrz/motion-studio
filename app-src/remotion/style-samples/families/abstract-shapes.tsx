// Famille « abstract-shapes » : formes géométriques franches qui se composent, pivotent, glissent et se transforment en rythme.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Generator, StyleSpec } from '../types';
import { W, H, FRAMES, acc, rnd, mix, shade } from '../types';
import { ramp, EASE, morphPath } from '../../kit';
import { TAU, ids, url, Blur, Svg, Grain, lum } from './_c-utils';

type V = React.FC<{ s: StyleSpec; f: number }>;
/** Pas rythmé : n entier + transition adoucie sur une fraction de la mesure. */
const step = (f: number, period: number, frac = 0.55, ease = EASE.inOut) => { const n = Math.floor(f / period); return n + ease(Math.min(1, (f - n * period) / (period * frac))); };
const beat = (s: StyleSpec) => Math.round(36 / s.energy);

// Formes unitaires (centrées en 0, rayon ~100) — chaînes constantes pour le cache du morphing.
const SQ = 'M-90,-90L90,-90L90,90L-90,90Z';
const CI = 'M100,0A100,100 0 1 1 -100,0A100,100 0 1 1 100,0Z';
const TR = 'M0,-105L100,80L-100,80Z';
const QC = 'M-90,-90L90,-90A180,180 0 0 1 -90,90Z';
const HC = 'M-100,20A100,100 0 0 1 100,20Z';
const PL = 'M-40,-100L40,-100A40,40 0 0 1 80,-60L80,60A40,40 0 0 1 40,100L-40,100A40,40 0 0 1 -80,60L-80,-60A40,40 0 0 1 -40,-100Z';

// 0 — Grille Bauhaus : chaque case porte une forme qui pivote d'un quart de tour, en vague diagonale.
const BauhausGrid: V = ({ s, f }) => {
  const id = ids(s); const B = beat(s);
  const nx = 5, ny = 3, c = 172, g = 14, x0 = (W - nx * c - (nx - 1) * g) / 2, y0 = (H - ny * c - (ny - 1) * g) / 2;
  const pal = [acc(s, 0), acc(s, 1), acc(s, 2), shade(acc(s, 1), -0.45), mix(s.bg, acc(s, 1), 0.25)];
  const shapes = [QC, HC, CI, TR];
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs><Blur id={id('sh')} sd={10} /></defs>
        {Array.from({ length: nx * ny }, (_, k) => {
          const i = k % nx, j = Math.floor(k / nx);
          const x = x0 + i * (c + g), y = y0 + j * (c + g);
          const pop = ramp(f, (i + j) * 3, (i + j) * 3 + 20, EASE.back);
          const turn = step(Math.max(0, f - (i + j) * 4), B) * (k % 3 === 0 ? -90 : 90);
          const ti = (k * 3 + 1) % 5; let si = (k * 2 + 2 + Math.floor(f / (B * 2))) % 5; if (si === ti) si = (si + 1) % 5;
          const tileC = pal[ti], shC = pal[si];
          const sd = shapes[(k + Math.floor(rnd(s, k) * 4)) % 4];
          return (
            <g key={k} transform={`translate(${x + c / 2} ${y + c / 2}) scale(${pop})`}>
              <rect x={-c / 2} y={-c / 2} width={c} height={c} rx={6} fill={tileC} />
              <g clipPath={url(id('clip'))}>
                <g transform={`rotate(${turn}) scale(${c / 200})`}>
                  <path d={sd} fill="#000" opacity={0.25} transform="translate(8 10)" filter={url(id('sh'))} />
                  <path d={sd} fill={shC} />
                </g>
              </g>
            </g>
          );
        })}
        <clipPath id={id('clip')}><rect x={-c / 2} y={-c / 2} width={c} height={c} rx={6} /></clipPath>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} />
    </AbsoluteFill>
  );
};

// 1 — Disque scindé : un grand disque s'ouvre en deux moitiés, révèle un carré qui tourne, puis se referme pivoté.
const SplitDisc: V = ({ s, f }) => {
  const id = ids(s); const P = Math.round(75 / Math.max(0.8, s.energy * 0.85));
  const n = Math.floor(f / P), p = (f % P) / P;
  const open = ramp(p, 0.05, 0.35, EASE.out) * (1 - ramp(p, 0.65, 0.92, EASE.inOut));
  const rot = n * 90 + 90 * ramp(p, 0.3, 0.7, EASE.inOut);
  const cx = W / 2, cy = H / 2, R = 200;
  const c1 = shade(acc(s, 2), 0.25), c2 = acc(s, 1), c3 = acc(s, 0);
  const orbit = Array.from({ length: 8 }, (_, i) => { const a = (f / FRAMES) * TAU * s.energy * 0.5 + (i / 8) * TAU; return { x: cx + Math.cos(a) * 330, y: cy + Math.sin(a) * 300 * 0.6, r: i % 2 ? 7 : 12 }; });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, ${shade(s.bg, 0.08)}, ${s.bg} 70%)` }}>
      <Svg>
        <defs>
          <linearGradient id={id('a')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 0.3)} /><stop offset="1" stopColor={c2} /></linearGradient>
          <linearGradient id={id('b')} x1="1" y1="1" x2="0" y2="0"><stop offset="0" stopColor={c3} /><stop offset="1" stopColor={c2} /></linearGradient>
          <Blur id={id('sh')} sd={24} />
        </defs>
        <circle cx={cx} cy={cy} r={R + 70} fill="none" stroke={c2} strokeWidth={1} strokeDasharray="3 9" transform={`rotate(${f * 0.4} ${cx} ${cy})`} />
        {orbit.map((o, i) => <circle key={i} cx={o.x} cy={o.y} r={o.r} fill={i % 3 ? c2 : c1} />)}
        <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
          <g transform={`rotate(${-rot * 1.5 + 45}) scale(${0.35 + open * 0.5})`}>
            <rect x={-110} y={-110} width={220} height={220} fill={c1} />
            <rect x={-110} y={-110} width={220} height={110} fill="#fff" opacity={0.12} />
            <circle r={36} fill={s.bg} />
          </g>
          <g transform={`translate(0 ${-open * 135})`}>
            <path d={`M${-R},0A${R},${R} 0 0 1 ${R},0Z`} fill="#000" opacity={0.4} filter={url(id('sh'))} transform="translate(0 20)" />
            <path d={`M${-R},0A${R},${R} 0 0 1 ${R},0Z`} fill={url(id('a'))} />
          </g>
          <g transform={`translate(0 ${open * 135})`}>
            <path d={`M${-R},0A${R},${R} 0 0 0 ${R},0Z`} fill="#000" opacity={0.4} filter={url(id('sh'))} transform="translate(0 20)" />
            <path d={`M${-R},0A${R},${R} 0 0 0 ${R},0Z`} fill={url(id('b'))} />
            <rect x={-R} y={-3} width={R * 2} height={6} fill={c1} opacity={0.6} />
          </g>
        </g>
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.1} />
    </AbsoluteFill>
  );
};

// 2 — Composition suisse : une forme bleue se transforme (cercle → carré → triangle), une barre noire la balaie, une bille court sur un rail.
const Swiss: V = ({ s, f }) => {
  const id = ids(s); const B = Math.round(50 / s.energy);
  const blue = acc(s, 0), ink = acc(s, 1), mid = acc(s, 2), light = acc(s, 4);
  const seq = [CI, SQ, TR, CI];
  const n = Math.floor(f / B) % 3, p = EASE.inOut(Math.min(1, (f % B) / (B * 0.5)));
  const d = morphPath(seq[n], seq[n + 1], p, 120);
  const cx = 470, cy = 360;
  const barA = -30 + step(f, B, 0.5, EASE.back) * 45;
  const railX = 800 + (0.5 - 0.5 * Math.cos((f / FRAMES) * TAU * Math.max(1, Math.round(s.energy)))) * 340;
  const bounce = Math.abs(Math.sin((f / FRAMES) * TAU * 3 * s.energy)) * 90;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs><Blur id={id('sh')} sd={18} /></defs>
        {[160, 470, 800, 1140].map((x) => <line key={x} x1={x} x2={x} y1={0} y2={H} stroke={ink} strokeOpacity={0.12} />)}
        {[120, 360, 600].map((y) => <line key={y} y1={y} y2={y} x1={0} x2={W} stroke={ink} strokeOpacity={0.12} />)}
        <circle cx={cx} cy={cy} r={250} fill={light} opacity={0.6} />
        <path d={d} transform={`translate(${cx + 14} ${cy + 22}) scale(2.1) rotate(${f * 0.5})`} fill="#000" opacity={0.2} filter={url(id('sh'))} />
        <path d={d} transform={`translate(${cx} ${cy}) scale(2.1) rotate(${f * 0.5})`} fill={blue} />
        <g transform={`rotate(${barA} ${cx} ${cy})`}>
          <rect x={cx - 20} y={cy - 300} width={40} height={300} fill={ink} />
          <circle cx={cx} cy={cy} r={34} fill={ink} /><circle cx={cx} cy={cy} r={12} fill={s.bg} />
        </g>
        <rect x={780} y={560} width={400} height={14} fill={ink} />
        <circle cx={railX} cy={520 - bounce} r={40} fill={mid} />
        <ellipse cx={railX} cy={556} rx={40 - bounce * 0.2} ry={6} fill={ink} opacity={0.25} />
        <rect x={900} y={140} width={180} height={180} fill="none" stroke={ink} strokeWidth={10} transform={`rotate(${-step(f, B, 0.5) * 90} 990 230)`} />
        <rect x={960} y={200} width={60} height={60} fill={blue} transform={`rotate(${step(f, B, 0.5) * 45} 990 230)`} />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.08} blend="multiply" />
    </AbsoluteFill>
  );
};

// 3 — Rebonds : une famille de formes rebondit sur une ligne de sol, écrasement et étirement à l'impact.
const Bounce: V = ({ s, f }) => {
  const id = ids(s); const ground = 540; const k = Math.max(2, Math.round(s.energy * 3));
  const items = [PL, HC, CI, SQ, TR];
  const cols = [acc(s, 0), acc(s, 2), acc(s, 4), acc(s, 3), acc(s, 1)];
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${s.bg} 0%, ${mix(s.bg, acc(s, 2), 0.25)} 100%)` }}>
      <Svg>
        <defs><Blur id={id('sh')} sd={8} /></defs>
        <rect x={0} y={ground} width={W} height={H - ground} fill={mix(s.bg, acc(s, 3), 0.18)} />
        <line x1={0} x2={W} y1={ground} y2={ground} stroke={acc(s, 1)} strokeWidth={3} />
        {items.map((d, i) => {
          const x = 200 + i * 220;
          const ph = ((f / FRAMES) * k + i * 0.17) % 1;
          const h = 4 * ph * (1 - ph);
          const sq = ph < 0.1 ? 1 - ph / 0.1 : ph > 0.9 ? (ph - 0.9) / 0.1 : 0;
          const sy = 1 - 0.32 * sq + 0.12 * h, sx = 1 + 0.3 * sq - 0.06 * h;
          const y = ground - 95 * sy - h * 250;
          const spin = ph * (i % 2 ? 180 : -90) * (i === 2 ? 0 : 1);
          return (
            <g key={i}>
              <ellipse cx={x} cy={ground + 6} rx={70 * (1 - h * 0.5)} ry={8} fill={acc(s, 1)} opacity={0.25 * (1 - h * 0.6)} filter={url(id('sh'))} />
              <g transform={`translate(${x} ${y}) scale(${sx * 0.95} ${sy * 0.95}) rotate(${spin})`}>
                <path d={d} fill={cols[i]} />
                <path d={d} fill="#fff" opacity={0.18} transform="translate(-14 -14) scale(0.7)" />
              </g>
            </g>
          );
        })}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.06} blend="multiply" />
    </AbsoluteFill>
  );
};

// 4 — Constructiviste : composition diagonale, disque rouge, bandes qui glissent, demi-disque qui bascule.
const Construct: V = ({ s, f }) => {
  const id = ids(s); const B = beat(s);
  const red = acc(s, 0), dark = acc(s, 1), mid = acc(s, 2), white = acc(s, 3), pale = acc(s, 4);
  const intro = (d: number) => ramp(f, d, d + 26, EASE.out);
  const slide = (f / FRAMES) * 120 * s.energy;
  const wedge = step(f, B, 0.5, EASE.back) * 180;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        <defs><Blur id={id('sh')} sd={14} /></defs>
        <g transform={`rotate(-24 ${W / 2} ${H / 2})`}>
          <rect x={-300 + (1 - intro(0)) * -1200 + slide} y={300} width={1700} height={70} fill={white} />
          <rect x={-200 - (1 - intro(6)) * -1400 - slide * 1.4} y={392} width={1500} height={22} fill={mid} />
          <rect x={-100 + (1 - intro(10)) * -1400 + slide * 0.6} y={250} width={1300} height={10} fill={pale} />
          {Array.from({ length: 9 }, (_, i) => { const x = ((i * 190 + f * 4 * s.energy) % 1900) - 300; return <rect key={i} x={x} y={318} width={34} height={34} fill={i % 3 ? dark : red} />; })}
        </g>
        <circle cx={430} cy={300} r={190 * intro(4)} fill={red} />
        <circle cx={430} cy={300} r={190 * intro(4)} fill="#000" opacity={0.2} transform="translate(0 0)" clipPath={url(id('half'))} />
        <clipPath id={id('half')}><rect x={430} y={0} width={400} height={H} /></clipPath>
        <g transform={`translate(880 470) rotate(${wedge}) scale(${intro(12)})`}>
          <path d="M-130,0A130,130 0 0 1 130,0Z" fill={white} />
          <path d="M-130,0A130,130 0 0 0 130,0Z" fill={mid} />
          <circle r={18} fill={red} />
        </g>
        <rect x={1000} y={120} width={120} height={120} fill="none" stroke={red} strokeWidth={8} transform={`rotate(${-step(f, B) * 45} 1060 180)`} opacity={intro(16)} />
        <circle cx={240} cy={560} r={30} fill={white} opacity={intro(18)} transform={`translate(${Math.sin((f / FRAMES) * TAU * 2) * 30} 0)`} />
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.1} />
    </AbsoluteFill>
  );
};

// 5 — Mosaïque : une grille de tuiles colorées dont les formes se transforment en vague (cercle → carré → triangle → arche).
const Mosaic: V = ({ s, f }) => {
  const id = ids(s); const P = Math.round(48 / s.energy);
  const seq = [CI, SQ, TR, HC, QC];
  const nx = 8, ny = 4, c = 132, g = 10, x0 = (W - nx * c - (nx - 1) * g) / 2, y0 = (H - ny * c - (ny - 1) * g) / 2;
  const cols = [acc(s, 0), acc(s, 1), acc(s, 2), acc(s, 3), acc(s, 4)];
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <Svg>
        {Array.from({ length: nx * ny }, (_, k) => {
          const i = k % nx, j = Math.floor(k / nx);
          const fl = Math.max(0, f - (i * 3 + j * 4));
          const n = Math.floor(fl / P), p = EASE.inOut(Math.min(1, (fl % P) / (P * 0.6)));
          const a = (n + k) % seq.length, b = (n + k + 1) % seq.length;
          const d = morphPath(seq[a], seq[b], p, 90);
          const tile = cols[(k * 2 + j) % 5]; let sh = cols[(k * 2 + j + 2 + n) % 5];
          if (Math.abs(lum(sh) - lum(tile)) < 0.08) sh = s.dark ? '#ffffff' : s.fg;
          const x = x0 + i * (c + g) + c / 2, y = y0 + j * (c + g) + c / 2;
          return (
            <g key={k} transform={`translate(${x} ${y}) scale(${ramp(f, k, k + 18, EASE.back)})`}>
              <rect x={-c / 2} y={-c / 2} width={c} height={c} rx={c * 0.18} fill={tile} />
              <path d={d} fill={sh} transform={`scale(${c / 280}) rotate(${(n + p) * 90 * (k % 2 ? 1 : -1)})`} />
            </g>
          );
        })}
      </Svg>
      <Grain id={id('gr')} f={f} opacity={0.05} blend="multiply" />
    </AbsoluteFill>
  );
};

const VARIANTS: V[] = [BauhausGrid, SplitDisc, Swiss, Bounce, Construct, Mosaic];
export const Gen: Generator = ({ s, f }) => { const C = VARIANTS[((s.variant % 6) + 6) % 6]; return <C s={s} f={f} />; };
