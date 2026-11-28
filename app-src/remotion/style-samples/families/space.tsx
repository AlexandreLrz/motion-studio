// Famille « space » : étoiles, planètes, orbites, nébuleuses, comètes.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { acc, mix, rnd, shade, type Generator, type StyleSpec } from '../types';
import { clamp, TAU } from './_a-utils';

const Stars: React.FC<{ s: StyleSpec; f: number; n: number; color: string; drift?: number; cross?: boolean }> = ({ s, f, n, color, drift = 0, cross }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const z = rnd(s, i + 500);
      const x = (((rnd(s, i + 100) * 1300 - f * drift * (0.3 + z)) % 1300) + 1300) % 1300 - 10;
      const y = rnd(s, i + 200) * 720;
      const tw = 0.5 + 0.5 * Math.sin(f * 0.12 * (0.5 + rnd(s, i + 300)) + i);
      const r = 0.6 + z * 1.8;
      if (cross && z > 0.85) {
        const L = 5 + tw * 6;
        return <g key={i} opacity={0.5 + tw * 0.5} stroke={color} strokeWidth={1.4} strokeLinecap="round"><line x1={x - L} y1={y} x2={x + L} y2={y} /><line x1={x} y1={y - L} x2={x} y2={y + L} /></g>;
      }
      return <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={0.25 + tw * 0.6 * z + 0.15} />;
    })}
  </g>
);

const Planet: React.FC<{ id: string; x: number; y: number; r: number; color: string; light?: [number, number]; bands?: { c: string; off: number }[]; spin?: number; glow?: string; dark?: string }> = ({ id, x, y, r, color, light = [0.3, 0.3], bands, spin = 0, glow, dark }) => (
  <g>
    <defs>
      <radialGradient id={`${id}-b`} cx={light[0]} cy={light[1]} r="0.9">
        <stop offset="0" stopColor={shade(color, 0.35)} />
        <stop offset="0.5" stopColor={color} />
        <stop offset="1" stopColor={dark ?? shade(color, -0.7)} />
      </radialGradient>
      <radialGradient id={`${id}-t`} cx={light[0]} cy={light[1]} r="0.95">
        <stop offset="0.45" stopColor="#000" stopOpacity={0} />
        <stop offset="1" stopColor="#000" stopOpacity={0.6} />
      </radialGradient>
      <clipPath id={`${id}-c`}><circle cx={x} cy={y} r={r} /></clipPath>
      {glow && (
        <radialGradient id={`${id}-g`}>
          <stop offset="0.55" stopColor={glow} stopOpacity={0.55} />
          <stop offset="0.7" stopColor={glow} stopOpacity={0.18} />
          <stop offset="1" stopColor={glow} stopOpacity={0} />
        </radialGradient>
      )}
    </defs>
    {glow && <circle cx={x} cy={y} r={r * 1.45} fill={`url(#${id}-g)`} />}
    <circle cx={x} cy={y} r={r} fill={`url(#${id}-b)`} />
    {bands && (
      <g clipPath={`url(#${id}-c)`} opacity={0.32}>
        {bands.map((b, i) => {
          const yy = y - r + b.off * 2 * r;
          const w = r * (0.08 + (i % 3) * 0.05);
          const wave = Array.from({ length: 13 }, (_, k) => {
            const xx = x - r + (k / 12) * 2 * r;
            return `${xx.toFixed(1)},${(yy + Math.sin(k * 0.9 + spin + i) * r * 0.03).toFixed(1)}`;
          }).join(' ');
          return <polyline key={i} points={wave} fill="none" stroke={b.c} strokeWidth={w} strokeLinecap="round" />;
        })}
      </g>
    )}
    <circle cx={x} cy={y} r={r} fill={`url(#${id}-t)`} />
  </g>
);

export const Gen: Generator = ({ s, f }) => {
  const e = s.energy;
  const T = f / 150;
  const id = s.id;

  switch (s.variant % 3) {
    // ---------------------------------------------------------------- 0 : planétaire clair (orbites inclinées, planètes qui passent devant / derrière)
    case 0: {
      const navy = acc(s, 1), sunC = acc(s, 0);
      const cx = 700, cy = 360, tilt = -14;
      const orbits = [
        { a: 200, b: 62, sp: 1.0, r: 18, c: acc(s, 3) },
        { a: 310, b: 96, sp: 0.6, r: 30, c: navy, ring: true },
        { a: 430, b: 134, sp: 0.4, r: 22, c: acc(s, 2) },
        { a: 540, b: 170, sp: 0.25, r: 14, c: acc(s, 4) },
      ];
      const bodies = orbits.map((o, k) => {
        const ang = T * TAU * o.sp * e * 0.8 + k * 1.7;
        const x = Math.cos(ang) * o.a, y = Math.sin(ang) * o.b;
        return { ...o, x, y, front: Math.sin(ang) > 0, k, ang };
      });
      const rad = (tilt * Math.PI) / 180;
      const P = (x: number, y: number) => [cx + x * Math.cos(rad) - y * Math.sin(rad), cy + x * Math.sin(rad) + y * Math.cos(rad)];
      const drawBody = (b: (typeof bodies)[number]) => {
        const [x, y] = P(b.x, b.y);
        const depth = 0.85 + (Math.sin(b.ang) + 1) * 0.12;
        const r = b.r * depth;
        return (
          <g key={b.k}>
            {/* traînée */}
            {Array.from({ length: 8 }, (_, i) => {
              const a2 = b.ang - (i + 1) * 0.06;
              const [tx, ty] = P(Math.cos(a2) * b.a, Math.sin(a2) * b.b);
              return <circle key={i} cx={tx} cy={ty} r={r * 0.35 * (1 - i / 8)} fill={b.c} opacity={0.25 * (1 - i / 8)} />;
            })}
            {b.ring && <ellipse cx={x} cy={y} rx={r * 1.9} ry={r * 0.5} fill="none" stroke={sunC} strokeWidth={3} transform={`rotate(${tilt - 10} ${x} ${y})`} opacity={0.9} />}
            <Planet id={`${id}-p${b.k}`} x={x} y={y} r={r} color={b.c} light={[0.2, 0.4]} />
          </g>
        );
      };
      return (
        <AbsoluteFill>
          <svg width={1280} height={720} viewBox="0 0 1280 720">
            <defs>
              <radialGradient id={`${id}-bg`} cx="0.55" cy="0.5" r="0.8"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor={mix(s.bg, acc(s, 4), 0.25)} /></radialGradient>
              <radialGradient id={`${id}-sg`}><stop offset="0.3" stopColor={sunC} stopOpacity={0.6} /><stop offset="1" stopColor={sunC} stopOpacity={0} /></radialGradient>
            </defs>
            <rect width={1280} height={720} fill={`url(#${id}-bg)`} />
            <Stars s={s} f={f} n={60} color={navy} cross />
            {/* grande planète d'avant-plan */}
            <Planet id={`${id}-big`} x={110} y={690} r={260} color={navy} light={[0.7, 0.2]} bands={[{ c: acc(s, 4), off: 0.2 }, { c: acc(s, 3), off: 0.32 }, { c: acc(s, 4), off: 0.45 }]} spin={T * TAU} />
            {orbits.map((o, k) => <ellipse key={k} cx={cx} cy={cy} rx={o.a} ry={o.b} transform={`rotate(${tilt} ${cx} ${cy})`} fill="none" stroke={navy} strokeOpacity={0.22} strokeWidth={1.5} strokeDasharray={k % 2 ? '4 8' : undefined} />)}
            {bodies.filter((b) => !b.front).map(drawBody)}
            <circle cx={cx} cy={cy} r={110 + Math.sin(T * TAU * 2) * 8} fill={`url(#${id}-sg)`} />
            <Planet id={`${id}-sun`} x={cx} y={cy} r={70} color={sunC} dark={acc(s, 3)} light={[0.35, 0.35]} />
            {bodies.filter((b) => b.front).map(drawBody)}
          </svg>
        </AbsoluteFill>
      );
    }
    // ---------------------------------------------------------------- 1 : géante gazeuse, lune en orbite et comète, nébuleuse
    case 1: {
      const pc = acc(s, 0), green = acc(s, 1);
      const px = 560, py = 380, pr = 210;
      const ma = T * TAU * e * 0.7;
      const mx = px + Math.cos(ma) * 380, my = py + Math.sin(ma) * 90 - 40;
      const front = Math.sin(ma) > 0;
      const moon = <Planet id={`${id}-moon`} x={mx} y={my} r={28 + (front ? 6 : 0) * Math.sin(ma)} color={acc(s, 3)} light={[0.2, 0.3]} />;
      const cp = (T * 1.3 * e) % 1;
      const cx = 1350 - cp * 1100, cyy = 40 + cp * 260;
      return (
        <AbsoluteFill>
          <svg width={1280} height={720} viewBox="0 0 1280 720">
            <defs>
              <radialGradient id={`${id}-n1`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor={pc} stopOpacity={0.45} /><stop offset="1" stopColor={pc} stopOpacity={0} /></radialGradient>
              <radialGradient id={`${id}-n2`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor={green} stopOpacity={0.22} /><stop offset="1" stopColor={green} stopOpacity={0} /></radialGradient>
              <linearGradient id={`${id}-tail`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={green} stopOpacity={0.9} /><stop offset="1" stopColor={green} stopOpacity={0} /></linearGradient>
            </defs>
            <rect width={1280} height={720} fill={s.bg} />
            <ellipse cx={1000 + Math.sin(T * TAU) * 20} cy={200} rx={480} ry={300} fill={`url(#${id}-n1)`} transform={`rotate(${-20 + T * 10} 1000 200)`} />
            <ellipse cx={250} cy={560 + Math.cos(T * TAU) * 15} rx={420} ry={240} fill={`url(#${id}-n2)`} />
            <ellipse cx={900} cy={600} rx={300} ry={160} fill={`url(#${id}-n1)`} opacity={0.6} />
            <Stars s={s} f={f} n={140} color={s.fg} drift={0.15 * e} />
            {/* comète */}
            <g transform={`translate(${cx} ${cyy}) rotate(${(Math.atan2(260, -1100) * 180) / Math.PI + 180})`}>
              <path d="M0 -6 L 260 -1 L 260 1 L 0 6 Z" fill={`url(#${id}-tail)`} />
              <circle r={6} fill="#ffffff" />
              <circle r={14} fill={green} opacity={0.3} />
            </g>
            <g transform={`rotate(-8 ${px} ${py})`}>
              <ellipse cx={px} cy={py} rx={pr * 1.75} ry={pr * 0.34} fill="none" stroke={shade(pc, 0.2)} strokeWidth={10} opacity={0.5} />
              <ellipse cx={px} cy={py} rx={pr * 1.55} ry={pr * 0.28} fill="none" stroke={green} strokeWidth={3} opacity={0.4} />
            </g>
            {!front && moon}
            <Planet id={`${id}-gp`} x={px} y={py} r={pr} color={mix(pc, s.bg, 0.15)} light={[0.3, 0.25]} glow={pc} spin={T * TAU * e}
              bands={[0.18, 0.3, 0.42, 0.5, 0.62, 0.75, 0.86].map((off, i) => ({ c: i % 3 === 0 ? green : i % 2 ? shade(pc, 0.4) : acc(s, 2), off }))} />
            {/* anneau : moitié avant par-dessus la planète */}
            <defs><clipPath id={`${id}-front`}><rect x={0} y={py} width={1280} height={400} transform={`rotate(-8 ${px} ${py})`} /></clipPath></defs>
            <g clipPath={`url(#${id}-front)`} transform={`rotate(-8 ${px} ${py})`}>
              <ellipse cx={px} cy={py} rx={pr * 1.75} ry={pr * 0.34} fill="none" stroke={shade(pc, 0.45)} strokeWidth={10} opacity={0.75} />
              <ellipse cx={px} cy={py} rx={pr * 1.55} ry={pr * 0.28} fill="none" stroke={green} strokeWidth={3} opacity={0.6} />
            </g>
            {front && moon}
          </svg>
        </AbsoluteFill>
      );
    }
    // ---------------------------------------------------------------- 2 : galaxie spirale en rotation + étoiles filantes
    default: {
      const core = acc(s, 0), arm = acc(s, 1);
      const gx = 640, gy = 360;
      const N = 900;
      const rot = T * TAU * 0.35 * e;
      const dots: React.ReactNode[] = [];
      for (let i = 0; i < N; i++) {
        const armI = i % 3;
        const rr = Math.pow(rnd(s, i), 0.7);
        const rad = 20 + rr * 560;
        const spread = (rnd(s, i + 900) - 0.5) * 0.9 * (1 - rr * 0.4);
        const a = armI * (TAU / 3) + rr * 4.2 + spread + rot * (1.6 - rr);
        const x = gx + Math.cos(a) * rad;
        const y = gy + Math.sin(a) * rad * 0.42 - (Math.cos(a) * rad) * 0.18;
        const c = mix('#ffffff', mix(core, arm, clamp(rr * 1.3)), clamp(rr * 2));
        const tw = 0.6 + 0.4 * Math.sin(f * 0.2 + i);
        dots.push(<circle key={i} cx={x} cy={y} r={1.2 + rnd(s, i + 50) * 3.2 * (1 - rr * 0.5)} fill={c} opacity={(0.45 + 0.55 * (1 - rr)) * tw} />);
      }
      const shooters = [0, 1, 2].map((k) => {
        const per = 150 / 3;
        const p = ((f + k * per * 0.6 + rnd(s, k) * 30) % per) / per;
        if (p > 0.45) return null;
        const q = p / 0.45;
        const sx = 100 + rnd(s, k + 10) * 1000 + q * 380, sy = 40 + rnd(s, k + 20) * 200 + q * 180;
        return <line key={k} x1={sx} y1={sy} x2={sx - 140} y2={sy - 66} stroke={`url(#${id}-sh)`} strokeWidth={2.5} strokeLinecap="round" opacity={Math.sin(q * Math.PI)} />;
      });
      return (
        <AbsoluteFill>
          <svg width={1280} height={720} viewBox="0 0 1280 720">
            <defs>
              <radialGradient id={`${id}-core`}><stop offset="0" stopColor="#ffffff" stopOpacity={0.95} /><stop offset="0.15" stopColor={core} stopOpacity={0.7} /><stop offset="0.5" stopColor={arm} stopOpacity={0.18} /><stop offset="1" stopColor={arm} stopOpacity={0} /></radialGradient>
              <linearGradient id={`${id}-sh`} x1="1" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor={core} stopOpacity={0} /></linearGradient>
            </defs>
            <rect width={1280} height={720} fill={s.bg} />
            <Stars s={s} f={f} n={160} color={acc(s, 4)} />
            <ellipse cx={gx} cy={gy} rx={620} ry={300} fill={`url(#${id}-core)`} opacity={0.5} transform={`rotate(-12 ${gx} ${gy})`} />
            {dots}
            <ellipse cx={gx} cy={gy} rx={150 + Math.sin(T * TAU * 2) * 10} ry={80} fill={`url(#${id}-core)`} transform={`rotate(-12 ${gx} ${gy})`} />
            {shooters}
          </svg>
        </AbsoluteFill>
      );
    }
  }
};
