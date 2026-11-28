// Famille « characters-2d » : personnages 2D expressifs qui jouent une petite action dans un décor minimal.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE } from '../../kit';
import { FRAMES, rnd, type StyleSpec, type Generator } from '../types';
import { Toon, toonDims, walkPose, ph, cyc, TAU, shade, mix, pick, rr, star, blob, hash, type V2, type ToonLook } from './_d-utils';

const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1280} height={720} viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0 }}>{children}</svg>
);
const intro = (f: number) => ramp(f, 0, 18, EASE.back);

// ---------- V0 : promenade (marche + parallaxe) ----------
const Walk: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const a1 = pick(s, 0), a2 = pick(s, 1), a3 = pick(s, 2), a4 = pick(s, 3);
  const p = ph(s, f, 6);
  const look: ToonLook = { kind: 'bean', top: a1, bottom: shade(a1, -0.45), skin: '#f3c9a6', hair: '#2a1f1a', shoe: shade(a1, -0.6), hairStyle: 0 };
  const ground = 560;
  const tile = 1280;
  const sp = (k: number) => ((f / FRAMES) * tile * k) % tile;
  const hills = (k: number, col: string, base: number, amp: number, seed: number) => {
    const off = sp(k);
    let d = `M ${-off} 720 L ${-off} ${base}`;
    for (let x = 0; x <= tile * 2; x += 40) d += ` L ${x - off} ${base - amp * (0.5 + 0.5 * Math.sin((x / tile) * TAU * 2 + seed)) * (0.7 + 0.3 * Math.sin((x / tile) * TAU * 3 + seed * 2))}`;
    return <path d={d + ` L ${tile * 2 - off} 720 Z`} fill={col} />;
  };
  const trees = [0, 1, 2, 3, 4].map((i) => {
    const off = sp(2); const x = ((i * 290 + 120 - off) % tile + tile) % tile - 60; const h = 90 + rnd(s, i) * 60;
    const sway = Math.sin(p * 0.5 + i) * 3;
    return (
      <g key={i} transform={`translate(${x} ${ground}) rotate(${sway} 0 0)`}>
        <rect x={-5} y={-h} width={10} height={h} rx={5} fill={shade(a2, -0.35)} />
        <circle cx={0} cy={-h - 26} r={34 + rnd(s, i + 9) * 16} fill={i % 2 ? a2 : mix(a2, '#ffffff', 0.25)} />
      </g>
    );
  });
  const clouds = [0, 1, 2].map((i) => {
    const off = sp(1); const x = ((i * 470 + 200 - off) % tile + tile) % tile - 100;
    return <g key={i} transform={`translate(${x} ${110 + i * 46})`} fill="#fff"><circle r={26} /><circle cx={30} cy={-12} r={34} /><circle cx={64} r={24} /><rect x={-10} y={0} width={86} height={24} rx={12} /></g>;
  });
  const pose = walkPose('bean', p, 1);
  const bp = ph(s, f, 3);
  const bird: V2 = [880 + Math.sin(bp) * 60, 250 + Math.sin(bp * 2) * 20];
  const wing = Math.sin(ph(s, f, 20)) * 18;
  return (
    <Svg>
      <rect width={1280} height={720} fill={mix(s.bg, a1, 0.08)} />
      <circle cx={980} cy={170} r={70} fill={a4} opacity={0.9} />
      {clouds}
      {hills(0.5, mix(a1, '#ffffff', 0.72), 470, 90, 1)}
      {hills(1, mix(a2, '#ffffff', 0.55), 520, 60, 2.5)}
      <rect y={ground} width={1280} height={160} fill={mix(a2, '#ffffff', 0.15)} />
      {trees}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => { const x = ((i * 200 - sp(4)) % 1400 + 1400) % 1400 - 60; return <rect key={i} x={x} y={ground + 70} width={90} height={10} rx={5} fill="#fff" opacity={0.6} />; })}
      <g transform={`translate(${bird[0]} ${bird[1]})`}>
        <path d={`M -26 ${-wing} Q -12 -4 0 0 Q 12 -4 26 ${-wing}`} fill="none" stroke={a3} strokeWidth={7} strokeLinecap="round" />
      </g>
      <g opacity={intro(f)}>
        <Toon x={560} y={ground + 40} sc={1.35} look={look} pose={{ ...pose, mouth: 0, smile: 0.8, blink: (f % 70) < 4 ? 0.1 : 1 }} />
      </g>
    </Svg>
  );
};

// ---------- V1 : saut squash & stretch + ami qui applaudit ----------
const Jump: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const a1 = pick(s, 0), a2 = pick(s, 1), a3 = pick(s, 2), a4 = pick(s, 3);
  const n = cyc(s, 3);
  const T = FRAMES / n; const t = (f % T) / T; const k = Math.floor(f / T);
  // 0-0.2 accroupi, 0.2-0.8 vol, 0.8-1 réception
  const air = t > 0.2 && t < 0.8 ? (t - 0.2) / 0.6 : -1;
  const h = air >= 0 ? Math.sin(air * Math.PI) * 230 : 0;
  const squash = t < 0.2 ? Math.sin((t / 0.2) * Math.PI) * 0.8 : t > 0.8 ? Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.9 : -Math.sin(air * Math.PI * 2) * 0.25 - 0.15;
  const D = toonDims('round');
  const up = air >= 0 ? Math.min(1, air * 3) : 0;
  const look: ToonLook = { kind: 'round', top: a1, bottom: shade(a1, -0.3), skin: a1, hair: shade(a1, -0.5), shoe: s.palette.includes('#182828') ? '#182828' : shade(s.bg, -0.6) };
  const ground = 560;
  const tuck = air >= 0 ? Math.sin(air * Math.PI) : 0;
  const jumper = (
    <Toon x={500} y={ground - h} sc={1.3} look={look} pose={{
      squash, bob: 0,
      handL: [-D.sh - 30 - up * 10, D.shY + 40 - up * 120], handR: [D.sh + 30 + up * 10, D.shY + 40 - up * 120],
      footL: [-D.hipW - 8 - tuck * 10, -tuck * 26], footR: [D.hipW + 8 + tuck * 10, -tuck * 26],
      mouth: air >= 0 ? 0.6 + Math.sin(air * Math.PI) * 0.4 : 0, smile: 1, facing: 0.15,
    }} />
  );
  // ami : applaudit (mains qui se rejoignent)
  const D2 = toonDims('bean');
  const clap = (Math.sin(ph(s, f, 12)) + 1) / 2;
  const friend: ToonLook = { kind: 'bean', top: a3, bottom: shade(a3, -0.4), skin: '#f6d3b0', hair: shade(s.bg, -0.55), shoe: shade(s.bg, -0.6), hairStyle: 2 };
  const confetti = Array.from({ length: 26 }, (_, i) => {
    const land = (k + 0.8) * T + 2; const age = f - land + (f < land ? -T : 0);
    if (age < 0 || age > 50) return null;
    const ang = -Math.PI / 2 + (hash(i, k) - 0.5) * 2.2; const v = 9 + hash(i + 5, k) * 9;
    const x = 500 + Math.cos(ang) * v * age; const y = ground - 40 + Math.sin(ang) * v * age + 0.35 * age * age;
    return <rect key={i} x={x} y={y} width={12} height={7} rx={2} fill={[a1, a2, a3, a4][i % 4]} transform={`rotate(${age * 12 + i * 40} ${x} ${y})`} opacity={1 - age / 50} />;
  });
  const shadowW = 1 - h / 400;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={640} cy={330} r={300} fill={shade(s.bg, 0.12)} />
      <circle cx={640} cy={330} r={210} fill={shade(s.bg, 0.2)} />
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={star(160 + i * 200 + (i % 2) * 40, 120 + (i % 3) * 50, 12, 5, 4)} fill={a2} opacity={0.5 + 0.5 * Math.sin(ph(s, f, 4, i))} />)}
      <rect x={0} y={ground} width={1280} height={160} fill={shade(s.bg, -0.18)} />
      <ellipse cx={500} cy={ground + 8} rx={120 * shadowW} ry={16 * shadowW} fill="#000" opacity={0.2} />
      {/* trampoline */}
      <g>
        <path d={`M 370 ${ground + 6} Q 500 ${ground + 6 + (t > 0.8 || t < 0.2 ? Math.max(0, squash) * 40 : 0)} 630 ${ground + 6}`} stroke={a4} strokeWidth={12} fill="none" strokeLinecap="round" />
        <path d={`M 390 ${ground + 6} L 370 ${ground + 70} M 610 ${ground + 6} L 630 ${ground + 70}`} stroke={shade(a4, -0.4)} strokeWidth={10} strokeLinecap="round" />
      </g>
      <g opacity={intro(f)}>{jumper}</g>
      {confetti}
      <Toon x={900} y={ground + 50} sc={1.05} look={friend} pose={{
        handL: [-12 + clap * 0, D2.shY - 40 + clap * 10], handR: [12 + (1 - clap) * 50, D2.shY - 40 + clap * 10 - (1 - clap) * 10], facing: -0.7,
        mouth: 0.5 + clap * 0.4, bob: -clap * 6, headTilt: (clap - 0.5) * 8,
      }} />
    </Svg>
  );
};

// ---------- V2 : conversation (personnages au trait, bulles) ----------
const Talk: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const ink = '#141418';
  const a1 = pick(s, 0), a2 = pick(s, 1), a3 = pick(s, 2), a4 = pick(s, 3);
  const n = cyc(s, 2); const T = FRAMES / n; const t = (f % T) / T;
  const leftTalks = t < 0.5;
  const talkP = (side: boolean) => (side ? Math.abs(Math.sin(ph(s, f, 28))) : 0);
  const D = toonDims('block'); const D2 = toonDims('tall');
  const gL = leftTalks ? Math.sin(ph(s, f, 6)) : 0, gR = !leftTalks ? Math.sin(ph(s, f, 6)) : 0;
  const A: ToonLook = { kind: 'block', top: a2, bottom: shade(a2, -0.35), skin: '#fbe3cf', hair: ink, shoe: ink, outline: ink, hairStyle: 3, accent: a1 };
  const B: ToonLook = { kind: 'tall', top: a3 === a2 ? a1 : a3, bottom: ink, skin: '#e9b48c', hair: a4, shoe: ink, outline: ink, hairStyle: 1 };
  const floor = 600;
  const bubble = (x: number, y: number, w: number, side: number, on: number, icon: number) => {
    const sc = ramp(on, 0, 0.18, EASE.back) * (1 - ramp(on, 0.85, 1, EASE.in));
    return (
      <g transform={`translate(${x} ${y}) scale(${sc})`}>
        <path d={rr(-w / 2, -60, w, 120, 40) + ` M ${side * 20} 56 L ${side * 50} 96 L ${side * 60} 56 Z`} fill="#fff" stroke={ink} strokeWidth={5} strokeLinejoin="round" />
        {icon === 0 && [0, 1, 2].map((i) => <circle key={i} cx={-40 + i * 40} cy={0} r={11} fill={i === Math.floor((f / 6) % 3) ? a1 : ink} />)}
        {icon === 1 && <g><circle cx={0} cy={-8} r={28} fill={a4} stroke={ink} strokeWidth={5} /><rect x={-14} y={18} width={28} height={18} rx={4} fill={ink} />{[0, 1, 2, 3, 4].map((i) => { const ang = -Math.PI + (i / 4) * Math.PI; return <line key={i} x1={Math.cos(ang) * 40} y1={-8 + Math.sin(ang) * 40} x2={Math.cos(ang) * 52} y2={-8 + Math.sin(ang) * 52} stroke={ink} strokeWidth={5} strokeLinecap="round" opacity={0.5 + 0.5 * Math.sin(f * 0.4 + i)} />; })}</g>}
        {icon === 2 && <path d="M 0 30 C -50 -4 -34 -40 0 -18 C 34 -40 50 -4 0 30 Z" fill={a1} stroke={ink} strokeWidth={5} transform={`scale(${1 + 0.08 * Math.sin(f * 0.5)})`} />}
        {icon === 3 && <g><rect x={-50} y={-30} width={100} height={60} rx={8} fill={mix(a2, '#ffffff', 0.5)} stroke={ink} strokeWidth={5} />{[0, 1, 2].map((i) => <rect key={i} x={-34 + i * 26} y={20 - (14 + i * 14) * ramp(on, 0.1, 0.4)} width={16} height={(14 + i * 14) * ramp(on, 0.1, 0.4)} fill={a1} />)}</g>}
      </g>
    );
  };
  const k = Math.floor(f / T);
  const onL = leftTalks ? t / 0.5 : -1, onR = !leftTalks ? (t - 0.5) / 0.5 : -1;
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <path d={blob(640, 360, 300, s.seed % 13, 0.08, 8, f * 0.03)} fill={mix(s.bg, a1, 0.25)} />
      <rect x={0} y={floor} width={1280} height={120} fill={mix(s.bg, a2, 0.18)} />
      <line x1={0} y1={floor} x2={1280} y2={floor} stroke={ink} strokeWidth={5} />
      {/* table + tasses */}
      <g>
        <rect x={540} y={470} width={200} height={20} rx={6} fill={a4} stroke={ink} strokeWidth={5} />
        <path d={`M 560 490 L 548 ${floor} M 720 490 L 732 ${floor}`} stroke={ink} strokeWidth={8} strokeLinecap="round" />
        {[590, 680].map((x, i) => <g key={x}><path d={rr(x, 430, 34, 40, 6)} fill={i ? a1 : a2} stroke={ink} strokeWidth={4} /><path d={`M ${x + 34} 442 q 14 2 0 16`} fill="none" stroke={ink} strokeWidth={4} />{[0, 1].map((j) => <path key={j} d={`M ${x + 10 + j * 14} 420 q ${6 * Math.sin(f * 0.15 + j)} -14 0 -28`} fill="none" stroke={ink} strokeWidth={3} opacity={0.5} />)}</g>)}
      </g>
      <Toon x={380} y={floor} sc={1.25} look={A} pose={{
        facing: 0.7, mouth: talkP(leftTalks) * 0.9, smile: 0.7, bob: Math.sin(ph(s, f, 6)) * 3,
        handL: [-D.sh - 10, D.hipY + 10], handR: [D.sh + 50 + gL * 20, D.shY + 30 - Math.abs(gL) * 60], headTilt: gL * 4, blink: (f % 60) < 4 ? 0.1 : 1, brow: leftTalks ? 1 : 0,
      }} />
      <Toon x={900} y={floor} sc={1.2} flip look={B} pose={{
        facing: 0.7, mouth: talkP(!leftTalks) * 0.9, smile: 0.6, bob: Math.sin(ph(s, f, 6, 1)) * 3,
        handL: [-D2.sh - 10, D2.hipY + 20], handR: [D2.sh + 50 + gR * 25, D2.shY + 40 - Math.abs(gR) * 70], headTilt: -gR * 5 + (leftTalks ? 4 : 0), blink: ((f + 30) % 66) < 4 ? 0.1 : 1, brow: !leftTalks ? 1 : 0,
      }} />
      {onL >= 0 && bubble(560, 110, 190, -1, onL, (k * 2) % 4)}
      {onR >= 0 && bubble(730, 110, 190, 1, onR, (k * 2 + 1) % 4)}
    </Svg>
  );
};

// ---------- V3 : danse à trois, décalée ----------
const Dance: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const a = [pick(s, 0), pick(s, 1), pick(s, 2), pick(s, 3), pick(s, 4)];
  const floor = 590;
  const looks: ToonLook[] = [
    { kind: 'bean', top: a[0], bottom: a[3], skin: '#f7cfae', hair: a[3], shoe: a[3], hairStyle: 1 },
    { kind: 'tall', top: a[1], bottom: shade(a[1], -0.5), skin: '#c98b62', hair: '#1c1412', shoe: '#1c1412', hairStyle: 2 },
    { kind: 'block', top: a[2], bottom: a[3], skin: '#fde2cc', hair: a[4], shoe: a[3], hairStyle: 4, accent: a[1] },
  ];
  const xs = [360, 640, 920];
  const beat = ph(s, f, 5);
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      {[0, 1, 2].map((i) => { const on = (Math.sin(beat * 0.5 + i * 2.1) + 1) / 2; return <path key={i} d={`M ${xs[i] - 30} 0 L ${xs[i] + 30} 0 L ${xs[i] + 170} ${floor + 20} L ${xs[i] - 170} ${floor + 20} Z`} fill={a[i]} opacity={0.12 + on * 0.18} />; })}
      <rect x={0} y={floor} width={1280} height={130} fill={shade(s.bg, -0.08)} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={i * 160} y={floor} width={160} height={130} fill={(i + Math.floor(f / 15)) % 2 ? a[0] : a[2]} opacity={0.18} />)}
      {xs.map((x, i) => { const on = (Math.sin(beat * 0.5 + i * 2.1) + 1) / 2; return <ellipse key={i} cx={x} cy={floor + 30} rx={150} ry={28} fill={a[i]} opacity={0.25 + on * 0.25} />; })}
      {/* notes */}
      {Array.from({ length: 7 }, (_, i) => {
        const T = 60; const age = ((f + i * 23) % T) / T; const x = 140 + i * 170 + Math.sin(age * 6 + i) * 20; const y = 300 - age * 220;
        return <g key={i} transform={`translate(${x} ${y}) rotate(${Math.sin(age * 8) * 15})`} opacity={Math.sin(age * Math.PI)} fill={a[3]}>
          <ellipse cx={0} cy={0} rx={13} ry={10} transform="rotate(-20)" /><rect x={9} y={-46} width={6} height={46} />{i % 2 ? <path d="M 15 -46 q 18 6 14 26 q -2 -14 -14 -14 Z" /> : <><ellipse cx={34} cy={-8} rx={13} ry={10} transform="rotate(-20 34 -8)" /><rect x={43} y={-54} width={6} height={46} /><rect x={9} y={-54} width={40} height={8} /></>}
        </g>;
      })}
      {looks.map((L, i) => {
        const D = toonDims(L.kind);
        const q = beat - i * 0.7;
        const step = Math.sin(q); const bounce = Math.abs(Math.sin(q));
        const move = Math.floor((f / (FRAMES / cyc(s, 5))) + i) % 3; // trois figures en alternance
        const armUp = move === 0 ? 1 : move === 1 ? 0.3 : 0.6;
        const hL: V2 = move === 2 ? [-D.sh - 40 + step * 30, D.shY - 30 - bounce * 40] : [-D.sh - 50 - armUp * 20, D.shY + 20 - armUp * (120 + step * 40)];
        const hR: V2 = move === 1 ? [D.sh + 20, D.hipY + 10 - bounce * 20] : [D.sh + 50 + armUp * 20, D.shY + 20 - armUp * (120 - step * 40)];
        return (
          <g key={i} opacity={ramp(f, i * 5, i * 5 + 14)}>
            <Toon x={xs[i]} y={floor + 30} sc={1.05} look={L} pose={{
              bob: -bounce * 18 + 8, lean: step * 10, headTilt: -step * 12,
              footL: [-D.hipW - 18 + Math.min(0, step) * 30, -Math.max(0, -step) * 30], footR: [D.hipW + 18 + Math.max(0, step) * 30, -Math.max(0, step) * 30],
              handL: hL, handR: hR, mouth: 0, smile: 1, blink: bounce > 0.95 ? 0.15 : 1, facing: step * 0.3,
            }} />
          </g>
        );
      })}
    </Svg>
  );
};

// ---------- V4 : vélo (pédalage IK, roues, ville qui défile) ----------
const Bike: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const a1 = pick(s, 0), a2 = pick(s, 1), a3 = pick(s, 2), a4 = pick(s, 3);
  const ink = s.palette.find((c) => c === '#282848') ?? shade(a2, -0.5);
  const road = 600; const R = 74;
  const turns = cyc(s, 4); const crank = (TAU * turns * f) / FRAMES;
  const dist = (R * TAU * turns * 1.6);
  const sp = (k: number, tile: number) => (((f / FRAMES) * dist * k) % tile + tile) % tile;
  const bx = 640, by = road - R; // centre roue arrière x = bx - 130
  const rear: V2 = [bx - 140, by], front: V2 = [bx + 140, by];
  const bb: V2 = [bx - 20, by + 4]; const seat: V2 = [bx - 70, by - 120]; const bar: V2 = [bx + 104, by - 150];
  const pedal = (o: number): V2 => [bb[0] + Math.cos(crank + o) * 34, bb[1] + Math.sin(crank + o) * 34];
  const wheel = (c: V2) => (
    <g transform={`translate(${c[0]} ${c[1]})`}>
      <circle r={R} fill="none" stroke={ink} strokeWidth={12} />
      <circle r={R - 10} fill="none" stroke={a3} strokeWidth={3} opacity={0.6} />
      <g transform={`rotate(${(crank * 1.6 * 180) / Math.PI})`}>{[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1={0} y1={0} x2={Math.cos((i * Math.PI) / 3) * (R - 6)} y2={Math.sin((i * Math.PI) / 3) * (R - 6)} stroke={ink} strokeWidth={3} />)}</g>
      <circle r={9} fill={a1} />
    </g>
  );
  const L: ToonLook = { kind: 'tall', top: a1, bottom: ink, skin: '#f0c4a0', hair: a4 === s.bg ? ink : shade(a2, -0.3), shoe: '#fff', hairStyle: 4, accent: a2 };
  const D = toonDims('tall');
  // personnage : origine telle que la hanche tombe sur la selle
  const ox = seat[0] + 6, oy = seat[1] - D.hipY - 6 + Math.sin(crank * 2) * 2;
  const loc = (p: V2): V2 => [(p[0] - ox) / 1, (p[1] - oy) / 1];
  const pL = pedal(0), pR = pedal(Math.PI);
  const city = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
    const w = 90 + rnd(s, i) * 80, h = 140 + rnd(s, i + 20) * 180; const x = (i * 150 - sp(0.25, 1500) + 1500) % 1500 - 160;
    return <g key={i}><rect x={x} y={road - 40 - h} width={w} height={h + 40} fill={i % 2 ? mix(a3, '#ffffff', 0.3) : mix(a2, '#ffffff', 0.55)} />{Array.from({ length: Math.floor(h / 50) }, (_, j) => <rect key={j} x={x + 16} y={road - h - 20 + j * 50} width={w - 32} height={14} rx={4} fill="#fff" opacity={0.5} />)}</g>;
  });
  const lanes = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={(i * 200 - sp(1, 1600) + 1600) % 1600 - 200} y={road + 52} width={110} height={10} rx={5} fill="#fff" opacity={0.8} />);
  const scarf = Array.from({ length: 6 }, (_, i): V2 => [-10 - i * 22, -2 + Math.sin(f * 0.5 - i * 0.9) * (3 + i * 2.5)]);
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      <circle cx={1040} cy={150} r={60} fill={a3} opacity={0.6} />
      {city}
      <rect x={0} y={road} width={1280} height={120} fill={a2} />
      {lanes}
      {[0, 1, 2].map((i) => { const x = ((i * 520 - sp(0.6, 1560)) % 1560 + 1560) % 1560 - 100; return <g key={i} transform={`translate(${x} ${road})`}><rect x={-6} y={-110} width={12} height={110} fill={shade(a2, -0.3)} /><circle cx={0} cy={-130} r={40} fill={a4 === s.bg ? a3 : mix(a3, ink, 0.2)} /></g>; })}
      {/* lignes de vitesse */}
      {[0, 1, 2, 3].map((i) => { const x = ((f * 22 + i * 340) % 1300); return <rect key={i} x={1280 - x} y={300 + i * 60} width={80 + i * 20} height={6} rx={3} fill={ink} opacity={0.15} />; })}
      <ellipse cx={bx} cy={road + 6} rx={240} ry={12} fill="#000" opacity={0.15} />
      {wheel(rear)}{wheel(front)}
      {/* jambe arrière */}
      <g opacity={0.8}><Toon x={ox} y={oy} legsOnly look={{ ...L, bottom: shade(L.bottom, -0.2) }} pose={{ footL: loc(pR), footR: loc(pR), lean: 22 }} /></g>
      {/* cadre */}
      <path d={`M ${rear[0]} ${rear[1]} L ${bb[0]} ${bb[1]} L ${seat[0] + 10} ${seat[1] + 14} Z M ${bb[0]} ${bb[1]} L ${bar[0] - 16} ${bar[1] + 30} L ${seat[0] + 10} ${seat[1] + 14} M ${bar[0] - 16} ${bar[1] + 30} L ${front[0]} ${front[1]} M ${bar[0] - 16} ${bar[1] + 30} L ${bar[0]} ${bar[1]}`} fill="none" stroke={a1} strokeWidth={13} strokeLinejoin="round" strokeLinecap="round" />
      <path d={rr(seat[0] - 26, seat[1] - 2, 54, 14, 7)} fill={ink} />
      <path d={`M ${bar[0] - 8} ${bar[1]} l 30 -4`} stroke={ink} strokeWidth={10} strokeLinecap="round" />
      <circle cx={bb[0]} cy={bb[1]} r={18} fill="none" stroke={ink} strokeWidth={6} />
      <line x1={pL[0]} y1={pL[1]} x2={pR[0]} y2={pR[1]} stroke={ink} strokeWidth={7} strokeLinecap="round" />
      <Toon x={ox} y={oy} look={L} oneLeg pose={{ footL: loc(pL), footR: loc(pL), handL: loc(bar), handR: loc([bar[0] + 4, bar[1] + 2]), lean: 22, facing: 1, headTilt: -14, smile: 0.9, bob: 0, blink: (f % 75) < 4 ? 0.1 : 1 }} />
      <path d={`M ${ox + 20} ${oy + D.shY + 10} ${scarf.map((p) => `L ${ox + 20 + p[0]} ${oy + D.shY + 12 + p[1]}`).join(' ')}`} fill="none" stroke={a2 === s.bg ? a3 : a4} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

// ---------- V5 : jongleur « rubber hose » ----------
const Juggle: React.FC<{ s: StyleSpec; f: number }> = ({ s, f }) => {
  const cream = pick(s, 0, 0.2); const a2 = s.accents[1] ?? shade(cream, -0.2);
  const dark = s.palette.find((c) => lum2(c) < 0.15) ?? shade(s.bg, -0.6);
  const balls = [cream, shade(s.bg, -0.45), mix(a2, '#ff8a5a', 0.45)];
  const D = toonDims('hose');
  const T = FRAMES / (6 * cyc(s, 2));
  const L: ToonLook = { kind: 'hose', top: dark, bottom: dark, skin: cream, hair: dark, shoe: dark, outline: dark, hairStyle: 4, accent: shade(s.bg, -0.35) };
  const cx = 640, floor = 600, sc = 1.35;
  const hand = (side: number, fr: number): V2 => { const q = (TAU * (((fr % (2 * T)) + 2 * T) % (2 * T))) / (2 * T); return [side * (100 - 22 * Math.cos(q)), D.shY + 75 + 16 * Math.sin(q)]; };
  const hL = hand(-1, f), hR = hand(1, f - T);
  const ball = (i: number) => {
    const tau = f - i * T; const m = ((tau % (6 * T)) + 6 * T) % (6 * T);
    const fromL = (m < 3 * T) !== (i % 2 === 1);
    const t = m % (3 * T);
    const sa = fromL ? -1 : 1; const sb = -sa;
    let x: number, y: number;
    if (t < 2.2 * T) { const u = t / (2.2 * T); const p0 = sa === -1 ? hand(-1, f - t) : hand(1, f - t - T); x = p0[0] + (sb * 122 - p0[0]) * u; y = p0[1] - 16 - Math.sin(u * Math.PI) * 330; }
    else { const p1 = sb === -1 ? hand(-1, f) : hand(1, f - T); x = p1[0]; y = p1[1] - 16; }
    return <g key={i} transform={`translate(${cx + x * sc} ${floor + 20 + y * sc})`}><circle r={24} fill={balls[i]} stroke={dark} strokeWidth={5} /><path d="M -12 -10 a 14 14 0 0 1 14 -8" stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.7} /></g>;
  };
  const qa = (TAU * f) / (2 * T);
  const tap = Math.sin(ph(s, f, 6));
  return (
    <Svg>
      <rect width={1280} height={720} fill={s.bg} />
      {Array.from({ length: 16 }, (_, i) => { const a0 = (i / 16) * TAU + f * 0.004; return <path key={i} d={`M 640 760 L ${640 + Math.cos(a0) * 1400} ${760 + Math.sin(a0) * 1400} L ${640 + Math.cos(a0 + TAU / 32) * 1400} ${760 + Math.sin(a0 + TAU / 32) * 1400} Z`} fill={shade(s.bg, 0.08)} />; })}
      <ellipse cx={640} cy={floor + 20} rx={330} ry={60} fill={shade(s.bg, -0.25)} />
      <ellipse cx={640} cy={floor + 14} rx={300} ry={48} fill={mix(s.bg, cream, 0.35)} />
      {[[-1, 0], [1, 1]].map(([side, j]) => <g key={j} transform={`translate(${640 + side * 470} ${floor})`}>
        <rect x={-10} y={-320} width={20} height={320} fill={dark} />
        <path d={star(0, -360, 40 + 6 * Math.sin(ph(s, f, 4, j * 2)), 18, 5, -90 + f * 0.6 * side)} fill={cream} stroke={dark} strokeWidth={5} strokeLinejoin="round" />
      </g>)}
      <g opacity={intro(f)}>
        <Toon x={cx} y={floor + 20} sc={sc} look={L} pose={{
          handL: hL, handR: hR, footL: [-D.hipW - 20, tap > 0 ? -tap * 14 : 0], footR: [D.hipW + 20, 0], bob: Math.abs(Math.sin(qa)) * -4,
          headTilt: Math.sin(qa * 0.5) * 6, smile: 1, blink: (f % 64) < 4 ? 0.1 : 1, lean: Math.sin(qa * 0.5) * 3,
        }} />
      </g>
      {[0, 1, 2].map(ball)}
    </Svg>
  );
};
const lum2 = (h: string) => { const p = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };

const SCENES = [Walk, Jump, Talk, Dance, Bike, Juggle];
export const Gen: Generator = ({ s, f }) => {
  const S = SCENES[s.variant % SCENES.length];
  return <AbsoluteFill style={{ background: s.bg }}><S s={s} f={f} /></AbsoluteFill>;
};
