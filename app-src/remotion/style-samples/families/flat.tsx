// Famille « flat » : icônes et objets en flat design, ombres longues ou aucune, transformations rebondissantes.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp } from '../../kit';
import { FRAMES, type StyleSpec, type Generator } from '../types';
import { Svg, ph, cyc, TAU, shade, mix, pick, rr, star, poly, hash, type V2 } from './_d-utils';

const bounce = (f: number, a: number, d = 16) => ramp(f, a, a + d, EASE.back);
/** Écrasement/étirement après un rebond (amorti). */
const jiggle = (f: number, a: number, k = 0.22) => { const t = f - a; return t < 0 ? 0 : Math.sin(t * 0.55) * Math.exp(-t * 0.12) * k; };

// ---------- icônes (centrées, ~120 px) ----------
type Ico = (c: string, c2: string) => React.ReactNode;
const ICONS: Ico[] = [
  (c, c2) => <g><path d="M 0 -62 A 44 44 0 0 1 26 18 L 22 34 L -22 34 L -26 18 A 44 44 0 0 1 0 -62 Z" fill={c} /><rect x={-22} y={38} width={44} height={12} rx={4} fill={c2} /><rect x={-16} y={54} width={32} height={10} rx={4} fill={c2} /><path d="M -10 -10 l 10 14 l 10 -14" fill="none" stroke={c2} strokeWidth={6} strokeLinecap="round" /></g>,
  (c, c2) => <g><path d="M -42 -30 H 34 L 28 44 Q 26 56 14 56 H -30 Q -40 56 -40 44 Z" fill={c} /><path d="M 32 -14 q 34 0 30 26 q -4 22 -34 20" fill="none" stroke={c} strokeWidth={12} /><rect x={-50} y={-38} width={92} height={12} rx={6} fill={c2} />{[-16, 4].map((x) => <path key={x} d={`M ${x} -48 q 10 -12 0 -24 q -10 -12 0 -22`} fill="none" stroke={c2} strokeWidth={6} strokeLinecap="round" />)}</g>,
  (c, c2) => <g transform="rotate(35)"><path d="M 0 -70 C 30 -40 30 10 22 40 H -22 C -30 10 -30 -40 0 -70 Z" fill={c} /><circle cx={0} cy={-14} r={13} fill={c2} /><path d="M -22 10 L -44 44 L -20 40 Z M 22 10 L 44 44 L 20 40 Z" fill={c2} /><path d="M -12 44 L 0 70 L 12 44 Z" fill={c2} /></g>,
  (c, c2) => <g><path d={rr(-56, -40, 112, 80, 10)} fill={c} /><path d="M -56 -32 L 0 8 L 56 -32" fill="none" stroke={c2} strokeWidth={10} strokeLinejoin="round" /></g>,
  (c, c2) => <g><path d="M 0 52 C -70 6 -46 -56 0 -22 C 46 -56 70 6 0 52 Z" fill={c} /><ellipse cx={-24} cy={-14} rx={10} ry={6} fill={c2} transform="rotate(-30 -24 -14)" /></g>,
  (c, c2) => <g><circle r={50} fill={c} /><path d="M 0 -30 V 0 L 22 14" fill="none" stroke={c2} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" /></g>,
];

// ---------- V0 : badges à ombre longue, icônes qui se transforment ----------
const Badges: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const cols = [pick(s, 0), pick(s, 2), pick(s, 1)];
  const ink = s.palette.find((c) => c === '#281808') ?? shade(s.bg, -0.8);
  const xs = [330, 640, 950]; const R = [120, 150, 120];
  const n = cyc(s, 2); const T = FRAMES / (n * 2);
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <defs>{xs.map((x, i) => <clipPath key={i} id={`fl0-c${i}`}><circle cx={x} cy={360} r={R[i]} /></clipPath>)}</defs>
      {xs.map((x, i) => {
        const a0 = 4 + i * 7; const k = bounce(f, a0, 18); const j = jiggle(f, a0 + 18);
        const swapIdx = Math.floor(Math.max(0, f - 30 - i * 6) / T); const ft = (Math.max(0, f - 30 - i * 6) % T);
        const flip = f > 30 + i * 6 ? Math.abs(Math.cos(Math.min(1, ft / 12) * Math.PI)) : 1; const iconK = ft < 6 && f > 30 ? 1 - ft / 6 : Math.min(1, (ft) / 6) || 1;
        void iconK;
        const ico = ICONS[(i * 2 + swapIdx) % ICONS.length];
        const c = cols[i]; const dark = shade(c, -0.25);
        const icoCol = mix(s.bg, '#ffffff', 0.4), ic2 = ink;
        return (
          <g key={i} transform={`translate(${x} 360) scale(${k * (1 + j)} ${k * (1 - j)}) translate(${-x} -360)`}>
            <circle cx={x} cy={360} r={R[i]} fill={c} />
            <g clipPath={`url(#fl0-c${i})`}>
              <g transform={`translate(${x} 360) scale(${flip} 1)`}>
                {Array.from({ length: 34 }, (_, q) => <g key={q} transform={`translate(${(q + 1) * 5} ${(q + 1) * 5}) scale(1.3)`}>{ico(dark, dark)}</g>)}
              </g>
            </g>
            <g transform={`translate(${x} 360) scale(${flip * 1.3} 1.3)`}>{ico(icoCol, ic2)}</g>
          </g>
        );
      })}
      {/* petits éléments décoratifs */}
      {Array.from({ length: 8 }, (_, i) => {
        const x = 120 + i * 150 + (i % 2) * 30, y = i % 2 ? 140 : 600; const k = bounce(f, 20 + i * 4, 12) * (1 + 0.15 * Math.sin(ph(s, f, 2, i)));
        return <g key={i} transform={`translate(${x} ${y}) scale(${k}) rotate(${f * (i % 2 ? 1 : -1)})`}>{i % 3 === 0 ? <path d={star(0, 0, 16, 7, 4)} fill={cols[1]} /> : i % 3 === 1 ? <circle r={9} fill={cols[2]} /> : <rect x={-10} y={-3} width={20} height={6} rx={3} fill={cols[0]} />}</g>;
      })}
      <rect x={480} y={560} width={320 * ramp(f, 30, 70, EASE.inOut)} height={12} rx={6} fill={ink} opacity={0.85} />
      <rect x={540} y={588} width={200 * ramp(f, 40, 80, EASE.inOut)} height={10} rx={5} fill={cols[1]} />
    </Svg>
  );
};

// ---------- V1 : météo qui se transforme (soleil → nuage → pluie → arc-en-ciel) ----------
const Weather: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const A = (k: number) => s.accents[k] ?? pick(s, k); const red = A(1), yel = mix(A(0), A(1), 0.4), teal = A(2), tan = A(3), vio = A(4);
  const stages = 4; const T = FRAMES / stages; const fs = (f + 22) % FRAMES; const st = Math.floor(fs / T); const t = (fs % T) / T;
  const inK = ramp(t, 0, 0.25, EASE.back); const outK = 1 - ramp(t, 0.85, 1, EASE.in);
  const k = inK * outK; const sq = jiggle(t * T, 0, 0.18);
  const cx = 640, cy = 330;
  const sun = (r: number) => <g>
    {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + f * 0.02; const L = 40 + 10 * Math.sin(f * 0.15 + i); return <path key={i} d={rr(-8, -r - 30 - L, 16, L, 8)} fill={yel} transform={`rotate(${(a * 180) / Math.PI})`} />; })}
    <circle r={r} fill={yel} /><circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.5} fill={shade(yel, 0.25)} opacity={0.6} />
  </g>;
  const cloud = (c: string, sc = 1) => <g transform={`scale(${sc})`}><circle cx={-70} cy={20} r={60} fill={c} /><circle cx={10} cy={-20} r={90} fill={c} /><circle cx={90} cy={26} r={56} fill={c} /><rect x={-130} y={20} width={276} height={60} rx={30} fill={c} /></g>;
  const cloudC = mix(teal, '#ffffff', 0.3);
  let scene: React.ReactNode = null;
  if (st === 0) scene = sun(120);
  if (st === 1) scene = <g>{<g transform="translate(110 -80) scale(0.55)">{sun(110)}</g>}{cloud(cloudC)}</g>;
  if (st === 2) scene = <g>{Array.from({ length: 9 }, (_, i) => { const d = ((t * T * 9 + i * 23) % 120); return <path key={i} d="M 0 -18 C 10 -2 12 6 0 12 C -12 6 -10 -2 0 -18 Z" fill={teal} transform={`translate(${-110 + i * 28} ${90 + d})`} opacity={1 - d / 120} />; })}{cloud(mix(teal, vio, 0.4))}</g>;
  if (st === 3) scene = <g>{[red, yel, teal, vio].map((c, i) => { const r = 200 - i * 34; const p = ramp(t, 0.05 + i * 0.06, 0.4 + i * 0.06, EASE.out); return <path key={i} d={`M ${-r} 80 A ${r} ${r} 0 0 1 ${r} 80`} fill="none" stroke={c} strokeWidth={30} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 1`} />; })}<g transform="translate(-200 80)">{cloud(cloudC, 0.45)}</g><g transform="translate(200 80)">{cloud(cloudC, 0.45)}</g></g>;
  // pastilles d'étape
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={cx} cy={cy} r={260} fill={mix(s.bg, [yel, teal, vio, red][st], 0.18)} />
      <g transform={`translate(${cx} ${cy}) scale(${k * (1 + sq)} ${k * (1 - sq)})`}>{scene}</g>
      <ellipse cx={cx} cy={620} rx={180 * (0.6 + 0.4 * k)} ry={14} fill={tan} opacity={0.35} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={565 + i * 50} cy={668} r={i === st ? 12 : 7} fill={i === st ? red : mix(s.bg, tan, 0.5)} />)}
      {/* confettis flottants */}
      {Array.from({ length: 10 }, (_, i) => { const x = 100 + i * 120 + Math.sin(f * 0.03 + i) * 20; const y = (i % 2 ? 140 : 560) + Math.sin(ph(s, f, 1, i)) * 18; return <g key={i} transform={`translate(${x} ${y}) rotate(${f + i * 40})`}>{i % 2 ? <rect x={-12} y={-12} width={24} height={24} rx={6} fill={[red, teal, vio, tan][i % 4]} opacity={0.5} /> : <circle r={10} fill={[yel, teal, red][i % 3]} opacity={0.5} />}</g>; })}
    </Svg>
  );
};

// ---------- V2 : paysage plat (montagnes bicolores, montgolfière) ----------
const Landscape: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const sand = pick(s, 0), sage = pick(s, 1), pale = pick(s, 2), white = s.palette.find((c) => c === '#d8d8d8') ?? '#e6e6e6', ink = s.palette.find((c) => c === '#282828') ?? shade(s.bg, -0.7);
  const sunY = lerp(420, 210, ramp(f, 0, 60, EASE.out));
  const mtn = (x: number, w: number, h: number, base: number, c: string, i: number) => {
    const k = bounce(f, 6 + i * 6, 20); const top: V2 = [x, base - h * k];
    const snowY = top[1] + h * 0.28 * k;
    return <g key={i}>
      <path d={poly([[x - w / 2, base], top, [x + w / 2, base]])} fill={c} />
      <path d={poly([top, [x + w / 2, base], [x + w * 0.08, base]])} fill={shade(c, -0.15)} />
      <path d={`M ${top[0]} ${top[1]} L ${x - (w / 2) * 0.28} ${snowY} L ${x - w * 0.06} ${snowY - 14} L ${x + w * 0.04} ${snowY + 6} L ${x + (w / 2) * 0.28} ${snowY} Z`} fill={white} opacity={k} />
    </g>;
  };
  const trees = Array.from({ length: 9 }, (_, i) => { const x = 90 + i * 140 + hash(i, 4) * 30; const k = bounce(f, 30 + i * 4, 14); const j = jiggle(f, 44 + i * 4, 0.25); const h = 80 + hash(i, 7) * 50; return <g key={i} transform={`translate(${x} 600) scale(${k * (1 - j)} ${k * (1 + j)})`}><rect x={-5} y={-30} width={10} height={30} fill={ink} /><path d={poly([[-30, -26], [0, -26 - h], [30, -26]])} fill={i % 2 ? sage : shade(sage, -0.2)} /><path d={poly([[0, -26 - h], [30, -26], [0, -26]])} fill={shade(sage, -0.35)} /></g>; });
  const bb = Math.sin(ph(s, f, 1)) * 16; const bx = lerp(820, 900, ramp(f, 0, FRAMES, EASE.inOut));
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={640} cy={sunY} r={110} fill={sand} />
      <circle cx={640} cy={sunY} r={160} fill={sand} opacity={0.15} />
      {[0, 1, 2].map((i) => { const x = ((f * (0.8 + i * 0.3) + i * 480) % 1500) - 150; return <path key={i} d={rr(x, 120 + i * 60, 140 + i * 20, 26, 13)} fill={pale} opacity={0.7} />; })}
      {mtn(330, 560, 300, 560, mix(s.bg, sage, 0.5), 0)}
      {mtn(900, 640, 340, 560, mix(s.bg, pale, 0.4), 1)}
      {mtn(640, 520, 240, 580, mix(s.bg, sand, 0.35), 2)}
      <rect x={0} y={575} width={1280} height={145} fill={shade(s.bg, -0.25)} />
      <path d={`M 0 640 Q 320 610 640 640 T 1280 640 V 720 H 0 Z`} fill={shade(s.bg, -0.4)} />
      {trees}
      {/* montgolfière */}
      <g transform={`translate(${bx} ${200 + bb + (1 - bounce(f, 20, 24)) * 400})`}>
        <path d="M 0 -80 C 60 -80 76 -20 50 20 L 18 56 H -18 L -50 20 C -76 -20 -60 -80 0 -80 Z" fill={sand} />
        <path d="M 0 -80 C 22 -80 30 -20 18 20 L 8 56 H -8 L -18 20 C -30 -20 -22 -80 0 -80 Z" fill={shade(sand, -0.2)} />
        <path d="M -18 56 L -14 80 M 18 56 L 14 80" stroke={ink} strokeWidth={3} />
        <path d={rr(-18, 78, 36, 26, 5)} fill={ink} />
      </g>
      {[0, 1, 2].map((i) => { const x = ((f * 2.4 * s.energy + i * 60) % 1500) - 100; const w = Math.sin(f * 0.5 + i) * 8; return <path key={i} d={`M ${x - 14} ${150 + i * 26 - w} Q ${x - 6} ${150 + i * 26} ${x} ${152 + i * 26} Q ${x + 6} ${150 + i * 26} ${x + 14} ${150 + i * 26 - w}`} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" />; })}
    </Svg>
  );
};

// ---------- V3 : formes qui s'assemblent en fusée puis décollent ----------
const Rocket: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const white = s.palette.find((c) => c === '#f8f8f8') ?? '#f6f6f6';
  const navy = s.palette.find((c) => c === '#182828') ?? shade(s.bg, -0.6), blue = pick(s, 1), pink = pick(s, 2), light = pick(s, 0);
  const cx = 640, base = 520;
  const launch = ramp(f, 88, 150, EASE.in);
  const shake = f > 66 && f < 90 ? Math.sin(f * 2.2) * 4 : 0;
  const ry = -launch * 820;
  const part = (a: number, from: V2, el: React.ReactNode, rot = 0) => {
    const k = ramp(f, a, a + 18, EASE.back); const j = jiggle(f, a + 18, 0.2);
    return <g transform={`translate(${lerp(from[0], 0, k)} ${lerp(from[1], 0, k)}) rotate(${(1 - k) * rot})`} opacity={ramp(f, a, a + 4)}><g transform={`translate(${cx} ${base - 140}) scale(${1 + j} ${1 - j}) translate(${-cx} ${-(base - 140)})`}>{el}</g></g>;
  };
  // ombre longue de la fusée assemblée
  const shadow = Array.from({ length: 30 }, (_, q) => <path key={q} d={`M ${cx - 60} ${base - 40} V ${base - 220} Q ${cx} ${base - 330} ${cx + 60} ${base - 220} V ${base - 40} Z`} fill={shade(s.bg, -0.18)} transform={`translate(${q * 8} ${q * 8})`} />);
  const puffs = Array.from({ length: 14 }, (_, i) => {
    const t0 = 70 + i * 4; const age = f - t0; if (age < 0) return null;
    const x = cx + (hash(i, 2) - 0.5) * 120 * Math.min(1, age / 20) + (i % 2 ? 1 : -1) * age * 3; const y = base + 40 - age * 0.4 + ry * 0.05;
    const r = Math.min(60, 10 + age * 2.5) * (1 - Math.max(0, age - 40) / 40);
    return r > 0 ? <circle key={i} cx={x} cy={y} r={r} fill={i % 3 ? white : light} /> : null;
  });
  const flame = 1 + 0.25 * Math.sin(f * 1.8);
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      {Array.from({ length: 14 }, (_, i) => { const x = (i * 97 + 40) % 1280; const y = ((i * 211) % 600) + (launch * 400 * (1 + (i % 3))) % 720; return <path key={i} d={star(x, y % 720, 8, 3, 4)} fill={white} opacity={0.5} />; })}
      <circle cx={1060} cy={150} r={70} fill={light} opacity={0.6} />
      <rect x={0} y={base + 50} width={1280} height={200} fill={navy} />
      <g opacity={1 - ramp(f, 82, 92)}>{f > 60 && <g clipPath="url(#fl3-clip)">{shadow}</g>}</g>
      <defs><clipPath id="fl3-clip"><rect x={0} y={0} width={1280} height={base + 50} /></clipPath></defs>
      <g transform={`translate(${shake} ${ry})`}>
        {f > 82 && <path d={`M ${cx - 26} ${base - 34} Q ${cx} ${base + 80 * flame} ${cx + 26} ${base - 34} Z`} fill={light} />}
        {f > 82 && <path d={`M ${cx - 14} ${base - 34} Q ${cx} ${base + 40 * flame} ${cx + 14} ${base - 34} Z`} fill={white} />}
        {part(30, [-500, 120], <path d={`M ${cx - 70} ${base - 140} L ${cx - 110} ${base - 30} L ${cx - 60} ${base - 50} Z`} fill={blue} />, -180)}
        {part(36, [500, 120], <path d={`M ${cx + 70} ${base - 140} L ${cx + 110} ${base - 30} L ${cx + 60} ${base - 50} Z`} fill={blue} />, 180)}
        {part(4, [0, 600], <path d={rr(cx - 60, base - 230, 120, 200, 24)} fill={white} />)}
        {part(16, [0, -500], <path d={`M ${cx - 60} ${base - 216} Q ${cx} ${base - 350} ${cx + 60} ${base - 216} Z`} fill={pink} />, 90)}
        {part(24, [-600, -300], <g><circle cx={cx} cy={base - 150} r={32} fill={navy} /><circle cx={cx} cy={base - 150} r={20} fill={blue} /><circle cx={cx - 7} cy={base - 157} r={6} fill={white} /></g>)}
        {part(44, [600, 0], <rect x={cx - 60} y={base - 82} width={120} height={16} fill={pink} />)}
        {part(50, [0, 400], <path d={rr(cx - 34, base - 40, 68, 16, 6)} fill={navy} />)}
      </g>
      {puffs}
    </Svg>
  );
};

// ---------- V4 : plante qui pousse (arrosoir, tige, feuilles, fleur) ----------
const Plant: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const pink = pick(s, 0), navy = pick(s, 1), green = pick(s, 2), cream = pick(s, 3), plum = pick(s, 4);
  const potK = bounce(f, 0, 14); const potJ = jiggle(f, 14, 0.25);
  const cx = 640, potY = 560;
  const tilt = ramp(f, 14, 26, EASE.out) * (1 - ramp(f, 56, 68, EASE.inOut));
  const grow = ramp(f, 34, 90, EASE.inOut);
  const stemTop = potY - 150 - grow * 200;
  const sway = Math.sin(ph(s, f, 2)) * 6 * grow;
  const leaves = [0, 1, 2, 3].map((i) => {
    const y = potY - 170 - i * 50; if (stemTop > y - 10) return null;
    const k = bounce(f, 46 + i * 9, 14); const side = i % 2 ? 1 : -1;
    return <g key={i} transform={`translate(${cx + sway * (1 - (y - stemTop) / 250)} ${y}) scale(${side * k} ${k}) rotate(${-20 + Math.sin(ph(s, f, 2, i)) * 6})`}><path d="M 0 0 C 30 -40 90 -30 110 0 C 80 24 30 24 0 0 Z" fill={i % 2 ? green : shade(green, 0.2)} /><path d="M 0 0 Q 50 -6 100 0" fill="none" stroke={shade(green, -0.3)} strokeWidth={4} /></g>;
  });
  const bloom = bounce(f, 92, 20); const spin = (f - 92) * 0.8;
  const drops = Array.from({ length: 8 }, (_, i) => { const t0 = 22 + i * 4; const age = f - t0; if (age < 0 || age > 22 || f > 64) return null; return <path key={i} d="M 0 -12 C 8 0 8 6 0 9 C -8 6 -8 0 0 -12 Z" fill={navy} transform={`translate(${830 - age * 4 - i * 2} ${330 + age * age * 0.45})`} />; });
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={cx} cy={380} r={270} fill={shade(s.bg, 0.12)} />
      <rect x={0} y={potY + 40} width={1280} height={120} fill={shade(s.bg, -0.12)} />
      {/* arrosoir */}
      <g transform={`translate(${900 + (1 - ramp(f, 8, 24, EASE.out)) * 500 + ramp(f, 64, 80, EASE.in) * 500} 300) rotate(${-tilt * 35})`}>
        <path d={rr(-60, -50, 130, 100, 20)} fill={pink} />
        <path d="M -56 -20 L -140 -60 L -146 -48 L -60 10 Z" fill={pink} />
        <path d="M 70 -30 q 50 0 40 40 q -6 26 -40 20" fill="none" stroke={shade(pink, -0.2)} strokeWidth={14} />
        <ellipse cx={-146} cy={-54} rx={10} ry={18} fill={shade(pink, -0.2)} transform="rotate(-30 -146 -54)" />
      </g>
      {drops}
      {/* tige */}
      <path d={`M ${cx} ${potY - 120} Q ${cx + sway * 0.5} ${(potY - 120 + stemTop) / 2} ${cx + sway} ${stemTop}`} fill="none" stroke={shade(green, -0.15)} strokeWidth={12} strokeLinecap="round" opacity={grow > 0.01 ? 1 : 0} />
      {leaves}
      {/* fleur */}
      <g transform={`translate(${cx + sway} ${stemTop}) scale(${bloom}) rotate(${spin})`}>
        {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx={0} cy={-44} rx={22} ry={40} fill={i % 2 ? cream : mix(cream, pink, 0.4)} transform={`rotate(${i * 45})`} />)}
        <circle r={26} fill={plum} /><circle cx={-7} cy={-7} r={8} fill={shade(plum, 0.3)} />
      </g>
      {/* pot */}
      <g transform={`translate(${cx} ${potY}) scale(${potK * (1 + potJ)} ${potK * (1 - potJ)}) translate(0 ${(1 - potK) * -300})`}>
        <ellipse cx={0} cy={36} rx={120} ry={12} fill={shade(s.bg, -0.3)} opacity={0.5} />
        <path d="M -90 -110 L 90 -110 L 70 36 L -70 36 Z" fill={navy} />
        <rect x={-104} y={-140} width={208} height={40} rx={8} fill={shade(navy, 0.2)} />
        <path d="M -40 -60 h 80" stroke={pink} strokeWidth={10} strokeLinecap="round" />
      </g>
      {/* éclats à la floraison */}
      {f > 100 && f < 140 && Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; const r = 60 + (f - 100) * 4; return <circle key={i} cx={cx + sway + Math.cos(a) * r} cy={stemTop + Math.sin(a) * r} r={Math.max(0, 8 - (f - 100) * 0.2)} fill={i % 2 ? cream : green} />; })}
    </Svg>
  );
};

const SCENES = [Badges, Weather, Landscape, Rocket, Plant];
export const Gen: Generator = ({ s, f }) => {
  const S = SCENES[s.variant % SCENES.length];
  return <AbsoluteFill style={{ background: s.bg }}><S s={s} f={f} /></AbsoluteFill>;
};
