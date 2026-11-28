// Famille « paper » : papiers découpés superposés, ombres portées entre couches, texture, parallaxe, pop-up.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp } from '../../kit';
import { FRAMES, type StyleSpec, type Generator } from '../types';
import { Svg, PaperDefs, PaperGrain, ph, cyc, osc, TAU, shade, mix, pick, rr, star, blob, hash, poly, type V2 } from './_d-utils';

const wave = (y: number, amp: number, freq: number, phase: number, bottom = 760, x0 = -60, x1 = 1340) => {
  let d = `M ${x0} ${bottom} L ${x0} ${y}`;
  for (let x = x0; x <= x1; x += 20) d += ` L ${x} ${(y + Math.sin((x / 1280) * TAU * freq + phase) * amp + Math.sin((x / 1280) * TAU * freq * 2.3 + phase * 1.7) * amp * 0.3).toFixed(1)}`;
  return d + ` L ${x1} ${bottom} Z`;
};
const rise = (f: number, a: number, d = 22) => ramp(f, a, a + d, EASE.back);

// ---------- V0 : vallée nocturne en couches ----------
const Valley: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'pp0';
  const cols = [mix(s.bg, pick(s, 1), 0.35), pick(s, 0), mix(pick(s, 0), s.bg, 0.4), shade(s.bg, -0.15), shade(s.bg, -0.4)];
  const white = s.palette.find((c) => c === '#f8f8f8') ?? '#f6f4f8';
  const layers = [0, 1, 2, 3, 4].map((i) => {
    const k = rise(f, i * 6, 26);
    const sway = osc(s, f, 1, i) * (6 + i * 6);
    return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${sway} ${(1 - k) * 300})`}><path d={wave(330 + i * 70, 26 + i * 4, 1.2 + i * 0.35, i * 2.1 + s.seed)} fill={cols[i]} /></g>;
  });
  const house = rise(f, 30, 18);
  const moon = rise(f, 12, 26);
  const twinkle = (i: number) => 0.7 + 0.3 * Math.sin(ph(s, f, 3, i * 1.7));
  return (
    <Svg>
      <PaperDefs id={id} dark />
      <rect width={1280} height={720} fill={s.bg} />
      <g filter={`url(#${id}-sh)`} transform={`translate(0 ${(1 - moon) * -260})`}>
        <circle cx={940} cy={150} r={84} fill={white} />
        <circle cx={912} cy={130} r={16} fill={mix(white, s.bg, 0.15)} /><circle cx={966} cy={176} r={11} fill={mix(white, s.bg, 0.15)} />
      </g>
      {Array.from({ length: 9 }, (_, i) => <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${80 + i * 140 + hash(i, 1) * 60} ${60 + hash(i, 2) * 150}) scale(${twinkle(i) * rise(f, 20 + i * 3, 14)}) rotate(${osc(s, f, 1, i) * 12})`}><path d={star(0, 0, 14, 6, 5)} fill={pick(s, 2)} /></g>)}
      {[0, 1].map((i) => { const x = ((f * (0.7 + i * 0.4) * s.energy + i * 600) % 1600) - 250; return <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${x} ${120 + i * 90})`}><path d={`M 0 30 a 26 26 0 0 1 30 -40 a 34 34 0 0 1 62 6 a 22 22 0 0 1 30 34 Z`} fill={mix(white, s.bg, 0.12 + i * 0.12)} /></g>; })}
      {layers.slice(0, 3)}
      {/* maison au fenêtre allumée */}
      <g filter={`url(#${id}-sh)`} transform={`translate(${360 + osc(s, f, 1, 2) * 18} ${430 - 10}) scale(1 ${house})`}>
        <path d="M -40 0 V -60 L 0 -96 L 40 -60 V 0 Z" fill={mix(pick(s, 2), s.bg, 0.2)} />
        <rect x={-14} y={-50} width={28} height={26} fill={pick(s, 2)} opacity={0.6 + 0.4 * Math.abs(Math.sin(ph(s, f, 2)))} />
      </g>
      {layers.slice(3)}
      {/* arbres de premier plan */}
      {[0, 1, 2, 3].map((i) => { const x = 120 + i * 330 + osc(s, f, 1, 4) * 30; const k = rise(f, 26 + i * 5, 18); return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${x} 700) scale(${k}) rotate(${osc(s, f, 2, i) * 3})`}><rect x={-6} y={-40} width={12} height={40} fill={shade(s.bg, -0.5)} /><path d={poly([[-50, -40], [0, -200 - i * 10], [50, -40]])} fill={shade(s.bg, -0.3)} /><path d={poly([[-36, -110], [0, -230 - i * 10], [36, -110]])} fill={shade(s.bg, -0.22)} /></g>; })}
      <PaperGrain id={id} opacity={0.22} />
    </Svg>
  );
};

// ---------- V1 : livre pop-up (ville qui se déplie) ----------
const PopUp: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'pp1';
  const light = pick(s, 0), mid = pick(s, 1), deep = s.palette.find((c) => c === '#483838') ?? shade(s.bg, 0.15);
  const cream = mix(light, '#ffffff', 0.45);
  const spine = 640, pageY = 560;
  const fold = (a: number) => ramp(f, a, a + 16, EASE.back) * (1 - ramp(f, 132, 146, EASE.in));
  const bld = (x: number, w: number, h: number, c: string, a: number, roof: number, key: string) => {
    const k = fold(a);
    return <g key={key} filter={`url(#${id}-sh)`} transform={`translate(${x} ${pageY - 10}) scale(1 ${k})`}>
      {roof === 1 ? <path d={`M 0 0 V ${-h} L ${w / 2} ${-h - w * 0.45} L ${w} ${-h} V 0 Z`} fill={c} /> : roof === 2 ? <path d={`M 0 0 V ${-h} Q ${w / 2} ${-h - w * 0.7} ${w} ${-h} V 0 Z`} fill={c} /> : <rect x={0} y={-h} width={w} height={h} fill={c} />}
      {Array.from({ length: Math.floor(h / 46) }, (_, j) => [0, 1].map((q) => <rect key={`${j}${q}`} x={w * 0.2 + q * w * 0.36} y={-h + 18 + j * 46} width={w * 0.24} height={20} fill={shade(c, -0.35)} opacity={0.8} />))}
    </g>;
  };
  const back = [[330, 90, 230, 1], [440, 70, 300, 0], [700, 100, 260, 2], [820, 80, 210, 0]] as const;
  const front = [[260, 110, 150, 1], [400, 90, 190, 0], [520, 70, 130, 2], [690, 120, 170, 0], [840, 90, 140, 1]] as const;
  const sun = fold(36);
  const flap = Math.sin(ph(s, f, 10)) * 10;
  return (
    <Svg>
      <PaperDefs id={id} dark />
      <rect width={1280} height={720} fill={s.bg} />
      {/* livre */}
      <g filter={`url(#${id}-sh)`}>
        <path d={`M 120 ${pageY} Q 380 ${pageY - 30} ${spine} ${pageY} Q 900 ${pageY - 30} 1160 ${pageY} L 1170 ${pageY + 70} Q 900 ${pageY + 40} ${spine} ${pageY + 80} Q 380 ${pageY + 40} 110 ${pageY + 70} Z`} fill={deep} />
        <path d={`M 130 ${pageY - 6} Q 380 ${pageY - 36} ${spine} ${pageY - 6} Q 900 ${pageY - 36} 1150 ${pageY - 6} L 1156 ${pageY + 52} Q 900 ${pageY + 26} ${spine} ${pageY + 62} Q 380 ${pageY + 26} 124 ${pageY + 52} Z`} fill={cream} />
      </g>
      <line x1={spine} y1={pageY - 6} x2={spine} y2={pageY + 62} stroke={shade(cream, -0.25)} strokeWidth={3} />
      {/* soleil sur tige */}
      <g filter={`url(#${id}-sh)`} transform={`translate(980 ${pageY - 10}) scale(1 ${sun})`}>
        <rect x={-4} y={-300} width={8} height={300} fill={mid} />
        <g transform={`translate(0 -310) rotate(${f * 1.2})`}>{Array.from({ length: 12 }, (_, i) => <path key={i} d="M -10 -58 L 0 -80 L 10 -58 Z" fill={light} transform={`rotate(${i * 30})`} />)}<circle r={56} fill={light} /></g>
      </g>
      {back.map(([x, w, h, r], i) => bld(x, w, h, mix(mid, s.bg, 0.25), 6 + i * 4, r, 'b' + i))}
      {/* nuages sur languettes */}
      {[0, 1].map((i) => { const k = fold(30 + i * 6); const x = 360 + i * 380 + Math.sin(ph(s, f, 1, i)) * 30; return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${x} ${pageY - 10}) scale(1 ${k})`}><rect x={-3} y={-360 + i * 30} width={6} height={360 - i * 30} fill={shade(mid, -0.2)} /><path d={`M -70 ${-340 + i * 30} a 30 30 0 0 1 40 -36 a 40 40 0 0 1 72 6 a 26 26 0 0 1 28 30 Z`} fill={cream} /></g>; })}
      {front.map(([x, w, h, r], i) => bld(x, w, h, i % 2 ? light : shade(light, -0.12), 18 + i * 4, r, 'f' + i))}
      {/* haies devant */}
      {[0, 1, 2, 3, 4, 5].map((i) => { const k = fold(38 + i * 2); return <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${220 + i * 150} ${pageY + 4}) scale(1 ${k})`}><path d="M -40 0 C -44 -40 -10 -56 0 -44 C 14 -60 46 -40 40 0 Z" fill={shade(mid, -0.15)} /></g>; })}
      {/* oiseaux en papier */}
      {[0, 1, 2].map((i) => { const x = ((f * 4 + i * 90) % 1500) - 120; return <path key={i} d={`M ${x - 18} ${140 + i * 30 - flap} L ${x} ${150 + i * 30} L ${x + 18} ${140 + i * 30 - flap}`} fill="none" stroke={cream} strokeWidth={5} strokeLinejoin="round" />; })}
      <PaperGrain id={id} opacity={0.25} />
    </Svg>
  );
};

// ---------- V2 : fond marin (vagues papier, poisson, bulles) ----------
const Ocean: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'pp2';
  const amber = pick(s, 0); const blues = [s.accents[2] ?? '#281868', s.accents[3] ?? '#3838a8', s.accents[4] ?? '#6868c8', s.accents[1] ?? '#9898f8'];
  const waves = [0, 1, 2, 3].map((i) => <g key={i} filter={`url(#${id}-sh)`}><path d={wave(170 + i * 120, 22, 1.5 + i * 0.3, ph(s, f, 1, i * 1.3) * (i % 2 ? -1 : 1))} fill={blues[3 - i]} /></g>);
  const fish = (k: number, y: number, sc: number, col: string, dir: number) => {
    const span = 1600; const x = dir > 0 ? ((f * 6 * s.energy + k * 500) % span) - 160 : 1440 - ((f * 5 * s.energy + k * 400) % span);
    const wag = Math.sin(f * 0.5 + k) * 14; const yy = y + Math.sin(f * 0.08 + k) * 12;
    return <g key={k} filter={`url(#${id}-sh)`} transform={`translate(${x} ${yy}) scale(${dir * sc} ${sc})`}>
      <path d={`M -60 0 L -100 ${-30 + wag * 0.4} L -96 ${30 + wag * 0.4} Z`} fill={shade(col, -0.15)} />
      <path d="M -70 0 C -40 -46 40 -50 70 0 C 40 50 -40 46 -70 0 Z" fill={col} />
      <path d="M -10 -36 C 0 -60 30 -60 36 -30 Z" fill={shade(col, -0.15)} />
      <path d="M 10 -30 C 0 -10 0 10 10 30" fill="none" stroke={shade(col, -0.2)} strokeWidth={5} />
      <circle cx={40} cy={-8} r={8} fill={s.bg} />
    </g>;
  };
  const bubbles = Array.from({ length: 14 }, (_, i) => { const T = 90 + (i % 4) * 20; const t = ((f + i * 37) % T) / T; return <circle key={i} cx={100 + i * 85 + Math.sin(t * 8 + i) * 10} cy={700 - t * 520} r={5 + (i % 3) * 4} fill="none" stroke={mix(blues[3], '#ffffff', 0.4)} strokeWidth={3} opacity={Math.sin(t * Math.PI)} />; });
  const weed = (x: number, h: number, i: number) => { const pts: V2[] = []; for (let j = 0; j <= 8; j++) pts.push([x + Math.sin(f * 0.06 * s.energy + j * 0.6 + i) * j * 3, 720 - (j / 8) * h]); return <path key={i} d={`M ${pts.map((p) => p.join(' ')).join(' L ')}`} fill="none" stroke={mix(blues[3], '#ffffff', 0.2)} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" filter={`url(#${id}-shs)`} />; };
  return (
    <Svg>
      <PaperDefs id={id} dark />
      <rect width={1280} height={720} fill={s.bg} />
      <g filter={`url(#${id}-sh)`}><circle cx={640} cy={110 + Math.sin(ph(s, f, 1)) * 8} r={70} fill={amber} /></g>
      {waves.slice(0, 2)}
      {fish(0, 420, 0.7, mix(amber, blues[3], 0.3), -1)}
      {waves.slice(2, 3)}
      {fish(1, 470, 1.1, amber, 1)}
      {[0, 1, 2, 3, 4].map((i) => weed(140 + i * 250, 240 + (i % 3) * 70, i))}
      {waves.slice(3)}
      {fish(2, 600, 0.8, shade(amber, -0.15), 1)}
      {bubbles}
      {/* rochers premier plan */}
      <g filter={`url(#${id}-sh)`}><path d={blob(160, 760, 160, 3, 0.15, 6)} fill={shade(s.bg, 0.12)} /><path d={blob(1150, 770, 190, 7, 0.15, 6)} fill={shade(s.bg, 0.18)} /></g>
      <PaperGrain id={id} opacity={0.25} />
    </Svg>
  );
};

// ---------- V3 : fleur-mandala qui éclot en couches ----------
const Bloom: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'pp3';
  const cols = [s.accents[4] ?? '#383838', s.accents[3] ?? '#686858', s.accents[2] ?? '#988878', s.accents[1] ?? '#c8b8a8', s.accents[0] ?? '#f8e8c8'];
  const cx = 640, cy = 370;
  const ring = (i: number) => {
    const n = 14 - i * 2; const R = 300 - i * 52; const open = ramp(f, i * 9, i * 9 + 34, EASE.back);
    const rot = (i % 2 ? -1 : 1) * (f * 0.15 * s.energy) + i * 12 + (1 - open) * 60;
    const breathe = 1 + 0.025 * Math.sin(ph(s, f, 2, i));
    return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${open * breathe})`}>
      {Array.from({ length: n }, (_, j) => <path key={j} d={`M 0 0 C ${-R * 0.32} ${-R * 0.35} ${-R * 0.22} ${-R * 0.9} 0 ${-R} C ${R * 0.22} ${-R * 0.9} ${R * 0.32} ${-R * 0.35} 0 0 Z`} fill={cols[i]} transform={`rotate(${(j * 360) / n})`} />)}
    </g>;
  };
  const core = ramp(f, 48, 70, EASE.back);
  return (
    <Svg>
      <PaperDefs id={id} dark blur={8} />
      <rect width={1280} height={720} fill={s.bg} />
      {[0, 1, 2, 3].map((i) => { const k = ramp(f, 10 + i * 5, 34 + i * 5, EASE.back); const a = -30 + i * 90 + osc(s, f, 1, i) * 4; return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${cx} ${cy}) rotate(${a + 45}) scale(${k})`}><path d="M 0 0 C 120 -60 300 -40 380 0 C 300 40 120 60 0 0 Z" fill={shade(cols[1], -0.25)} /><path d="M 30 0 L 340 0" stroke={shade(cols[1], -0.45)} strokeWidth={4} /></g>; })}
      {[0, 1, 2, 3, 4].map(ring)}
      <g filter={`url(#${id}-sh)`} transform={`translate(${cx} ${cy}) scale(${core})`}>
        <circle r={44} fill={cols[1]} />
        {Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * TAU + f * 0.02; return <circle key={j} cx={Math.cos(a) * 26} cy={Math.sin(a) * 26} r={6} fill={cols[4]} />; })}
      </g>
      {/* pétales qui tombent */}
      {Array.from({ length: 6 }, (_, i) => { const T = 110; const t = ((f + i * 19) % T) / T; const x = 140 + i * 190 + Math.sin(t * 7 + i) * 40; const y = -40 + t * 800; return <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${x} ${y}) rotate(${t * 400 + i * 50})`}><path d="M 0 0 C -12 -12 -8 -30 0 -36 C 8 -30 12 -12 0 0 Z" fill={cols[3 + (i % 2)]} /></g>; })}
      <PaperGrain id={id} opacity={0.3} />
    </Svg>
  );
};

// ---------- V4 : désert en parallaxe (dunes, cactus pop-up) ----------
const Desert: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'pp4';
  const terra = pick(s, 0), clay = pick(s, 1), sand = pick(s, 2), grey = pick(s, 3), dark = pick(s, 4);
  const pan = (k: number) => -((f / FRAMES) * 1280 * k * cyc(s, 1)) % 1280;
  const dune = (i: number, y: number, amp: number, col: string, k: number) => {
    const o = pan(k);
    return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${o} 0)`}><path d={wave(y, amp, 2, i * 1.3, 760, -60, 2620)} fill={col} /></g>;
  };
  const cactus = (x: number, h: number, i: number, k: number) => {
    const o = pan(k); const xx = ((x + o) % 1280 + 1280) % 1280 - 40; const pop = ramp(f, 14 + i * 7, 32 + i * 7, EASE.back);
    return <g key={i} filter={`url(#${id}-sh)`} transform={`translate(${xx} 640) scale(${0.8 + 0.2 * (i % 2)} ${pop})`}>
      <path d={rr(-20, -h, 40, h + 10, 20)} fill={shade(terra, -0.38)} />
      <path d={`M -20 ${-h * 0.5} H -46 Q -56 ${-h * 0.5} -56 ${-h * 0.6} V ${-h * 0.82} a 12 12 0 0 1 24 0 V ${-h * 0.62} H -20 Z`} fill={shade(terra, -0.3)} />
      <path d={`M 20 ${-h * 0.35} H 44 Q 54 ${-h * 0.35} 54 ${-h * 0.45} V ${-h * 0.7} a 12 12 0 0 0 -24 0 V ${-h * 0.48} H 20 Z`} fill={shade(terra, -0.3)} />
      {i % 2 === 0 && <circle cx={0} cy={-h - 6} r={11} fill={'#f4f1ea'} />}
    </g>;
  };
  return (
    <Svg>
      <PaperDefs id={id} blur={7} dy={7} />
      <rect width={1280} height={720} fill={s.bg} />
      <g filter={`url(#${id}-sh)`}><circle cx={900} cy={lerp(330, 190, ramp(f, 0, 60, EASE.out))} r={90} fill={terra} /></g>
      <g filter={`url(#${id}-sh)`}><circle cx={900} cy={lerp(330, 190, ramp(f, 0, 60, EASE.out))} r={60} fill={shade(terra, 0.15)} /></g>
      {[0, 1].map((i) => { const x = ((f * (0.6 + i * 0.4) + i * 700) % 1600) - 200; return <g key={i} filter={`url(#${id}-shs)`}><path d={`M ${x} ${150 + i * 70} a 24 24 0 0 1 30 -30 a 34 34 0 0 1 60 0 a 24 24 0 0 1 30 30 Z`} fill="#fbfbfb" /></g>; })}
      {dune(0, 380, 40, grey, 0.25)}
      {dune(1, 450, 34, sand, 0.5)}
      {dune(2, 530, 30, clay, 0.75)}
      {[0, 1, 2, 3].map((i) => cactus(160 + i * 320, 120 + (i % 3) * 40, i, 1))}
      {dune(3, 630, 22, mix(terra, clay, 0.5), 1)}
      {/* roches au premier plan */}
      {[0, 1, 2].map((i) => { const o = pan(1.4); const x = ((i * 450 + 200 + o) % 1350 + 1350) % 1350 - 60; return <g key={i} filter={`url(#${id}-sh)`}><path d={blob(x, 700, 50 + i * 10, i + 2, 0.18, 6)} fill={shade(terra, -0.2)} /></g>; })}
      <PaperGrain id={id} opacity={0.35} />
    </Svg>
  );
};

// ---------- V5 : tunnel de papier (portail infini) + planète ----------
const Tunnel: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const id = 'pp5';
  const yel = pick(s, 0), burg = s.palette.find((c) => c === '#582828') ?? pick(s, 1), white = s.palette.find((c) => c === '#f8f8f8') ?? '#f6f6f6';
  const navy2 = s.palette.find((c) => c === '#384878') ?? shade(s.bg, 0.2);
  const n = 8; const speed = cyc(s, 1.5);
  const u = ((f / FRAMES) * speed * n) / 2; const fl = Math.floor(u), fr = u - fl;
  const rings = Array.from({ length: n }, (_, j) => {
    const k = n - 1 - j; const q = (k + fr) / n; const ident = k - fl;
    const R = 30 + Math.pow(q, 2.2) * 900;
    const col = mix(shade(s.bg, -0.45), navy2, (((ident % 2) + 2) % 2) * 0.6 + q * 0.2);
    return <g key={j} filter={`url(#${id}-sh)`}><path d={blob(640, 360, R, ((ident % 7) + 7) % 7 + 1, 0.06, 10)} fill={col} /></g>;
  });
  const pl = ramp(f, 8, 30, EASE.back);
  const ringRot = osc(s, f, 1) * 6 - 18;
  return (
    <Svg>
      <PaperDefs id={id} dark blur={9} dy={4} />
      <rect width={1280} height={720} fill={s.bg} />
      {rings}
      {/* planète à anneau */}
      <g transform={`translate(640 ${360 + osc(s, f, 1) * 10}) scale(${pl}) rotate(${ringRot})`}>
        <g filter={`url(#${id}-sh)`}><path d="M -170 0 A 170 40 0 0 1 170 0 L 150 0 A 150 28 0 0 0 -150 0 Z" fill={burg} /></g>
        <g filter={`url(#${id}-sh)`}><circle r={100} fill={yel} /><path d="M -96 -20 Q 0 10 96 -30 L 100 0 Q 0 40 -100 10 Z" fill={shade(yel, -0.15)} /></g>
        <g filter={`url(#${id}-sh)`}><path d="M -170 0 A 170 40 0 0 0 170 0 L 150 0 A 150 28 0 0 1 -150 0 Z" fill={burg} /></g>
      </g>
      {/* étoiles qui sautent */}
      {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + 0.3; const r = 230 + (i % 3) * 60; const k = Math.max(0, Math.sin(ph(s, f, 1, i * 1.9))); return <g key={i} filter={`url(#${id}-shs)`} transform={`translate(${640 + Math.cos(a) * r * 1.5} ${360 + Math.sin(a) * r}) scale(${k}) rotate(${f * 2 + i * 30})`}><path d={star(0, 0, 22, 9, 5)} fill={i % 3 ? yel : white} /></g>; })}
      {/* petite comète */}
      {(() => { const t = ((f * 1.2 * s.energy) % 220) / 220; const x = lerp(-100, 1380, t), y = lerp(120, 300, t); return <g filter={`url(#${id}-shs)`}><path d={`M ${x} ${y} L ${x - 140} ${y - 26} L ${x - 140} ${y - 6} Z`} fill={white} opacity={0.8} /><circle cx={x} cy={y} r={14} fill={white} /></g>; })()}
      <PaperGrain id={id} opacity={0.25} />
    </Svg>
  );
};

const SCENES = [Valley, PopUp, Ocean, Bloom, Desert, Tunnel];
export const Gen: Generator = ({ s, f }) => {
  const S = SCENES[s.variant % SCENES.length];
  return <AbsoluteFill style={{ background: s.bg }}><S s={s} f={f} /></AbsoluteFill>;
};
