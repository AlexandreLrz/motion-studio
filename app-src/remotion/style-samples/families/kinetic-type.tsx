// Famille « kinetic-type » : typographie expressive animée (mots génériques uniquement).
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE, lerp, font } from '../../kit';
import type { Generator, StyleSpec } from '../types';
import { acc, mix, rnd, shade } from '../types';
import { byContrast, clamp01, ink, isDark, lum, sat } from './_b-utils';

const abs: React.CSSProperties = { position: 'absolute' };

// ---------- 0 : rangées en défilement + mot central lettre par lettre ----------
const Marquee: Generator = ({ s, f }) => {
  const ff = font('Anton');
  const e = s.energy;
  const I = ink(s);
  const [cA, cB] = byContrast(s);
  const rows = 6;
  const words = ['MOVE', 'FAST'];
  const swap = 76;
  const wi = f < swap ? 0 : 1;
  const local = wi === 0 ? f : f - swap;
  const word = words[wi];
  const badgeR = 82;
  return (
    <AbsoluteFill style={{ background: s.bg, overflow: 'hidden' }}>
      {/* rangées de fond */}
      <div style={{ ...abs, inset: -40, transform: 'rotate(-8deg)' }}>
        {Array.from({ length: rows }, (_, r) => {
          const dir = r % 2 ? 1 : -1;
          const inP = ramp(f, r * 2, 22 + r * 2, EASE.out);
          const x = dir * (f * 3.2 * e) + dir * (1 - inP) * 900 - 600 - (r * 137) % 300;
          const filled = r % 3 === 1;
          return (
            <div key={r} style={{ ...abs, top: r * 132 - 30, left: 0, whiteSpace: 'nowrap', fontFamily: ff, fontSize: 150, lineHeight: 1, letterSpacing: 4, transform: `translateX(${x}px)`, color: filled ? mix(s.bg, cB, 0.55) : 'transparent', WebkitTextStroke: filled ? undefined : `2px ${mix(s.bg, cA, 0.75)}`, opacity: inP }}>
              {Array.from({ length: 10 }, () => 'MOVE  ✦  FAST  ✦  ').join('')}
            </div>
          );
        })}
      </div>
      {/* bandeau central */}
      <div style={{ ...abs, left: 0, right: 0, top: 220, height: 280, background: cB, transform: `scaleY(${ramp(f, 6, 22, EASE.out)}) skewY(-2deg)`, boxShadow: `0 30px 60px ${mix(s.bg, '#000000', 0.35)}55` }} />
      <div style={{ ...abs, left: 0, right: 0, top: 220, height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'skewY(-2deg)' }}>
        {word.split('').map((ch, i) => {
          const a = 14 + i * 4;
          const pin = ramp(local, wi === 0 ? a : i * 3, (wi === 0 ? a : i * 3) + 14, EASE.back);
          const out = wi === 0 ? ramp(f, swap - 12 + i * 2, swap - 2 + i * 2, EASE.in) : 0;
          const bob = Math.sin((f * 0.22 * e) - i * 0.9) * 10;
          const sy = lerp(0, 1, pin) * (1 + Math.sin(f * 0.3 * e - i) * 0.05);
          return (
            <span key={wi + '-' + i} style={{ display: 'inline-block', fontFamily: ff, fontSize: 250, lineHeight: 1, color: cA, margin: '0 6px', transformOrigin: '50% 100%', transform: `translateY(${bob + out * 260}px) scaleY(${sy}) rotate(${out * (i % 2 ? 25 : -25)}deg)`, textShadow: `8px 8px 0 ${shade(cB, -0.35)}` }}>{ch}</span>
          );
        })}
      </div>
      {/* badge tournant */}
      <svg width={260} height={260} viewBox="-130 -130 260 260" style={{ ...abs, right: 60, top: 420, transform: `rotate(${f * 1.6 * e}deg) scale(${ramp(f, 24, 40, EASE.back)})` }}>
        <circle r={110} fill={cA} />
        <circle r={60} fill="none" stroke={I} strokeWidth={3} />
        <path id="kt-badge" d={`M 0 ${-badgeR} a ${badgeR} ${badgeR} 0 1 1 -0.1 0`} fill="none" />
        <text fontFamily={font('Space Grotesk')} fontWeight={700} fontSize={22} letterSpacing={5} fill={I}>
          <textPath href="#kt-badge">KEEP MOVING • KEEP MOVING • </textPath>
        </text>
        <path d="M -22 0 L 22 0 M 8 -14 L 22 0 L 8 14" stroke={I} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" transform={`rotate(${-f * 1.6 * e})`} />
      </svg>
      <div style={{ ...abs, left: 70, top: 70, fontFamily: font('Space Grotesk'), fontWeight: 700, fontSize: 22, letterSpacing: 6, color: I, opacity: ramp(f, 20, 34) }}>N°{wi + 1} / 02</div>
    </AbsoluteFill>
  );
};

// ---------- 1 : mots successifs révélés par masque, lettre par lettre ----------
const MaskWords: Generator = ({ s, f }) => {
  const ff = font('Unbounded');
  const e = s.energy;
  const I = ink(s);
  const A = byContrast(s)[0];
  const words = ['CREATE', 'SHAPE', 'IDEAS'];
  const dur = 50;
  const wi = Math.min(2, Math.floor(f / dur));
  const t = f - wi * dur;
  const word = words[wi];
  const hi = [1, 2, 0][wi];
  const lineP = ramp(f, 0, 30, EASE.inOut);
  return (
    <AbsoluteFill style={{ background: s.bg, overflow: 'hidden' }}>
      {/* trame fine */}
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} style={{ ...abs, left: 90, top: 150 + i * 105, height: 1, width: 1100 * ramp(f, i * 4, 30 + i * 4, EASE.inOut), background: mix(s.bg, I, 0.16) }} />
      ))}
      <div style={{ ...abs, left: 90, top: 70, display: 'flex', gap: 22, alignItems: 'center', fontFamily: font('Space Grotesk'), fontSize: 20, letterSpacing: 4, color: mix(s.bg, I, 0.7), opacity: lineP }}>
        <span style={{ color: A, fontWeight: 700 }}>0{wi + 1}</span>
        <span style={{ width: 60, height: 2, background: mix(s.bg, I, 0.4) }} />
        <span>03</span>
      </div>
      {/* bloc d'accent derrière la lettre forte */}
      <div style={{ ...abs, left: 90, top: 250, display: 'flex' }}>
        {word.split('').map((ch, i) => {
          const a = i * 3;
          const p = ramp(t, a, a + 16, EASE.out);
          const o = wi < 2 ? ramp(t, dur - 12 + i * 1.2, dur - 2 + i * 1.2, EASE.in) : ramp(f, 140, 149, EASE.in) * 0;
          const y = (1 - p) * 210 - o * 210;
          const isHi = i === hi;
          const bump = isHi ? Math.sin(clamp01((t - 18) / 20) * Math.PI) * 0.12 : 0;
          return (
            <div key={wi + '-' + i} style={{ position: 'relative', overflow: 'hidden', height: 210, padding: '0 4px' }}>
              {isHi ? <div style={{ ...abs, left: 0, right: 0, bottom: 18, top: 18, background: A, transformOrigin: '0 100%', transform: `scaleY(${ramp(t, 14, 26, EASE.out) * (1 - o)})` }} /> : null}
              <div style={{ position: 'relative', fontFamily: ff, fontWeight: 800, fontSize: 168, lineHeight: '210px', color: isHi ? s.bg : I, transform: `translateY(${y}px) scale(${1 + bump})` }}>{ch}</div>
            </div>
          );
        })}
      </div>
      {/* sous-titre qui défile */}
      <div style={{ ...abs, left: 96, top: 500, overflow: 'hidden', height: 44 }}>
        <div style={{ fontFamily: font('Space Grotesk'), fontSize: 30, color: mix(s.bg, I, 0.75), transform: `translateY(${-wi * 44 + (1 - ramp(t, 8, 22)) * 0}px)`, transition: 'none' }}>
          {['make it new', 'give it form', 'let it grow'].map((w, i) => <div key={i} style={{ height: 44, opacity: i === wi ? ramp(t, 10, 24) : 0 }}>{w} <span style={{ color: A }}>→</span></div>)}
        </div>
      </div>
      {/* points qui tournent */}
      <svg width={180} height={180} viewBox="-90 -90 180 180" style={{ ...abs, right: 90, top: 70, opacity: lineP }}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 + f * 0.03 * e;
          const on = (Math.floor(f / 4) % 12) === i;
          return <circle key={i} cx={Math.cos(a) * 62} cy={Math.sin(a) * 62} r={on ? 9 : 4} fill={on ? A : mix(s.bg, I, 0.4)} />;
        })}
      </svg>
      {/* barre de progression */}
      <div style={{ ...abs, left: 90, right: 90, bottom: 70, height: 4, background: mix(s.bg, I, 0.12) }}>
        <div style={{ width: `${(f / 149) * 100}%`, height: '100%', background: A }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- 2 : mot découpé en tranches qui ondulent (slit-scan) ----------
const Slices: Generator = ({ s, f }) => {
  const ff = font('Archivo Black');
  const e = s.energy;
  const I = isDark(s.bg) ? '#f5f5f7' : '#1d1d1f';
  const [A, B] = [s.accents[0], acc(s, 1)];
  const n = 9;
  const top = 190, h = 330;
  const amp = 70 * Math.sin(clamp01((f - 18) / 120) * Math.PI);
  return (
    <AbsoluteFill style={{ background: s.bg, overflow: 'hidden' }}>
      {/* lignes de vitesse */}
      {Array.from({ length: 14 }, (_, i) => {
        const y = 60 + rnd(s, i) * 600;
        const x = ((rnd(s, i + 40) * 1600 - f * (8 + rnd(s, i + 9) * 10) * e) % 1600 + 1600) % 1600 - 200;
        return <div key={i} style={{ ...abs, left: x, top: y, width: 80 + rnd(s, i + 3) * 200, height: 3, borderRadius: 2, background: i % 3 ? mix(s.bg, B, 0.6) : mix(s.bg, A, 0.4) }} />;
      })}
      {Array.from({ length: n }, (_, i) => {
        const sh = h / n;
        const inP = ramp(f, i * 1.5, 18 + i * 1.5, EASE.out);
        const dx = Math.sin(f * 0.11 * e - i * 0.75) * amp + (i % 2 ? 1 : -1) * (1 - inP) * 1400;
        const clip = `inset(${i * sh}px 0 ${h - (i + 1) * sh}px 0)`;
        return (
          <React.Fragment key={i}>
            <div style={{ ...abs, left: 0, right: 0, top, height: h, display: 'flex', justifyContent: 'center', clipPath: clip, transform: `translateX(${dx * 1.25 + 14}px) translateY(12px)` }}>
              <div style={{ fontFamily: ff, fontSize: 330, lineHeight: `${h}px`, color: B, letterSpacing: -6 }}>FLOW</div>
            </div>
            <div style={{ ...abs, left: 0, right: 0, top, height: h, display: 'flex', justifyContent: 'center', clipPath: clip, transform: `translateX(${dx}px)` }}>
              <div style={{ fontFamily: ff, fontSize: 330, lineHeight: `${h}px`, color: A, letterSpacing: -6 }}>FLOW</div>
            </div>
          </React.Fragment>
        );
      })}
      {/* onde dessinée */}
      <svg width={1280} height={120} style={{ ...abs, left: 0, top: 560 }}>
        <path d={Array.from({ length: 65 }, (_, i) => `${i ? 'L' : 'M'} ${i * 20} ${60 + Math.sin(i * 0.45 - f * 0.2 * e) * 22 * ramp(f, 20, 50)}`).join(' ')} fill="none" stroke={mix(s.bg, I, 0.5)} strokeWidth={3} />
      </svg>
      <div style={{ ...abs, left: 70, top: 64, fontFamily: font('Space Grotesk'), fontWeight: 700, fontSize: 22, letterSpacing: 6, color: I, opacity: ramp(f, 10, 24) }}>
        GO WITH THE <span style={{ color: A }}>FLOW</span>
      </div>
      <div style={{ ...abs, right: 70, top: 64, fontFamily: font('Space Grotesk'), fontSize: 22, letterSpacing: 4, color: mix(s.bg, I, 0.6), opacity: ramp(f, 14, 28) }}>
        {String(Math.round(amp)).padStart(3, '0')} HZ
      </div>
    </AbsoluteFill>
  );
};

// ---------- 3 : éditorial serif, vague sur la ligne de base + battement ----------
const Editorial: Generator = ({ s, f }) => {
  const serif = font('Playfair Display');
  const sans = font('Inter');
  const e = s.energy;
  const I = ink(s);
  const R = s.accents[1] ?? s.accents[0];
  const soft = s.accents[0];
  const beat = 18 / e;
  const bt = (f % beat) / beat;
  const pulse = 1 + 0.06 * Math.exp(-bt * 6);
  const word = 'rhythm';
  const sub = ['slow', 'steady', 'strong'];
  const k = Math.floor(f / 40) % 3;
  return (
    <AbsoluteFill style={{ background: s.bg, overflow: 'hidden' }}>
      <svg width={1280} height={720} style={{ ...abs, inset: 0 }}>
        <circle cx={850} cy={330} r={230 * ramp(f, 0, 26, EASE.back) * pulse} fill={soft} />
        {Array.from({ length: 4 }, (_, i) => (
          <circle key={i} cx={850} cy={330} r={230 + ((f * 2 * e + i * 40) % 160)} fill="none" stroke={R} strokeWidth={2} opacity={(1 - ((f * 2 * e + i * 40) % 160) / 160) * 0.5 * ramp(f, 20, 40)} />
        ))}
        <line x1={90} y1={560} x2={90 + 1100 * ramp(f, 6, 40, EASE.inOut)} y2={560} stroke={I} strokeWidth={1.5} />
      </svg>
      <div style={{ ...abs, left: 90, top: 90, fontFamily: sans, fontWeight: 600, fontSize: 18, letterSpacing: 5, color: I, opacity: ramp(f, 8, 22) }}>
        ISSUE 03 <span style={{ color: R }}>—</span> FEEL THE BEAT
      </div>
      <div style={{ ...abs, left: 70, top: 150, display: 'flex', alignItems: 'flex-end' }}>
        {word.split('').map((ch, i) => {
          const p = ramp(f, 4 + i * 4, 26 + i * 4, EASE.out);
          const wave = Math.sin(f * 0.14 * e - i * 0.8);
          return (
            <span key={i} style={{ display: 'inline-block', fontFamily: serif, fontStyle: 'italic', fontWeight: 700, fontSize: 250, lineHeight: 1, color: i === 3 ? R : I, opacity: p, transformOrigin: '50% 90%', transform: `translateY(${(1 - p) * 120 + wave * 22}px) rotate(${wave * 4}deg) scale(${1 + Math.max(0, wave) * 0.06})` }}>{ch}</span>
          );
        })}
      </div>
      <div style={{ ...abs, left: 90, top: 590, display: 'flex', gap: 46, fontFamily: sans, fontSize: 34, fontWeight: 500 }}>
        {sub.map((w, i) => {
          const on = i === k;
          return (
            <div key={w} style={{ position: 'relative', color: on ? I : mix(s.bg, I, 0.35), opacity: ramp(f, 24 + i * 5, 40 + i * 5) }}>
              {w}
              <div style={{ ...abs, left: 0, bottom: -10, height: 4, width: '100%', background: R, transformOrigin: '0 50%', transform: `scaleX(${on ? ramp(f % 40, 0, 14, EASE.out) : 0})` }} />
            </div>
          );
        })}
      </div>
      <div style={{ ...abs, right: 90, top: 588, fontFamily: serif, fontStyle: 'italic', fontSize: 40, color: R }}>
        {String(Math.floor(f / beat) % 4 + 1)}<span style={{ color: mix(s.bg, I, 0.4), fontSize: 26 }}> / 4</span>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 4 : tuiles qui basculent (split-flap) ----------
const GLYPHS = 'ABCDEFGHJKLMNOPRSTUVWXYZ0123456789';
const Flaps: Generator = ({ s, f }) => {
  const ff = font('Space Grotesk');
  const e = s.energy;
  const I = ink(s);
  const A = s.accents[0];
  const sets = [['THINK', 'MAKE', 'MOVE'], ['DREAM', 'BUILD', 'SHIP']];
  const tile = 104, gap = 12;
  const flipAt = [6, 80];
  return (
    <AbsoluteFill style={{ background: s.bg, overflow: 'hidden', perspective: 1400 }}>
      {/* grille fantôme */}
      {Array.from({ length: 12 * 7 }, (_, i) => {
        const c = i % 12, r = Math.floor(i / 12);
        const tw = 0.5 + 0.5 * Math.sin(f * 0.08 * e + c * 0.6 + r * 0.9);
        return <div key={i} style={{ ...abs, left: 16 + c * 106, top: 6 + r * 106, width: 94, height: 94, borderRadius: 10, border: `1px solid ${mix(s.bg, I, 0.06 + 0.05 * tw)}` }} />;
      })}
      <div style={{ ...abs, inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap }}>
        {[0, 1, 2].map((r) => (
          <div key={r} style={{ display: 'flex', gap }}>
            {Array.from({ length: 5 }, (_, c) => {
              let ch = ' ';
              let rot = 0;
              let lit = false;
              for (let k = 0; k < 2; k++) {
                const st = flipAt[k] + (r + c) * 3 / e;
                const w = sets[k][r];
                const target = c < w.length ? w[c] : ' ';
                if (f >= st) {
                  const p = clamp01((f - st) / 16);
                  const steps = 5;
                  const step = Math.floor(p * steps);
                  ch = p >= 1 ? target : GLYPHS[Math.floor(rnd(s, r * 31 + c * 7 + step + k * 97) * GLYPHS.length)];
                  rot = p >= 1 ? 0 : ((p * steps) % 1) * 180;
                  lit = p >= 1 && ((r === 1 && k === 0) || (r === 2 && k === 1));
                } else if (k === 0) { ch = ' '; }
              }
              const empty = ch === ' ';
              const bg = lit ? A : mix(s.bg, I, 0.1);
              return (
                <div key={c} style={{ position: 'relative', width: tile, height: tile * 1.25, borderRadius: 12, background: empty ? mix(s.bg, I, 0.04) : bg, boxShadow: empty ? undefined : `0 10px 24px ${mix(s.bg, '#000000', 0.6)}`, transform: `rotateX(${rot > 90 ? rot - 180 : rot}deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ff, fontWeight: 700, fontSize: 96, color: lit ? s.bg : I }}>
                  {ch}
                  <div style={{ ...abs, left: 0, right: 0, top: '50%', height: 2, background: mix(s.bg, '#000000', 0.5), opacity: 0.6 }} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div style={{ ...abs, left: 70, bottom: 50, fontFamily: ff, fontSize: 20, letterSpacing: 5, color: mix(s.bg, I, 0.55) }}>
        {f < 80 ? 'BOARD A' : 'BOARD B'} · {String(Math.floor(f / 3) % 100).padStart(2, '0')}
      </div>
      <div style={{ ...abs, right: 70, bottom: 54, width: 160, height: 4, background: mix(s.bg, I, 0.12) }}>
        <div style={{ width: `${((f % 74) / 74) * 100}%`, height: '100%', background: A }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- 5 : zoom à travers les mots ----------
const ZoomThrough: Generator = ({ s, f }) => {
  const ff = font('Bebas Neue');
  const e = s.energy;
  const words = ['BIG', 'BOLD', 'LOUD', 'NOW'];
  const seg = 150 / words.length;
  const wi = Math.min(words.length - 1, Math.floor(f / seg));
  const t = (f - wi * seg) / seg;
  const red = [...s.accents].filter((c) => lum(c) > 0.06).sort((a, b) => sat(b) - sat(a))[0] ?? acc(s, 1);
  const deep = s.accents[0];
  const W1 = '#f5f5f7';
  const bgs = [s.bg, deep, s.bg, red];
  const cols = [W1, W1, red, s.bg];
  const sc = t < 0.25 ? lerp(0.3, 1, EASE.back(t / 0.25)) : t < 0.8 ? 1 + (t - 0.25) * 0.25 : lerp(1.14, 9, EASE.in((t - 0.8) / 0.2));
  const fade = t > 0.9 ? 1 - (t - 0.9) / 0.1 : 1;
  const wipe = ramp(t, 0, 0.18, EASE.inOut);
  const prevBg = bgs[(wi + 3) % 4];
  const shake = (rnd(s, Math.floor(f / 2)) - 0.5) * 8 * e * (t < 0.3 ? 1 : 0.2);
  return (
    <AbsoluteFill style={{ background: prevBg, overflow: 'hidden' }}>
      <div style={{ ...abs, inset: 0, background: bgs[wi], clipPath: `circle(${wipe * 120}% at 50% 50%)` }} />
      {/* contours en écho */}
      {[3, 2, 1].map((k) => (
        <div key={k} style={{ ...abs, inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ff, fontSize: 380, color: 'transparent', WebkitTextStroke: `2px ${cols[wi]}`, opacity: 0.18 * (4 - k) * fade, transform: `scale(${sc * (1 + k * 0.22 * (1 + Math.sin(f * 0.2) * 0.1))})` }}>{words[wi]}</div>
      ))}
      <div style={{ ...abs, inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ff, fontSize: 380, color: cols[wi], opacity: fade, transform: `translate(${shake}px, ${shake * 0.6}px) scale(${sc})`, letterSpacing: 6 }}>{words[wi]}</div>
      {/* repères */}
      {[[50, 50, 1, 1], [1230, 50, -1, 1], [50, 670, 1, -1], [1230, 670, -1, -1]].map(([x, y, dx, dy], i) => (
        <div key={i} style={{ ...abs, left: x - (dx < 0 ? 40 : 0), top: y - (dy < 0 ? 40 : 0), width: 40, height: 40, borderLeft: dx > 0 ? `3px solid ${cols[wi]}` : undefined, borderRight: dx < 0 ? `3px solid ${cols[wi]}` : undefined, borderTop: dy > 0 ? `3px solid ${cols[wi]}` : undefined, borderBottom: dy < 0 ? `3px solid ${cols[wi]}` : undefined, opacity: 0.8 }} />
      ))}
      <div style={{ ...abs, left: 70, bottom: 64, fontFamily: font('Oswald'), fontSize: 26, letterSpacing: 6, color: cols[wi] }}>0{wi + 1} — 04</div>
      <div style={{ ...abs, right: 70, bottom: 64, display: 'flex', gap: 8 }}>
        {words.map((_, i) => <div key={i} style={{ width: i === wi ? 46 : 14, height: 8, borderRadius: 4, background: cols[wi], opacity: i === wi ? 1 : 0.35 }} />)}
      </div>
    </AbsoluteFill>
  );
};

const VARIANTS = [Marquee, MaskWords, Slices, Editorial, Flaps, ZoomThrough];
export const Gen: Generator = ({ s, f }) => {
  const V = VARIANTS[((s.variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  return <V s={s} f={f} />;
};
export type { StyleSpec };
