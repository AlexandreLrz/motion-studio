// Famille « soft-3d » : volumes doux façon pâte à modeler / peluche, rebonds et écrasements.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { EASE } from '../../kit';
import { acc, mix, rnd, shade, type Generator, type StyleSpec } from '../types';
import { clamp, ClayDefs, ClayFill, roundRect, SoftShadow, TAU } from './_a-utils';

const Stage: React.FC<{ s: StyleSpec; floor?: number; children: React.ReactNode }> = ({ s, floor = 560, children }) => {
  const id = s.id;
  return (
    <AbsoluteFill>
      <svg width={1280} height={720} viewBox="0 0 1280 720">
        <defs>
          <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={shade(s.bg, s.dark ? -0.25 : -0.06)} />
            <stop offset="1" stopColor={shade(s.bg, s.dark ? 0.08 : 0.12)} />
          </linearGradient>
          <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={shade(s.bg, s.dark ? 0.12 : 0.18)} />
            <stop offset="1" stopColor={shade(s.bg, s.dark ? -0.2 : -0.1)} />
          </linearGradient>
          <radialGradient id={`${id}-spot`} cx="0.5" cy="0.35" r="0.6">
            <stop offset="0" stopColor="#ffffff" stopOpacity={s.dark ? 0.16 : 0.3} />
            <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect width={1280} height={floor - 120} fill={`url(#${id}-wall)`} />
        <rect y={floor - 120} width={1280} height={840 - floor} fill={`url(#${id}-floor)`} />
        <rect width={1280} height={720} fill={`url(#${id}-spot)`} />
        {children}
      </svg>
    </AbsoluteFill>
  );
};

/** Rebond périodique : renvoie hauteur (0 = sol) et écrasement (sx, sy). */
const bounce = (ph: number, height: number) => {
  const p = ((ph % 1) + 1) % 1;
  const air = 0.82;
  if (p < air) {
    const q = p / air;
    const y = 4 * q * (1 - q) * height;
    const v = Math.abs(1 - 2 * q); // vitesse
    return { y, sx: 1 - v * 0.12, sy: 1 + v * 0.16 };
  }
  const q = (p - air) / (1 - air);
  const k = Math.sin(q * Math.PI);
  return { y: 0, sx: 1 + k * 0.3, sy: 1 - k * 0.28 };
};

const Ball: React.FC<{ id: string; color: string; x: number; ground: number; r: number; y: number; sx: number; sy: number; shadow?: string }> = ({ id, color, x, ground, r, y, sx, sy, shadow = '#000' }) => (
  <g>
    <defs><ClayDefs id={id} color={color} /></defs>
    <SoftShadow id={`${id}-s`} cx={x} cy={ground + 4} rx={r * 1.1 * (1 - clamp(y / 500) * 0.5) * sx} ry={r * 0.22} color={shadow} opacity={0.4 * (1 - clamp(y / 500) * 0.6)} />
    <g transform={`translate(${x} ${ground - y}) scale(${sx} ${sy})`}>
      <ClayFill id={id} ellipse={[0, -r, r, r]} />
    </g>
  </g>
);

export const Gen: Generator = ({ s, f }) => {
  const e = s.energy;
  const T = f / 150;
  const id = s.id;
  const shadowCol = shade(s.bg, -0.7);

  switch (s.variant % 6) {
    // ---------------------------------------------------------------- 0 : rangée de billes d'argile qui rebondissent en vague
    case 0: {
      const ground = 560;
      const cols = [acc(s, 0), acc(s, 3), acc(s, 2), acc(s, 0), acc(s, 3)];
      const rs = [80, 62, 96, 58, 76];
      const xs = [250, 440, 640, 840, 1030];
      return (
        <Stage s={s} floor={ground}>
          {xs.map((x, k) => {
            const b = bounce(T * 3 * e * 0.7 - k * 0.12, 130 + (k % 2) * 70);
            return <Ball key={k} id={`${id}-b${k}`} color={cols[k]} x={x} ground={ground} r={rs[k]} {...b} shadow={shadowCol} />;
          })}
        </Stage>
      );
    }
    // ---------------------------------------------------------------- 1 : tour de cubes en gelée qui tremblote
    case 1: {
      const ground = 630;
      const cols = [acc(s, 1), acc(s, 0), acc(s, 3), acc(s, 0)];
      const sizes = [170, 140, 112, 86];
      let y = ground;
      const blocks: React.ReactNode[] = [];
      const drive = Math.sin(T * TAU * 2 * e);
      sizes.forEach((sz, k) => {
        const lag = Math.sin(T * TAU * 2 * e - k * 0.7);
        const skew = lag * (4 + k * 4);
        const sq = 1 + Math.sin(T * TAU * 4 * e - k * 0.9) * 0.05;
        const h = sz * 0.82 * sq;
        const x = 640 + lag * k * 8;
        const bid = `${id}-j${k}`;
        blocks.push(
          <g key={k} transform={`translate(${x} ${y}) skewX(${skew})`}>
            <defs><ClayDefs id={bid} color={cols[k]} /></defs>
            <ellipse cx={0} cy={-2} rx={sz * 0.5} ry={10} fill="#000" opacity={0.18} />
            <ClayFill id={bid} d={roundRect(-sz / 2 * (2 - sq), -h, sz * (2 - sq), h, sz * 0.26)} />
          </g>,
        );
        y -= h - 6;
      });
      void drive;
      // petite bille qui saute sur le sommet
      const b = bounce(T * 4 * e * 0.5, 80);
      return (
        <Stage s={s} floor={ground}>
          <SoftShadow id={`${id}-sh`} cx={640} cy={ground + 6} rx={150} ry={22} color={shadowCol} opacity={0.4} />
          {blocks}
          <Ball id={`${id}-top`} color={acc(s, 2)} x={640 + Math.sin(T * TAU * 2 * e - 2.8) * 24} ground={y + 6} r={30} {...b} shadow={shadowCol} />
        </Stage>
      );
    }
    // ---------------------------------------------------------------- 2 : petit haricot qui saute de coussin en coussin
    case 2: {
      const ground = 600;
      const pads = [[330, 560], [640, 500], [950, 560]] as const;
      const seq = [0, 1, 2, 1];
      const ph = (T * 4 * e * 0.5) % 4;
      const k = Math.floor(ph), q = ph - k;
      const a = pads[seq[k]], b = pads[seq[(k + 1) % 4]];
      const air = 0.75;
      const qa = clamp(q / air);
      const land = q > air ? Math.sin(((q - air) / (1 - air)) * Math.PI) : 0;
      const x = a[0] + (b[0] - a[0]) * EASE.inOut(qa);
      const baseY = a[1] + (b[1] - a[1]) * qa;
      const hop = 4 * qa * (1 - qa) * 170;
      const stretch = q < air ? Math.abs(1 - 2 * qa) * 0.12 : 0;
      const sx = 1 - stretch + land * 0.22, sy = 1 + stretch * 1.3 - land * 0.2;
      const padSq = (i: number) => (seq[(k + 1) % 4] === i ? land * 12 : 0);
      const blink = (f % 70) > 64;
      const lean = (b[0] - a[0]) * 0.02 * (q < air ? Math.sin(qa * Math.PI) : 0);
      return (
        <Stage s={s} floor={ground}>
          <defs>
            <ClayDefs id={`${id}-pad`} color={acc(s, 3)} />
            <ClayDefs id={`${id}-bean`} color={acc(s, 0)} />
            <ClayDefs id={`${id}-cheek`} color={acc(s, 1)} />
          </defs>
          {/* bulles décoratives */}
          {[0, 1, 2, 3, 4].map((i) => {
            const bx = 150 + rnd(s, i) * 980, by = 120 + rnd(s, i + 7) * 200 + Math.sin(T * TAU + i) * 14;
            const r = 14 + rnd(s, i + 3) * 22;
            return <g key={i}><defs><ClayDefs id={`${id}-o${i}`} color={i % 2 ? acc(s, 1) : acc(s, 4)} /></defs><ClayFill id={`${id}-o${i}`} ellipse={[bx, by, r, r]} /></g>;
          })}
          {pads.map(([px, py], i) => (
            <g key={i}>
              <SoftShadow id={`${id}-ps${i}`} cx={px} cy={py + 28} rx={120} ry={16} color={shadowCol} opacity={0.35} />
              <ClayFill id={`${id}-pad`} d={roundRect(px - 105 - padSq(i) / 2, py - 30 + padSq(i), 210 + padSq(i), 56 - padSq(i), 28)} />
            </g>
          ))}
          <SoftShadow id={`${id}-bs`} cx={x} cy={baseY - 30} rx={50 * (1 - hop / 400)} ry={9} color={shadowCol} opacity={0.4 * (1 - hop / 300)} />
          <g transform={`translate(${x} ${baseY - 28 - hop}) rotate(${lean}) scale(${sx * 1.3} ${sy * 1.3})`}>
            <ClayFill id={`${id}-bean`} d={roundRect(-52, -150, 104, 150, 52)} />
            <g transform={`translate(${(b[0] - a[0]) > 0 ? 10 : -10} 0)`}>
              {blink ? (
                <>
                  <rect x={-24} y={-104} width={16} height={4} rx={2} fill={s.fg} />
                  <rect x={8} y={-104} width={16} height={4} rx={2} fill={s.fg} />
                </>
              ) : (
                <>
                  <ellipse cx={-16} cy={-102} rx={7} ry={10} fill={acc(s, 2)} />
                  <ellipse cx={16} cy={-102} rx={7} ry={10} fill={acc(s, 2)} />
                  <circle cx={-14} cy={-106} r={2.5} fill="#fff" />
                  <circle cx={18} cy={-106} r={2.5} fill="#fff" />
                </>
              )}
              <ellipse cx={-30} cy={-84} rx={9} ry={5} fill={acc(s, 1)} opacity={0.6} />
              <ellipse cx={30} cy={-84} rx={9} ry={5} fill={acc(s, 1)} opacity={0.6} />
              <path d="M -8 -84 Q 0 -76 8 -84" stroke={acc(s, 2)} strokeWidth={3} fill="none" strokeLinecap="round" />
            </g>
          </g>
        </Stage>
      );
    }
    // ---------------------------------------------------------------- 3 : gouttes molles qui tombent dans un bassin de gelée
    case 3: {
      const ground = 600;
      const cx = 640, py = 520;
      const period = 150 / 3;
      const drops: React.ReactNode[] = [];
      let impact = 0;
      for (let k = 0; k < 3; k++) {
        const t0 = ((f + k * period / 3) % period) / period; // 0..1
        const dx = cx + (k - 1) * 170;
        const fall = clamp(t0 / 0.55);
        const y = -80 + (py - 30 + 80) * EASE.in(fall);
        if (t0 < 0.55) {
          const stretch = 1 + fall * 0.35;
          drops.push(
            <g key={k} transform={`translate(${dx} ${y}) scale(${1.6 / Math.sqrt(stretch)} ${1.6 * stretch})`}>
              <ClayFill id={`${id}-d`} d="M0 -46 C 18 -20 34 -2 34 16 C 34 36 18 46 0 46 C -18 46 -34 36 -34 16 C -34 -2 -18 -20 0 -46 Z" />
            </g>,
          );
        } else {
          const r = clamp((t0 - 0.55) / 0.45);
          impact = Math.max(impact, Math.sin(r * Math.PI) * (1 - r));
          drops.push(<ellipse key={k} cx={dx} cy={py - 6} rx={40 + r * 220} ry={(40 + r * 220) * 0.22} fill="none" stroke={shade(acc(s, 2), 0.35)} strokeWidth={10 * (1 - r)} opacity={1 - r} />);
          // gouttelettes rejaillies
          [-1, 1].forEach((sgn) => {
            const jy = py - 30 - 4 * r * (1 - r) * 140;
            drops.push(<circle key={`${k}${sgn}`} cx={dx + sgn * r * 90} cy={jy} r={20 * (1 - r * 0.6)} fill={`url(#${id}-d-b)`} opacity={r < 0.95 ? 1 : 0} />);
          });
        }
      }
      const wob = impact * 0.12;
      return (
        <Stage s={s} floor={ground}>
          <defs>
            <ClayDefs id={`${id}-d`} color={acc(s, 2)} />
            <ClayDefs id={`${id}-pool`} color={acc(s, 0)} />
            <ClayDefs id={`${id}-rim`} color={acc(s, 3)} />
          </defs>
          <SoftShadow id={`${id}-sh`} cx={cx} cy={ground + 30} rx={420} ry={34} color={shadowCol} opacity={0.4} />
          <ClayFill id={`${id}-rim`} d={roundRect(cx - 400, py - 50, 800, 150, 75)} />
          <g transform={`translate(${cx} ${py}) scale(${1 + wob} ${1 - wob})`}>
            <ellipse cx={0} cy={0} rx={360} ry={64} fill={shade(acc(s, 0), -0.25)} />
            <ClayFill id={`${id}-pool`} ellipse={[0, 6, 350, 54]} />
          </g>
          {drops}
        </Stage>
      );
    }
    // ---------------------------------------------------------------- 4 : cairn de galets en équilibre
    case 4: {
      const ground = 590;
      const cols = [acc(s, 3), acc(s, 1), acc(s, 4), acc(s, 0), acc(s, 1)];
      const dims = [[170, 70], [140, 62], [118, 56], [92, 48]];
      const sway = Math.sin(T * TAU * e) * 4;
      let y = ground;
      const parts: React.ReactNode[] = [];
      dims.forEach(([w, h], k) => {
        const off = Math.sin(T * TAU * e - k * 0.6) * k * 6;
        parts.push(
          <g key={k} transform={`translate(${640 + off} ${y}) rotate(${sway * (k * 0.5) + (k % 2 ? -3 : 3)})`}>
            <defs><ClayDefs id={`${id}-p${k}`} color={cols[k]} /></defs>
            <ellipse cx={0} cy={-2} rx={w * 0.8} ry={8} fill="#000" opacity={0.2} />
            <ClayFill id={`${id}-p${k}`} ellipse={[0, -h / 2, w, h / 2]} />
          </g>,
        );
        y -= h - 6;
      });
      // galet qui tombe et rebondit au sommet
      const cyc = (T * 2 * e * 0.9) % 1;
      const fallP = clamp(cyc / 0.35);
      const land = clamp((cyc - 0.35) / 0.15);
      const topY = cyc < 0.35 ? -60 + (y + 60) * EASE.in(fallP) : y;
      const sq = cyc >= 0.35 ? Math.sin(land * Math.PI) * (1 - land * 0.3) * 0.3 : 0;
      const leave = clamp((cyc - 0.8) / 0.2);
      parts.push(
        <g key="top" opacity={1 - leave} transform={`translate(${640 + Math.sin(T * TAU * e - 2.4) * 18} ${topY - leave * 20}) scale(${1 + sq} ${1 - sq})`}>
          <defs><ClayDefs id={`${id}-pt`} color={cols[4]} /></defs>
          <ClayFill id={`${id}-pt`} ellipse={[0, -26, 52, 26]} />
        </g>,
      );
      return (
        <Stage s={s} floor={ground}>
          <SoftShadow id={`${id}-sh`} cx={640} cy={ground + 8} rx={240} ry={26} color={shadowCol} opacity={0.5} />
          {/* herbes douces */}
          {[[380, 1], [900, -1], [960, 1]].map(([x, d], i) => (
            <g key={i} transform={`translate(${x} ${ground}) rotate(${Math.sin(T * TAU * e + i) * 5 * d})`}>
              <path d={`M0 0 Q ${-14 * d} -60 ${-4 * d} -120 Q ${10 * d} -60 14 0 Z`} fill={acc(s, 4)} />
              <path d={`M10 0 Q ${30 * d} -50 ${36 * d} -90 Q ${12 * d} -40 24 0 Z`} fill={shade(acc(s, 4), -0.2)} />
            </g>
          ))}
          {parts}
        </Stage>
      );
    }
    // ---------------------------------------------------------------- 5 : forme gonflable qui se transforme (rond → fleur → coussin → étoile)
    default: {
      const ground = 610;
      const shapes = [
        (_a: number) => 1,
        (a: number) => 1 + 0.13 * Math.cos(6 * a),
        (a: number) => Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), -0.25) * 0.86,
        (a: number) => 0.92 + 0.2 * Math.cos(5 * a),
      ];
      const ph = (T * 4 * e * 0.85) % 4;
      const k = Math.floor(ph), q = ph - k;
      const m = EASE.inOut(clamp((q - 0.45) / 0.55));
      const puff = 1 + Math.sin(clamp((q - 0.45) / 0.55) * Math.PI) * 0.08;
      const rot = T * 90 * e;
      const R = 170 * puff;
      const pts = Array.from({ length: 96 }, (_, i) => {
        const a = (i / 96) * TAU;
        const r = R * (shapes[k](a) * (1 - m) + shapes[(k + 1) % 4](a) * m);
        const aa = a + (rot * Math.PI) / 180;
        return [Math.cos(aa) * r, Math.sin(aa) * r];
      });
      const d = `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
      const cy = 330 + Math.sin(T * TAU * 2) * 10;
      const color = mix(acc(s, (k % 2) * 1), acc(s, ((k + 1) % 2) * 1), m);
      return (
        <Stage s={s} floor={ground}>
          <defs><ClayDefs id={`${id}-m`} color={color} /></defs>
          <SoftShadow id={`${id}-sh`} cx={640} cy={ground + 10} rx={180} ry={24} color={shadowCol} opacity={0.4} />
          {[0, 1, 2].map((i) => {
            const a = T * TAU * e * 0.6 + (i * TAU) / 3;
            const x = 640 + Math.cos(a) * 330, y = cy + Math.sin(a) * 90;
            const r = 30 + i * 6;
            const behind = Math.sin(a) < 0;
            return behind ? <g key={i}><defs><ClayDefs id={`${id}-s${i}`} color={acc(s, 2 + i)} /></defs><ClayFill id={`${id}-s${i}`} ellipse={[x, y, r * 0.85, r * 0.85]} /></g> : null;
          })}
          <g transform={`translate(640 ${cy})`}>
            <ClayFill id={`${id}-m`} d={d} />
            <path d={d} fill="none" stroke={shade(color, 0.3)} strokeWidth={3} opacity={0.3} />
          </g>
          {[0, 1, 2].map((i) => {
            const a = T * TAU * e * 0.6 + (i * TAU) / 3;
            const x = 640 + Math.cos(a) * 330, y = cy + Math.sin(a) * 90;
            const r = 30 + i * 6;
            return Math.sin(a) >= 0 ? <g key={i}><defs><ClayDefs id={`${id}-f${i}`} color={acc(s, 2 + i)} /></defs><ClayFill id={`${id}-f${i}`} ellipse={[x, y, r * 1.1, r * 1.1]} /></g> : null;
          })}
        </Stage>
      );
    }
  }
};
