// Famille « abstract-3d » : objets abstraits ombrés en vraie 3D (mini moteur à faces plates), rotation / morphing.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { acc, mix, rnd, shade, type Generator, type StyleSpec } from '../types';
import { boxFaces, clamp, Face, GlowBg, Mesh, paramFaces, projectPt, rotX, rotY, rotZ, SoftShadow, sphereFn, TAU, torusFn, V3, type Cam } from './_a-utils';

const Frame: React.FC<{ s: StyleSpec; children: React.ReactNode; glow?: string; strength?: number }> = ({ s, children, glow, strength }) => (
  <AbsoluteFill>
    <svg width={1280} height={720} viewBox="0 0 1280 720">
      <GlowBg id={`${s.id}-bg`} bg={s.bg} glow={glow ?? (s.dark ? acc(s, 0) : '#ffffff')} strength={strength ?? (s.dark ? 0.7 : 1)} />
      {children}
    </svg>
  </AbsoluteFill>
);

const move = (rx: number, ry: number, rz: number, t: V3 = [0, 0, 0], sc = 1) => (p: V3): V3 => {
  let q: V3 = [p[0] * sc, p[1] * sc, p[2] * sc];
  q = rotX(q, rx); q = rotY(q, ry); q = rotZ(q, rz);
  return [q[0] + t[0], q[1] + t[1], q[2] + t[2]];
};

/** Particules flottantes douces (profondeur par taille / opacité). */
const Dust: React.FC<{ s: StyleSpec; f: number; n: number; color: string; speed?: number }> = ({ s, f, n, color, speed = 1 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const z = rnd(s, i * 3 + 2);
      const x = (rnd(s, i * 3) * 1400 + f * (0.3 + z) * speed * s.energy) % 1400 - 60;
      const y = rnd(s, i * 3 + 1) * 720 + Math.sin(f * 0.04 + i) * 10;
      return <circle key={i} cx={x} cy={y} r={1 + z * 3} fill={color} opacity={0.15 + z * 0.45} />;
    })}
  </g>
);

export const Gen: Generator = ({ s, f }) => {
  const e = s.energy;
  const t = f / 150; // 0..1 sur le clip
  const cam: Cam = { cx: 640, cy: 360, F: 1000, D: 900, ambient: 0.3, sky: s.dark ? acc(s, 0) : '#ffffff' };

  switch (s.variant % 6) {
    // ---------------------------------------------------------------- 0 : anneau qui bascule + perle traversante
    case 0: {
      const ring = acc(s, 3), pearl = acc(s, 0), dots = acc(s, 1);
      const rx = 1.1 + Math.sin(t * TAU) * 0.35, ry = t * TAU * 0.5 * e, rz = 0.35;
      const faces: Face[] = paramFaces(torusFn(230, 62), 64, 22, (i) => (i % 16 < 8 ? ring : shade(ring, 0.12)), move(rx, ry, rz), { gloss: 30, spec: 0.55 });
      const through = Math.sin(t * TAU * e) * 260;
      const axis = move(rx, ry, rz)([0, 1, 0]);
      const c: V3 = [axis[0] * through, axis[1] * through, axis[2] * through];
      faces.push(...paramFaces(sphereFn(95), 40, 24, pearl, (p) => [p[0] + c[0], p[1] + c[1], p[2] + c[2]], { gloss: 60, spec: 0.9 }));
      for (let k = 0; k < 3; k++) {
        const a = t * TAU * 1.5 * e + (k * TAU) / 3;
        const pc: V3 = [Math.cos(a) * 390, Math.sin(a * 2) * 70 + 40, Math.sin(a) * 390];
        faces.push(...paramFaces(sphereFn(26 + k * 6), 14, 8, k === 1 ? acc(s, 2) : dots, (p) => [p[0] + pc[0], p[1] + pc[1], p[2] + pc[2]], { gloss: 50 }));
      }
      return (
        <Frame s={s}>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={640} rx={340} ry={42} color={shade(s.bg, -0.6)} opacity={0.45} />
          <Mesh faces={faces} cam={{ ...cam, cy: 350, D: 1050 }} />
        </Frame>
      );
    }
    // ---------------------------------------------------------------- 1 : colonne de dalles qui se vrille en vague
    case 1: {
      const n = 8;
      const faces: Face[] = [];
      const yaw = t * TAU * 0.35 * e;
      for (let k = 0; k < n; k++) {
        const y = (k - (n - 1) / 2) * 56;
        const tw = Math.sin(t * TAU * e - k * 0.5) * 0.6 + k * 0.1;
        const sz = 250 - Math.abs(k - (n - 1) / 2) * 12;
        const col = [acc(s, 0), acc(s, 2), acc(s, 1), acc(s, 3)][k % 4];
        faces.push(...boxFaces(sz, 40, sz, col, (p) => {
          let q = rotY(p, tw + yaw);
          q = [q[0], q[1] + y, q[2]];
          q = rotX(q, -0.42);
          return rotZ(q, 0.12);
        }, { gloss: 25, spec: 0.35, g: k }));
      }
      return (
        <Frame s={s}>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={660} rx={300} ry={36} color={shade(s.bg, -0.6)} opacity={0.4} />
          <Mesh faces={faces} cam={{ ...cam, cy: 350, F: 950 }} />
        </Frame>
      );
    }
    // ---------------------------------------------------------------- 2 : blob vivant + cubes satellites
    case 2: {
      const ph = t * TAU;
      const disp = (u: number, v: number, n: V3) =>
        0.13 * Math.sin(n[0] * 3.2 + ph * 2 * e) * Math.cos(n[1] * 2.6 - ph * e) + 0.08 * Math.sin(n[2] * 4.5 + n[1] * 2 + ph * 3);
      const faces: Face[] = paramFaces(sphereFn(190, disp), 72, 44, acc(s, 0), move(0.3, ph * 0.5, 0), { gloss: 30, spec: 0.55, g: 99 });
      for (let k = 0; k < 5; k++) {
        const a = ph * (k % 2 ? 1 : -1) * 0.8 * e + (k * TAU) / 5;
        const r = 330 + (k % 2) * 40;
        const pc: V3 = [Math.cos(a) * r, Math.sin(a * 1.3 + k) * 120, Math.sin(a) * r * 0.6];
        const sz = 34 + (k % 3) * 12;
        faces.push(...boxFaces(sz, sz, sz, k % 2 ? acc(s, 2) : acc(s, 1), move(a * 2, a * 1.5, k, pc), { gloss: 40, spec: 0.5, g: k }));
      }
      return (
        <Frame s={s}>
          <SoftShadow id={`${s.id}-sh`} cx={640} cy={630} rx={260} ry={34} color={shade(s.bg, -0.7)} opacity={0.4} />
          <Mesh faces={faces} cam={{ ...cam, cy: 350 }} />
        </Frame>
      );
    }
    // ---------------------------------------------------------------- 3 : ruban de Möbius lumineux
    case 3: {
      const ph = t * TAU;
      const cols = [acc(s, 0), acc(s, 2), acc(s, 3)];
      const faces: Face[] = [];
      const xf = move(0.95 + Math.sin(ph) * 0.25, ph * 0.5 * e, 0.25);
      for (let k = 0; k < 3; k++) {
        const off = (k * TAU) / 3;
        const band = (u: number, v: number): V3 => {
          const a = u * TAU, w = (v - 0.5) * 70, h = (3 * a) / 2 + ph * e + off;
          const R = 250 + Math.sin(a * 2 + ph * 2 + k) * 14;
          const rr = 34;
          const cx = R + rr * Math.cos(h + Math.PI / 2), cy = rr * Math.sin(h + Math.PI / 2);
          return [(cx + w * Math.cos(h)) * Math.cos(a), cy + w * Math.sin(h), (cx + w * Math.cos(h)) * Math.sin(a)];
        };
        faces.push(...paramFaces(band, 150, 3, (i) => mix(cols[k], shade(cols[k], 0.4), (Math.sin((i / 150) * TAU * 2 + k) + 1) / 2), xf, { twoSided: true, gloss: 50, spec: 0.8, emissive: 0.2 }));
      }
      return (
        <Frame s={s} strength={1.1}>
          <Dust s={s} f={f} n={60} color={acc(s, 4)} />
          <defs>
            <radialGradient id={`${s.id}-core`}><stop offset="0" stopColor={acc(s, 0)} stopOpacity={0.5} /><stop offset="1" stopColor={acc(s, 0)} stopOpacity={0} /></radialGradient>
          </defs>
          <circle cx={640} cy={360} r={260 + Math.sin(ph * 2) * 20} fill={`url(#${s.id}-core)`} opacity={0.6} />
          <Mesh faces={faces} cam={{ ...cam, dark: shade(s.bg, 0.05), sky: acc(s, 4) }} cull={false} />
        </Frame>
      );
    }
    // ---------------------------------------------------------------- 4 : champ de piliers en vague
    case 4: {
      const N = 7, sp = 74;
      const faces: Face[] = [];
      const ph = t * TAU;
      const yaw = 0.62 + Math.sin(ph) * 0.12;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = (i - (N - 1) / 2) * sp, z = (j - (N - 1) / 2) * sp;
        const d = Math.hypot(i - (N - 1) / 2, j - (N - 1) / 2);
        const w = (Math.sin((i + j) * 0.7 - ph * 2) * 0.5 + 0.5) * 0.7 + (Math.sin(d * 1.2 - ph) * 0.5 + 0.5) * 0.3; const h = 30 + w * w * 170;
        const col = mix(acc(s, 0), acc(s, 1), clamp((h - 40) / 200) ** 1.5);
        faces.push(...boxFaces(52, h, 52, col, (p) => {
          let q: V3 = [p[0] + x, p[1] + h / 2 - 120, p[2] + z];
          q = rotY(q, yaw);
          return rotX(q, -0.62);
        }, { gloss: 30, spec: 0.55, emissive: clamp((h - 160) / 80) * 0.5, g: i * N + j }));
      }
      return (
        <Frame s={s} glow={acc(s, 0)} strength={1.2}>
          <Mesh faces={faces} cam={{ ...cam, cy: 380, F: 950, D: 1100, dark: shade(s.bg, 0.04), sky: undefined, light: [-0.4, 0.8, -0.5] }} />
        </Frame>
      );
    }
    // ---------------------------------------------------------------- 5 : gyroscope d'anneaux imbriqués
    default: {
      const ph = t * TAU;
      const faces: Face[] = [];
      const ringCols = [acc(s, 1), acc(s, 2), acc(s, 1)];
      [300, 235, 170].forEach((R, k) => {
        const a = ph * e * (k % 2 ? -0.5 : 0.5) * (1 + k * 0.4);
        const xf = k === 0 ? move(a, 0.3, 0.2) : k === 1 ? move(0.4, a, 0.3) : move(a * 0.7, 0.2, a);
        faces.push(...paramFaces(torusFn(R, 20), 72, 12, ringCols[k], xf, { gloss: 45, spec: 0.75 }));
      });
      const pulse = 1 + Math.sin(ph * 2 * e) * 0.06;
      faces.push(...paramFaces(sphereFn(92 * pulse), 30, 18, acc(s, 0), move(0, ph, 0), { gloss: 80, spec: 0.9, rim: acc(s, 2) }));
      // petits satellites
      const sat: React.ReactNode[] = [];
      for (let k = 0; k < 14; k++) {
        const a = ph * (0.3 + rnd(s, k) * 0.4) * e + rnd(s, k + 30) * TAU;
        const p: V3 = [Math.cos(a) * (380 + rnd(s, k + 9) * 160), (rnd(s, k + 5) - 0.5) * 420, Math.sin(a) * 300];
        const [x, y, kk] = projectPt(p, cam);
        sat.push(<circle key={k} cx={x} cy={y} r={kk * 7} fill={acc(s, 1)} opacity={0.6} />);
      }
      return (
        <Frame s={s} glow={'#ffffff'} strength={0.6}>
          {sat}
          <Mesh faces={faces} cam={{ ...cam, sky: acc(s, 1) }} />
        </Frame>
      );
    }
  }
};
