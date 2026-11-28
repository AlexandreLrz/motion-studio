// Famille « explainer-2d » : scènes d'explainer corporate en flat 2D (appareils, icônes, graphiques, cause → effet).
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp } from '../../kit';
import { FRAMES, rnd, type StyleSpec, type Generator } from '../types';
import { Svg, Toon, toonDims, along, gear, ph, cyc, TAU, shade, mix, pick, rr, star, hash, contrast, type V2, type ToonLook } from './_d-utils';

const W1 = '#ffffff';
const pop = (f: number, a: number, d = 14) => ramp(f, a, a + d, EASE.back);
const check = (x: number, y: number, r: number, bg: string, fg: string, k = 1) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle r={r} fill={bg} />
    <path d={`M ${-r * 0.42} 0 L ${-r * 0.1} ${r * 0.32} L ${r * 0.45} ${-r * 0.3}`} fill="none" stroke={fg} strokeWidth={r * 0.22} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

// ---------- V0 : téléphone → ordinateur (données qui voyagent, graphique qui monte) ----------
const Sync: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const dark = s.palette.find((c) => c === '#281848') ?? shade(s.bg, -0.7);
  const a = [pick(s, 0), pick(s, 1), pick(s, 2), pick(s, 3)];
  const n = cyc(s, 3); const T = FRAMES / n;
  const route: V2[] = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [360 + t * 470, 330 - Math.sin(t * Math.PI) * 170]; });
  const packets = [0, 1, 2].map((i) => {
    const t = (((f - 10) / T + i / 3) % 1 + 1) % 1; if (f < 10 + (i * T) / 3) return null;
    const q = along(route, EASE.inOut(t)); const k = Math.sin(t * Math.PI);
    return <g key={i} transform={`translate(${q.p[0]} ${q.p[1]}) scale(${0.6 + k * 0.5})`} opacity={Math.min(1, k * 4)}>
      <circle r={30} fill={a[i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0]} />
      {i === 0 && <path d="M -12 -14 h 18 l 8 8 v 20 h -26 Z" fill={dark} />}
      {i === 1 && <path d="M 0 12 C -22 -2 -14 -22 0 -10 C 14 -22 22 -2 0 12 Z" fill={dark} />}
      {i === 2 && <g fill={dark}><rect x={-14} y={0} width={7} height={12} /><rect x={-3} y={-8} width={7} height={20} /><rect x={8} y={-16} width={7} height={28} /></g>}
    </g>;
  });
  const arrivals = Math.floor(Math.max(0, f - 10) / (T / 3));
  const bars = [0, 1, 2, 3, 4].map((i) => {
    const base = 30 + i * 16 + hash(i, s.seed) * 20;
    const grow = ramp(f, 14 + i * 4, 40 + i * 4, EASE.back);
    const bump = (arrivals + i) % 5 === 0 ? Math.sin(Math.min(1, ((f - 10) % (T / 3)) / 10) * Math.PI) * 18 : 0;
    const h = (base + (arrivals % 6) * 9 * (i / 4) + bump) * grow;
    return <rect key={i} x={862 + i * 42} y={420 - h} width={28} height={h} rx={5} fill={i === 4 ? a[2] : mix(a[1], dark, 0.1 + i * 0.08)} />;
  });
  const tap = (f % (T / 3)) / (T / 3);
  const tiles = Array.from({ length: 9 }, (_, i) => { const x = 222 + (i % 3) * 52, y = 270 + Math.floor(i / 3) * 56; const k = pop(f, 4 + i * 2); return <rect key={i} x={x} y={y} width={40} height={40} rx={11} fill={[a[0], a[1], a[2]][i % 3]} transform={`translate(${x + 20} ${y + 20}) scale(${k}) translate(${-x - 20} ${-y - 20})`} />; });
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={640} cy={380} r={330} fill={shade(s.bg, 0.08)} />
      {/* nuage de synchro */}
      <g transform={`translate(595 120) scale(${pop(f, 0)})`}>
        <path d="M -70 30 a 34 34 0 0 1 12 -64 a 48 48 0 0 1 90 -6 a 36 36 0 0 1 40 70 Z" fill={W1} />
        <g transform={`translate(4 2) rotate(${f * 4 * s.energy})`} fill="none" stroke={a[3]} strokeWidth={6} strokeLinecap="round"><path d="M -18 -6 a 19 19 0 0 1 34 -4" /><path d="M 18 6 a 19 19 0 0 1 -34 4" /><path d="M 18 -18 l -2 8 l -8 -2" /></g>
      </g>
      <path d={`M ${route.map((p) => p.join(' ')).join(' L ')}`} fill="none" stroke={W1} strokeOpacity={0.6} strokeWidth={5} strokeDasharray="4 16" strokeLinecap="round" strokeDashoffset={-f * 2} />
      {packets}
      {/* téléphone */}
      <g transform={`translate(0 ${(1 - pop(f, 0, 18)) * 300 + Math.sin(ph(s, f, 2)) * 5})`}>
        <path d={rr(196, 200, 200, 360, 34)} fill={dark} />
        <path d={rr(210, 226, 172, 308, 20)} fill={a[0]} />
        <rect x={266} y={208} width={60} height={8} rx={4} fill={shade(dark, 0.2)} />
        {tiles}
        <circle cx={296} cy={480} r={18 + tap * 26} fill="none" stroke={dark} strokeOpacity={1 - tap} strokeWidth={4} />
        <circle cx={296} cy={480} r={14} fill={dark} />
      </g>
      {/* ordinateur portable */}
      <g transform={`translate(0 ${(1 - pop(f, 6, 18)) * 300})`}>
        <path d={rr(830, 250, 300, 200, 16)} fill={dark} />
        <path d={rr(846, 266, 268, 168, 8)} fill={W1} />
        {bars}
        <path d="M 790 452 L 1170 452 L 1150 478 L 810 478 Z" fill={shade(dark, 0.15)} />
        <rect x={940} y={452} width={80} height={8} rx={4} fill={shade(dark, -0.3)} />
        {check(1100, 262, 26, a[2], dark, pop(f % (T / 3) + 0, 6, 10) * (f > 10 + T / 3 ? 1 : 0))}
      </g>
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={star(120 + i * 210 + (i % 2) * 60, 640 - (i % 3) * 30, 9, 3, 4)} fill={W1} opacity={0.4 + 0.4 * Math.sin(ph(s, f, 3, i))} />)}
    </Svg>
  );
};

// ---------- V1 : chaîne de traitement (tapis, presse, colis validés) ----------
const Factory: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const ink = s.palette.find((c) => c === '#080808') ? '#1b1d24' : shade(s.bg, -0.75);
  const blue = pick(s, 0), peach = pick(s, 1), grey = pick(s, 3);
  const belt = 520; const gap = 260; const n = cyc(s, 3); const speed = (gap * n * 2) / FRAMES;
  const off = (f * speed) % gap;
  const pressX = 640;
  const boxes = Array.from({ length: 7 }, (_, i) => {
    const x = -200 + i * gap + off; if (x < -120 || x > 1400) return null;
    const done = x > pressX; const near = Math.abs(x - pressX);
    const sq = near < 40 ? (1 - near / 40) * 0.25 : 0;
    const col = done ? blue : peach;
    return <g key={i} transform={`translate(${x} ${belt}) scale(${1 + sq} ${1 - sq})`}>
      <path d={rr(-60, -110, 120, 110, 10)} fill={col} />
      <path d="M -60 -80 H 60" stroke={shade(col, -0.15)} strokeWidth={8} />
      <rect x={-12} y={-110} width={24} height={30} fill={shade(col, 0.3)} />
      {done && check(32, -110, 22, ink, W1, ramp(x - pressX, 0, 50, EASE.back))}
    </g>;
  });
  const hit = Math.max(0, 1 - Math.abs(((off + 60) % gap) - 60 - (pressX + 200 - gap * 3) % gap) / 50);
  const near = Math.min(...Array.from({ length: 7 }, (_, i) => Math.abs(-200 + i * gap + off - pressX)));
  const press = near < 50 ? 1 - near / 50 : 0;
  void hit;
  const rot = (f * 3 * s.energy) % 360;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <rect x={0} y={belt + 60} width={1280} height={200} fill={mix(s.bg, blue, 0.35)} />
      {/* engrenages au fond */}
      <g transform={`translate(240 220) rotate(${rot})`}><path d={gear(90, 12)} fill={mix(s.bg, blue, 0.45)} /><circle r={36} fill={s.bg} /></g>
      <g transform={`translate(368 132) rotate(${-rot * 1.5 + 15})`}><path d={gear(60, 8)} fill={mix(s.bg, peach, 0.6)} /><circle r={22} fill={s.bg} /></g>
      <g transform={`translate(1060 170) rotate(${rot * 1.2})`}><path d={gear(76, 10)} fill={mix(s.bg, grey, 0.35)} /><circle r={28} fill={s.bg} /></g>
      {/* machine */}
      <path d={rr(pressX - 130, 120, 260, 120, 20)} fill={ink} />
      <rect x={pressX - 100} y={146} width={200} height={14} rx={7} fill={shade(ink, 0.2)} />
      {[0, 1, 2].map((i) => <circle key={i} cx={pressX - 60 + i * 60} cy={200} r={12} fill={i === 1 ? (press > 0.3 ? peach : blue) : shade(ink, 0.35)} />)}
      <rect x={pressX - 14} y={240} width={28} height={50 + press * 120} fill={shade(ink, 0.3)} />
      <path d={rr(pressX - 80, 282 + press * 120, 160, 34, 10)} fill={ink} />
      {press > 0.6 && [0, 1, 2, 3].map((i) => <line key={i} x1={pressX + (i < 2 ? -1 : 1) * (100 + (i % 2) * 20)} y1={360 + (i % 2) * 40} x2={pressX + (i < 2 ? -1 : 1) * (130 + (i % 2) * 30)} y2={350 + (i % 2) * 40} stroke={ink} strokeWidth={6} strokeLinecap="round" opacity={press} />)}
      {/* tapis */}
      <path d={rr(-40, belt, 1360, 40, 20)} fill={ink} />
      {Array.from({ length: 16 }, (_, i) => <g key={i} transform={`translate(${i * 88 + 20} ${belt + 20}) rotate(${f * speed * 4})`}><circle r={13} fill={shade(ink, 0.3)} /><rect x={-2} y={-12} width={4} height={24} fill={ink} /></g>)}
      {boxes}
      {/* compteur de colis */}
      <g transform="translate(1060 340)">
        <path d={rr(-80, -40, 160, 80, 18)} fill={W1} />
        {[0, 1, 2, 3].map((i) => { const k = ((f * speed) / gap + i) % 4; return <rect key={i} x={-58 + i * 30} y={-18} width={22} height={36} rx={5} fill={k < 2 ? blue : mix(blue, W1, 0.6)} />; })}
      </g>
    </Svg>
  );
};

// ---------- V2 : bureau (idée → résultat) ----------
const Desk: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const orange = pick(s, 0), tan = pick(s, 1), white = s.palette.find((c) => c === '#f8f8f8') ?? W1, soft = s.palette.find((c) => c === '#5898c8') ?? shade(s.bg, 0.2);
  const ink = shade(s.bg, -0.6);
  const look: ToonLook = { kind: 'bean', top: orange, bottom: ink, skin: '#f2c6a4', hair: '#2b1d16', shoe: ink, hairStyle: 1 };
  const D = toonDims('bean');
  const typ = Math.sin(ph(s, f, 18)); const idea = ramp(f, 40, 56, EASE.back);
  const lookUp = ramp(f, 34, 44) * (1 - ramp(f, 70, 82));
  const chart = ramp(f, 70, 120, EASE.inOut);
  const pts: V2[] = [[780, 360], [830, 330], [880, 345], [930, 290], [980, 300], [1030, 240]];
  const len = pts.length - 1; const shown = chart * len;
  const dChart = pts.slice(0, Math.floor(shown) + 1).map((p) => p.join(' ')).join(' L ') + (shown < len ? ` L ${lerp(pts[Math.floor(shown)][0], pts[Math.ceil(shown)][0], shown % 1)} ${lerp(pts[Math.floor(shown)][1], pts[Math.ceil(shown)][1], shown % 1)}` : '');
  const sway = Math.sin(ph(s, f, 2)) * 4;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      {/* fenêtre */}
      <path d={rr(110, 90, 300, 230, 14)} fill={soft} />
      {[0, 1].map((i) => { const x = ((f * (0.6 + i * 0.4) + i * 160) % 360) + 80; return <g key={i} fill={white} opacity={0.9}><circle cx={x} cy={160 + i * 70} r={20} /><circle cx={x + 24} cy={150 + i * 70} r={26} /><circle cx={x + 52} cy={162 + i * 70} r={18} /></g>; })}
      <path d={`M 110 205 H 410 M 260 90 V 320`} stroke={s.bg} strokeWidth={12} />
      <path d={rr(100, 80, 320, 250, 18)} fill="none" stroke={white} strokeWidth={10} />
      {/* étagère */}
      <rect x={1000} y={120} width={200} height={12} rx={6} fill={tan} />
      {[0, 1, 2].map((i) => <rect key={i} x={1020 + i * 30} y={60 + i * 6} width={22} height={60 - i * 6} rx={3} fill={[orange, white, tan][i]} />)}
      {/* personnage */}
      <Toon x={540} y={600} sc={1.2} look={look} pose={{
        handL: [92 + typ * 6, D.hipY - 30], handR: [140 - typ * 6, D.hipY - 34 + typ * 4], facing: 0.8, headTilt: -lookUp * 10, mouth: idea > 0.5 && f < 70 ? 0.5 : 0, smile: 0.4 + chart * 0.6,
        blink: (f % 50) < 3 ? 0.1 : 1, brow: lookUp, bob: Math.sin(ph(s, f, 4)) * 2,
      }} />
      {/* idée */}
      <g transform={`translate(580 ${140 - idea * 10}) scale(${idea * (1 - ramp(f, 76, 90, EASE.in))})`}>
        {Array.from({ length: 8 }, (_, i) => { const a0 = (i / 8) * TAU; const r1 = 56 + Math.sin(f * 0.3) * 4; return <line key={i} x1={Math.cos(a0) * r1} y1={Math.sin(a0) * r1} x2={Math.cos(a0) * (r1 + 18)} y2={Math.sin(a0) * (r1 + 18)} stroke={orange} strokeWidth={7} strokeLinecap="round" />; })}
        <circle r={40} fill={white} /><rect x={-16} y={34} width={32} height={22} rx={5} fill={tan} />
        <path d="M -12 6 l 6 -12 l 6 12 l 6 -12 l 6 12" fill="none" stroke={orange} strokeWidth={5} strokeLinejoin="round" />
      </g>
      {/* trajectoire idée → écran */}
      {f > 74 && f < 96 && <circle cx={lerp(580, 900, ramp(f, 74, 92, EASE.inOut))} cy={lerp(140, 300, ramp(f, 74, 92, EASE.inOut)) - Math.sin(ramp(f, 74, 92) * Math.PI) * 80} r={14} fill={orange} />}
      {/* bureau + écran */}
      <rect x={640} y={420} width={30} height={30} fill={ink} />
      <path d={rr(730, 180, 340, 240, 18)} fill={ink} />
      <path d={rr(746, 196, 308, 196, 10)} fill={white} />
      <rect x={880} y={420} width={40} height={50} fill={ink} />
      <rect x={830} y={462} width={140} height={14} rx={7} fill={ink} />
      {[0, 1, 2].map((i) => <rect key={i} x={770} y={214 + i * 18} width={80 - i * 20} height={9} rx={4} fill={mix(white, s.bg, 0.4)} />)}
      <path d={`M ${dChart}`} fill="none" stroke={s.bg} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => i <= shown + 0.01 && <circle key={i} cx={p[0]} cy={p[1]} r={8} fill={i === len ? orange : s.bg} />)}
      {chart >= 1 && check(1040, 210, 22, orange, white, pop(f, 120))}
      <path d={rr(560, 470, 640, 26, 10)} fill={tan} />
      <rect x={600} y={496} width={24} height={200} fill={shade(tan, -0.25)} /><rect x={1140} y={496} width={24} height={200} fill={shade(tan, -0.25)} />
      <path d={rr(1100, 400, 60, 70, 10)} fill={white} />
      <g transform={`translate(1130 400) rotate(${sway})`}>{[-1, 0, 1].map((k) => <path key={k} d={`M 0 0 Q ${k * 30} -40 ${k * 34} -70 Q ${k * 10} -40 0 0`} fill={mix('#3aa36b', s.bg, 0.15)} />)}</g>
      <path d={rr(620, 455, 190, 16, 6)} fill={shade(ink, 0.15)} />
    </Svg>
  );
};

// ---------- V3 : tableau de bord qui s'assemble (monochrome) ----------
const Dash: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const panel = mix(s.bg, '#ffffff', 0.08); const panel2 = mix(s.bg, '#ffffff', 0.14); const mid = mix(s.bg, '#ffffff', 0.32); const hi = s.fg;
  const e = Math.max(0.7, s.energy);
  const t0 = (k: number) => k / e;
  const slideIn = (k: number) => ramp(f, t0(k), t0(k) + 20, EASE.out);
  const card = (x: number, y: number, w: number, h: number, k: number, children: React.ReactNode) => {
    const p = slideIn(k);
    return <g transform={`translate(0 ${(1 - p) * 40})`} opacity={p}><path d={rr(x, y, w, h, 16)} fill={panel2} />{children}</g>;
  };
  const donut = ramp(f, t0(20), t0(70), EASE.inOut) * 0.72;
  const C = 2 * Math.PI * 50;
  const line: V2[] = Array.from({ length: 12 }, (_, i) => [600 + i * 46, 470 - 60 - Math.sin(i * 0.9 + s.seed) * 30 - i * 8]);
  const lp = ramp(f, t0(30), t0(90), EASE.inOut);
  const shown = lp * (line.length - 1);
  const ld = line.slice(0, Math.floor(shown) + 1).map((p) => p.join(' ')).join(' L ');
  // curseur
  const cur: V2[] = [[1100, 700], [1060, 214], [1060, 214], [760, 560], [760, 560], [1100, 700]];
  const ct = (f / FRAMES) * (cur.length - 1); const ci = Math.min(cur.length - 2, Math.floor(ct)); const cu = EASE.inOut(ct - ci);
  const cp: V2 = [lerp(cur[ci][0], cur[ci + 1][0], cu), lerp(cur[ci][1], cur[ci + 1][1], cu)];
  const click1 = ramp(f, 58, 76), click2 = ramp(f, 118, 136);
  const toggled = f > 60;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={(i % 6) * 240 + 40} cy={Math.floor(i / 6) * 160 + 40} r={2} fill={mid} opacity={0.4} />)}
      <g transform={`scale(${lerp(0.96, 1, slideIn(0))})`} style={{ transformOrigin: '640px 360px' }}>
        <path d={rr(120, 70, 1040, 580, 24)} fill={panel} opacity={slideIn(0)} />
        <g opacity={slideIn(2)}>{[0, 1, 2].map((i) => <circle key={i} cx={156 + i * 24} cy={102} r={7} fill={mid} />)}<path d={rr(400, 92, 480, 22, 11)} fill={panel2} /></g>
        {/* barre latérale */}
        {[0, 1, 2, 3, 4].map((i) => { const p = slideIn(4 + i * 3); return <g key={i} opacity={p} transform={`translate(${(1 - p) * -30} 0)`}><circle cx={180} cy={180 + i * 70} r={18} fill={i === 1 ? hi : mid} opacity={i === 1 ? 1 : 0.6} /><rect x={210} y={174 + i * 70} width={80 - (i % 3) * 14} height={12} rx={6} fill={mid} opacity={0.6} /></g>; })}
        {card(330, 140, 230, 220, 10, <g>
          <circle cx={445} cy={250} r={50} fill="none" stroke={panel} strokeWidth={22} />
          <circle cx={445} cy={250} r={50} fill="none" stroke={hi} strokeWidth={22} strokeDasharray={`${C * donut} ${C}`} transform="rotate(-90 445 250)" strokeLinecap="round" />
          <circle cx={445} cy={250} r={22} fill={mid} opacity={0.5} />
        </g>)}
        {card(580, 140, 270, 100, 14, <g>{[0, 1].map((i) => <rect key={i} x={604} y={164 + i * 26} width={i ? 120 : 190} height={12} rx={6} fill={mid} opacity={i ? 0.5 : 0.9} />)}<path d={rr(604, 214, 220 * ramp(f, t0(24), t0(60), EASE.inOut), 10, 5)} fill={hi} /></g>)}
        {card(870, 140, 270, 100, 18, <g>
          <path d={rr(894, 172, 70, 36, 18)} fill={toggled ? hi : panel} />
          <circle cx={lerp(912, 946, ramp(f, 60, 70, EASE.back))} cy={190} r={13} fill={toggled ? s.bg : mid} />
          {[0, 1].map((i) => <rect key={i} x={986} y={176 + i * 22} width={i ? 70 : 120} height={10} rx={5} fill={mid} opacity={0.6} />)}
        </g>)}
        {card(580, 260, 560, 230, 22, <g>
          {[0, 1, 2, 3].map((i) => <line key={i} x1={600} y1={300 + i * 44} x2={1120} y2={300 + i * 44} stroke={panel} strokeWidth={2} />)}
          <path d={`M ${ld}`} fill="none" stroke={hi} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          {shown > 0 && <circle cx={line[Math.floor(shown)][0]} cy={line[Math.floor(shown)][1]} r={9} fill={hi} />}
        </g>)}
        {card(330, 380, 230, 250, 26, <g>{[0, 1, 2, 3].map((i) => { const p = ramp(f, t0(36 + i * 6), t0(60 + i * 6), EASE.back); return <g key={i}><circle cx={364} cy={420 + i * 52} r={14} fill={i === 0 ? hi : mid} opacity={p} /><rect x={392} y={414 + i * 52} width={130 * p * (1 - i * 0.15)} height={12} rx={6} fill={mid} opacity={0.7} /></g>; })}</g>)}
        {card(580, 510, 560, 120, 30, <g>
          {Array.from({ length: 14 }, (_, i) => { const h = (20 + hash(i, 3) * 60) * ramp(f, t0(40 + i * 2), t0(64 + i * 2), EASE.back) * (1 + 0.15 * Math.sin(f * 0.08 + i)); return <rect key={i} x={604 + i * 38} y={610 - h} width={22} height={h} rx={5} fill={i === 9 ? hi : mid} opacity={i === 9 ? 1 : 0.7} />; })}
          <circle cx={760} cy={560} r={30 * click2} fill="none" stroke={hi} strokeWidth={3} opacity={1 - click2} />
        </g>)}
      </g>
      <circle cx={1060} cy={214} r={40 * click1} fill="none" stroke={hi} strokeWidth={3} opacity={click1 > 0 ? 1 - click1 : 0} />
      <path d={`M ${cp[0]} ${cp[1]} l 0 34 l 9 -8 l 7 15 l 7 -3 l -7 -15 l 12 -1 Z`} fill={hi} stroke={s.bg} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
};

// ---------- V4 : croissance (pièces qui tombent, piles qui montent, flèche) ----------
const Growth: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const gold = pick(s, 1), red = pick(s, 0), grey = pick(s, 3), black = s.palette.find((c) => c === '#080808') ?? shade(s.bg, -0.8);
  const base = 560; const cols = [380, 520, 660, 800];
  const n = cyc(s, 4); const T = FRAMES / (n * 2);
  const stackH = (i: number) => 2 + i * 2 + Math.floor(ramp(f, 0, FRAMES - 20, EASE.linear) * (3 + i * 1.5));
  const coin = (x: number, y: number, k: number, key: string | number, flip = 1) => (
    <g key={key} transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={6} rx={46} ry={14} fill={shade(gold, -0.35)} />
      <rect x={-46} y={-2} width={92} height={8} fill={shade(gold, -0.35)} />
      <ellipse cx={0} cy={-2} rx={46 * flip} ry={14} fill={gold} opacity={k} />
      <ellipse cx={0} cy={-2} rx={26 * flip} ry={7} fill="none" stroke={shade(gold, -0.2)} strokeWidth={3} />
    </g>
  );
  const falling = cols.map((x, i) => {
    const t = ((f + i * T * 0.5) % T) / T; const y = -60 + EASE.in(Math.min(1, t * 1.2)) * (base - stackH(i) * 16 + 60);
    return t < 0.83 ? <g key={i}>{coin(x, y, 1, 'f' + i, 0.35 + 0.65 * Math.abs(Math.cos(t * 9)))}</g> : null;
  });
  const arrowPts: V2[] = [[300, 470], [450, 400], [560, 430], [700, 320], [820, 340], [960, 190]];
  const ap = ramp(f, 20, 90, EASE.inOut); const al = arrowPts.length - 1; const sh = ap * al;
  const ad = arrowPts.slice(0, Math.floor(sh) + 1).map((p) => p.join(' ')).join(' L ') + (sh < al ? ` L ${lerp(arrowPts[Math.floor(sh)][0], arrowPts[Math.ceil(sh)][0], sh % 1)} ${lerp(arrowPts[Math.floor(sh)][1], arrowPts[Math.ceil(sh)][1], sh % 1)}` : '');
  const tip = along(arrowPts, ap);
  const lens = Math.sin(ph(s, f, 1)) * 140;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={640} cy={360} r={320} fill={shade(s.bg, 0.1)} />
      {[0, 1, 2, 3].map((i) => <line key={i} x1={300} y1={200 + i * 90} x2={980} y2={200 + i * 90} stroke={shade(s.bg, 0.2)} strokeWidth={3} strokeDasharray="10 12" />)}
      {cols.map((x, i) => Array.from({ length: stackH(i) }, (_, j) => coin(x, base - j * 16, 1, `${i}-${j}`)))}
      {falling}
      <path d={`M ${ad}`} fill="none" stroke={red} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
      <g transform={`translate(${tip.p[0]} ${tip.p[1]}) rotate(${(tip.a * 180) / Math.PI})`}><path d="M -6 -26 L 34 0 L -6 26 Z" fill={red} /></g>
      <rect x={260} y={base + 20} width={760} height={14} rx={7} fill={black} />
      {/* loupe */}
      <g transform={`translate(${1060 + lens * 0.2} ${300 + Math.cos(ph(s, f, 1)) * 30}) rotate(-20)`}>
        <rect x={-10} y={50} width={20} height={90} rx={10} fill={black} />
        <circle r={62} fill={grey} opacity={0.35} /><circle r={62} fill="none" stroke={black} strokeWidth={14} />
        <path d="M -30 -20 a 36 36 0 0 1 26 -18" stroke="#ffffff" strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.7} />
      </g>
      {[0, 1, 2].map((i) => { const k = (Math.sin(ph(s, f, 2, i * 2)) + 1) / 2; return <path key={i} d={star(200 + i * 40, 150 + i * 70, 18 * k + 4, 6 * k + 2, 4)} fill={gold} />; })}
    </Svg>
  );
};

// ---------- V5 : livraison sur carte (itinéraire, camionnette, épingle) ----------
const Route: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const sky = pick(s, 0, 0.05), slate = pick(s, 1), tan = pick(s, 2), ink = pick(s, 4) ?? '#181818';
  const W2 = '#f4f4f2';
  const route: V2[] = [[260, 520], [420, 520], [420, 380], [640, 380], [640, 250], [900, 250], [900, 180]];
  const draw = ramp(f, 6, 50, EASE.inOut);
  const vt = ramp(f, 30, 125, EASE.inOut); const v = along(route, vt);
  const pin = ramp(f, 110, 128, EASE.back);
  const prog = vt;
  const blocks = Array.from({ length: 12 }, (_, i) => ({ x: 200 + (i % 4) * 180 + hash(i, 1) * 30, y: 140 + Math.floor(i / 4) * 140 + hash(i, 2) * 20, w: 90 + hash(i, 3) * 40, h: 60 + hash(i, 4) * 30 }));
  const tiltV = Math.sin(f * 0.8) * 1.5;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <g transform={`translate(0 ${(1 - ramp(f, 0, 20)) * 40})`} opacity={ramp(f, 0, 14)}>
        <path d={rr(150, 90, 860, 540, 26)} fill={W2} />
        <path d={`M 150 470 Q 300 430 360 520 T 520 630 L 150 630 Z`} fill={sky} opacity={0.7} />
        <path d="M 820 90 Q 860 200 1010 220 L 1010 90 Z" fill={mix(sky, W2, 0.3)} />
        {blocks.map((b, i) => <path key={i} d={rr(b.x, b.y, b.w, b.h, 10)} fill={mix(W2, i % 3 ? slate : tan, 0.22)} opacity={pop(f, 4 + i * 1.5)} />)}
        <path d={`M ${route.map((p) => p.join(' ')).join(' L ')}`} fill="none" stroke={mix(W2, slate, 0.25)} strokeWidth={30} strokeLinejoin="round" strokeLinecap="round" />
        <path d={`M ${route.map((p) => p.join(' ')).join(' L ')}`} fill="none" stroke={slate} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="1 18" pathLength={1000} strokeDashoffset={0} opacity={draw} />
        <path d={`M ${route.slice(0, 1).map((p) => p.join(' ')).join(' ')} ${route.slice(1).map((p) => 'L ' + p.join(' ')).join(' ')}`} fill="none" stroke={sky} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={`${vt} 1`} />
        {/* entrepôt */}
        <g transform={`translate(260 520) scale(${pop(f, 6)})`}><path d="M -44 0 L -44 -50 L 0 -78 L 44 -50 L 44 0 Z" fill={tan} /><rect x={-18} y={-34} width={36} height={34} fill={shade(tan, -0.3)} /></g>
        {/* camionnette */}
        <g transform={`translate(${v.p[0]} ${v.p[1]}) rotate(${(v.a * 180) / Math.PI + tiltV}) scale(1.35)`} opacity={ramp(f, 26, 34)}>
          <ellipse cx={0} cy={4} rx={50} ry={30} fill="#000" opacity={0.1} />
          <path d={rr(-44, -22, 62, 44, 8)} fill={W2} stroke={ink} strokeWidth={4} />
          <path d={rr(18, -20, 30, 40, 10)} fill={sky} stroke={ink} strokeWidth={4} />
          <rect x={-34} y={-6} width={40} height={12} rx={4} fill={tan} />
        </g>
        {/* destination */}
        <g transform={`translate(900 180)`}>
          <ellipse cx={0} cy={6} rx={30 * pin} ry={9 * pin} fill="#000" opacity={0.15} />
          <g transform={`translate(0 ${(1 - pin) * -80}) scale(${0.4 + pin * 0.6})`} opacity={ramp(f, 108, 114)}>
            <path d="M 0 0 C -16 -26 -38 -44 -38 -70 A 38 38 0 0 1 38 -70 C 38 -44 16 -26 0 0 Z" fill={tan} stroke={ink} strokeWidth={4} />
            <circle cx={0} cy={-70} r={14} fill={W2} />
          </g>
        </g>
      </g>
      {/* carte latérale : horloge + progression */}
      <g transform={`translate(${1040 + (1 - pop(f, 14, 20)) * 260} 0)`}>
        <path d={rr(0, 150, 200, 240, 22)} fill={W2} />
        <circle cx={100} cy={240} r={56} fill={mix(W2, sky, 0.5)} stroke={ink} strokeWidth={6} />
        <line x1={100} y1={240} x2={100 + Math.cos(f * 0.1 * s.energy - 1.6) * 40} y2={240 + Math.sin(f * 0.1 * s.energy - 1.6) * 40} stroke={ink} strokeWidth={6} strokeLinecap="round" />
        <line x1={100} y1={240} x2={100 + Math.cos(f * 0.01 - 0.6) * 26} y2={240 + Math.sin(f * 0.01 - 0.6) * 26} stroke={ink} strokeWidth={8} strokeLinecap="round" />
        <path d={rr(24, 330, 152, 20, 10)} fill={mix(W2, slate, 0.2)} />
        <path d={rr(24, 330, Math.max(20, 152 * prog), 20, 10)} fill={sky} />
        {prog >= 0.999 && check(176, 160, 24, tan, W2, pop(f, 126))}
      </g>
      {[0, 1].map((i) => { const x = ((f * (1 + i) * 0.8 + i * 600) % 1500) - 200; return <g key={i} fill={W2} opacity={0.75}><circle cx={x} cy={60 + i * 610} r={22} /><circle cx={x + 28} cy={50 + i * 610} r={28} /><circle cx={x + 58} cy={62 + i * 610} r={18} /></g>; })}
      {rnd(s, 1) > 2 && <g />}
    </Svg>
  );
};

const SCENES = [Sync, Factory, Desk, Dash, Growth, Route];
export const Gen: Generator = ({ s, f }) => {
  const S = SCENES[s.variant % SCENES.length];
  return <AbsoluteFill style={{ background: s.bg }}><S s={s} f={f} /></AbsoluteFill>;
};
void contrast; void TAU;
