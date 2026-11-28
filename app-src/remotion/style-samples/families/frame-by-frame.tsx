// Famille « frame-by-frame » : dessin à la main, traits qui « bouillonnent » redessinés toutes les 2–3 images.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE } from '../../kit';
import type { Generator, StyleSpec } from '../types';
import { mix, rnd } from '../types';
import { ellipsePts, h3, ink, linePts, onTwos, Sketch, type P } from './_b-utils';

const abs: React.CSSProperties = { position: 'absolute' };
/** Transforme des points locaux (rotation degrés, échelle, translation). */
const tf = (pts: P[], x: number, y: number, rot = 0, sx = 1, sy = sx): P[] => {
  const c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180);
  return pts.map(([px, py]) => [x + px * sx * c - py * sy * s, y + px * sx * s + py * sy * c]);
};
const LEAF: P[] = [[0, 0], [20, -14], [48, -18], [80, -8], [100, 0], [80, 10], [48, 18], [20, 14]];
const cloudPts = (cx: number, cy: number, w: number): P[] => Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2;
  const bump = 1 + 0.16 * Math.abs(Math.sin(a * 3.5));
  const flat = Math.sin(a) > 0.2 ? 0.55 : 1;
  return [cx + Math.cos(a) * w * bump, cy + Math.sin(a) * w * 0.45 * bump * flat];
});

// ---------- 0 : une plante qui pousse, soleil, nuages ----------
const Plant: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const [sky, blue, purple, sage] = [s.accents[0], s.accents[1] ?? s.accents[0], s.accents[2] ?? s.accents[0], s.accents[3] ?? s.accents[0]];
  const pale = mix(s.bg, '#ffffff', 0.55);
  const g = ramp(f, 8, 80, EASE.soft);
  const sway = Math.sin(onTwos(f) * 0.12 * e) * 14 * g;
  const stemFull: P[] = Array.from({ length: 12 }, (_, i) => { const t = i / 11; return [640 + Math.sin(t * 2.4) * 34 * t + sway * t * t, 470 - t * 300] as P; });
  const shown = Math.max(2, Math.ceil(g * 12));
  const stem = stemFull.slice(0, shown);
  const tip = stem[stem.length - 1];
  const bloom = ramp(f, 82, 104, EASE.back);
  const sunRot = onTwos(f, 3) * 2.5 * e;
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        {/* soleil */}
        <Sketch pts={ellipsePts(200, 160, 62, 62, 14)} closed f={f} seed={1} color={I} fill={pale} w={4} />
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2 + (sunRot * Math.PI) / 180;
          const r0 = 82, r1 = 112 + (i % 2) * 16;
          return <Sketch key={i} pts={linePts([200 + Math.cos(a) * r0, 160 + Math.sin(a) * r0], [200 + Math.cos(a) * r1, 160 + Math.sin(a) * r1], 3)} f={f} seed={10 + i} color={I} w={4} amp={2} />;
        })}
        <Sketch pts={[[180, 150], [182, 152]]} f={f} seed={4} color={I} w={7} amp={1} />
        <Sketch pts={[[220, 150], [222, 152]]} f={f} seed={5} color={I} w={7} amp={1} />
        <Sketch pts={[[182, 176], [200, 186], [218, 176]]} f={f} seed={6} color={I} w={4} amp={1.5} />
        {/* nuages */}
        {[0, 1].map((k) => {
          const x = ((900 + k * 520 - f * (1.2 + k * 0.6) * e) % 1600 + 1600) % 1600 - 160;
          return <Sketch key={k} pts={cloudPts(x, 140 + k * 70, 80 - k * 18)} closed f={f} seed={30 + k * 5} color={I} fill={mix(s.bg, '#ffffff', 0.75)} w={4} amp={2.5} />;
        })}
        {/* sol */}
        <Sketch pts={linePts([60, 600], [1220, 600], 14)} f={f} seed={40} color={I} w={5} amp={2.5} />
        {Array.from({ length: 9 }, (_, i) => <Sketch key={i} pts={linePts([120 + i * 130, 630 + (i % 2) * 20], [160 + i * 130, 630 + (i % 2) * 20], 3)} f={f} seed={50 + i} color={mix(s.bg, I, 0.5)} w={3} amp={1.5} />)}
        {/* tige et feuilles */}
        <Sketch pts={stem} f={f} seed={60} color={I} w={6} amp={1.4} passes={1} />
        <Sketch pts={stem.map(([x, y]) => [x + 3, y])} f={f} seed={61} color={mix(s.bg, sage, 0.2)} w={3} amp={1.2} passes={1} />
        {[0.28, 0.42, 0.56, 0.7, 0.84].map((t, k) => {
          const idx = Math.round(t * 11);
          if (idx >= shown) return null;
          const p = ramp(f, 8 + t * 72, 22 + t * 72, EASE.back);
          const [x, y] = stemFull[idx];
          const side = k % 2 ? 1 : -1;
          const rot = side > 0 ? -28 + Math.sin(onTwos(f) * 0.15 + k) * 6 : 208 + Math.sin(onTwos(f) * 0.15 + k) * 6;
          const sc = p * (1 - t * 0.35);
          const leaf = tf(LEAF, x + (sway * t * t), y, rot, sc);
          return (
            <g key={k}>
              <Sketch pts={leaf} closed f={f} seed={70 + k * 3} color={I} fill={k % 2 ? sage : mix(sage, blue, 0.35)} w={4} amp={1.6} />
              <Sketch pts={tf([[6, 0], [50, 0], [86, 0]], x + sway * t * t, y, rot, sc)} f={f} seed={90 + k} color={I} w={2.5} amp={1} passes={1} />
            </g>
          );
        })}
        {/* fleur */}
        {bloom > 0.01 ? (
          <g>
            {Array.from({ length: 7 }, (_, i) => {
              const a = (i / 7) * 360 + onTwos(f, 3) * 0.8;
              return <Sketch key={i} pts={tf(ellipsePts(34, 0, 32, 17, 10), tip[0], tip[1], a, bloom)} closed f={f} seed={100 + i} color={I} fill={i % 2 ? sky : mix(sky, '#ffffff', 0.4)} w={3.5} amp={1.5} />;
            })}
            <Sketch pts={ellipsePts(tip[0], tip[1], 20 * bloom, 20 * bloom, 10)} closed f={f} seed={120} color={I} fill={purple} w={4} amp={1.5} />
            {Array.from({ length: 5 }, (_, i) => {
              const a = (i / 5) * Math.PI * 2 + 0.5;
              const tw = (onTwos(f, 3) + i) % 4 < 2 ? 1 : 0.6;
              const cx = tip[0] + Math.cos(a) * 130, cy = tip[1] + Math.sin(a) * 110;
              const r = 12 * tw * ramp(f, 100 + i * 4, 110 + i * 4);
              return <g key={i}><Sketch pts={linePts([cx - r, cy], [cx + r, cy], 2)} f={f} seed={130 + i} color={I} w={3} amp={1} passes={1} /><Sketch pts={linePts([cx, cy - r], [cx, cy + r], 2)} f={f} seed={140 + i} color={I} w={3} amp={1} passes={1} /></g>;
            })}
          </g>
        ) : null}
        {/* pot */}
        <Sketch pts={[[560, 600], [720, 600], [742, 470], [538, 470]]} closed f={f} seed={150} color={I} fill={blue} w={5} amp={1.8} />
        <Sketch pts={[[524, 470], [756, 470], [756, 442], [524, 442]]} closed f={f} seed={155} color={I} fill={mix(blue, '#ffffff', 0.25)} w={5} amp={1.8} />
        {Array.from({ length: 6 }, (_, i) => <Sketch key={i} pts={linePts([572 + i * 26, 590], [600 + i * 26, 540], 3)} f={f} seed={160 + i} color={mix(blue, I, 0.45)} w={3} amp={1.6} passes={1} />)}
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 1 : avion en papier qui fait un huit, nuages griffonnés, oiseaux ----------
const PLANE: P[] = [[64, 0], [-44, -34], [-22, 0], [-44, 30]];
const Plane: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const [light, mid, dark] = [s.accents[0], s.accents[1] ?? s.accents[0], s.accents[2] ?? I];
  const pos = (ff: number): P => { const t = (ff / 150) * Math.PI * 2; return [640 + 440 * Math.sin(t), 340 + 150 * Math.sin(2 * t)]; };
  const fr = onTwos(f, 2) * 2;
  const [px, py] = pos(fr);
  const [nx, ny] = pos(fr + 1);
  const head = (Math.atan2(ny - py, nx - px) * 180) / Math.PI;
  const bank = 1 - 0.25 * Math.abs(Math.cos(((fr / 150) * Math.PI * 2)));
  const trail: P[] = Array.from({ length: 16 }, (_, i) => pos(fr - 4 - i * 2.4));
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        {/* cadre dessiné */}
        <Sketch pts={([[40, 40], [1240, 40], [1240, 680], [40, 680]] as P[]).flatMap((a, i, arr) => linePts(a, arr[(i + 1) % 4], 9).slice(0, 8))} closed f={f} seed={1} color={dark} w={4} amp={2.5} n={3} />
        {/* nuages griffonnés */}
        {[0, 1, 2].map((k) => {
          const x = ((300 + k * 480 - f * (0.8 + k * 0.5) * e) % 1500 + 1500) % 1500 - 110;
          const y = 150 + k * 190 + (k === 1 ? 40 : 0);
          return (
            <g key={k}>
              <Sketch pts={cloudPts(x, y, 90 - k * 14)} closed f={f} seed={10 + k * 7} color={mid} fill={mix(s.bg, '#ffffff', 0.6)} w={4} amp={3} n={3} />
              {[0, 1, 2].map((j) => <Sketch key={j} pts={linePts([x - 50 + j * 30, y + 8], [x - 30 + j * 30, y - 8], 3)} f={f} seed={20 + k * 5 + j} color={light} w={3} amp={2} passes={1} n={3} />)}
            </g>
          );
        })}
        {/* traits de vent */}
        {[0, 1, 2, 3].map((k) => {
          const t = ((f * 1.1 * e + k * 37) % 70) / 70;
          const y = 120 + k * 150;
          const x = 1300 - t * 1500;
          const pts: P[] = Array.from({ length: 7 }, (_, i) => [x + i * 28, y + Math.sin(i * 0.9) * 10]);
          pts.push([x + 190, y - 18], [x + 172, y - 30], [x + 160, y - 14]);
          return <Sketch key={k} pts={pts} f={f} seed={40 + k} color={mid} w={3} amp={1.8} passes={1} opacity={Math.sin(t * Math.PI)} />;
        })}
        {/* traînée */}
        <path d={trail.map(([x, y], i) => `${i ? 'L' : 'M'} ${(x + (h3(i, onTwos(f), 7) - 0.5) * 4).toFixed(1)} ${(y + (h3(i, onTwos(f), 9) - 0.5) * 4).toFixed(1)}`).join(' ')} fill="none" stroke={dark} strokeWidth={4} strokeDasharray="14 14" strokeLinecap="round" opacity={0.7} />
        {/* avion */}
        <g>
          <Sketch pts={tf(PLANE, px + 6, py + 16, head, 1.4, 1.4 * bank)} closed f={f} seed={60} color="none" fill={mix(s.bg, dark, 0.3)} w={0} amp={1} passes={0} />
          <Sketch pts={tf(PLANE, px, py, head, 1.4, 1.4 * bank)} closed f={f} seed={61} color={I} fill={mix(s.bg, '#ffffff', 0.85)} w={5} amp={1.6} />
          <Sketch pts={tf([[64, 0], [-22, 0]], px, py, head, 1.4, 1.4 * bank)} f={f} seed={62} color={I} w={3.5} amp={1.2} passes={1} />
          <Sketch pts={tf([[64, 0], [-30, 12], [-44, 30]], px, py, head, 1.4, 1.4 * bank)} closed f={f} seed={63} color={I} fill={light} w={3} amp={1.2} passes={1} />
        </g>
        {/* oiseaux */}
        {[0, 1, 2].map((k) => {
          const flap = onTwos(f + k * 2, 3) % 2 ? 1 : -0.4;
          const x = 900 + k * 60 + Math.sin(f * 0.04 + k) * 20, y = 110 + k * 26;
          return <Sketch key={k} pts={[[x - 22, y - 12 * flap], [x - 10, y - 4 * flap], [x, y + 2], [x + 10, y - 4 * flap], [x + 22, y - 12 * flap]]} f={f} seed={80 + k} color={I} w={3.5} amp={1} passes={1} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 2 : nuit, phare, mer et voilier ----------
const Night: Generator = ({ s, f }) => {
  const e = s.energy;
  const I = ink(s);
  const [blue, deep, sky, mid, pale] = [s.accents[0], s.accents[1] ?? s.accents[0], s.accents[2] ?? s.accents[0], s.accents[3] ?? s.accents[0], s.accents[4] ?? I];
  const beamA = -150 + 60 * Math.sin(f * 0.035 * e);
  const lamp: P = [1030, 300];
  const seaY = (i: number, x: number) => 470 + i * 50 + Math.sin(x * 0.012 - f * 0.06 * e * (i % 2 ? -1 : 1) + i) * (8 + i * 2);
  const boatX = 380 + Math.sin(f * 0.02) * 40;
  const boatY = seaY(0, boatX) - 6;
  const tilt = Math.cos(boatX * 0.012 - f * 0.06 * e) * 8;
  const shoot = ramp(f, 86, 110, EASE.in);
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      <svg width={1280} height={720} style={abs}>
        {/* étoiles */}
        {Array.from({ length: 26 }, (_, i) => {
          const x = 40 + rnd(s, i) * 1200, y = 30 + rnd(s, i + 50) * 340;
          const on = (onTwos(f, 3) + i * 5) % 9 < 6;
          const r = (4 + rnd(s, i + 9) * 6) * (on ? 1 : 0.5);
          return <g key={i}><Sketch pts={linePts([x - r, y], [x + r, y], 2)} f={f} seed={i * 3} color={pale} w={2.5} amp={0.8} passes={1} /><Sketch pts={linePts([x, y - r], [x, y + r], 2)} f={f} seed={i * 3 + 1} color={pale} w={2.5} amp={0.8} passes={1} /></g>;
        })}
        {/* étoile filante */}
        {shoot > 0 && shoot < 1 ? <Sketch pts={linePts([700 - shoot * 500, 60 + shoot * 140], [760 - shoot * 500 + 80 * (1 - shoot), 40 + shoot * 140 - 20 * (1 - shoot)], 4)} f={f} seed={300} color={I} w={3} amp={1} /> : null}
        {/* lune */}
        <Sketch pts={ellipsePts(230, 150, 70, 70, 14)} closed f={f} seed={200} color={I} fill={sky} w={4} amp={1.6} />
        <Sketch pts={ellipsePts(262, 128, 64, 64, 14)} closed f={f} seed={201} color={s.bg} fill={s.bg} w={2} amp={1.6} passes={1} />
        {/* faisceau */}
        <path d={`M ${lamp[0]} ${lamp[1]} L ${lamp[0] + Math.cos(((beamA - 7) * Math.PI) / 180) * 900} ${lamp[1] + Math.sin(((beamA - 7) * Math.PI) / 180) * 900} L ${lamp[0] + Math.cos(((beamA + 7) * Math.PI) / 180) * 900} ${lamp[1] + Math.sin(((beamA + 7) * Math.PI) / 180) * 900} Z`} fill={pale} opacity={0.16} />
        <Sketch pts={[lamp, [lamp[0] + Math.cos(((beamA - 7) * Math.PI) / 180) * 700, lamp[1] + Math.sin(((beamA - 7) * Math.PI) / 180) * 700]]} f={f} seed={210} color={pale} w={2} amp={2} passes={1} opacity={0.5} />
        <Sketch pts={[lamp, [lamp[0] + Math.cos(((beamA + 7) * Math.PI) / 180) * 700, lamp[1] + Math.sin(((beamA + 7) * Math.PI) / 180) * 700]]} f={f} seed={211} color={pale} w={2} amp={2} passes={1} opacity={0.5} />
        {/* rocher + phare */}
        <Sketch pts={[[900, 520], [940, 470], [1000, 450], [1080, 455], [1140, 480], [1180, 520]]} f={f} seed={220} color={I} fill={deep} w={4} amp={2} />
        <Sketch pts={[[1000, 460], [1060, 460], [1048, 320], [1012, 320]]} closed f={f} seed={225} color={I} fill={mix(s.bg, I, 0.85)} w={4} amp={1.5} />
        {[0, 1].map((k) => <Sketch key={k} pts={[[1003 - k * 0, 430 - k * 60], [1057, 430 - k * 60], [1054, 405 - k * 60], [1006, 405 - k * 60]]} closed f={f} seed={230 + k} color={I} fill={blue} w={3} amp={1.2} passes={1} />)}
        <Sketch pts={[[1006, 320], [1054, 320], [1054, 284], [1006, 284]]} closed f={f} seed={235} color={I} fill={onTwos(f, 3) % 2 ? '#fff6c8' : '#ffe9a0'} w={4} amp={1.2} />
        <Sketch pts={[[996, 284], [1064, 284], [1030, 252]]} closed f={f} seed={238} color={I} fill={blue} w={4} amp={1.2} />
        {/* voilier */}
        <g>
          {(() => {
            const T = (pts: P[]) => tf(pts, boatX, boatY, tilt);
            return (
              <>
                <Sketch pts={T([[-80, -10], [80, -10], [56, 22], [-60, 22]])} closed f={f} seed={250} color={I} fill={mid} w={4} amp={1.4} />
                <Sketch pts={T([[0, -10], [0, -150]])} f={f} seed={252} color={I} w={4} amp={1.2} />
                <Sketch pts={T([[6, -144], [70, -20], [6, -20]])} closed f={f} seed={254} color={I} fill={mix(s.bg, '#ffffff', 0.9)} w={3.5} amp={1.4} />
                <Sketch pts={T([[-6, -120], [-56, -20], [-6, -20]])} closed f={f} seed={256} color={I} fill={sky} w={3.5} amp={1.4} />
                <Sketch pts={T([[0, -150], [26, -142], [0, -134]])} closed f={f} seed={258} color={I} fill={blue} w={2.5} amp={1} passes={1} />
              </>
            );
          })()}
        </g>
        {/* mer */}
        {[0, 1, 2, 3, 4].map((i) => {
          const pts: P[] = Array.from({ length: 18 }, (_, k) => [k * 80 - 40, seaY(i, k * 80 - 40)]);
          return (
            <g key={i}>
              <path d={`M -40 ${seaY(i, -40)} ${pts.map(([x, y]) => `L ${x} ${y}`).join(' ')} L 1320 720 L -40 720 Z`} fill={mix(s.bg, deep, 0.25 + i * 0.12)} />
              <Sketch pts={pts} f={f} seed={270 + i} color={[blue, sky, mid, blue, sky][i]} w={4 - i * 0.4} amp={2.4} passes={2} />
            </g>
          );
        })}
        {/* reflet de la lune */}
        {[0, 1, 2, 3].map((k) => {
          const y = 500 + k * 44;
          const w = 60 - k * 10 + (onTwos(f, 3) % 2) * 8;
          return <Sketch key={k} pts={linePts([230 - w, y], [230 + w, y], 3)} f={f} seed={290 + k} color={sky} w={3} amp={2} passes={1} opacity={0.7} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const VARIANTS = [Plant, Plane, Night];
export const Gen: Generator = ({ s, f }) => {
  const V = VARIANTS[((s.variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  return <V s={s} f={f} />;
};
export type { StyleSpec };
