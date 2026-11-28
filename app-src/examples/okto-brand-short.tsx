// Okto — style « Brand images » (charte + 3 écrans de l'app) : langage visuel repris fidèlement.
// Fond lavande #F4F2FF, cartes blanches arrondies (24 px) à ombre violette douce, violet #6C4DFF, corail #FF7A59,
// menthe #22C79A, encre #1B1A33, gris #8A88A6, filets #E2DEF5 / #E7E5F3 ; logo = anneau violet + arc corail.
// Short 9:16 avec sous-titres → aucun texte à l'écran : tout se montre.
// Histoire : le téléphone vibre (notifications qui s'empilent) → la matinée s'envole (horloge) → l'horloge devient
// l'anneau Okto → la journée se découpe en 8 blocs → on choisit une tâche, le minuteur tourne, les notifications
// rebondissent → bloc terminé → pause café → la semaine se construit bloc par bloc → progrès → logo + 4 blocs.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { EASE, cue, defineVideo, lerp, ramp, rand, show, useAnim, useFonts, type SceneProps, type Timing } from '../../../../remotion/kit' /* chemin depuis data/jobs/<id>/composition/ */;

const C = {
  bg: '#F4F2FF', card: '#FFFFFF', violet: '#6C4DFF', violetD: '#4F33E0', violetL: '#E9E4FF', coral: '#FF7A59', coralL: '#FFE6DE',
  mint: '#22C79A', mintL: '#DDF7EF', ink: '#1B1A33', muted: '#8A88A6', line: '#E2DEF5', line2: '#E7E5F3',
};
const W = 1080;
const CX = W / 2;
const SHADOW = '0 2px 0 #E7E5F3, 0 26px 50px -22px rgba(60,40,160,.32)';
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const pop = (f: number, at: number, dur: number) => ramp(f, at, at + dur, EASE.back);

/** Carte blanche de la charte (centrée en x, y). */
const Card: React.FC<{ x: number; y: number; w: number; h: number; r?: number; bg?: string; s?: number; o?: number; rot?: number; shadow?: boolean; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, h, r = 28, bg = C.card, s = 1, o = 1, rot = 0, shadow = true, children, style }) => (
  <div style={{ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: r, background: bg, boxShadow: shadow ? SHADOW : undefined, transform: `scale(${s}) rotate(${rot}deg)`, opacity: o, display: 'flex', alignItems: 'center', gap: 22, padding: '0 26px', boxSizing: 'border-box', overflow: 'hidden', ...style }}>{children}</div>
);
/** Lignes de texte stylisées (barres) : la charte sans texte lisible. */
const Lines: React.FC<{ widths: number[]; color?: string; color2?: string; h?: number }> = ({ widths, color = C.ink, color2 = C.line, h = 18 }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: h * 0.7, flex: 1 }}>
    {widths.map((w, i) => <div key={i} style={{ width: w, height: i ? h * 0.8 : h, borderRadius: h, background: i ? color2 : color }} />)}
  </div>
);
const IconBox: React.FC<{ size: number; bg: string; children?: React.ReactNode; dashed?: boolean; r?: number }> = ({ size, bg, children, dashed, r }) => (
  <div style={{ width: size, height: size, flexShrink: 0, borderRadius: r ?? size * 0.32, background: dashed ? 'transparent' : bg, border: dashed ? `5px dashed #C9C5E4` : undefined, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
);
const CheckSvg: React.FC<{ size: number; color?: string; p?: number; w?: number }> = ({ size, color = '#fff', p = 1, w = 3.4 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} /></svg>
);
const PlaySvg: React.FC<{ size: number }> = ({ size }) => <svg width={size} height={size} viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="#fff" /></svg>;
const BellOff: React.FC<{ size: number; color?: string }> = ({ size, color = C.coral }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 16H5l1.6-2.2V10a5.4 5.4 0 0 1 9-4M18 10v3.8L19 16M10 19a2 2 0 0 0 4 0" /><path d="M3 3l18 18" />
  </svg>
);
const Cup: React.FC<{ size: number; f: number }> = ({ size, f }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke={C.coral} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 44 H72 V62 A22 22 0 0 1 50 84 H42 A22 22 0 0 1 20 62 Z" fill={C.coral} />
    <path d="M72 50 H78 A10 10 0 0 1 78 70 H70" />
    {[34, 46, 58].map((x, i) => <path key={i} d={`M${x} 34 C${x - 6} 26 ${x + 6} 20 ${x} 12`} opacity={0.5 + 0.5 * Math.sin(f / 6 + i)} transform={`translate(0 ${Math.sin(f / 8 + i) * 2})`} />)}
  </svg>
);

/** Logo : anneau violet + arc corail (comme le « O » de la charte). `spin` en degrés. */
const OLogo: React.FC<{ x: number; y: number; r: number; sw: number; color?: string; arc?: number; spin?: number; s?: number; o?: number }> = ({ x, y, r, sw, color = C.violet, arc = 0.18, spin = 0, s = 1, o = 1 }) => {
  const L = 2 * Math.PI * r;
  return (
    <svg width={W} height={1920} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: o }}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <circle r={r} fill="none" stroke={color} strokeWidth={sw} />
        {arc > 0.001 && <circle r={r} fill="none" stroke={C.coral} strokeWidth={sw * 0.98} strokeLinecap="round" strokeDasharray={`${L * arc} ${L}`} transform={`rotate(${-90 + spin})`} />}
      </g>
    </svg>
  );
};

/** Minuteur circulaire de l'écran Focus. */
const Timer: React.FC<{ x: number; y: number; r: number; sw: number; p: number; color?: string; knob?: boolean; s?: number; o?: number; children?: React.ReactNode }> = ({ x, y, r, sw, p, color = C.violet, knob = true, s = 1, o = 1, children }) => {
  const L = 2 * Math.PI * r;
  const an = ((-90 + 360 * p) * Math.PI) / 180;
  return (
    <div style={{ position: 'absolute', left: x - r - sw, top: y - r - sw, width: 2 * (r + sw), height: 2 * (r + sw), transform: `scale(${s})`, opacity: o }}>
      <svg width={2 * (r + sw)} height={2 * (r + sw)} style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: 'drop-shadow(0 24px 30px rgba(60,40,160,.18))' }}>
        <g transform={`translate(${r + sw} ${r + sw})`}>
          <circle r={r} fill="#fff" stroke={C.line} strokeWidth={sw} />
          <circle r={r} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${L * clamp01(p)} ${L}`} transform="rotate(-90)" opacity={p > 0.002 ? 1 : 0} />
          {knob && p > 0.01 && p < 0.995 && <circle cx={Math.cos(an) * r} cy={Math.sin(an) * r} r={sw * 0.62} fill={C.coral} stroke="#fff" strokeWidth={sw * 0.22} />}
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
};

/** Carte de notification (icône d'app colorée + 2 lignes). */
const NOTIF_COLORS = [C.coral, C.ink, C.violet, C.mint, '#F5B740', '#4AA3FF'];
const Notif: React.FC<{ x: number; y: number; w?: number; i: number; s?: number; o?: number; rot?: number }> = ({ x, y, w = 460, i, s = 1, o = 1, rot = 0 }) => (
  <Card x={x} y={y} w={w} h={122} r={26} s={s} o={o} rot={rot}>
    <IconBox size={68} bg={NOTIF_COLORS[i % NOTIF_COLORS.length]}><div style={{ width: 26, height: 26, borderRadius: 8, background: 'rgba(255,255,255,.85)' }} /></IconBox>
    <Lines widths={[w * 0.42 - (i % 3) * 20, w * 0.55 - (i % 2) * 40]} h={18} />
  </Card>
);

// ---------- 1. Le téléphone qui vibre ----------
const PH = { x: CX, y: 850, w: 520, h: 1000 };
const SPILL = [
  { x: 210, y: 430, r: -8 }, { x: 880, y: 560, r: 7 }, { x: 180, y: 930, r: -5 }, { x: 900, y: 1060, r: 9 },
  { x: 250, y: 1290, r: 6 }, { x: 850, y: 1380, r: -7 }, { x: 560, y: 300, r: 3 }, { x: 560, y: 1430, r: -4 },
];
interface HookK { inside: number[]; spill: number[]; bursts: number[] }
const hookK = (t: Timing): HookK => {
  const a1 = t.word('again');
  const a2 = t.word('again', a1 + 2);
  const a3 = t.word('again', a2 + 2);
  return { inside: [-10, -4, a1 - 3, a2 - 3, a3 - 3], spill: [a2, a2 + 5, a3 - 2, a3 + 2, a3 + 6, a3 + 10, a3 + 14, a3 + 18], bursts: [0, a1 - 3, a2 - 3, a3 - 3] };
};
const Hook: React.FC<SceneProps> = ({ t, durationInFrames }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = hookK(t);
  const cam = lerp(1.38, 1, ramp(f, 0, a(0.6), EASE.out)) * (1 + 0.03 * Math.sin(f / 14));
  const tilt = Math.sin(f / 18) * 1.5;
  const buzz = k.bursts.reduce((m, b, i) => (f >= b ? Math.sin((f - b) * 2.8) * (12 + i * 6) * (1 - ramp(f, b, b + a(0.55))) : m), 0);
  const out = ramp(f, durationInFrames - a(0.25), durationInFrames, EASE.in);
  const badge = k.bursts.reduce((m, b) => (f >= b ? 1 + 0.35 * Math.max(0, Math.sin(((f - b) / a(0.3)) * Math.PI)) * (f < b + a(0.3) ? 1 : 0) : m), 1);
  return (
    <AbsoluteFill style={{ transform: `scale(${cam * lerp(1, 0.92, out)}) rotate(${tilt}deg)` }}>
      {k.bursts.map((b, i) => { const r = ramp(f, b, b + a(0.8), EASE.out); return f >= b && r < 1 ? <div key={i} style={{ position: 'absolute', left: PH.x - 700 * r, top: PH.y - 700 * r, width: 1400 * r, height: 1400 * r, borderRadius: '50%', border: `16px solid ${i % 2 ? C.coral : C.violet}`, opacity: 0.4 * (1 - r) }} /> : null; })}
      <div style={{ position: 'absolute', left: PH.x - PH.w / 2 + buzz, top: PH.y - PH.h / 2, width: PH.w, height: PH.h, borderRadius: 76, background: C.ink, padding: 18, boxSizing: 'border-box', boxShadow: '0 40px 80px -30px rgba(27,26,51,.55)', transform: `rotate(${buzz * 0.25}deg)` }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 60, background: C.bg, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: '50%', top: 18, width: 130, height: 34, marginLeft: -65, borderRadius: 20, background: C.ink }} />
          {k.inside.map((at, i) => {
            const p = ramp(f, at, at + a(0.3), EASE.back);
            const slot = k.inside.slice(i + 1).reduce((s2, b) => s2 + ramp(f, b, b + a(0.28), EASE.out), 0);
            return <Notif key={i} i={i} x={PH.w / 2 - 18} y={lerp(-60, 140, p) + slot * 146} w={440} s={lerp(0.85, 1, p)} o={clamp01(p * 2)} />;
          })}
        </div>
        <div style={{ position: 'absolute', right: -22, top: -22, width: 74, height: 74, borderRadius: '50%', background: C.coral, border: '7px solid #fff', transform: `scale(${pop(f, -6, a(0.3)) * badge})`, boxShadow: '0 10px 20px -8px rgba(255,122,89,.9)' }} />
      </div>
      {SPILL.map((sp, i) => {
        const at = k.spill[i];
        const p = ramp(f, at, at + a(0.32), EASE.back);
        if (f < at) return null;
        return <Notif key={i} i={i + 3} x={lerp(PH.x, sp.x, p)} y={lerp(PH.y, sp.y, p)} w={440} s={lerp(0.4, 1, p)} o={clamp01(p * 2)} rot={sp.r * p} />;
      })}
    </AbsoluteFill>
  );
};

// ---------- 2. La matinée s'envole ----------
interface MornK { spin0: number; spin1: number; rain: number[] }
const mornK = (t: Timing): MornK => {
  const g = t.word('goes');
  return { spin0: g, spin1: t.word('morning') + t.anim(0.45), rain: [g, g + 4, g + 8, g + 12, g + 16, g + 20] };
};
const CLOCK = { x: CX, y: 800, r: 250 };
const Morning: React.FC<SceneProps> = ({ t }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = mornK(t);
  const inP = pop(f, 0, a(0.4));
  const sweep = ramp(f, k.spin0, k.spin1, EASE.inOut);
  const hourAng = lerp(270, 360, sweep);
  const minAng = lerp(0, 360 * 3, sweep);
  const L = 2 * Math.PI * (CLOCK.r - 40);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: CLOCK.x - CLOCK.r, top: CLOCK.y - CLOCK.r, width: CLOCK.r * 2, height: CLOCK.r * 2, transform: `scale(${inP})` }}>
        <svg width={CLOCK.r * 2} height={CLOCK.r * 2} style={{ overflow: 'visible', filter: 'drop-shadow(0 26px 34px rgba(60,40,160,.22))' }}>
          <g transform={`translate(${CLOCK.r} ${CLOCK.r})`}>
            <circle r={CLOCK.r} fill="#fff" />
            <circle r={CLOCK.r - 40} fill="none" stroke={C.coralL} strokeWidth={46} strokeDasharray={`${L * 0.25 * sweep} ${L}`} transform="rotate(180)" />
            {Array.from({ length: 12 }, (_, i) => { const an = (i * 30 * Math.PI) / 180; const r1 = CLOCK.r - 22; const r2 = CLOCK.r - (i % 3 ? 40 : 56); return <line key={i} x1={Math.sin(an) * r1} y1={-Math.cos(an) * r1} x2={Math.sin(an) * r2} y2={-Math.cos(an) * r2} stroke={i % 3 ? C.line : C.muted} strokeWidth={i % 3 ? 6 : 9} strokeLinecap="round" />; })}
            <line x1={0} y1={0} x2={Math.sin((hourAng * Math.PI) / 180) * 120} y2={-Math.cos((hourAng * Math.PI) / 180) * 120} stroke={C.ink} strokeWidth={18} strokeLinecap="round" />
            <line x1={0} y1={0} x2={Math.sin((minAng * Math.PI) / 180) * 175} y2={-Math.cos((minAng * Math.PI) / 180) * 175} stroke={C.coral} strokeWidth={10} strokeLinecap="round" />
            <circle r={18} fill={C.ink} />
          </g>
        </svg>
      </div>
      {k.rain.map((at, i) => {
        const p = ramp(f, at, at + a(0.4), EASE.in);
        const land = 1180 + (i % 3) * 70 - Math.floor(i / 3) * 30;
        const x = 280 + ((i * 197) % 540);
        return f >= at ? <Notif key={i} i={i} x={x} y={lerp(-120, land, p)} w={420} rot={(rand(i, 3) - 0.5) * 24 * p} /> : null;
      })}
    </AbsoluteFill>
  );
};

// ---------- 3. Meet Okto : l'horloge devient l'anneau ----------
const LOGO = { x: CX, y: 820 };
const meetAt = (t: Timing) => Math.max(t.word('Okto') - 4, t.anim(0.15));
const Meet: React.FC<SceneProps> = ({ t }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const m = meetAt(t);
  const p = ramp(f, 0, m + a(0.25), EASE.inOut);
  const hit = pop(f, m, a(0.35));
  return (
    <AbsoluteFill>
      {f >= m && [0, 1, 2].map((i) => { const r = ramp(f, m + i * 3, m + i * 3 + a(0.7), EASE.out); return <div key={i} style={{ position: 'absolute', left: LOGO.x - 600 * r, top: LOGO.y - 600 * r, width: 1200 * r, height: 1200 * r, borderRadius: '50%', border: `14px solid ${[C.violet, C.coral, C.mint][i]}`, opacity: 0.4 * (1 - r) }} />; })}
      <OLogo x={LOGO.x} y={lerp(800, LOGO.y, p)} r={lerp(250, 190, p)} sw={lerp(10, 62, p)} color={p < 0.5 ? C.line : C.violet} arc={0.18 * hit} spin={(1 - hit) * -140} s={1 + 0.06 * Math.sin(Math.PI * clamp01((f - m) / a(0.35)))} />
    </AbsoluteFill>
  );
};

// ---------- 4. La journée en 8 blocs ----------
const BL = { w: 780, h: 96, y0: 420, step: 114 };
const blockY = (i: number) => BL.y0 + i * BL.step;
interface BlocksK { day: number; split: number; minute: number; blocks: number }
const blocksK = (t: Timing): BlocksK => ({ day: t.word('day') - 2, split: t.word('twenty-five') - 2, minute: t.word('minute'), blocks: t.word('blocks') - 2 });
const Blocks: React.FC<SceneProps> = ({ t, durationInFrames }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = blocksK(t);
  const ringOut = ramp(f, 0, k.day + a(0.2), EASE.in);
  const day = ramp(f, k.day, k.day + a(0.35), EASE.out);
  const split = ramp(f, k.split, k.split + a(0.45), EASE.back);
  const out = ramp(f, durationInFrames - a(0.2), durationInFrames, EASE.in);
  const midY = (blockY(0) + blockY(7)) / 2;
  return (
    <AbsoluteFill style={{ opacity: 1 - out * 0 }}>
      <OLogo x={LOGO.x} y={LOGO.y} r={lerp(190, 60, ringOut)} sw={lerp(62, 20, ringOut)} arc={0.18} spin={ringOut * 300} o={1 - ringOut} />
      {split < 0.02 && day > 0 && (
        <Card x={CX} y={midY} w={BL.w} h={lerp(80, blockY(7) - blockY(0) + BL.h, day)} r={34} bg={C.violetL} s={1} o={day} shadow={false} />
      )}
      {split >= 0.02 && Array.from({ length: 8 }, (_, i) => {
        const y = lerp(midY + (i - 3.5) * ((blockY(7) - blockY(0) + BL.h) / 8), blockY(i), split);
        const h = lerp((blockY(7) - blockY(0) + BL.h) / 8, BL.h, split);
        const white = ramp(f, k.blocks + i * 2, k.blocks + i * 2 + a(0.25));
        const clock = pop(f, k.minute + i * 2, a(0.3));
        return (
          <Card key={i} x={CX} y={y} w={BL.w} h={h} r={lerp(0, 26, split)} bg={white > 0.5 ? C.card : C.violetL} shadow={white > 0.5}>
            <IconBox size={58} bg="" dashed={white > 0.5} />
            {white > 0.5 && <Lines widths={[260 - (i % 3) * 40, 150]} h={16} />}
            <svg width={50} height={50} viewBox="0 0 50 50" style={{ marginLeft: 'auto', transform: `scale(${clock})`, flexShrink: 0 }}>
              <circle cx={25} cy={25} r={19} fill="none" stroke={C.line} strokeWidth={7} />
              <circle cx={25} cy={25} r={19} fill="none" stroke={C.violet} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 19 * (25 / 60)} 200`} transform="rotate(-90 25 25)" />
            </svg>
          </Card>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- 5. Choisir, lancer, les notifications rebondissent ----------
const PICK = 2;
const TIMER = { x: CX, y: 780, r: 250, sw: 44 };
interface FocusK { pick: number; start: number; grow: number; silence: number; notifs: number[]; done: number }
const focusK = (t: Timing): FocusK => {
  const ev = t.word('every');
  return { pick: t.word('task') - 3, start: t.word('start') - 2, grow: t.word('start') + t.anim(0.15), silence: t.word('silences') - 2, notifs: [ev - 4, ev + 2, ev + 8, ev + 14], done: t.word('block') };
};
const BOUNCE = [{ x: -260, y: 520 }, { x: 1340, y: 640 }, { x: -260, y: 960 }, { x: 1340, y: 1080 }];
const Focus: React.FC<SceneProps> = ({ t }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = focusK(t);
  const sel = ramp(f, k.pick, k.pick + a(0.25), EASE.back);
  const press = f >= k.start && f < k.start + 5 ? 1 : 0;
  const grow = ramp(f, k.grow, k.grow + a(0.5), EASE.inOut);
  const run = ramp(f, k.grow + a(0.3), k.done, EASE.linear);
  const done = pop(f, k.done, a(0.35));
  const shield = pop(f, k.silence, a(0.35));
  return (
    <AbsoluteFill>
      {grow < 1 && Array.from({ length: 8 }, (_, i) => {
        const isPick = i === PICK;
        const away = isPick ? 0 : ramp(f, k.pick, k.pick + a(0.4), EASE.in);
        const y = blockY(i);
        const st = i < 2 ? 'done' : isPick ? 'pick' : 'todo';
        if (isPick) return null;
        return (
          <Card key={i} x={CX + (i % 2 ? 1 : -1) * away * 900} y={y} w={BL.w} h={BL.h} r={26} o={1 - away * 0.6}>
            {st === 'done' ? <IconBox size={58} bg={C.mint}><CheckSvg size={34} /></IconBox> : <IconBox size={58} bg="" dashed />}
            <Lines widths={[260 - (i % 3) * 40, 150]} h={16} />
          </Card>
        );
      })}
      {grow < 1 && (() => {
        const y = lerp(blockY(PICK), TIMER.y, grow);
        const w = lerp(BL.w, TIMER.r * 2, grow);
        const h = lerp(BL.h, TIMER.r * 2, grow);
        return (
          <Card x={CX} y={y} w={w} h={h} r={lerp(26, TIMER.r, grow)} bg={sel > 0.5 ? C.violet : C.card} s={1 + 0.05 * sel * (1 - grow)} o={1 - ramp(f, k.grow + a(0.35), k.grow + a(0.5))} style={{ boxShadow: sel > 0.5 ? '0 22px 40px -16px rgba(108,77,255,.8)' : SHADOW }}>
            <div style={{ transform: `scale(${1 - press * 0.12})` }}><IconBox size={58} bg={sel > 0.5 ? 'rgba(255,255,255,.22)' : ''} dashed={sel <= 0.5}>{sel > 0.5 && <PlaySvg size={28} />}</IconBox></div>
            <Lines widths={[300, 170]} color={sel > 0.5 ? '#fff' : C.ink} color2={sel > 0.5 ? 'rgba(255,255,255,.45)' : C.line} h={16} />
          </Card>
        );
      })()}
      {grow > 0.3 && (
        <Timer x={TIMER.x} y={TIMER.y} r={TIMER.r} sw={TIMER.sw} p={done > 0.02 ? 1 : run} color={done > 0.5 ? C.mint : C.violet} s={lerp(0.8, 1, ramp(f, k.grow + a(0.2), k.grow + a(0.5), EASE.back))} o={ramp(f, k.grow + a(0.2), k.grow + a(0.35))}>
          {done > 0.02
            ? <div style={{ width: 230, height: 230, borderRadius: '50%', background: C.mint, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${done})` }}><CheckSvg size={150} p={ramp(f, k.done + 2, k.done + a(0.35))} /></div>
            : <div style={{ width: 120, height: 120, borderRadius: '50%', background: C.violet, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 16px 30px -10px rgba(108,77,255,.8)' }}><svg width={44} height={44} viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="2" fill="#fff" /><rect x="14" y="4" width="5" height="16" rx="2" fill="#fff" /></svg></div>}
        </Timer>
      )}
      {f >= k.silence && (
        <div style={{ position: 'absolute', left: CX - 80, top: 1180, width: 160, height: 160, borderRadius: 48, background: C.coralL, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${shield})`, boxShadow: SHADOW }}>
          <BellOff size={92} />
        </div>
      )}
      {k.notifs.map((at, i) => {
        if (f < at) return null;
        const go = ramp(f, at, at + a(0.28), EASE.in);
        const back = ramp(f, at + a(0.28), at + a(0.7), EASE.out);
        const b = BOUNCE[i];
        const hitX = CX + (b.x < 0 ? -330 : 330);
        const x = back > 0 ? lerp(hitX, b.x, back) : lerp(b.x, hitX, go);
        return <Notif key={i} i={i + 1} x={x} y={b.y} w={400} s={1 - back * 0.3} o={1 - back} rot={back * (b.x < 0 ? -20 : 20)} />;
      })}
      {k.notifs.map((at, i) => {
        const hitAt = at + a(0.28);
        const r = ramp(f, hitAt, hitAt + a(0.4), EASE.out);
        if (f < hitAt || r >= 1) return null;
        const b = BOUNCE[i];
        return <div key={`w${i}`} style={{ position: 'absolute', left: CX + (b.x < 0 ? -330 : 330) - 90 * r, top: b.y - 90 * r, width: 180 * r, height: 180 * r, borderRadius: '50%', border: `8px solid ${C.violet}`, opacity: 0.6 * (1 - r) }} />;
      })}
    </AbsoluteFill>
  );
};

// ---------- 6. Pause café, bloc suivant ----------
interface BrkK { cup: number; next: number }
const brkK = (t: Timing): BrkK => ({ cup: t.anim(0.05), next: t.word('next') - 2 });
const DOTS_Y = 1290;
const Break: React.FC<SceneProps> = ({ t }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = brkK(t);
  const up = ramp(f, 0, a(0.4), EASE.inOut);
  const cup = pop(f, k.cup, a(0.4));
  const reset = ramp(f, k.next, k.next + a(0.3));
  const cupOut = ramp(f, k.next, k.next + a(0.3), EASE.in);
  return (
    <AbsoluteFill>
      <Timer x={CX} y={lerp(TIMER.y, 520, up)} r={lerp(TIMER.r, 150, up)} sw={lerp(TIMER.sw, 30, up)} p={reset > 0.5 ? 0 : 1} color={C.mint} knob={false}>
        {reset < 0.5
          ? <div style={{ width: lerp(230, 140, up), height: lerp(230, 140, up), borderRadius: '50%', background: C.mint, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${1 - reset * 2})` }}><CheckSvg size={lerp(150, 90, up)} /></div>
          : <div style={{ width: 84, height: 84, borderRadius: '50%', background: C.violet, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${(reset - 0.5) * 2})` }}><PlaySvg size={36} /></div>}
      </Timer>
      <div style={{ position: 'absolute', left: CX - 170, top: 950 - 170, width: 340, height: 340, borderRadius: 100, background: C.coralL, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${cup * (1 - cupOut)}) translateX(${cupOut * -300}px)`, boxShadow: SHADOW }}>
        <Cup size={220} f={f} />
      </div>
      <div style={{ position: 'absolute', top: DOTS_Y - 18, width: '100%', display: 'flex', justifyContent: 'center', gap: 26 }}>
        {Array.from({ length: 8 }, (_, i) => {
          const q = pop(f, a(0.2) + i * 2, a(0.3));
          const isNext = i === 3;
          const c = i < 3 ? C.mint : isNext && reset > 0.5 ? C.violet : '#D9D4F2';
          const pulse = isNext && reset > 0.5 ? 1 + 0.25 * Math.max(0, Math.sin(((f - k.next) / a(0.35)) * Math.PI)) * (f < k.next + a(0.35) ? 1 : 0) : 1;
          return <div key={i} style={{ width: 36, height: 36, borderRadius: '50%', background: c, transform: `scale(${q * pulse})` }} />;
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 7. La semaine, bloc par bloc ----------
const WEEK = [7, 10, 8, 12, 11, 4, 2];
const ST = { x: CX, y: 860, w: 920, h: 960 };
const CH = { h: 38, gap: 8, colW: 92, base: 1250 };
interface StatsK { card: number; fill0: number; fill1: number; chip: number }
const statsK = (t: Timing): StatsK => ({ card: 0, fill0: t.word('hours') - 4, fill1: t.word('block', t.word('got')) + t.anim(0.4), chip: t.word('real') - 2 });
const chunkTimes = (k: StatsK) => {
  const total = WEEK.reduce((s, v) => s + v, 0);
  const list: { col: number; row: number; at: number }[] = [];
  let n = 0;
  const maxRow = Math.max(...WEEK);
  for (let row = 0; row < maxRow; row++) for (let col = 0; col < WEEK.length; col++) if (row < WEEK[col]) { list.push({ col, row, at: lerp(k.fill0, k.fill1 - 6, n / (total - 1)) }); n++; }
  return list;
};
const Stats: React.FC<SceneProps> = ({ t, durationInFrames }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = statsK(t);
  const card = pop(f, k.card, a(0.45));
  const chip = pop(f, k.chip, a(0.35));
  const out = ramp(f, durationInFrames - a(0.25), durationInFrames, EASE.in);
  const x0 = CX - ((WEEK.length - 1) * (CH.colW + 26)) / 2;
  return (
    <AbsoluteFill style={{ transform: `translateY(${-out * 80}px) scale(${1 - out * 0.08})`, opacity: 1 - out }}>
      <Card x={ST.x} y={ST.y} w={ST.w} h={ST.h} r={44} s={card} o={clamp01(card * 3)} />
      {card > 0.3 && (
        <>
          <div style={{ position: 'absolute', left: ST.x - ST.w / 2 + 56, top: ST.y - ST.h / 2 + 60, opacity: clamp01(card * 2) }}>
            <div style={{ width: 230, height: 22, borderRadius: 11, background: C.line }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 22 }}>
              <svg width={92} height={92} viewBox="0 0 24 24" fill="none" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></svg>
              <div style={{ width: 150, height: 52, borderRadius: 26, background: C.ink }} />
            </div>
          </div>
          <div style={{ position: 'absolute', left: ST.x + ST.w / 2 - 56 - 170, top: ST.y - ST.h / 2 + 96, width: 170, height: 76, borderRadius: 38, background: C.mintL, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${chip})` }}>
            <svg width={56} height={56} viewBox="0 0 24 24"><path d="M12 5l7 9H5z" fill={C.mint} /><rect x="9" y="13" width="6" height="6" rx="1.5" fill={C.mint} /></svg>
          </div>
          {chunkTimes(k).map(({ col, row, at }, i) => {
            const p = ramp(f, at, at + a(0.22), EASE.out);
            if (p <= 0) return null;
            const x = x0 + col * (CH.colW + 26);
            const y = CH.base - row * (CH.h + CH.gap) - CH.h / 2;
            return <div key={i} style={{ position: 'absolute', left: x - CH.colW / 2, top: lerp(y - 160, y, p) - CH.h / 2, width: CH.colW, height: CH.h, borderRadius: 12, background: col === 3 ? C.coral : C.violet, opacity: clamp01(p * 2) }} />;
          })}
          {WEEK.map((_, col) => <div key={col} style={{ position: 'absolute', left: x0 + col * (CH.colW + 26) - 14, top: CH.base + 26, width: 28, height: 12, borderRadius: 6, background: C.line, opacity: clamp01(card * 2) }} />)}
        </>
      )}
    </AbsoluteFill>
  );
};

// ---------- 8. Pas de culpabilité, juste du progrès ----------
interface ProgK { days: number[]; curve: number }
const progK = (t: Timing): ProgK => ({ days: Array.from({ length: 7 }, (_, i) => t.anim(0.05) + i * 3), curve: t.word('just') - 2 });
const Progress: React.FC<SceneProps> = ({ t, durationInFrames }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = progK(t);
  const draw = ramp(f, k.curve, k.curve + a(0.6), EASE.inOut);
  const out = ramp(f, durationInFrames - a(0.2), durationInFrames, EASE.in);
  const pts = [[140, 1080], [300, 1000], [440, 1030], [600, 860], [760, 800], [940, 560]];
  const d = `M ${pts.map((q) => q.join(' ')).join(' L ')}`;
  const end = pts[pts.length - 1];
  return (
    <AbsoluteFill style={{ opacity: 1 - out }}>
      <div style={{ position: 'absolute', top: 1230, width: '100%', display: 'flex', justifyContent: 'center', gap: 18 }}>
        {k.days.map((at, i) => {
          const q = pop(f, at, a(0.3));
          return <div key={i} style={{ width: 112, height: 112, borderRadius: '50%', background: C.mint, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${q})`, boxShadow: '0 12px 22px -10px rgba(34,199,154,.8)' }}><CheckSvg size={66} p={ramp(f, at + 2, at + a(0.3))} /></div>;
        })}
      </div>
      <svg width={W} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <path d={d} fill="none" stroke={C.violet} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
        {pts.slice(0, -1).map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r={22} fill="#fff" stroke={C.violet} strokeWidth={10} opacity={draw > i / (pts.length - 1) ? 1 : 0} />)}
        <g transform={`translate(${end[0]} ${end[1]}) scale(${pop(f, k.curve + a(0.55), a(0.3))})`}>
          <circle r={70} fill={C.coral} />
          <path d="M-26 10 L0 -22 L26 10 M0 -22 V30" stroke="#fff" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 9. Logo + un bloc à la fois ----------
interface OutK { focus: number; fills: number[] }
const outK = (t: Timing): OutK => ({ focus: t.word('Focus'), fills: [t.word('one') - 2, t.word('block') - 2, t.word('at') - 2, t.word('time') - 2] });
const Outro: React.FC<SceneProps> = ({ t }) => {
  const f = useCurrentFrame();
  const a = useAnim();
  const k = outK(t);
  const logo = pop(f, 0, a(0.45));
  const spin = ramp(f, k.focus, k.focus + a(1.2), EASE.inOut) * 360;
  return (
    <AbsoluteFill>
      {[0, 1].map((i) => { const r = ramp(f, i * 4, i * 4 + a(0.8), EASE.out); return <div key={i} style={{ position: 'absolute', left: CX - 600 * r, top: 760 - 600 * r, width: 1200 * r, height: 1200 * r, borderRadius: '50%', border: `14px solid ${i ? C.coral : C.violet}`, opacity: 0.35 * (1 - r) }} />; })}
      <OLogo x={CX} y={760} r={200} sw={66} arc={0.18} spin={spin} s={logo} />
      <div style={{ position: 'absolute', top: 1150, width: '100%', display: 'flex', justifyContent: 'center', gap: 22 }}>
        {k.fills.map((at, i) => {
          const q = pop(f, a(0.25) + i * 2, a(0.3));
          const fill = ramp(f, at, at + a(0.2), EASE.back);
          return (
            <div key={i} style={{ width: 170, height: 110, borderRadius: 28, background: fill > 0.5 ? C.violet : '#fff', boxShadow: fill > 0.5 ? '0 16px 30px -12px rgba(108,77,255,.8)' : SHADOW, transform: `scale(${q * (1 + 0.1 * Math.sin(Math.PI * clamp01((f - at) / a(0.25))))})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {fill > 0.5 ? <CheckSvg size={60} p={fill} /> : <div style={{ width: 46, height: 46, borderRadius: 14, border: '5px dashed #C9C5E4' }} />}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Cover ----------
const Cover: React.FC = () => {
  const fonts = useFonts();
  return (
  <AbsoluteFill style={{ background: C.bg }}>
    <OLogo x={CX} y={300} r={92} sw={32} arc={0.18} />
    <div style={{ position: 'absolute', top: 470, width: '100%', textAlign: 'center', fontFamily: fonts.display, color: C.ink, lineHeight: 1.04 }}>
      <div style={{ fontSize: 112 }}>YOUR DAY,</div>
      <div style={{ fontSize: 112 }}>IN</div>
      <div style={{ display: 'inline-block', marginTop: 12, padding: '6px 40px 16px', borderRadius: 36, background: C.violet, color: '#fff', fontSize: 150, boxShadow: '0 22px 40px -14px rgba(108,77,255,.85)' }}>BLOCKS</div>
    </div>
    {[0, 1, 2, 3].map((i) => {
      const y = 1090 + i * 124;
      const st = i < 2 ? 'done' : i === 2 ? 'now' : 'todo';
      return (
        <Card key={i} x={CX} y={y} w={800} h={104} r={28} bg={st === 'now' ? C.violet : C.card} style={st === 'now' ? { boxShadow: '0 22px 40px -16px rgba(108,77,255,.8)' } : undefined}>
          {st === 'done' ? <IconBox size={60} bg={C.mint}><CheckSvg size={36} /></IconBox> : st === 'now' ? <IconBox size={60} bg="rgba(255,255,255,.22)"><PlaySvg size={28} /></IconBox> : <IconBox size={60} bg="" dashed />}
          <Lines widths={[290 - i * 30, 160]} color={st === 'now' ? '#fff' : C.ink} color2={st === 'now' ? 'rgba(255,255,255,.45)' : C.line} h={17} />
        </Card>
      );
    })}
  </AbsoluteFill>
  );
};

const video = defineVideo({
  theme: { bg: C.bg, fg: C.ink, accent: C.violet, accent2: C.coral, muted: C.muted },
  subtitles: { bottom: 150 },
  cover: Cover,
  scenes: (ctx, t) => {
    const there = t.word('There');
    const meet = t.word('Meet');
    const it = t.word('It');
    const pick = t.word('Pick');
    const short = t.word('Short');
    const at = t.word('At');
    const no = t.word('No');
    const okto2 = t.word('Okto', no);
    return [
      {
        id: 'buzz', from: 0, to: there, render: Hook,
        cues: ({ t: lt }) => {
          const k = hookK(lt);
          return [
            cue.impact(0, 'camera whips in on a buzzing phone, notifications pop, rings burst', { intensity: 0.38, sound: 'strong phone vibration buzz on a table with a bright punchy pop' }),
            ...k.bursts.slice(1).map((b, i) => cue.other(b, `phone buzzes again (${i + 2}), a new notification slides in at the top${i ? ' and cards spill out' : ''}`, { intensity: 0.24, sound: 'phone vibration buzz', group: 'buzz' })),
            ...k.spill.map((x, i) => cue.pop(x + 2, `notification card ${i + 1} flies out of the phone`, { group: 'notif', intensity: 0.25, sound: 'short soft notification blip' })).filter((_, i) => i === 1 || i === 6),
          ];
        },
        shows: ({ durationInFrames }) => [show('phone and notifications', 0, durationInFrames)],
      },
      {
        id: 'morning', from: there, to: meet, render: Morning,
        cues: ({ t: lt }) => {
          const k = mornK(lt);
          return [
            cue.pop(0, 'a white clock pops in', { intensity: 0.22, sound: 'soft rounded UI pop' }),
            cue.whoosh(k.spin0, k.spin1 - k.spin0, 'clock hands spin fast through the morning', { intensity: 0.25, sound: 'fast clock ticking spinning whoosh' }),
            ...k.rain.filter((_, i) => i % 2 === 0).map((x) => cue.drop(x + 12, 'notification card drops onto the pile', { group: 'pile', intensity: 0.18, sound: 'soft card plop' })),
          ];
        },
        shows: ({ durationInFrames }) => [show('clock', 0, durationInFrames)],
      },
      {
        id: 'meet', from: meet, to: it, render: Meet,
        cues: ({ t: lt }) => [cue.impact(meetAt(lt), 'the clock turns into the violet Okto ring, coral arc snaps in, rings burst', { intensity: 0.55, sound: 'clean satisfying logo pop with a soft bright chime' })],
        shows: ({ t: lt, durationInFrames }) => [show('Okto ring logo', meetAt(lt), durationInFrames)],
      },
      {
        id: 'blocks', from: it, to: pick, render: Blocks,
        cues: ({ t: lt }) => {
          const k = blocksK(lt);
          return [
            cue.whoosh(0, k.day + lt.anim(0.2), 'the logo ring spins and shrinks away', { intensity: 0.25 }),
            cue.reveal(k.day, 'a tall lavender bar (the day) grows', { intensity: 0.3, sound: 'soft smooth rising swipe' }),
            cue.impact(k.split, 'the day snaps into eight separate blocks', { intensity: 0.5, sound: 'crisp satisfying snap of blocks separating, clean UI' }),
            cue.tick(k.minute, 'small 25-minute timer icons appear on the blocks', { group: 'tick', intensity: 0.25, sound: 'tiny soft tick' }),
            cue.reveal(k.blocks, 'blocks turn into white task cards one after another', { intensity: 0.3, sound: 'quick soft cascading UI pops' }),
          ];
        },
        shows: ({ t: lt, durationInFrames }) => [show('eight blocks', blocksK(lt).split, durationInFrames)],
      },
      {
        id: 'focus', from: pick, to: short, render: Focus,
        cues: ({ t: lt }) => {
          const k = focusK(lt);
          return [
            cue.whoosh(k.pick, lt.anim(0.4), 'the other blocks slide away, the picked task turns violet', { intensity: 0.3 }),
            cue.pop(k.start, 'the play button is pressed', { intensity: 0.4, sound: 'clean soft UI button click' }),
            cue.swell(k.grow, lt.anim(0.5), 'the task card expands into a big focus timer', { intensity: 0.5, sound: 'smooth airy expanding swoosh' }),
            cue.pop(k.silence, 'muted bell badge pops under the timer', { intensity: 0.4, sound: 'soft muted bell thunk' }),
            ...k.notifs.map((x, i) => cue.bounce(x + lt.anim(0.28), `notification ${i + 1} hits an invisible shield and bounces away`, { group: 'shield', intensity: 0.3, sound: 'soft rubbery bounce off a force field' })),
            cue.impact(k.done, 'timer completes, turns mint with a big check', { intensity: 0.5, sound: 'bright satisfying success chime' }),
          ];
        },
        shows: ({ t: lt, durationInFrames }) => { const k = focusK(lt); return [show('picked task', k.pick, k.grow + lt.anim(0.5)), show('focus timer', k.grow + lt.anim(0.3), durationInFrames), show('muted bell', k.silence, durationInFrames), show('done check', k.done, durationInFrames)]; },
      },
      {
        id: 'break', from: short, to: at, render: Break,
        cues: ({ t: lt }) => {
          const k = brkK(lt);
          return [
            cue.pop(k.cup, 'coral coffee cup card pops, timer moves up', { intensity: 0.4, sound: 'ceramic cup placed on a table, soft' }),
            cue.reveal(k.next, 'the timer resets, the next dot lights up violet', { intensity: 0.27, sound: 'quick soft rewind blip with a ding' }),
          ];
        },
        shows: ({ t: lt }) => { const k = brkK(lt); return [show('coffee cup', k.cup, k.next + lt.anim(0.3)), show('progress dots', lt.anim(0.2), lt.word('next') + lt.anim(0.8))]; },
      },
      {
        id: 'week', from: at, to: no, render: Stats,
        cues: ({ t: lt }) => {
          const k = statsK(lt);
          return [
            cue.pop(k.card, 'big white stats card pops in', { intensity: 0.25, sound: 'soft rounded UI pop' }),
            cue.swell(k.fill0, k.fill1 - k.fill0, 'the week bars build up from little blocks', { intensity: 0.35, sound: 'rising stack of soft wooden block clicks' }),
            cue.pop(k.chip, 'mint up-arrow chip pops', { intensity: 0.35, sound: 'bright small ding' }),
            ...[lt.word('block', lt.word('got')), lt.word('by', lt.word('got')), lt.word('block', lt.word('by', lt.word('got')))].map((x) => cue.tick(x, 'last blocks land on the bars', { group: 'stack', intensity: 0.3, sound: 'soft wooden block click' })),
          ];
        },
        shows: ({ t: lt, durationInFrames }) => { const k = statsK(lt); return [show('stats card', k.card, durationInFrames), show('mint up chip', k.chip, durationInFrames)]; },
      },
      {
        id: 'progress', from: no, to: okto2, render: Progress,
        cues: ({ t: lt }) => {
          const k = progK(lt);
          return [
            ...k.days.filter((_, i) => i % 2 === 0).map((x) => cue.pop(x, 'mint check day circle pops', { group: 'day', intensity: 0.28, sound: 'light marimba note' })),
            cue.stroke(k.curve, lt.anim(0.6), 'a violet progress line draws upward', { intensity: 0.35, sound: 'one single smooth rising swipe, no repeats' }),
            cue.pop(k.curve + lt.anim(0.55), 'coral arrow badge pops at the top of the line', { intensity: 0.4, sound: 'bright uplifting ding' }),
          ];
        },
        shows: ({ t: lt, durationInFrames }) => { const k = progK(lt); return [show('seven checked days', k.days[0], durationInFrames), show('progress line', k.curve + lt.anim(0.2), durationInFrames)]; },
      },
      {
        id: 'outro', from: okto2, to: ctx.durationInFrames, render: Outro,
        cues: ({ t: lt }) => {
          const k = outK(lt);
          return [
            cue.impact(0, 'Okto ring logo pops big with rings', { intensity: 0.45, sound: 'clean satisfying logo pop with a warm bright chime' }),
            cue.whoosh(k.focus, lt.anim(1.2), 'the coral arc spins around the ring like a timer', { intensity: 0.2, sound: 'soft smooth circular swoosh' }),
            ...k.fills.map((x, i) => cue.tick(x, `block ${i + 1} fills violet with a check`, { group: 'fill', intensity: 0.32, sound: 'satisfying soft UI tick' })),
          ];
        },
        shows: ({ t: lt, durationInFrames }) => [show('logo', 0, durationInFrames), show('four blocks', lt.anim(0.25), durationInFrames)],
      },
    ];
  },
});

export default video.Component;
export const cues = video.cues;
export const shows = video.shows;
export const scenes = video.scenes;
