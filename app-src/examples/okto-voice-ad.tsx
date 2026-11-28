// OKTO · pub Short 20 s, voix + musique. Plans calés au mot près sur la voix (30 i/s).
//  S1 0–122   « Ping. Ping. Ping! » : trois notifications s'écrasent à l'écran (secousse, ondes) → « Too many notifications? » : avalanche.
//  S2 122–176 « Meet Okto. » : un disque violet balaie le chaos, se creuse en anneau = le logo ; « kto » glisse.
//  S3 176–250 « splits your day into 25-minute focus blocks » : le logo monte en en-tête, l'agenda du jour se remplit de blocs.
//  S4 250–335 « while a block runs… Blocked. » : zoom dans un bloc → minuteur ; les notifications se brisent sur un bouclier ; tampon BLOCKED.
//  S5 335–465 « end of the week… 27 hours of real focus! » : rideau, graphique de la semaine en blocs empilés, compteur 27h, confettis.
//  S6 465–600 « Okto. Focus, one block at a time. » : les blocs volent en cercle et redeviennent le logo, slogan mot à mot.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { EASE, cue, defineVideo, lerp, ramp, show, useFonts } from '../../../../remotion/kit' /* chemin depuis data/jobs/<id>/composition/ */;

const C = { bg: '#F4F2FF', violet: '#6C4DFF', violetD: '#5536E8', violetL: '#E9E4FF', coral: '#FF7A59', mint: '#22C79A', mintD: '#139B76', mintL: '#DDF7EF', ink: '#1B1A33', grey: '#8A88A6', line: '#E2DEF5' };
const SH = '0 2px 0 #E7E5F3, 0 30px 60px -24px rgba(60,40,160,.35)';
const CX = 540;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const pop = (f: number, at: number, d = 9) => ramp(f, at, at + d, EASE.back);
const rnd = (i: number, s = 1) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };

// Mots de la voix → frames
const W = { p1: 2, p2: 29, p3: 50, too: 77, notifs: 100, meet: 125, okto: 132, splits: 157, day: 173, tf: 185, minute: 203, focus: 209, blocks: 218, block: 251, every: 274, single: 284, notif: 301, blocked: 317, at: 342, end: 347, week: 361, see: 374, h27: 398, hours: 410, real: 434, focus2: 442, okto2: 472, slogan: 494, one: 511, blk: 516, atA: 527, time: 533 };
const PINGS = [W.p1, W.p2, W.p3];
const IMPACTS: [number, number][] = [[W.p1, 22], [W.p2, 26], [W.p3, 34], [W.blocked, 30], [405, 10], [490, 14]];

// ---------- éléments ----------
const Words: React.FC<{ items: [string, number, string?][]; y: number; size: number; out: number; color?: string; f: number; lh?: number }> = ({ items, y, size, out, color = C.ink, f, lh = 1.05 }) => {
  const fonts = useFonts();
  const o = 1 - ramp(f, out - 7, out);
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: y, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${size * 0.24}px`, fontFamily: fonts.display, fontWeight: 800, fontSize: size, lineHeight: lh, letterSpacing: '-0.035em', color, opacity: o, transform: `translateY(${-ramp(f, out - 7, out) * 30}px)` }}>
      {items.map(([w, at, col], i) => { const p = pop(f, at, 10); return <span key={i} style={{ display: 'inline-block', color: col, opacity: clamp01(p * 2.5), transform: `translateY(${(1 - Math.min(1, p)) * 46}px) scale(${0.6 + 0.4 * p})` }}>{w}</span>; })}
    </div>
  );
};
const APPS = [
  { app: 'Team chat', col: C.violet, title: '12 new messages', body: 'Can you hop on a quick call?' },
  { app: 'Social', col: C.coral, title: 'Sam liked your photo', body: '+ 48 other notifications' },
  { app: 'Mail', col: '#3D8BFF', title: 'RE: RE: RE: urgent!!', body: 'Just following up on this…' },
  { app: 'News', col: C.ink, title: 'Breaking: you won’t believe…', body: 'Tap to read more' },
  { app: 'Shop', col: '#F5B740', title: 'Your cart misses you', body: '−20% for the next hour' },
  { app: 'Games', col: C.mint, title: 'Your lives are full!', body: 'Come back and play' },
];
const Notif: React.FC<{ x: number; y: number; w?: number; i: number; s?: number; o?: number; rot?: number; badge?: number | string }> = ({ x, y, w = 820, i, s = 1, o = 1, rot = 0, badge }) => {
  const fonts = useFonts();
  const a = APPS[i % APPS.length];
  const k = w / 820;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y - 95 * k, width: w, height: 190 * k, borderRadius: 48 * k, background: 'rgba(255,255,255,.97)', boxShadow: SH, display: 'flex', alignItems: 'center', gap: 26 * k, padding: `0 ${34 * k}px`, boxSizing: 'border-box', transform: `scale(${s}) rotate(${rot}deg)`, opacity: o, fontFamily: fonts.display }}>
      <div style={{ width: 104 * k, height: 104 * k, borderRadius: 30 * k, background: a.col, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 40 * k, height: 40 * k, borderRadius: 13 * k, background: 'rgba(255,255,255,.9)' }} /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 * k, minWidth: 0 }}>
        <div style={{ fontSize: 26 * k, fontWeight: 600, color: C.grey, letterSpacing: '0.02em' }}>{a.app.toUpperCase()} · now</div>
        <div style={{ fontSize: 42 * k, fontWeight: 800, color: C.ink, whiteSpace: 'nowrap' }}>{a.title}</div>
        <div style={{ fontSize: 30 * k, fontWeight: 500, color: C.grey, whiteSpace: 'nowrap' }}>{a.body}</div>
      </div>
      {badge != null && <div style={{ position: 'absolute', right: -22 * k, top: -22 * k, minWidth: 74 * k, height: 74 * k, padding: `0 ${14 * k}px`, boxSizing: 'border-box', borderRadius: 40 * k, background: C.coral, border: `${6 * k}px solid #fff`, color: '#fff', fontSize: 36 * k, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{badge}</div>}
    </div>
  );
};
const Ring: React.FC<{ x: number; y: number; r: number; sw: number; arc: number; spin?: number; color?: string }> = ({ x, y, r, sw, arc, spin = 0, color = C.violet }) => {
  const L = 2 * Math.PI * r;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <circle cx={x} cy={y} r={Math.max(0.1, r)} fill="none" stroke={color} strokeWidth={sw} />
      {arc > 0.002 && <circle cx={x} cy={y} r={r} fill="none" stroke={C.coral} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${L * arc} ${L}`} transform={`rotate(${-90 + spin} ${x} ${y})`} />}
    </svg>
  );
};
const Kto: React.FC<{ x: number; y: number; size: number; p: number }> = ({ x, y, size, p }) => {
  const fonts = useFonts();
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: 'translateY(-52%)', display: 'flex', fontFamily: fonts.display, fontWeight: 800, fontSize: size, lineHeight: 1, letterSpacing: '-0.045em', color: C.ink, overflow: 'hidden', paddingRight: 20 }}>
      {'kto'.split('').map((ch, i) => { const q = clamp01(ramp(p, i * 0.12, 0.45 + i * 0.12, EASE.out)); return <span key={i} style={{ display: 'inline-block', opacity: q, transform: `translateX(${(1 - q) * -120}px)` }}>{ch}</span>; })}
    </div>
  );
};
const shake = (f: number) => {
  let x = 0, y = 0;
  for (const [t, a] of IMPACTS) { const d = f - t; if (d >= 0 && d < 22) { const e = a * Math.exp(-d / 5); x += Math.sin(d * 2.3) * e; y += Math.cos(d * 2.9) * e * 0.6; } }
  if (f > W.too && f < 138) { const a = 3 + 9 * ramp(f, W.too, 132); x += Math.sin(f * 3.1) * a; y += Math.cos(f * 2.3) * a * 0.6; }
  return { x, y };
};

// Agenda (S3)
const ROWS = (() => { const t = ['F', 'b', 'F', 'b', 'F', 'b', 'F']; let y = 660; return t.map((k) => { const h = k === 'F' ? 150 : 44; const r = { k, y, h }; y += h + 14; return r; }); })();
const LABELS = ['Deep work', 'Design review', 'Writing', 'Planning'];
const HOURS = ['9:00', '9:30', '10:00', '10:30'];
const ZOOM_ROW = 2;
const DAYS = [3.5, 4.2, 3.8, 4.9, 4.6, 2.8, 3.2];
const HITS = [W.every + 8, W.every + 15, W.single + 8, W.single + 14, W.notif + 2, W.notif + 8, W.notif + 13];

const Ad: React.FC = () => {
  const f = useCurrentFrame();
  const fonts = useFonts();
  const sk = shake(f);

  // ----- S2 / S6 : anneau-logo -----
  const cover = ramp(f, 124, 136, EASE.in);
  const shrink = ramp(f, 136, 152, EASE.inOut);
  const outer = f < 136 ? lerp(0, 1450, cover) : lerp(1450, 170, shrink);
  const inner = lerp(0, 100, ramp(f, 140, 152, EASE.out));
  const ringX = lerp(CX, 360, ramp(f, 144, 160, EASE.inOut));
  const header = ramp(f, 176, 194, EASE.inOut);
  const logoGone = ramp(f, 180, 192);

  // ----- S4 : zoom -----
  const z = ramp(f, W.block, W.block + 17, EASE.inOut);
  const curtain = ramp(f, 348, 364, EASE.in);
  const zr = ROWS[ZOOM_ROW];
  const zx = lerp(300, 0, z), zy = lerp(zr.y, 0, z), zw = lerp(600, 1080, z), zh = lerp(zr.h, 1920, z);

  // ----- S5 -----
  const weekIn = ramp(f, 350, 370, EASE.out);
  const weekOut = ramp(f, 470, 484, EASE.in);
  const hours = Math.round(27 * ramp(f, 378, W.h27 + 6, EASE.out));

  // ----- S6 -----
  const gather = ramp(f, 470, 490, EASE.inOut);
  const ring2 = pop(f, 488, 12);

  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      {/* fond vivant : dégradé qui respire + petits blocs qui montent */}
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + Math.sin(f / 45) * 12}% ${42 + Math.cos(f / 55) * 8}%, #FFFFFF 0%, ${C.bg} 52%, #E6E0FF 100%)` }} />
      {Array.from({ length: 16 }, (_, i) => { const s = 18 + rnd(i, 5) * 26; return <div key={i} style={{ position: 'absolute', left: rnd(i, 2) * 1040, top: ((rnd(i, 3) * 2100 - f * (1.2 + rnd(i, 4) * 2.2)) % 2100 + 2100) % 2100 - 90, width: s, height: s, borderRadius: s * 0.3, background: [C.violet, C.coral, C.mint][i % 3], opacity: 0.1, transform: `rotate(${f * (rnd(i, 6) - 0.5) * 2}deg)` }} />; })}

      <AbsoluteFill style={{ transform: `translate(${sk.x}px, ${sk.y}px)` }}>
        {/* ===== S1 : PING + chaos ===== */}
        {f < 138 && <>
          {f < W.too + 4 && (() => {
            const k = PINGS.filter((p) => f >= p).length - 1;
            if (k < 0) return null;
            const p = PINGS[k], s = lerp(1.5, 1, ramp(f, p, p + 6, EASE.out));
            return <div style={{ position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', fontFamily: fonts.display, fontWeight: 900, fontSize: 230, lineHeight: 1, letterSpacing: '-0.05em', color: [C.violet, C.coral, C.ink][k], transform: `scale(${s}) rotate(${[-3, 2, -1][k]}deg)`, opacity: 1 - ramp(f, W.too - 4, W.too + 4) }}>PING{k === 2 ? '!' : '.'}</div>;
          })()}
          {/* ondes à chaque ping */}
          {PINGS.map((p, k) => { const q = ramp(f, p, p + 26); return q > 0 && q < 1 ? <div key={k} style={{ position: 'absolute', left: CX - 650 * q, top: 900 - 650 * q, width: 1300 * q, height: 1300 * q, borderRadius: '50%', border: `${16 * (1 - q)}px solid ${[C.violet, C.coral, C.ink][k]}`, opacity: 0.5 * (1 - q) }} /> : null; })}
          {/* avalanche */}
          {Array.from({ length: 26 }, (_, i) => {
            const at = W.too + 2 + i * 1.6;
            const p = pop(f, at, 8);
            if (p <= 0) return null;
            const x = 180 + rnd(i, 7) * 720, y = 560 + rnd(i, 8) * 900, rot = (rnd(i, 9) - 0.5) * 22;
            return <Notif key={i} i={i + 3} x={x} y={y} w={470} s={0.4 + 0.6 * p} rot={rot} o={clamp01(p * 2)} />;
          })}
          {/* les trois grosses notifications */}
          {PINGS.map((p, k) => {
            const q = ramp(f, p, p + 7, EASE.out);
            if (f < p) return null;
            const squash = 1 + 0.08 * Math.sin(clamp01((f - p - 7) / 8) * Math.PI) * (f > p + 7 ? 1 : 0);
            const y = [760, 930, 1100][k] + (1 - q) * -260;
            const n = f < W.too ? 3 : Math.min(99, Math.round(lerp(3, 99, ramp(f, W.too, 118, EASE.in))));
            return <Notif key={k} i={k} x={CX + [0, 18, -14][k]} y={y} s={lerp(1.35, 1, q) * squash} rot={[-3, 4, -2][k]} o={clamp01(q * 3)} badge={k === 2 ? (n === 99 ? '99+' : n) : undefined} />;
          })}
          <Words f={f} y={250} size={108} out={134} items={[['Too', W.too], ['many', W.too + 4], ['notifications?', W.notifs, C.coral]]} />
        </>}

        {/* ===== S2 + S3 : logo (puis en-tête) ===== */}
        {f >= 124 && f < 194 && (
          <div style={{ position: 'absolute', inset: 0, transformOrigin: '540px 900px', transform: `translateY(${-300 * header}px) scale(${lerp(1, 0.55, header)})`, opacity: 1 - logoGone }}>
            <Ring x={ringX} y={900} r={(outer + inner) / 2} sw={outer - inner} arc={0.22 * ramp(f, 146, 160, EASE.out)} spin={f * 3} />
            {f >= 140 && <Kto x={ringX + 200} y={900} size={250} p={(f - 146) / 22} />}
          </div>
        )}
        {f >= W.meet - 2 && f < 180 && <div style={{ position: 'absolute', left: 0, right: 0, top: 590, textAlign: 'center', fontFamily: fonts.display, fontWeight: 700, fontSize: 72, color: C.grey, opacity: ramp(f, 136, 146) * (1 - ramp(f, 172, 180)), transform: `translateY(${(1 - ramp(f, 136, 146, EASE.out)) * 30}px)` }}>Meet</div>}

        {/* ===== S3 : l'agenda ===== */}
        {f >= 170 && f < W.block + 18 && (() => {
          const cardIn = ramp(f, 172, 190, EASE.out);
          const fade = 1 - z;
          const nowY = lerp(ROWS[0].y - 8, zr.y + zr.h / 2, ramp(f, 222, 248, EASE.inOut));
          return (
            <div style={{ position: 'absolute', inset: 0, opacity: cardIn, transform: `translateY(${(1 - cardIn) * 220}px)` }}>
              <div style={{ position: 'absolute', left: 110, top: 560, width: 860, height: 960, borderRadius: 56, background: '#fff', boxShadow: SH, opacity: fade }} />
              <div style={{ position: 'absolute', left: 160, top: 596, fontFamily: fonts.display, fontWeight: 700, fontSize: 34, color: C.grey, letterSpacing: '0.04em', opacity: fade }}>TODAY</div>
              {ROWS.map((r, i) => {
                const at = 180 + i * 5;
                const d = ramp(f, at, at + 10, EASE.back);
                if (d <= 0) return null;
                const isZ = i === ZOOM_ROW;
                const fi = ROWS.slice(0, i).filter((x) => x.k === 'F').length;
                return (
                  <React.Fragment key={i}>
                    {r.k === 'F' && <div style={{ position: 'absolute', left: 150, top: r.y + 14, width: 120, fontFamily: fonts.display, fontWeight: 600, fontSize: 30, color: C.grey, opacity: fade * clamp01(d) }}>{HOURS[fi]}</div>}
                    <div style={{ position: 'absolute', left: 300, top: r.y, width: 600, height: r.h, borderRadius: r.k === 'F' ? 32 : 22, background: r.k === 'F' ? C.violet : C.mintL, boxShadow: r.k === 'F' ? '0 18px 34px -16px rgba(108,77,255,.8)' : 'none', opacity: (isZ ? 1 : fade) * clamp01(d * 2), transform: `translateY(${(1 - Math.min(1, d)) * -90}px)`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 34px', boxSizing: 'border-box', fontFamily: fonts.display, visibility: isZ && z > 0 ? 'hidden' : 'visible' }}>
                      {r.k === 'F' ? <>
                        <div><div style={{ fontSize: 44, fontWeight: 800, color: '#fff' }}>{LABELS[fi]}</div><div style={{ fontSize: 28, fontWeight: 600, color: 'rgba(255,255,255,.7)', marginTop: 4 }}>Focus block</div></div>
                        <div style={{ fontSize: 34, fontWeight: 800, color: '#fff', background: 'rgba(255,255,255,.18)', borderRadius: 24, padding: '8px 20px' }}>25 min</div>
                      </> : <div style={{ fontSize: 26, fontWeight: 700, color: C.mintD }}>5 min break</div>}
                    </div>
                  </React.Fragment>
                );
              })}
              {f >= 222 && <div style={{ position: 'absolute', left: 280, top: nowY - 3, width: 640, height: 6, borderRadius: 3, background: C.coral, opacity: fade }}><div style={{ position: 'absolute', left: -12, top: -9, width: 24, height: 24, borderRadius: 12, background: C.coral }} /></div>}
              {/* sticker 25 min */}
              {(() => { const p = pop(f, W.tf, 10); return p > 0 ? <div style={{ position: 'absolute', left: 800, top: 470, width: 220, height: 220, borderRadius: '50%', background: C.coral, color: '#fff', fontFamily: fonts.display, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: `scale(${p}) rotate(${12 - 6 * Math.sin(f / 12)}deg)`, opacity: fade, boxShadow: '0 24px 40px -18px rgba(255,122,89,.9)' }}><div style={{ fontSize: 110, fontWeight: 900, lineHeight: 0.9 }}>25</div><div style={{ fontSize: 36, fontWeight: 800, letterSpacing: '0.08em' }}>MIN</div></div> : null; })()}
            </div>
          );
        })()}
        {f >= W.splits && f < W.block + 4 && <Words f={f} y={330} size={80} out={W.block + 2} items={[['Your', W.splits], ['day,', W.day], ['25-min', W.tf, C.violet], ['focus', W.focus], ['blocks', W.blocks]]} />}

        {/* ===== S4 : focus ===== */}
        {f >= W.block && f < 366 && (
          <div style={{ position: 'absolute', inset: 0, transform: `translateY(${-1950 * curtain}px)` }}>
            <div style={{ position: 'absolute', left: zx, top: zy, width: zw, height: zh, borderRadius: lerp(32, 0, z), background: `linear-gradient(160deg, ${C.violet}, ${C.violetD})` }} />
            {f >= 262 && (() => {
              const tIn = pop(f, 262, 14);
              const el = Math.max(0, (f - 266) * 8), left = Math.max(0, 1500 - el);
              const R = 300, L = 2 * Math.PI * R, cy = 900;
              const shield = pop(f, 268, 14);
              const flash = HITS.reduce((a, h) => a + (f >= h && f < h + 8 ? 1 - (f - h) / 8 : 0), 0);
              return (
                <>
                  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
                    <circle cx={CX} cy={cy} r={(R + 140) * Math.min(1, shield)} fill={`rgba(34,199,154,${0.1 + 0.25 * Math.min(1, flash)})`} stroke={C.mint} strokeWidth={8 + 10 * Math.min(1, flash)} strokeDasharray="2 20" strokeLinecap="round" transform={`rotate(${f * 0.8} ${CX} ${cy})`} />
                    <g transform={`translate(${CX} ${cy}) scale(${tIn}) translate(${-CX} ${-cy})`}>
                      <circle cx={CX} cy={cy} r={R} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth={44} />
                      <circle cx={CX} cy={cy} r={R} fill="none" stroke="#fff" strokeWidth={44} strokeLinecap="round" strokeDasharray={`${L * Math.max(0.01, el / 1500)} ${L}`} transform={`rotate(-90 ${CX} ${cy})`} />
                    </g>
                  </svg>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: cy - 100, textAlign: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: 180, letterSpacing: '-0.04em', color: '#fff', fontVariantNumeric: 'tabular-nums', transform: `scale(${tIn})` }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</div>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: cy + 100, textAlign: 'center', fontFamily: fonts.display, fontWeight: 700, fontSize: 40, letterSpacing: '0.12em', color: 'rgba(255,255,255,.75)', opacity: tIn }}>DESIGN REVIEW</div>
                  {/* notifications qui se brisent sur le bouclier */}
                  {HITS.map((h, k) => {
                    const a = (k * 137 + 20) * (Math.PI / 180);
                    const dir = { x: Math.cos(a), y: Math.sin(a) };
                    const go = ramp(f, h - 13, h, EASE.in);
                    if (f < h - 13) return null;
                    const dist = lerp(1300, R + 230, go);
                    if (f < h) return <Notif key={k} i={k} x={CX + dir.x * dist} y={cy + dir.y * dist} w={430} rot={(k % 2 ? 8 : -8)} />;
                    const q = ramp(f, h, h + 18, EASE.out);
                    if (q >= 1) return null;
                    return Array.from({ length: 9 }, (_, j) => {
                      const b = a + (rnd(j + k * 9, 3) - 0.5) * 2.2;
                      const d = R + 230 + q * (120 + rnd(j, k) * 220);
                      const s = 18 + rnd(j, k + 4) * 26;
                      return <div key={`${k}-${j}`} style={{ position: 'absolute', left: CX + Math.cos(b) * d - s / 2, top: cy + Math.sin(b) * d - s / 2, width: s, height: s, borderRadius: 6, background: j % 3 ? '#fff' : APPS[k % APPS.length].col, opacity: 1 - q, transform: `rotate(${q * 300 * (j % 2 ? 1 : -1)}deg)` }} />;
                    });
                  })}
                  {/* tampon BLOCKED */}
                  {(() => { const p = ramp(f, W.blocked, W.blocked + 7, EASE.out); return f >= W.blocked ? <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, display: 'flex', justifyContent: 'center' }}><div style={{ padding: '18px 56px', borderRadius: 34, border: `10px solid ${C.mint}`, background: '#fff', color: C.mintD, fontFamily: fonts.display, fontWeight: 900, fontSize: 120, letterSpacing: '0.02em', transform: `scale(${lerp(2.2, 1, p)}) rotate(-6deg)`, opacity: clamp01(p * 2), boxShadow: '0 30px 50px -20px rgba(0,0,0,.35)' }}>BLOCKED</div></div> : null; })()}
                </>
              );
            })()}
            {f >= W.every && <Words f={f} y={270} size={84} out={346} color="#fff" items={[['Every', W.every], ['single', W.single], ['notification?', W.notif]]} />}
          </div>
        )}

        {/* ===== S5 : la semaine ===== */}
        {f >= 348 && f < 486 && (
          <div style={{ position: 'absolute', inset: 0, opacity: weekIn * (1 - weekOut), transform: `translateY(${(1 - weekIn) * 500}px) scale(${1 - weekOut * 0.15})`, transformOrigin: '540px 1000px' }}>
            <div style={{ position: 'absolute', left: 90, top: 600, width: 900, height: 840, borderRadius: 60, background: '#fff', boxShadow: SH }} />
            <div style={{ position: 'absolute', left: 150, top: 650, fontFamily: fonts.display, fontWeight: 700, fontSize: 36, letterSpacing: '0.04em', color: C.grey }}>THIS WEEK</div>
            <div style={{ position: 'absolute', left: 144, top: 690, fontFamily: fonts.display, fontWeight: 900, fontSize: 190, lineHeight: 1, letterSpacing: '-0.05em', color: C.ink, fontVariantNumeric: 'tabular-nums', transform: `scale(${1 + 0.12 * Math.sin(clamp01((f - W.h27 - 6) / 10) * Math.PI)})`, transformOrigin: 'left center' }}>{hours}<span style={{ fontSize: 110, color: C.violet }}>h</span></div>
            {(() => { const p = pop(f, 452, 10); return p > 0 ? <div style={{ position: 'absolute', right: 150, top: 760, padding: '14px 28px', borderRadius: 40, background: C.mintL, color: C.mintD, fontFamily: fonts.display, fontWeight: 800, fontSize: 40, transform: `scale(${p})` }}>▲ +18%</div> : null; })()}
            {DAYS.map((v, i) => {
              const n = Math.round(v * 2);
              const x = 150 + i * 114;
              return (
                <React.Fragment key={i}>
                  {Array.from({ length: n }, (_, j) => {
                    const at = 358 + i * 4 + j * 2;
                    const p = ramp(f, at, at + 9, EASE.back);
                    if (p <= 0) return null;
                    return <div key={j} style={{ position: 'absolute', left: x, top: 1330 - (j + 1) * 46, width: 86, height: 40, borderRadius: 12, background: i === 3 ? C.coral : C.violet, opacity: clamp01(p * 2), transform: `translateY(${(1 - Math.min(1, p)) * -60}px)` }} />;
                  })}
                  <div style={{ position: 'absolute', left: x, top: 1346, width: 86, textAlign: 'center', fontFamily: fonts.display, fontWeight: 700, fontSize: 30, color: C.grey }}>{'MTWTFSS'[i]}</div>
                </React.Fragment>
              );
            })}
            {/* confettis */}
            {f >= W.focus2 && Array.from({ length: 46 }, (_, i) => {
              const q = (f - W.focus2) / 30;
              if (q > 1.2) return null;
              const a = -Math.PI / 2 + (rnd(i, 11) - 0.5) * 2.6, v = 500 + rnd(i, 12) * 700;
              const x = 400 + Math.cos(a) * v * q, y = 780 + Math.sin(a) * v * q + 900 * q * q;
              const s = 14 + rnd(i, 13) * 16;
              return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s * (i % 2 ? 1 : 0.5), borderRadius: i % 3 ? 4 : s, background: [C.violet, C.coral, C.mint, '#F5B740'][i % 4], transform: `rotate(${q * 720 * (rnd(i, 14) - 0.5)}deg)`, opacity: 1 - ramp(q, 0.8, 1.2) }} />;
            })}
          </div>
        )}
        {f >= W.at && f < W.h27 && <Words f={f} y={330} size={92} out={W.h27} items={[['End', W.end], ['of', W.end + 3], ['the', W.end + 6], ['week', W.week, C.violet]]} />}
        {f >= W.h27 - 2 && f < 478 && <Words f={f} y={300} size={96} out={478} items={[['27', W.h27, C.coral], ['hours', W.hours, C.coral], ['of', W.real - 6], ['real', W.real], ['focus', W.focus2]]} />}

        {/* ===== S6 : retour au logo ===== */}
        {f >= 468 && (() => {
          const fade = 1 - ramp(f, 494, 502);
          return (
            <>
              {gather < 1 && Array.from({ length: 24 }, (_, i) => {
                const sx = 160 + rnd(i, 21) * 760, sy = 1000 + rnd(i, 22) * 320;
                const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
                const tx = 360 + Math.cos(a) * 135, ty = 820 + Math.sin(a) * 135;
                const g = clamp01(ramp(f, 470 + (i % 6), 488 + (i % 6), EASE.inOut));
                return <div key={i} style={{ position: 'absolute', left: lerp(sx, tx, g) - 22, top: lerp(sy, ty, g) - 22, width: 44, height: 44, borderRadius: 12, background: i % 5 === 0 ? C.coral : C.violet, transform: `rotate(${g * 360 + i * 15}deg)`, opacity: fade }} />;
              })}
              {ring2 > 0 && <div style={{ position: 'absolute', inset: 0, transformOrigin: '360px 820px', transform: `scale(${ring2})` }}>
                <Ring x={360} y={820} r={135} sw={70} arc={0.22 + 0.1 * Math.sin((f - 488) / 18)} spin={(f - 488) * 2} />
              </div>}
              {f >= 484 && <Kto x={560} y={820} size={250} p={(f - 484) / 20} />}
              {[0, 1, 2].map((k) => { const q = ramp(f, 490 + k * 6, 528 + k * 6); return q > 0 && q < 1 ? <div key={k} style={{ position: 'absolute', left: 360 - 900 * q, top: 820 - 900 * q, width: 1800 * q, height: 1800 * q, borderRadius: '50%', border: `14px solid ${[C.violet, C.coral, C.mint][k]}`, opacity: 0.35 * (1 - q) }} /> : null; })}
            </>
          );
        })()}
        {f >= W.slogan - 2 && (
          <div style={{ position: 'absolute', left: 50, right: 50, top: 1060, textAlign: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: 100, lineHeight: 1.12, letterSpacing: '-0.035em', color: C.ink }}>
            {([['Focus,', W.slogan], ['one', W.one], ['block', W.blk]] as [string, number][]).map(([w, at], i) => { const p = pop(f, at, 10); return <span key={i} style={{ display: 'inline-block', margin: '0 14px', opacity: clamp01(p * 2.5), transform: `translateY(${(1 - Math.min(1, p)) * 46}px) scale(${0.6 + 0.4 * p})`, color: w === 'block' ? '#fff' : undefined, background: w === 'block' ? C.violet : undefined, borderRadius: 26, padding: w === 'block' ? '0 26px 8px' : 0 }}>{w}</span>; })}
            <br />
            {([['at', W.atA], ['a', W.atA + 4], ['time.', W.time]] as [string, number][]).map(([w, at], i) => { const p = pop(f, at, 10); return <span key={i} style={{ display: 'inline-block', margin: '0 14px', opacity: clamp01(p * 2.5), transform: `translateY(${(1 - Math.min(1, p)) * 46}px) scale(${0.6 + 0.4 * p})` }}>{w}</span>; })}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const video = defineVideo({
  theme: { bg: C.bg, fg: C.ink, accent: C.violet, accent2: C.coral, muted: C.grey },
  scenes: (ctx) => [{
    id: 'okto-voice', from: 0, to: ctx.durationInFrames, render: () => <Ad />,
    cues: () => [
      ...PINGS.map((p, k) => cue.impact(p, `notification ${k + 1} slams onto the screen with a ping`)),
      ...Array.from({ length: 26 }, (_, i) => cue.pop(Math.round(W.too + 2 + i * 1.6), `small notification ${i + 1} pops`, { group: 'avalanche' })),
      cue.swell(100, 24, 'tension rises as notifications pile up'),
      cue.whoosh(124, 14, 'violet disc sweeps over the chaos'),
      cue.reveal(146, 'ring becomes the Okto logo'),
      cue.whoosh(146, 14, 'kto letters slide in'),
      cue.whoosh(176, 18, 'logo shrinks away as the planner rises'),
      ...ROWS.map((_, i) => cue.drop(180 + i * 5 + 8, `day block ${i + 1} lands`, { group: 'rows' })),
      cue.pop(W.tf, '25 min sticker pops'),
      cue.whoosh(W.block, 17, 'zoom into the focus block'),
      cue.reveal(268, 'shield appears around the timer'),
      ...Array.from({ length: 4 }, (_, k) => cue.tick(270 + k * 15, 'timer tick', { group: 'tick' })),
      ...HITS.map((h, k) => cue.impact(h, `notification ${k + 1} shatters on the shield`, { group: 'shatter' })),
      cue.impact(W.blocked, 'BLOCKED stamp slams'),
      cue.whoosh(348, 16, 'violet curtain flies up'),
      ...DAYS.map((_, i) => cue.pop(358 + i * 4, `week bar ${i + 1} stacks up`, { group: 'bars' })),
      cue.swell(376, 30, 'counter rolls up to 27 hours'),
      cue.impact(W.h27 + 6, 'counter lands on 27h'),
      cue.pop(W.focus2, 'confetti burst'),
      cue.pop(452, '+18% badge'),
      cue.whoosh(470, 18, 'blocks fly into a circle'),
      cue.impact(490, 'ring forms the logo'),
      cue.reveal(W.slogan, 'slogan appears'),
      cue.pop(W.blk, 'block word highlight'),
    ],
    shows: () => [
      show('"PING."', W.p1 + 2, W.too), show('"Too many notifications?"', W.notifs + 4, 132), show('Okto logo', 150, 180),
      show('"Your day, 25-min focus blocks"', W.blocks + 4, W.block + 2), show('day planner', 190, W.block),
      show('timer', 276, 335), show('"Every single notification?"', W.notif + 4, 344), show('"BLOCKED"', W.blocked + 6, 350),
      show('"End of the week"', W.week + 4, W.h27 - 4), show('week chart', 380, 470), show('"27 hours of real focus"', W.focus2 + 4, 476),
      show('final logo', 498, 600), show('slogan', W.time + 4, 600),
    ],
  }],
});
export default video.Component;
export const cues = video.cues;
export const shows = video.shows;
export const scenes = video.scenes;
