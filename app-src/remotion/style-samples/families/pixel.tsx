// Famille « pixel » : scènes pixel-art nettes sur grille 160×90 (pixels de 8 px), animation par paliers.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { acc, mix, rnd, shade, type Generator, type StyleSpec } from '../types';
import { bayer, PixCanvas, TAU } from './_a-utils';

const PX = 8, GW = 160, GH = 90;

const Screen: React.FC<{ s: StyleSpec; c: PixCanvas }> = ({ s, c }) => (
  <AbsoluteFill>
    <svg width={1280} height={720} viewBox="0 0 1280 720" shapeRendering="crispEdges">
      <rect width={1280} height={720} fill={s.bg} />
      {c.render(PX, s.id)}
    </svg>
  </AbsoluteFill>
);

/** Ligne d'horizon pseudo-aléatoire (collines / montagnes). */
const ridge = (s: StyleSpec, x: number, base: number, amp: number, freq: number, k: number) =>
  Math.round(base - amp * (0.55 * Math.sin(x * freq + k * 3.1 + s.seed * 0.001) + 0.3 * Math.sin(x * freq * 2.3 + k) + 0.15 * Math.sin(x * freq * 5.1 + k * 2)));

const CLOUD = ['..XXX.....', '.XXXXX.XX.', 'XXXXXXXXXX', '.oooooooo.'];
const BIRD = [['X...X', '.X.X.', '..X..'], ['.....', 'XX.XX', '..X..']];
const HOUSE = ['....RR....', '...RRRR...', '..RRRRRR..', '.RRRRRRRR.', 'RRRRRRRRRR', '.WWWWWWWW.', '.WDDWWwwW.', '.WDDWWwwW.', '.WDDWWWWW.'];
const CAR = ['..CCCC....', '.CwwCCCC..', 'CCCCCCCCCL', '.k....k...'];

export const Gen: Generator = ({ s, f }) => {
  const e = s.energy;
  const c = new PixCanvas(GW, GH);

  switch (s.variant % 3) {
    // ---------------------------------------------------------------- 0 : paysage paisible (soleil, nuages, collines, maisonnette fumante, oiseaux)
    case 0: {
      const A2 = s.palette[2] ?? acc(s, 2);
      const st = Math.floor(f / 4) * 4; // pas de 4 frames
      const sky = s.bg, sky2 = shade(s.bg, 0.25);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) c.set(x, y, bayer(x, y) < Math.min(1, Math.max(0, (y - 14) / 22)) ? sky : sky2);
      // soleil pulsant
      const sr = 9 + (Math.floor(st / 20) % 2);
      c.disc(118, 22, sr + 3, (x, y) => (bayer(x, y) < 0.5 ? mix(sky2, acc(s, 0), 0.5) : null));
      c.disc(118, 22, sr, acc(s, 0));
      c.disc(116, 20, sr * 0.45, shade(acc(s, 0), 0.4));
      // nuages
      [[10, 12, 0.08], [70, 8, 0.05], [130, 30, 0.11]].forEach(([x0, y0, sp], k) => {
        const x = Math.floor(((x0 + st * sp * e * 2) % (GW + 20)) - 12);
        c.sprite(x, y0, CLOUD, { X: acc(s, 1), o: shade(acc(s, 1), -0.12) }, k === 1);
      });
      // collines (3 plans, parallaxe)
      const layers = [
        { base: 52, amp: 8, fr: 0.05, col: mix(s.bg, A2, 0.35), sp: 0.03 },
        { base: 62, amp: 7, fr: 0.08, col: mix(s.bg, A2, 0.7), sp: 0.07 },
        { base: 74, amp: 5, fr: 0.11, col: A2, sp: 0.14 },
      ];
      layers.forEach((L, k) => {
        const off = Math.floor(st * L.sp * e * 1.5);
        for (let x = 0; x < GW; x++) {
          const top = ridge(s, x + off, L.base, L.amp, L.fr, k);
          for (let y = top; y < GH; y++) c.set(x, y, y === top ? shade(L.col, 0.15) : L.col);
        }
      });
      // sol
      for (let y = 80; y < GH; y++) for (let x = 0; x < GW; x++) c.set(x, y, (x + y) % 7 === 0 ? shade(A2, -0.2) : shade(A2, -0.08));
      // maison + fumée
      const hx = 40, hy = 70;
      c.sprite(hx, hy - 1, HOUSE, { R: acc(s, 0), W: acc(s, 1), D: shade(A2, -0.3), w: (Math.floor(st / 24) % 2 ? shade(acc(s, 0), 0.4) : shade(acc(s, 1), -0.2)) });
      c.rect(hx + 7, hy - 3, 2, 4, shade(A2, -0.2));
      for (let k = 0; k < 4; k++) {
        const p = ((st / 4 + k * 6) % 24) / 24;
        c.disc(hx + 8 + Math.round(Math.sin(p * TAU + k) * 2 + p * 6), hy - 5 - p * 18, 1.4 + p * 2, (x, y) => (bayer(x, y) < 1 - p * 0.8 ? shade(acc(s, 1), 0.3) : null));
      }
      // arbres
      [[20, 72], [100, 74], [140, 70], [148, 73]].forEach(([tx, ty]) => {
        c.rect(tx, ty, 1, 6, shade(A2, -0.4));
        c.disc(tx + 0.5, ty - 1, 3.5, (x, y) => (bayer(x, y) < 0.8 ? shade(s.bg, -0.35) : shade(s.bg, -0.2)));
      });
      // oiseaux
      for (let k = 0; k < 3; k++) {
        const x = Math.floor(((st * 0.25 * e + k * 14) % (GW + 30)) - 10);
        c.sprite(x, 30 + k * 4 + (Math.floor(st / 8 + k) % 2), BIRD[Math.floor(st / 8 + k) % 2], { X: shade(s.bg, -0.6) });
      }
      return <Screen s={s} c={c} />;
    }
    // ---------------------------------------------------------------- 1 : ville de nuit néon, fenêtres qui clignotent, véhicule volant
    case 1: {
      const st = Math.floor(f / 2) * 2;
      const top = s.bg, bot = acc(s, 2);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) c.set(x, y, bayer(x, y) < y / 120 ? mix(top, bot, 0.6) : top);
      // étoiles
      for (let k = 0; k < 40; k++) {
        const x = Math.floor(rnd(s, k) * GW), y = Math.floor(rnd(s, k + 50) * 40);
        if ((Math.floor(st / 6) + k) % 5) c.set(x, y, k % 4 ? acc(s, 4) : '#ffffff');
      }
      // lune
      c.disc(128, 16, 8, acc(s, 3));
      c.disc(131, 14, 7, (x, y) => (c.get(x, y) === acc(s, 3) ? mix(top, bot, 0.2) : null));
      // immeubles : 2 plans en défilement
      [{ sp: 0.15, col: mix(s.bg, acc(s, 2), 0.45), base: 50, win: acc(s, 3), k: 0 }, { sp: 0.4, col: shade(s.bg, 0.06), base: 58, win: acc(s, 1), k: 1 }].forEach((L) => {
        const off = Math.floor(st * L.sp * e);
        let x = -((off) % 400);
        let b = Math.floor(off / 400) * 37;
        while (x < GW) {
          const id = b++;
          const bw = 10 + Math.floor(rnd(s, id * 7 + L.k * 999) * 12);
          const bh = (GH - L.base) + Math.floor(rnd(s, id * 7 + 3 + L.k * 999) * 30);
          const y0 = GH - bh;
          c.rect(x, y0, bw, bh, L.col);
          c.rect(x, y0, bw, 1, shade(L.col, 0.25));
          if (rnd(s, id + 77) > 0.6) { c.rect(x + Math.floor(bw / 2), y0 - 4, 1, 4, L.col); c.set(x + Math.floor(bw / 2), y0 - 5, (st / 4) % 4 < 2 ? acc(s, 2) : acc(s, 3)); }
          for (let wy = y0 + 3; wy < GH - 2; wy += 3) for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
            const h = rnd(s, wx * 13 + wy * 7 + id * 31 + L.k);
            const on = h > 0.55 && (h > 0.9 ? Math.floor(st / 10 + h * 20) % 3 > 0 : true);
            if (on) c.rect(wx, wy, 2 - L.k, 1 + L.k, h > 0.8 ? acc(s, 3) : L.win);
          }
          x += bw + 1 + Math.floor(rnd(s, id + 5) * 4);
        }
      });
      // véhicule volant avec traînée
      const vx = Math.floor(((st * 0.9 * e) % (GW + 60)) - 20), vy = 34 + Math.round(Math.sin(st * 0.08) * 2);
      for (let k = 1; k < 18; k++) if (bayer(vx - k, vy + 2) < 1 - k / 18) c.set(vx - k, vy + 2, k < 6 ? acc(s, 1) : acc(s, 0));
      c.sprite(vx, vy, CAR, { C: acc(s, 0), w: acc(s, 3), L: '#ffffff', k: acc(s, 1) });
      // sol néon
      for (let x = 0; x < GW; x++) { c.set(x, GH - 2, acc(s, 0)); c.set(x, GH - 1, (x + Math.floor(st / 2)) % 8 < 4 ? acc(s, 1) : shade(acc(s, 0), -0.3)); }
      return <Screen s={s} c={c} />;
    }
    // ---------------------------------------------------------------- 2 : feu de camp sous la nuit étoilée, braises qui montent
    default: {
      const st = Math.floor(f / 3) * 3;
      const fire = [acc(s, 1), acc(s, 3), acc(s, 0), acc(s, 2), '#ffffff'];
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) c.set(x, y, s.bg);
      // étoiles + lune
      for (let k = 0; k < 50; k++) {
        const x = Math.floor(rnd(s, k) * GW), y = Math.floor(rnd(s, k + 60) * 50);
        if ((Math.floor(st / 9) + k) % 6) c.set(x, y, k % 5 ? shade(acc(s, 4), 0.2) : acc(s, 2));
      }
      c.disc(30, 16, 7, acc(s, 2));
      c.disc(33, 14, 6.5, (x, y) => (c.get(x, y) === acc(s, 2) ? s.bg : null));
      // halo au sol (tramé)
      const fx = 80, fy = 72;
      const flick = 1 + Math.sin(st * 0.7) * 0.06 + Math.sin(st * 1.9) * 0.04;
      // collines et sol
      for (let x = 0; x < GW; x++) {
        const t1 = ridge(s, x, 58, 6, 0.06, 0);
        for (let y = t1; y < GH; y++) c.set(x, y, mix(s.bg, acc(s, 4), 0.35));
        for (let y = 66; y < GH; y++) c.set(x, y, mix(s.bg, acc(s, 4), 0.55));
      }
      c.disc(fx, fy, 42 * flick, (x, y, d) => (y >= 66 || c.get(x, y) !== s.bg ? (bayer(x, y) < (1 - d) * 1.2 ? mix(mix(s.bg, acc(s, 4), 0.55), acc(s, 1), 0.6 * (1 - d)) : null) : (bayer(x, y) < (1 - d) * 0.5 ? mix(s.bg, acc(s, 1), 0.25) : null)));
      // sapins (silhouettes)
      [[12, 66, 22], [26, 68, 15], [128, 66, 24], [146, 68, 17], [140, 64, 12]].forEach(([tx, ty, h]) => {
        for (let j = 0; j < h; j++) { const w = Math.floor((j / h) * (h / 2.6)) + 1; c.rect(tx - w, ty - h + j, w * 2 + 1, 1, shade(acc(s, 4), -0.45)); }
        c.rect(tx, ty, 1, 3, shade(acc(s, 4), -0.6));
      });
      // bûches
      c.rect(fx - 14, fy + 1, 28, 3, acc(s, 4));
      c.rect(fx - 14, fy + 1, 28, 1, shade(acc(s, 4), 0.3));
      c.rect(fx - 10, fy + 4, 20, 2, shade(acc(s, 4), -0.3));
      for (let k = -2; k <= 2; k++) c.rect(fx + k * 6 - 1, fy + 6, 3, 1, shade(acc(s, 4), -0.5));
      // flammes (champ de bruit par paliers)
      for (let y = fy - 34; y <= fy + 1; y++) for (let x = fx - 13; x <= fx + 13; x++) {
        const h = (fy + 1 - y) / 34; // 0 en bas, 1 en haut
        const dx = Math.abs(x - fx + Math.sin(y * 0.4 + st * 0.4) * 2) / 13;
        const n = 0.5 + 0.5 * Math.sin(x * 1.1 + st * 0.9 + y * 0.4) * Math.cos(y * 0.6 - st * 1.3);
        const v = (1 - h) * (1 - dx * dx * 1.4) * flick + n * 0.35 - 0.25 - h * 0.25;
        if (v > 0.05) c.set(x, y, fire[Math.min(4, Math.floor(v * 5.5))]);
      }
      // braises
      for (let k = 0; k < 16; k++) {
        const p = ((st * 0.012 * e + rnd(s, k)) % 1);
        const x = fx + Math.round((rnd(s, k + 20) - 0.5) * 20 + Math.sin(p * TAU * 2 + k) * 4 * p);
        const y = Math.round(fy - 20 - p * 50);
        if (p < 0.9) c.set(x, y, p < 0.4 ? acc(s, 0) : acc(s, 1));
      }
      return <Screen s={s} c={c} />;
    }
  }
};
