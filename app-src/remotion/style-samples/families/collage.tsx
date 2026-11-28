// Famille « collage » : papiers déchirés, trames de points, scotch, tampons, textures mêlées, animation « à deux ».
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp } from '../../kit';
import { FRAMES, type StyleSpec, type Generator } from '../types';
import { Svg, PaperDefs, PaperGrain, ph, osc, cyc, TAU, shade, mix, pick, rr, star, blob, hash, torn, tornCircle, poly, type V2 } from './_d-utils';

/** Animation « à deux » (stop-motion) et bords qui frémissent. */
const twos = (f: number) => Math.floor(f / 2) * 2;
const boil = (f: number, k = 4) => Math.floor(f / k);
const slap = (f: number, a: number, d = 8) => ramp(f, a, a + d, EASE.back);

const Halftone: React.FC<{ id: string; color: string; size?: number; r?: number; rot?: number }> = ({ id, color, size = 12, r = 3.2, rot = 25 }) => (
  <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`rotate(${rot})`}><circle cx={size / 2} cy={size / 2} r={r} fill={color} /></pattern>
);
const Lines: React.FC<{ id: string; color: string; size?: number }> = ({ id, color, size = 26 }) => (
  <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse"><path d={`M 0 ${size} H ${size} M ${size} 0 V ${size}`} stroke={color} strokeWidth={1.5} fill="none" /></pattern>
);
const Stripes: React.FC<{ id: string; color: string; size?: number }> = ({ id, color, size = 18 }) => (
  <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={size / 2} height={size} fill={color} /></pattern>
);
/** Bout de scotch semi-transparent. */
const Tape: React.FC<{ x: number; y: number; w: number; rot: number; col: string; k: number; seed: number }> = ({ x, y, w, rot, col, k, seed }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${lerp(1.5, 1, k)})`} opacity={k > 0 ? 0.78 * Math.min(1, k * 2) : 0}>
    <path d={torn(-w / 2, -16, w, 32, seed, 3, 7)} fill={col} />
    <rect x={-w / 2 + 6} y={-10} width={w - 12} height={4} fill="#ffffff" opacity={0.35} />
  </g>
);
/** Tampon postal ondulé. */
const Postmark: React.FC<{ x: number; y: number; r: number; col: string; k: number; rot?: number }> = ({ x, y, r, col, k, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${lerp(1.4, 1, k)})`} opacity={k > 0 ? 0.85 : 0} fill="none" stroke={col}>
    <circle r={r} strokeWidth={5} strokeDasharray="22 4" /><circle r={r * 0.72} strokeWidth={3} />
    {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${r + 10} ${-24 + i * 16} q 20 -10 40 0 t 40 0 t 40 0 t 40 0`} strokeWidth={4} />)}
    <path d={star(0, 0, r * 0.45, r * 0.2, 5)} fill={col} stroke="none" />
  </g>
);
/** Gribouillis dessiné progressivement. */
const scribble = (pts: V2[], p: number, col: string, w = 6, key?: string | number) => <path key={key} d={`M ${pts.map((q) => q.join(' ')).join(' L ')}`} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${p} 1`} />;
const loopScribble = (cx: number, cy: number, rx: number, ry: number, turns: number, seed: number): V2[] => Array.from({ length: Math.round(turns * 40) }, (_, i) => { const a = (i / 40) * TAU; const j = 1 + (hash(seed, i) - 0.5) * 0.12; return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j + i * 0.3]; });

// ---------- V0 : affiche qui s'assemble ----------
const Poster: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'cl0'; const t = twos(f); const b = boil(f);
  const yel = pick(s, 0, 0.05), cyan = pick(s, 1), beige = pick(s, 2), tan = pick(s, 3), brown = pick(s, 4); const ink = s.palette.find((c) => c === '#282828') ?? '#222';
  const inL = ramp(t, 0, 14, EASE.out), sun = ramp(t, 10, 26, EASE.back);
  const arrow: V2[] = [[700, 560], [760, 500], [840, 470], [930, 470], [1010, 440]];
  return (
    <Svg>
      <PaperDefs id={id} />
      <defs><Halftone id={`${id}-h1`} color={shade(cyan, -0.35)} /><Halftone id={`${id}-h2`} color={brown} size={10} r={2.6} /><Lines id={`${id}-ln`} color={mix(cyan, '#ffffff', 0.2)} /></defs>
      <rect width={1280} height={720} fill={s.bg} />
      {/* papier quadrillé */}
      <g filter={`url(#${id}-shs)`} transform={`rotate(${-4 + osc(s, f, 1) * 0.5} 300 260)`}><path d={torn(120, 90, 420, 330, 11 + (b % 2), 4, 10)} fill="#fbfbf6" /><path d={torn(120, 90, 420, 330, 11 + (b % 2), 4, 10)} fill={`url(#${id}-ln)`} /></g>
      {/* bloc jaune déchiré */}
      <g filter={`url(#${id}-sh)`} transform={`translate(${(1 - inL) * -900} 0) rotate(3 500 420)`}><path d={torn(220, 300, 640, 300, 3 + (b % 3), 7, 14)} fill={yel} /></g>
      {/* soleil cyan tramé */}
      <g filter={`url(#${id}-sh)`} transform={`translate(780 280) scale(${sun}) rotate(${t * 0.4})`}>
        <path d={tornCircle(0, 0, 170, 7 + (b % 2), 6)} fill={cyan} />
        <path d={tornCircle(30, 30, 150, 9, 5)} fill={`url(#${id}-h1)`} opacity={0.8} />
      </g>
      {/* bande beige */}
      <g filter={`url(#${id}-shs)`} transform={`translate(${(1 - ramp(t, 22, 34, EASE.out)) * 1400} 0) rotate(-6 900 560)`}><path d={torn(620, 520, 600, 90, 21 + (b % 2), 5, 12)} fill={beige} /><path d={torn(640, 530, 560, 70, 22, 4, 12)} fill={`url(#${id}-h2)`} opacity={0.6} /></g>
      {/* rond marron, étoile autocollante */}
      <g filter={`url(#${id}-sh)`} transform={`translate(330 220) scale(${slap(t, 30)}) rotate(${-t * 1.5})`}><path d={star(0, 0, 80, 46, 12)} fill={brown} /><circle r={30} fill={yel} /></g>
      <g filter={`url(#${id}-shs)`} transform={`translate(1110 150) scale(${slap(t, 40)})`}><path d={tornCircle(0, 0, 60, 4, 4)} fill={tan} /><path d={tornCircle(0, 0, 60, 4, 4)} fill={`url(#${id}-h2)`} /></g>
      {/* scotch */}
      <Tape x={240} y={310} w={120} rot={-30} col={mix(beige, '#ffffff', 0.4)} k={slap(t, 18)} seed={5} />
      <Tape x={840} y={600} w={130} rot={20} col={mix(beige, '#ffffff', 0.4)} k={slap(t, 44)} seed={6} />
      <Tape x={790} y={110} w={110} rot={8} col={mix(yel, '#ffffff', 0.3)} k={slap(t, 30)} seed={7} />
      {/* flèche gribouillée */}
      {scribble(arrow.map((p, i) => [p[0] + (hash(b, i) - 0.5) * 4, p[1] + (hash(b + 1, i) - 0.5) * 4]), ramp(t, 52, 76, EASE.inOut), ink, 7)}
      {t > 74 && <path d="M 980 420 L 1012 440 L 978 466" fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />}
      {scribble(loopScribble(780, 280, 210, 190, 1.1, b % 3), ramp(t, 80, 110, EASE.inOut), ink, 4)}
      {/* confettis papier */}
      {Array.from({ length: 6 }, (_, i) => { const x = 100 + i * 210, y = 640 + Math.sin(ph(s, f, 1, i)) * 12; return <g key={i} transform={`translate(${x} ${y}) rotate(${twos(f) * 2 + i * 40}) scale(${slap(t, 60 + i * 4)})`}><path d={torn(-14, -9, 28, 18, i, 2, 6)} fill={[yel, cyan, brown, tan][i % 4]} /></g>; })}
      <PaperGrain id={id} opacity={0.3} />
    </Svg>
  );
};

// ---------- V1 : mégaphone qui crie (ondes déchirées, éclats tramés) ----------
const Shout: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'cl1'; const t = twos(f); const b = boil(f, 3);
  const yel = pick(s, 0, 0.05), sand = pick(s, 1, 0.05), grey = pick(s, 2, 0.05), dark = pick(s, 3), mid = pick(s, 4); const ink = s.palette.find((c) => c === '#282828') ?? '#222';
  const n = cyc(s, 2); const T = FRAMES / (n * 2); const pulse = (t % T) / T; const k = Math.floor(t / T);
  const kick = Math.sin(Math.min(1, pulse * 4) * Math.PI) * (1 - pulse);
  const rot = -8 + kick * 10;
  return (
    <Svg>
      <PaperDefs id={id} />
      <defs><Halftone id={`${id}-h`} color={yel} size={16} r={5} /><Halftone id={`${id}-hd`} color={ink} size={10} r={2.5} /><Stripes id={`${id}-st`} color={mix(grey, ink, 0.2)} /></defs>
      <rect width={1280} height={720} fill={s.bg} />
      {/* éclat tramé en fond, qui tourne par à-coups */}
      <g transform={`translate(760 360) rotate(${Math.floor(t / 6) * 8})`} opacity={0.9}><path d={star(0, 0, 420 + kick * 30, 250, 14)} fill={`url(#${id}-h)`} /></g>
      <g filter={`url(#${id}-shs)`} transform="rotate(-8 200 600)"><path d={torn(60, 520, 380, 160, 4 + (b % 2), 5, 10)} fill={`url(#${id}-st)`} /></g>
      {/* ondes sonores en papier déchiré */}
      {[0, 1, 2].map((i) => {
        const age = pulse - i * 0.12; if (age < 0) return null; const r = 120 + age * 380 + i * 30;
        const op = 1 - age; const pts: V2[] = Array.from({ length: 24 }, (_, j) => { const a = -0.7 + (j / 23) * 1.4; const jag = j % 2 ? 1 : 0.9; return [560 + Math.cos(a) * r * jag, 360 + Math.sin(a) * r * jag]; });
        return <g key={i} filter={`url(#${id}-shs)`} opacity={op}><path d={`M ${pts.map((p) => p.join(' ')).join(' L ')}`} fill="none" stroke={[yel, sand, ink][(i + k) % 3]} strokeWidth={22 - i * 4} strokeLinejoin="miter" /></g>;
      })}
      {/* mégaphone */}
      <g filter={`url(#${id}-sh)`} transform={`translate(${380 - kick * 14} 380) rotate(${rot})`}>
        <path d={torn(-160, 40, 60, 90, 2 + (b % 2), 3, 8)} fill={dark} />
        <path d={poly([[-120, -50], [140, -170], [170, -160], [170, 160], [140, 170], [-120, 50]])} fill={sand} />
        <path d={poly([[-120, -50], [140, -170], [150, -165], [150, 0], [-120, 0]])} fill={`url(#${id}-hd)`} opacity={0.35} />
        <path d={rr(150, -175, 40, 350, 16)} fill={yel} />
        <path d={rr(-170, -60, 60, 120, 14)} fill={mid} />
      </g>
      <Tape x={330} y={300} w={130} rot={-50 + rot} col={mix(grey, '#ffffff', 0.5)} k={slap(t, 4)} seed={9} />
      {/* éclairs autocollants qui sautent */}
      {[0, 1, 2].map((i) => { const on = ((k + i) % 3) === 0 ? 1 : 0.55; const pos: V2 = [[980, 140], [1100, 520], [880, 600]][i] as V2; return <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${pos[0]} ${pos[1]}) rotate(${(hash(b, i) - 0.5) * 16}) scale(${on * slap(t, 6 + i * 6)})`}><path d="M -20 -60 L 30 -60 L 6 -10 L 34 -10 L -24 64 L -6 6 L -34 6 Z" fill={i === 1 ? ink : yel} stroke={ink} strokeWidth={4} strokeLinejoin="round" /></g>; })}
      {/* points d'exclamation graphiques (sans texte) */}
      {Array.from({ length: 5 }, (_, i) => { const a = -0.9 + i * 0.45; const r = 330 + (k % 2) * 30; return <g key={i} transform={`translate(${560 + Math.cos(a) * r} ${360 + Math.sin(a) * r}) rotate(${(a * 180) / Math.PI + 90})`}><path d={torn(-6, -34, 12, 40, i + b, 2, 6)} fill={ink} /><circle cx={0} cy={18} r={7} fill={ink} /></g>; })}
      <PaperGrain id={id} opacity={0.3} />
    </Svg>
  );
};

// ---------- V2 : plante collée (pot bleu, feuilles déchirées, soleil tramé) ----------
const Plant: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'cl2'; const t = twos(f); const b = boil(f);
  const blue = s.accents[0] ?? pick(s, 0), yel = s.accents[1] ?? pick(s, 1), green = s.accents[2] ?? pick(s, 2), grey = s.accents[3] ?? pick(s, 3), ink = s.palette.find((c) => c === '#282828') ?? '#222';
  const leaf = (i: number) => {
    const a0 = [-60, -20, 20, 55, -40, 35][i]; const L = [270, 330, 310, 260, 200, 220][i]; const k = ramp(t, 20 + i * 8, 40 + i * 8, EASE.back);
    const sway = osc(s, f, 1, i) * 4;
    const pts: V2[] = []; for (let j = 0; j <= 10; j++) { const u = j / 10; pts.push([Math.sin(u * Math.PI) * 54 * (1 + (hash(i * 9 + b % 2, j) - 0.5) * 0.25), -u * L]); }
    for (let j = 10; j >= 0; j--) { const u = j / 10; pts.push([-Math.sin(u * Math.PI) * 54 * (1 + (hash(i * 7 + b % 2, j) - 0.5) * 0.25), -u * L]); }
    return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(640 470) rotate(${a0 + sway}) scale(${k})`}>
      <path d={poly(pts)} fill={i % 2 ? green : shade(green, -0.2)} />
      <path d={`M 0 0 L 0 ${-L * 0.9}`} stroke={shade(green, -0.4)} strokeWidth={3} />
      {i % 2 === 0 && <path d={poly(pts.map(([x, y]) => [x * 0.5 + 10, y * 0.55 - L * 0.2]))} fill={`url(#${id}-h)`} opacity={0.5} />}
    </g>;
  };
  return (
    <Svg>
      <PaperDefs id={id} />
      <defs><Halftone id={`${id}-h`} color={shade(green, -0.45)} size={9} r={2.2} /><Halftone id={`${id}-hy`} color={shade(yel, -0.3)} size={12} r={3.5} /><Lines id={`${id}-ln`} color={mix(blue, '#ffffff', 0.55)} size={22} /></defs>
      <rect width={1280} height={720} fill={s.bg} />
      <g filter={`url(#${id}-shs)`} transform={`rotate(5 980 300)`}><path d={torn(800, 120, 380, 460, 31 + (b % 2), 4, 10)} fill="#fbfbf4" /><path d={torn(800, 120, 380, 460, 31 + (b % 2), 4, 10)} fill={`url(#${id}-ln)`} /></g>
      <g filter={`url(#${id}-sh)`} transform={`translate(340 210) scale(${ramp(t, 4, 20, EASE.back)}) rotate(${t * 0.3})`}><path d={tornCircle(0, 0, 130, 3 + (b % 2), 6)} fill={yel} /><path d={tornCircle(-20, 20, 110, 5, 5)} fill={`url(#${id}-hy)`} /></g>
      <path d={torn(80, 520, 340, 60, 8 + (b % 2), 4, 10)} fill={grey} opacity={0.8} filter={`url(#${id}-shs)`} />
      {[0, 1, 2, 3, 4, 5].map(leaf)}
      {/* pot */}
      <g filter={`url(#${id}-sh)`} transform={`translate(0 ${(1 - ramp(t, 0, 16, EASE.back)) * 400})`}>
        <path d={poly([[520, 450], [760, 450], [730, 640], [550, 640]].map(([x, y], i) => [x + (hash(b, i) - 0.5) * 4, y]))} fill={blue} />
        <path d={torn(500, 430, 280, 46, 12 + (b % 2), 3, 9)} fill={shade(blue, 0.25)} />
        {[0, 1, 2].map((i) => <circle key={i} cx={590 + i * 50} cy={530 + (i % 2) * 30} r={10} fill={yel} />)}
      </g>
      <Tape x={530} y={250} w={120} rot={-28} col={mix(grey, '#ffffff', 0.5)} k={slap(t, 70)} seed={2} />
      <Tape x={770} y={210} w={120} rot={24} col={mix(yel, '#ffffff', 0.4)} k={slap(t, 78)} seed={3} />
      {/* tampon rond + gribouillis */}
      <g filter={`url(#${id}-shs)`} transform={`translate(1000 520) rotate(-12) scale(${slap(t, 56)})`}><circle r={60} fill="none" stroke={blue} strokeWidth={6} /><path d={star(0, 0, 36, 16, 6)} fill={blue} /></g>
      {scribble(loopScribble(980, 250, 120, 50, 2.2, b % 3), ramp(t, 90, 130, EASE.inOut), ink, 4)}
      <PaperGrain id={id} opacity={0.3} />
    </Svg>
  );
};

// ---------- V3 : courrier vintage (timbre perforé, tampons, montagnes tramées) ----------
const Postal: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'cl3'; const t = twos(f); const b = boil(f);
  const cream = pick(s, 0, 0.2), sand = pick(s, 1, 0.2), olive = s.accents[2] ?? '#888878', grey = s.accents[3] ?? '#585858', black = s.palette.find((c) => c === '#080808') ?? '#111';
  const stampIn = ramp(t, 8, 26, EASE.out);
  const stamp = (x: number, y: number, w: number, h: number) => {
    const holes: React.ReactNode[] = []; const r = 8, step = 22;
    for (let u = x + step / 2; u < x + w; u += step) { holes.push(<circle key={`t${u}`} cx={u} cy={y} r={r} fill={s.bg} />, <circle key={`b${u}`} cx={u} cy={y + h} r={r} fill={s.bg} />); }
    for (let v = y + step / 2; v < y + h; v += step) { holes.push(<circle key={`l${v}`} cx={x} cy={v} r={r} fill={s.bg} />, <circle key={`r${v}`} cx={x + w} cy={v} r={r} fill={s.bg} />); }
    return <g>
      <rect x={x} y={y} width={w} height={h} fill={cream} />{holes}
      <rect x={x + 24} y={y + 24} width={w - 48} height={h - 48} fill={mix(s.bg, olive, 0.5)} />
      <circle cx={x + w * 0.66} cy={y + h * 0.38} r={34} fill={sand} />
      <path d={poly([[x + 24, y + h - 24], [x + w * 0.38, y + h * 0.42], [x + w * 0.56, y + h * 0.66], [x + w * 0.72, y + h * 0.5], [x + w - 24, y + h - 24]])} fill={cream} />
      <path d={poly([[x + 24, y + h - 24], [x + w * 0.38, y + h * 0.42], [x + w * 0.56, y + h * 0.66], [x + w * 0.72, y + h * 0.5], [x + w - 24, y + h - 24]])} fill={`url(#${id}-hd)`} />
    </g>;
  };
  const marks = [ramp(t, 40, 46, EASE.out), ramp(t, 74, 80, EASE.out)];
  const thump = (a: number) => { const q = t - a; return q > 0 && q < 10 ? Math.sin((q / 10) * Math.PI) * 6 : 0; };
  return (
    <Svg>
      <PaperDefs id={id} dark />
      <defs><Halftone id={`${id}-h`} color={black} size={10} r={3} /><Halftone id={`${id}-hd`} color={grey} size={8} r={2} /><Halftone id={`${id}-hc`} color={sand} size={14} r={4} /></defs>
      <rect width={1280} height={720} fill={s.bg} />
      {/* lune déchirée tramée */}
      <g filter={`url(#${id}-sh)`} transform={`translate(${300 + osc(s, f, 1) * 6} 230)`}><path d={tornCircle(0, 0, 150, 2 + (b % 2), 6)} fill={cream} /><path d={tornCircle(30, 30, 120, 4, 5)} fill={`url(#${id}-hc)`} /></g>
      {/* montagnes tramées */}
      {[0, 1, 2].map((i) => { const k = ramp(t, i * 6, i * 6 + 20, EASE.back); const x = 160 + i * 300; const h = 240 + (i % 2) * 80; return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(0 ${(1 - k) * 400})`}><path d={poly([[x - 220, 720], [x + (hash(b, i) - 0.5) * 6, 720 - h - 140], [x + 240, 720]])} fill={i === 1 ? olive : grey} /><path d={poly([[x - 220, 720], [x, 720 - h - 140], [x + 30, 720]])} fill={`url(#${id}-h)`} opacity={0.55} /></g>; })}
      {/* timbre */}
      <g filter={`url(#${id}-sh)`} transform={`translate(${(1 - stampIn) * 700} ${thump(40) + thump(74)}) rotate(${6 - stampIn * 2} 900 330)`}>{stamp(760, 150, 280, 340)}</g>
      <Tape x={780} y={160} w={110} rot={-40} col={mix(sand, '#ffffff', 0.4)} k={slap(t, 26)} seed={4} />
      <Postmark x={720} y={420} r={70} col={black} k={marks[0]} rot={-14} />
      <Postmark x={1080} y={540} r={56} col={sand} k={marks[1]} rot={10} />
      {/* étoiles en papier */}
      {[0, 1, 2, 3].map((i) => <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${520 + i * 70} ${100 + (i % 2) * 50}) scale(${slap(t, 50 + i * 6)}) rotate(${Math.floor(t / 8) * 12 + i * 20})`}><path d={star(0, 0, 18, 7, 5)} fill={cream} /></g>)}
      <PaperGrain id={id} opacity={0.35} />
    </Svg>
  );
};

// ---------- V4 : mer en bandes déchirées + bateau en papier ----------
const Sea: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'cl4'; const t = twos(f); const b = boil(f);
  const deep = pick(s, 3), b1 = pick(s, 0), b2 = pick(s, 1), b3 = pick(s, 2), mid = pick(s, 4), pale = s.palette.find((c) => c === '#b8c8e8') ?? mix(b3, '#ffffff', 0.4);
  const strips = [b3, b2, b1, mid, deep];
  const strip = (i: number) => { const dir = i % 2 ? 1 : -1; const off = dir * Math.sin(ph(s, f, 1, i)) * 40; const y = 380 + i * 66; return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${off + (1 - ramp(t, i * 4, i * 4 + 16, EASE.out)) * dir * 1400} 0) rotate(${dir * 1.2} 640 ${y})`}><path d={torn(-120, y, 1520, 120, i * 5 + (b % 2), 7, 16)} fill={strips[i]} />{i === 2 && <path d={torn(-120, y + 10, 1520, 60, 40, 5, 16)} fill={`url(#${id}-h)`} opacity={0.5} />}</g>; };
  const rock = osc(s, f, 2) * 8; const bob = osc(s, f, 2, 1) * 10;
  const gull = (i: number) => { const x = ((twos(f) * 3 + i * 400) % 1600) - 160; const w = Math.floor(f / 4) % 2 ? 14 : -6; return <path key={i} d={`M ${x - 26} ${160 + i * 40 - w} Q ${x - 12} ${150 + i * 40} ${x} ${164 + i * 40} Q ${x + 12} ${150 + i * 40} ${x + 26} ${160 + i * 40 - w}`} fill="none" stroke={deep} strokeWidth={6} strokeLinecap="round" />; };
  return (
    <Svg>
      <PaperDefs id={id} />
      <defs><Halftone id={`${id}-h`} color={deep} size={11} r={3} /><Halftone id={`${id}-hs`} color={b2} size={14} r={2.5} rot={0} /></defs>
      <rect width={1280} height={720} fill={s.bg} />
      <rect x={0} y={0} width={1280} height={380} fill={`url(#${id}-hs)`} opacity={0.35} />
      {/* soleil scotché */}
      <g filter={`url(#${id}-sh)`} transform={`translate(1000 190) scale(${ramp(t, 6, 22, EASE.back)})`}><path d={tornCircle(0, 0, 110, 6 + (b % 2), 5)} fill={pale} /><path d={tornCircle(0, 0, 70, 8, 4)} fill={b1} /></g>
      <Tape x={1000} y={90} w={110} rot={-6} col={mix(pale, '#ffffff', 0.5)} k={slap(t, 22)} seed={12} />
      {[0, 1].map(gull)}
      {strip(0)}{strip(1)}
      {/* bateau en papier plié */}
      <g filter={`url(#${id}-sh)`} transform={`translate(560 ${470 + bob}) rotate(${rock}) scale(${ramp(t, 20, 36, EASE.back)})`}>
        <path d="M -150 0 L 150 0 L 100 70 L -100 70 Z" fill="#fbfbf6" />
        <path d="M -150 0 L -40 0 L -100 70 Z" fill={mix(pale, '#ffffff', 0.4)} />
        <path d="M 0 0 L 0 -190 L 110 0 Z" fill="#ffffff" />
        <path d="M 0 -190 L -90 0 L 0 0 Z" fill={pale} />
        <path d="M -90 0 L 0 -190 L -40 0 Z" fill={`url(#${id}-h)`} opacity={0.35} />
      </g>
      {strip(2)}{strip(3)}{strip(4)}
      {/* coupures d'écume */}
      {Array.from({ length: 6 }, (_, i) => { const x = ((twos(f) * 2 * (i % 2 ? 1 : -1) + i * 230) % 1400 + 1400) % 1400 - 60; return <path key={i} d={torn(x, 470 + (i % 3) * 66, 70, 12, i + b, 3, 8)} fill="#ffffff" opacity={0.85} />; })}
      <PaperGrain id={id} opacity={0.3} />
    </Svg>
  );
};

// ---------- V5 : nature morte découpée (vase, fleurs, formes) ----------
const StillLife: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'cl5'; const t = twos(f); const b = boil(f, 5);
  const black = s.palette.find((c) => c === '#080808') ?? '#0a0a0a', rust = s.accents[2] ?? '#985848', pinkish = s.accents[3] ?? '#b88878', brown = s.accents[1] ?? '#482818', navy = s.accents[0] ?? '#182858';
  const cream = '#efe6da';
  const slide = (a: number, dx: number, dy: number) => { const k = ramp(t, a, a + 16, EASE.out); return `translate(${(1 - k) * dx} ${(1 - k) * dy})`; };
  const flower = (x: number, y: number, r: number, col: string, a: number, i: number) => <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${x} ${y}) rotate(${Math.floor(t / 6) * 6 * (i % 2 ? 1 : -1) + osc(s, f, 1, i) * 6}) scale(${slap(t, a, 14)})`}>
    {Array.from({ length: 6 }, (_, j) => <path key={j} d={tornCircle(0, -r * 0.7, r * 0.5, i * 10 + j + (b % 2), 3)} fill={col} transform={`rotate(${j * 60})`} />)}
    <path d={tornCircle(0, 0, r * 0.38, i + 50, 3)} fill={i % 2 ? black : cream} />
  </g>;
  const stem = (x1: number, y1: number, x2: number, y2: number, a: number, k: number) => scribble([[x1, y1], [lerp(x1, x2, 0.5) + 14, lerp(y1, y2, 0.5)], [x2, y2]], ramp(t, a, a + 14, EASE.inOut), black, 5, k);
  return (
    <Svg>
      <PaperDefs id={id} dark />
      <defs><Halftone id={`${id}-h`} color={black} size={12} r={3.5} /><Stripes id={`${id}-st`} color={cream} size={20} /></defs>
      <rect width={1280} height={720} fill={s.bg} />
      {/* formes de fond */}
      <g filter={`url(#${id}-sh)`} transform={slide(0, -600, 0)}><path d={torn(100, 380, 520, 260, 2 + (b % 2), 6, 14)} fill={navy} /></g>
      <g filter={`url(#${id}-sh)`} transform={slide(6, 600, 0)}><path d={tornCircle(940, 260, 170, 3 + (b % 2), 6)} fill={rust} /><path d={tornCircle(970, 290, 150, 4, 5)} fill={`url(#${id}-h)`} opacity={0.5} /></g>
      <g filter={`url(#${id}-shs)`} transform={`${slide(12, 0, 500)} rotate(-8 1020 560)`}><path d={torn(880, 500, 300, 110, 5, 4, 10)} fill={`url(#${id}-st)`} /></g>
      {/* tiges */}
      {stem(620, 430, 520, 230, 30, 0)}{stem(640, 430, 650, 170, 34, 1)}{stem(660, 430, 780, 250, 38, 2)}
      {flower(520, 230, 70, pinkish, 42, 0)}{flower(650, 170, 80, cream, 46, 1)}{flower(780, 250, 64, rust, 50, 2)}
      {/* vase */}
      <g filter={`url(#${id}-sh)`} transform={`${slide(16, 0, 600)} rotate(${osc(s, f, 1) * 1.5} 640 640)`}>
        <path d={smoothVase(b)} fill={brown} />
        <path d={smoothVase(b)} fill={`url(#${id}-h)`} opacity={0.35} />
        <path d={torn(580, 520, 120, 26, 20 + (b % 2), 3, 8)} fill={pinkish} />
      </g>
      <Tape x={640} y={420} w={150} rot={-8} col={mix(cream, '#ffffff', 0.3)} k={slap(t, 26)} seed={14} />
      {/* œil découpé (forme) + étoiles */}
      <g filter={`url(#${id}-shs)`} transform={`translate(240 190) scale(${slap(t, 60)})`}><path d="M -90 0 Q 0 -70 90 0 Q 0 70 -90 0 Z" fill={cream} /><circle r={34} fill={black} /><circle cx={osc(s, f, 1) * 10} cy={0} r={12} fill={cream} /></g>
      {[0, 1, 2].map((i) => <g key={i} transform={`translate(${200 + i * 60} ${620 - (i % 2) * 30}) scale(${slap(t, 70 + i * 5)}) rotate(${Math.floor(t / 8) * 15})`}><path d={star(0, 0, 18, 8, 4)} fill={cream} /></g>)}
      <PaperGrain id={id} opacity={0.3} />
    </Svg>
  );
};
const smoothVase = (b: number) => {
  const j = (i: number) => (hash(b % 3, i) - 0.5) * 6;
  return `M ${590 + j(0)} 440 Q 600 470 ${560 + j(1)} 520 Q 500 590 ${540 + j(2)} 650 Q 560 690 640 690 Q 720 690 ${740 + j(3)} 650 Q 780 590 ${720 + j(4)} 520 Q 680 470 ${690 + j(5)} 440 Z`;
};

const SCENES = [Poster, Shout, Plant, Postal, Sea, StillLife];
export const Gen: Generator = ({ s, f }) => {
  const S = SCENES[s.variant % SCENES.length];
  return <AbsoluteFill style={{ background: s.bg }}><S s={s} f={f} /></AbsoluteFill>;
};
void blob; void rr;
