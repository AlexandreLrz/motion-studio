// Famille « isometric » : mini-mondes isométriques en blocs extrudés (3 faces ombrées).
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ramp, EASE } from '../../kit';
import { acc, mix, rnd, shade, type Generator, type StyleSpec } from '../types';
import { clamp, GlowBg, iso, IsoBox, IsoBoxEl, isoSort, poly, SoftShadow, TAU } from './_a-utils';

const Scene: React.FC<{ s: StyleSpec; children: React.ReactNode }> = ({ s, children }) => (
  <AbsoluteFill>
    <svg width={1280} height={720} viewBox="0 0 1280 720">
      <GlowBg id={`${s.id}-bg`} bg={s.bg} glow={s.dark ? acc(s, 0) : '#ffffff'} strength={s.dark ? 0.5 : 1} />
      {children}
    </svg>
  </AbsoluteFill>
);
const Boxes: React.FC<{ bs: IsoBox[]; u: number; ox: number; oy: number; edge?: string; sort?: boolean }> = ({ bs, u, ox, oy, edge, sort = true }) => (
  <g>{(sort ? isoSort(bs) : bs).map((b, i) => <IsoBoxEl key={b.key ?? i} b={b} u={u} ox={ox} oy={oy} edge={edge} />)}</g>
);
/** Losange plat au sol (dalle, ombre). */
const Tile: React.FC<{ x: number; y: number; z: number; w: number; d: number; u: number; ox: number; oy: number; fill: string; opacity?: number }> = ({ x, y, z, w, d, u, ox, oy, fill, opacity = 1 }) => (
  <polygon points={poly([iso(x, y, z, u, ox, oy), iso(x + w, y, z, u, ox, oy), iso(x + w, y + d, z, u, ox, oy), iso(x, y + d, z, u, ox, oy)])} fill={fill} opacity={opacity} />
);

export const Gen: Generator = ({ s, f }) => {
  const e = s.energy;
  const T = f / 150;
  const light = s.dark ? '#ffffff' : '#ffffff';

  switch (s.variant % 6) {
    // ---------------------------------------------------------------- 0 : île flottante dont la ville pousse
    case 0: {
      const u = 50, ox = 640, oy = 290;
      const bob = Math.sin(T * TAU) * 8;
      const bs: IsoBox[] = [];
      // socle (terre + herbe)
      bs.push({ x: 0, y: 0, z: -2.2, w: 6, d: 6, h: 1.6, color: acc(s, 3), key: 'soil' });
      bs.push({ x: 0, y: 0, z: -0.6, w: 6, d: 6, h: 0.6, color: acc(s, 2), top: shade(acc(s, 2), 0.35), key: 'grass' });
      const lots: [number, number, number, number][] = [[0.3, 0.3, 3.0, 0], [3.3, 0.4, 2.0, 1], [0.4, 3.4, 1.6, 2], [2.1, 2.1, 3.6, 3], [4.3, 2.4, 1.2, 4], [3.3, 4.3, 2.4, 5], [1.6, 0.5, 1.0, 6], [1.9, 4.4, 0.8, 7]];
      lots.forEach(([x, y, hMax, k]) => {
        const p = ramp(f, 8 + k * 9, 38 + k * 9, EASE.back);
        const breathe = 1 + Math.sin(T * TAU * 2 + k) * 0.04;
        const h = Math.max(0.02, hMax * p * breathe);
        const col = k % 3 === 0 ? acc(s, 0) : k % 3 === 1 ? acc(s, 2) : mix(acc(s, 0), '#ffffff', 0.4);
        bs.push({ x, y, z: 0, w: 1.3, d: 1.3, h, color: col, key: `b${k}` });
        if (p > 0.95 && k % 2 === 0) bs.push({ x: x + 0.4, y: y + 0.4, z: h, w: 0.4, d: 0.4, h: 0.25 * ramp(f, 38 + k * 9, 50 + k * 9), color: acc(s, 1), key: `r${k}` });
      });
      // arbres
      [[5.2, 5.2], [0.4, 5.1], [5.3, 1.8]].forEach(([x, y], k) => {
        const p = ramp(f, 60 + k * 8, 85 + k * 8, EASE.back);
        bs.push({ x, y, z: 0, w: 0.5, d: 0.5, h: 0.9 * p, color: acc(s, 1), top: shade(acc(s, 1), 0.3), key: `t${k}` });
      });
      return (
        <Scene s={s}>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={660} rx={250 - bob} ry={40} color={shade(s.bg, -0.6)} opacity={0.35} />
          <g transform={`translate(0 ${bob})`}>
            <Boxes bs={bs} u={u} ox={ox} oy={oy} edge={light} />
            {/* nuages */}
            {[0, 1].map((k) => {
              const cx = ((T * 0.6 * e + k * 0.5) % 1) * 9 - 2;
              return <Boxes key={k} bs={[{ x: cx, y: 1 + k * 3, z: 3.6 + k * 0.5, w: 1.4, d: 0.8, h: 0.35, color: '#ffffff', top: '#ffffff', opacity: 0.9 }]} u={u} ox={ox} oy={oy} />;
            })}
          </g>
        </Scene>
      );
    }
    // ---------------------------------------------------------------- 1 : chaîne de production (tapis + presse)
    case 1: {
      const u = 50, ox = 610, oy = 95;
      const bs: IsoBox[] = [];
      const speed = 0.06 * e;
      const len = 12;
      // tapis
      bs.push({ x: 0, y: 4, z: 0, w: len, d: 2, h: 0.7, color: acc(s, 0), key: 'belt' });
      // presse
      const cyc = (f * speed * 0.5) % 1;
      const press = cyc < 0.5 ? ramp(cyc, 0.3, 0.45, EASE.in) : 1 - ramp(cyc, 0.55, 0.9, EASE.inOut);
      bs.push({ x: 5, y: 3.6, z: 0.7, w: 0.4, d: 0.3, h: 4, color: acc(s, 1), key: 'p1' });
      bs.push({ x: 5, y: 6.1, z: 0.7, w: 0.4, d: 0.3, h: 4, color: acc(s, 1), key: 'p2' });
      bs.push({ x: 4.7, y: 3.6, z: 4.7, w: 1.6, d: 2.8, h: 0.6, color: acc(s, 1), key: 'p3' });
      const headZ = 3.4 - press * 2.0;
      // colis
      for (let k = 0; k < 5; k++) {
        const x = ((f * speed + k * 2.6) % (len + 1.5)) - 1.2;
        const pressed = x > 5.4;
        const big = 1.1;
        const hh = pressed ? 0.5 : big;
        const vis = clamp((x + 1.2) / 0.8) * clamp((len - 0.6 - x) / 0.6);
        if (vis <= 0.01) continue;
        bs.push({ x: Math.max(0, x), y: 4.45, z: 0.7, w: big, d: big, h: hh * vis, color: pressed ? acc(s, 3) : acc(s, 2), key: `c${k}` });
      }
      const head: IsoBox = { x: 5, y: 4.3, z: headZ, w: 1.2, d: 1.4, h: 1.2, color: acc(s, 0), key: 'head' };
      // rouleaux visibles sur le flanc
      const rollers = Array.from({ length: 12 }, (_, i) => {
        const [x, y] = iso(i + 0.5, 6, 0.35, u, ox, oy);
        if (i === 5) return null;
        const rot = (f * speed * 360) % 360;
        return <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}><ellipse rx={11} ry={11} fill={shade(acc(s, 0), -0.4)} /><rect x={-1.5} y={-9} width={3} height={18} fill={shade(acc(s, 0), 0.1)} /></g>;
      });
      return (
        <Scene s={s}>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={560} rx={460} ry={70} color={shade(s.bg, -0.6)} opacity={0.3} />
          <Boxes bs={bs} u={u} ox={ox} oy={oy} edge="#ffffff" />
          {rollers}
          <Boxes bs={[head]} u={u} ox={ox} oy={oy} edge="#ffffff" />
          <polygon points={poly([iso(5.3, 4.9, headZ + 1.2, u, ox, oy), iso(5.9, 4.9, headZ + 1.2, u, ox, oy), iso(5.9, 5.3, 4.7, u, ox, oy), iso(5.3, 5.3, 4.7, u, ox, oy)])} fill={shade(acc(s, 1), -0.2)} />
          {/* étincelles à l'impact */}
          {press > 0.9 && Array.from({ length: 8 }, (_, i) => {
            const [x, y] = iso(5.6, 5, 1.3, u, ox, oy);
            const a = (i / 8) * TAU, r = 30 + (cyc * 200) % 30;
            return <circle key={i} cx={x + Math.cos(a) * r * 1.4} cy={y + Math.sin(a) * r * 0.6} r={3} fill={acc(s, 2)} />;
          })}
        </Scene>
      );
    }
    // ---------------------------------------------------------------- 2 : égaliseur de tours sombres à crêtes lumineuses
    case 2: {
      const u = 44, ox = 640, oy = 175;
      const N = 8;
      const bs: IsoBox[] = [];
      const glows: React.ReactNode[] = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const w = Math.sin(i * 0.7 + T * TAU * 1.0 * e) * Math.cos(j * 0.6 - T * TAU * e) * 0.5 + 0.5;
        const h = 0.3 + w * 3.2;
        const hot = w > 0.72;
        bs.push({ x: i * 1.15, y: j * 1.15, z: 0, w: 0.9, d: 0.9, h, color: mix(acc(s, 1), acc(s, 2), w * 0.6), top: hot ? mix(acc(s, 0), '#ffffff', 0.3) : mix(shade(acc(s, 1), 0.2), acc(s, 0), w * 0.5), key: `${i}-${j}` });
        if (hot) {
          const [x, y] = iso(i * 1.15 + 0.45, j * 1.15 + 0.45, h, u, ox, oy);
          glows.push(<circle key={`${i}-${j}`} cx={x} cy={y} r={26} fill={`url(#${s.id}-g)`} />);
        }
      }
      return (
        <Scene s={s}>
          <defs><radialGradient id={`${s.id}-g`}><stop offset="0" stopColor={acc(s, 0)} stopOpacity={0.7} /><stop offset="1" stopColor={acc(s, 0)} stopOpacity={0} /></radialGradient></defs>
          <Tile x={-0.5} y={-0.5} z={0} w={N * 1.15 + 0.7} d={N * 1.15 + 0.7} u={u} ox={ox} oy={oy} fill={shade(acc(s, 1), -0.3)} />
          <Boxes bs={bs} u={u} ox={ox} oy={oy} edge={acc(s, 0)} />
          <g style={{ mixBlendMode: 'screen' }}>{glows}</g>
        </Scene>
      );
    }
    // ---------------------------------------------------------------- 3 : escalier en spirale et billes qui dévalent
    case 3: {
      const u = 52, ox = 640, oy = 215;
      const steps = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1]];
      const bs: IsoBox[] = steps.map(([x, y], k) => ({ x: x * 1.3, y: y * 1.3, z: 0, w: 1.3, d: 1.3, h: 3.4 - k * 0.25, color: k % 2 ? acc(s, 3) : acc(s, 4), key: `s${k}` }));
      bs.push({ x: 1.3, y: 1.3, z: 0, w: 2.6, d: 2.6, h: 0.5, color: acc(s, 2), key: 'core' });
      const balls: React.ReactNode[] = [];
      for (let b = 0; b < 3; b++) {
        const pos = ((f / 150) * 12 * e * 0.5 + b * 4) % 12;
        const k = Math.floor(pos), fr = pos - k;
        const [x0, y0] = steps[k], [x1, y1] = steps[(k + 1) % 12];
        const h0 = 3.4 - k * 0.25, h1 = 3.4 - ((k + 1) % 12) * 0.25;
        const x = (x0 + (x1 - x0) * fr) * 1.3 + 0.65, y = (y0 + (y1 - y0) * fr) * 1.3 + 0.65;
        const z = (k === 11 ? h0 + (h1 - h0) * EASE.inOut(fr) : Math.max(h1, h0)) + Math.sin(fr * Math.PI) * 0.5 + 0.3;
        const [sx, sy] = iso(x, y, z, u, ox, oy);
        const [hx, hy] = iso(x, y, k === 11 ? h0 + (h1 - h0) * fr : h1 > h0 ? h1 : (fr < 0.5 ? h0 : h1), u, ox, oy);
        balls.push(<g key={b}><ellipse cx={hx} cy={hy} rx={18} ry={9} fill="#000" opacity={0.2} /><circle cx={sx} cy={sy} r={18} fill={`url(#${s.id}-ball)`} /></g>);
      }
      return (
        <Scene s={s}>
          <defs><radialGradient id={`${s.id}-ball`} cx="0.35" cy="0.3"><stop offset="0" stopColor={shade(acc(s, 0), 0.5)} /><stop offset="0.6" stopColor={acc(s, 0)} /><stop offset="1" stopColor={shade(acc(s, 0), -0.4)} /></radialGradient></defs>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={610} rx={330} ry={70} color={shade(s.bg, -0.6)} opacity={0.3} />
          <g transform={`translate(0 ${Math.sin(T * TAU) * 6})`}>
            <Boxes bs={bs} u={u} ox={ox} oy={oy} edge="#ffffff" />
            {balls}
          </g>
        </Scene>
      );
    }
    // ---------------------------------------------------------------- 4 : cube 3×3×3 dont les tranches coulissent (monochrome)
    case 4: {
      const u = 60, ox = 640, oy = 300;
      const c = acc(s, 0);
      const bs: IsoBox[] = [];
      const phase = (T * 3 * e * 1.4) % 3; // 3 mouvements
      const m = Math.floor(phase), p = phase - m;
      const out = ramp(p, 0.05, 0.4, EASE.inOut) - ramp(p, 0.6, 0.95, EASE.inOut);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
        let dx = 0, dy = 0, dz = 0;
        if (m === 0 && k === 2) dx = out * 1.6 * (j - 1 || 1);
        if (m === 1 && i === 1) dz = out * 1.4 * (j - 1);
        if (m === 2 && j === 0) dz = out * 1.8 * (i % 2 ? 1 : -0.4);
        const hl = (i + j + k + m) % 5 === 0;
        bs.push({ x: i * 1.08 + dx, y: j * 1.08 + dy, z: k * 1.08 + dz, w: 1, d: 1, h: 1, color: hl ? mix(c, s.palette[1] ?? c, 0.8) : c, top: hl ? shade(s.palette[1] ?? c, 0.4) : shade(c, 0.55), key: `${i}${j}${k}` });
      }
      const sorted = [...bs].sort((a, b) => (a.x + a.y + a.z) - (b.x + b.y + b.z));
      return (
        <Scene s={s}>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={560} rx={230} ry={55} color={shade(s.bg, -0.6)} opacity={0.35} />
          <g transform={`translate(0 ${Math.sin(T * TAU) * 5})`}><Boxes bs={sorted} u={u} ox={ox} oy={oy} edge="#ffffff" sort={false} /></g>
        </Scene>
      );
    }
    // ---------------------------------------------------------------- 5 : pyramide à gradins assemblée par chutes de blocs
    default: {
      const u = 54, ox = 640, oy = 230;
      const cells: [number, number, number][] = [];
      for (let z = 0; z < 4; z++) for (let i = z; i < 6 - z; i++) for (let j = z; j < 6 - z; j++) if (z === 0 || (i === z || j === z || i === 5 - z || j === 5 - z) || z === 3) cells.push([i, j, z]);
      cells.sort((a, b) => a[2] - b[2] || (a[0] + a[1]) - (b[0] + b[1]));
      const n = cells.length;
      const build = (f * e * 1.2) / 150; // proportion construite
      const bs: IsoBox[] = [];
      cells.forEach(([i, j, z], k) => {
        const start = (k / n) * 0.8 * 150 / (e * 1.2) - 20;
        const p = ramp(f, start, start + 14, EASE.in);
        if (p <= 0) return;
        const bounce = f > start + 14 ? Math.sin(clamp((f - start - 14) / 8) * Math.PI) * 0.12 : 0;
        const col = z === 3 ? acc(s, 0) : [acc(s, 1), acc(s, 2), acc(s, 3)][(i + j + z) % 3];
        bs.push({ x: i, y: j, z: z + (1 - p) * 7 + bounce, w: 1, d: 1, h: 1, color: col, key: `${i}${j}${z}` });
      });
      void build;
      const sorted = [...bs].sort((a, b) => (Math.round(a.z) - Math.round(b.z)) * 0 + (a.x + a.y + a.z * 1.001) - (b.x + b.y + b.z * 1.001));
      return (
        <Scene s={s}>
          <Tile x={-1} y={-1} z={0} w={8} d={8} u={u} ox={ox} oy={oy} fill={shade(s.bg, -0.06)} />
          {Array.from({ length: 9 }, (_, k) => <polyline key={k} points={poly([iso(-1 + k, -1, 0, u, ox, oy), iso(-1 + k, 7, 0, u, ox, oy)])} stroke={shade(s.bg, -0.15)} strokeWidth={1} />)}
          {Array.from({ length: 9 }, (_, k) => <polyline key={`b${k}`} points={poly([iso(-1, -1 + k, 0, u, ox, oy), iso(7, -1 + k, 0, u, ox, oy)])} stroke={shade(s.bg, -0.15)} strokeWidth={1} />)}
          <Boxes bs={sorted} u={u} ox={ox} oy={oy} edge="#ffffff" sort={false} />
          {Array.from({ length: 10 }, (_, k) => {
            const [x, y] = iso(rnd(s, k) * 8 - 1, rnd(s, k + 20) * 8 - 1, 2 + ((f * 0.03 * e + rnd(s, k + 40) * 6) % 6), u, ox, oy);
            return <rect key={k} x={x - 3} y={y - 3} width={6} height={6} fill={acc(s, 0)} opacity={0.35} transform={`rotate(45 ${x} ${y})`} />;
          })}
        </Scene>
      );
    }
  }
};
