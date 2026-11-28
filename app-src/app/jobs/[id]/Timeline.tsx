'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import type { TrackMix } from '@/lib/types';
import { FPS, PEAK_RATE } from './engine';
import css from './Timeline.module.css';

// Timeline façon logiciel de motion design : règle (secondes / frames à 30 fps), zoom, défilement, tête de lecture,
// pistes Voix / Musique (formes d'onde) et couloirs de bruitages (blocs déplaçables, chevauchements → couloirs supplémentaires).

export interface TLClip { key: string; at: number; dur: number; kind: string; label: string; url: string | null; muted: boolean; replaced: boolean; added: boolean }

const HEAD = 176; // largeur des en-têtes de piste
const H = { ruler: 30, voice: 68, music: 52, lane: 46 };
export const MIN_PPS = 4;
export const MAX_PPS = 800;

export const fmtTC = (s: number) => {
  const f = Math.round(Math.max(0, s) * FPS);
  const sec = Math.floor(f / FPS);
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}:${String(f % FPS).padStart(2, '0')}`;
};
const fmtRuler = (s: number, step: number) => {
  const f = Math.round(s * FPS);
  const sec = Math.floor(f / FPS);
  const base = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  return step < 1 ? `${base}:${String(f % FPS).padStart(2, '0')}` : base;
};
const fmtDb = (t: TrackMix) => (t.muted ? 'muted' : `${t.db > 0 ? '+' : ''}${t.db.toFixed(1)} dB`);

/** Couloirs : premier couloir libre pour chaque bloc (ordre chronologique). */
export function assignLanes(clips: { key: string; at: number; dur: number }[]) {
  const ends: number[] = [];
  const lane = new Map<string, number>();
  for (const c of [...clips].sort((a, b) => a.at - b.at || a.key.localeCompare(b.key))) {
    let i = ends.findIndex((e) => e <= c.at + 1e-4);
    if (i < 0) { i = ends.length; ends.push(0); }
    ends[i] = c.at + c.dur;
    lane.set(c.key, i);
  }
  return { lane, count: Math.max(1, ends.length) };
}

/** Pas de graduation lisible pour un zoom donné. */
function tickSteps(pps: number) {
  const steps = [1 / FPS, 2 / FPS, 5 / FPS, 10 / FPS, 0.5, 1, 2, 5, 10, 15, 30, 60];
  const major = steps.find((s) => s * pps >= 70) ?? 60;
  const minor = [...steps].reverse().find((s) => s < major && s * pps >= 9 && Math.abs(major / s - Math.round(major / s)) < 1e-6);
  return { major, minor };
}

function drawWave(cv: HTMLCanvasElement | null, pk: Float32Array | null, t0: number, pps: number, color: string, gain = 1) {
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  if (!pk) return;
  g.fillStyle = color;
  const mid = h / 2;
  const per = PEAK_RATE / pps; // tranches de crêtes par pixel
  for (let x = 0; x < w; x++) {
    const a = Math.floor((t0 + x / pps) * PEAK_RATE);
    if (a >= pk.length) break;
    if (a < 0) continue;
    const b = Math.min(pk.length, Math.max(a + 1, Math.floor(a + per)));
    let m = 0;
    for (let i = a; i < b; i++) if (pk[i] > m) m = pk[i];
    const v = Math.max(0.5, Math.min(1, m * gain) * (mid - 2));
    g.fillRect(x, mid - v, 1, v * 2);
  }
}

const cssVar = (el: Element | null, name: string, fb: string) => (el ? getComputedStyle(el).getPropertyValue(name).trim() || fb : fb);

/** Forme d'onde d'une piste longue : canevas « collant » de la largeur visible, redessiné au défilement. */
function TrackWave({ pk, t0, pps, width, gain, muted, color }: { pk: Float32Array | null; t0: number; pps: number; width: number; gain: number; muted: boolean; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { drawWave(ref.current, pk, t0, pps, cssVar(ref.current, muted ? '--line' : color, '#2f6b4f'), gain); }, [pk, t0, pps, width, gain, muted, color]);
  return <canvas ref={ref} className={css.wave} style={{ width }} />;
}

function ClipWave({ pk, pps, width }: { pk: Float32Array | null; pps: number; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { drawWave(ref.current, pk, 0, pps, ref.current ? getComputedStyle(ref.current).color : '#444', 1); }, [pk, pps, width]);
  return <canvas ref={ref} className={css.clipWave} style={{ width: Math.min(width, 6000) }} />;
}

function Header({ name, sub, t, onChange, height }: { name: string; sub?: string; t: TrackMix; onChange: (t: TrackMix, coalesce?: boolean) => void; height: number }) {
  return (
    <div className={`${css.head}${t.muted ? ` ${css.headMuted}` : ''}`} style={{ height }}>
      <div className={css.headTop}>
        <strong>{name}</strong>
        {sub && <span className={css.headSub}>{sub}</span>}
        <button className={`${css.mute}${t.muted ? ` ${css.on}` : ''}`} onClick={() => onChange({ ...t, muted: !t.muted })} title={t.muted ? 'Unmute' : 'Mute'}>M</button>
      </div>
      <div className={css.headVol}>
        <input type="range" min={-24} max={12} step={0.5} value={t.db} onChange={(e) => onChange({ ...t, db: Number(e.target.value) }, true)} onDoubleClick={() => onChange({ ...t, db: 0 })} title="Track volume · double-click: 0 dB" />
        <span>{fmtDb(t)}</span>
      </div>
    </div>
  );
}

export function Timeline(p: {
  total: number; pps: number; setPps: (v: number) => void; pos: number; playing: boolean; onSeek: (t: number) => void;
  clips: TLClip[]; selected: string | null; onSelect: (k: string | null) => void; onMove: (key: string, at: number) => void;
  voicePk: Float32Array | null; musicPk: Float32Array | null; clipPk: (url: string | null) => Float32Array | null;
  voice: TrackMix; music: TrackMix; sfx: TrackMix; hasMusic: boolean; sfxCount: number;
  onTrack: (k: 'voice' | 'music' | 'sfx', t: TrackMix, coalesce?: boolean) => void;
}) {
  const { total, pps, pos } = p;
  const scroller = useRef<HTMLDivElement>(null);
  const [sl, setSl] = useState(0);
  const [vw, setVw] = useState(800);
  const [drag, setDrag] = useState<{ key: string; at: number } | null>(null);
  const dragRef = useRef<{ key: string; x0: number; at0: number; moved: boolean; id: number } | null>(null);
  const pendingScroll = useRef<number | null>(null);
  const laneW = Math.max(1, total * pps);
  const visW = Math.max(1, Math.min(vw - HEAD, laneW));
  const t0 = sl / pps;

  // Couloirs calculés sur les positions enregistrées : un bloc en cours de déplacement garde son couloir.
  const { lane, count } = useMemo(() => assignLanes(p.clips), [p.clips]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVw(el.clientWidth));
    ro.observe(el);
    setVw(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Zoom conservé autour du point visé (molette) ou de la tête de lecture (curseur).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && pendingScroll.current != null) { el.scrollLeft = pendingScroll.current; pendingScroll.current = null; setSl(el.scrollLeft); }
  }, [pps]);

  const zoomAt = (next: number, anchorX: number) => {
    const el = scroller.current;
    const v = Math.max(MIN_PPS, Math.min(MAX_PPS, next));
    if (!el || v === pps) return;
    const t = (el.scrollLeft + anchorX) / pps;
    pendingScroll.current = Math.max(0, t * v - anchorX);
    p.setPps(v);
  };
  const zoomRef = useRef(zoomAt);
  zoomRef.current = zoomAt;
  const ppsRef = useRef(pps);
  ppsRef.current = pps;

  // Ctrl/Cmd + molette = zoom (écouteur non passif pour bloquer le zoom du navigateur).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomRef.current(ppsRef.current * Math.exp(-e.deltaY * 0.004), Math.max(0, e.clientX - r.left - HEAD));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Suivi de la tête de lecture pendant la lecture.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !p.playing || dragRef.current) return;
    const x = pos * pps;
    if (x > el.scrollLeft + (vw - HEAD) - 40 || x < el.scrollLeft) el.scrollLeft = Math.max(0, x - 40);
  }, [pos, pps, vw, p.playing]);

  const timeAt = (clientX: number) => {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(total, (clientX - r.left - HEAD + el.scrollLeft) / pps));
  };

  // Règle : clic / glisser = déplacer la tête de lecture (calée sur les frames).
  const scrub = (e: RPE<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const go = (x: number) => p.onSeek(Math.round(timeAt(x) * FPS) / FPS);
    go(e.clientX);
    const move = (ev: PointerEvent) => go(ev.clientX);
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const clipDown = (e: RPE<HTMLDivElement>, c: TLClip) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    p.onSelect(c.key);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { key: c.key, x0: e.clientX, at0: c.at, moved: false, id: e.pointerId };
  };
  const clipMove = (e: RPE<HTMLDivElement>, c: TLClip) => {
    const d = dragRef.current;
    if (!d || d.key !== c.key || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < 3) return;
    d.moved = true;
    let at = Math.max(0, Math.min(total - 0.05, d.at0 + dx / pps));
    if (!e.altKey) {
      at = Math.round(at * FPS) / FPS;
      // Aimant : début ou fin du bloc sur la tête de lecture.
      if (Math.abs(at - pos) * pps < 8) at = pos;
      else if (Math.abs(at + c.dur - pos) * pps < 8) at = Math.max(0, pos - c.dur);
    }
    setDrag({ key: c.key, at });
  };
  const clipUp = (e: RPE<HTMLDivElement>, c: TLClip) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.key !== c.key) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* déjà relâché */ }
    if (d.moved && drag && drag.key === c.key) p.onMove(c.key, Math.round(drag.at * 1000) / 1000);
    setDrag(null);
  };

  // Graduations visibles uniquement.
  const ticks = useMemo(() => {
    const { major, minor } = tickSteps(pps);
    const a = t0, b = t0 + visW / pps;
    const out: { x: number; major: boolean; label?: string }[] = [];
    const step = minor ?? major;
    const ratio = Math.round(major / step);
    for (let i = Math.floor(a / step); i * step <= Math.min(total, b) + 1e-9; i++) {
      if (i < 0) continue;
      const t = i * step;
      const isMajor = i % ratio === 0;
      out.push({ x: t * pps, major: isMajor, label: isMajor ? fmtRuler(t, major) : undefined });
    }
    return out;
  }, [pps, t0, visW, total]);

  const sfxH = count * H.lane;
  const clipH = H.lane - 8;
  const lanesTop = H.ruler + H.voice + (p.hasMusic ? H.music : 0);
  const bodyH = lanesTop + sfxH;

  return (
    <div className={css.tlWrap}>
      <div className={css.tlBar}>
        <span className={css.zoomLbl}>Zoom</span>
        <button className={css.iconBtn} onClick={() => zoomAt(pps / 1.5, Math.max(0, pos * pps - sl))} title="Zoom out">−</button>
        <input
          className={css.zoom} type="range" min={0} max={1000} step={1}
          value={Math.round((Math.log(pps / MIN_PPS) / Math.log(MAX_PPS / MIN_PPS)) * 1000)}
          onChange={(e) => { const v = MIN_PPS * Math.pow(MAX_PPS / MIN_PPS, Number(e.target.value) / 1000); const ax = pos * pps - sl; zoomAt(v, ax >= 0 && ax <= visW ? ax : visW / 2); }}
          title="Zoom (Ctrl/Cmd + wheel on the timeline)"
        />
        <button className={css.iconBtn} onClick={() => zoomAt(pps * 1.5, Math.max(0, pos * pps - sl))} title="Zoom in">+</button>
        <button className={css.textBtn} onClick={() => { const fit = Math.max(MIN_PPS, (vw - HEAD - 8) / total); pendingScroll.current = 0; p.setPps(fit); if (fit === pps && scroller.current) scroller.current.scrollLeft = 0; }} title="Show the whole video">Fit</button>
        <span className={css.zoomHint}>{pps * (1 / FPS) >= 4 ? 'frame view' : `${Math.round(pps)} px/s`} · Alt-drag = no snapping</span>
      </div>
      <div className={css.scroller} ref={scroller} onScroll={(e) => setSl(e.currentTarget.scrollLeft)}>
        <div className={css.content} style={{ width: HEAD + laneW, height: bodyH }}>
          {/* Règle */}
          <div className={css.row} style={{ height: H.ruler }}>
            <div className={`${css.head} ${css.headRuler}`} style={{ height: H.ruler }}>
              <span className={css.tc}>{fmtTC(pos)}</span>
              <span className={css.tcTotal}>/ {fmtTC(total)}</span>
            </div>
            <div className={css.ruler} style={{ width: laneW }} onPointerDown={scrub}>
              {ticks.map((t, i) => (
                <div key={i} className={t.major ? css.tickMajor : css.tick} style={{ left: t.x }}>{t.label && <span>{t.label}</span>}</div>
              ))}
            </div>
          </div>

          {/* Voix */}
          <div className={css.row} style={{ height: H.voice }}>
            <Header name="Voice" t={p.voice} onChange={(t, c) => p.onTrack('voice', t, c)} height={H.voice} />
            <div className={`${css.lane} ${css.laneVoice}`} style={{ width: laneW }} onPointerDown={(e) => { if (e.button === 0) { p.onSelect(null); p.onSeek(Math.round(timeAt(e.clientX) * FPS) / FPS); } }}>
              <div className={css.stick} style={{ left: HEAD }}>
                <TrackWave pk={p.voicePk} t0={t0} pps={pps} width={visW} gain={1} muted={!!p.voice.muted} color="--accent" />
              </div>
            </div>
          </div>

          {/* Musique */}
          {p.hasMusic && (
            <div className={css.row} style={{ height: H.music }}>
              <Header name="Music" t={p.music} onChange={(t, c) => p.onTrack('music', t, c)} height={H.music} />
              <div className={`${css.lane} ${css.laneMusic}`} style={{ width: laneW }} onPointerDown={(e) => { if (e.button === 0) { p.onSelect(null); p.onSeek(Math.round(timeAt(e.clientX) * FPS) / FPS); } }}>
                <div className={css.stick} style={{ left: HEAD }}>
                  <TrackWave pk={p.musicPk} t0={t0} pps={pps} width={visW} gain={0.8} muted={!!p.music.muted} color="--info" />
                </div>
              </div>
            </div>
          )}

          {/* Bruitages */}
          <div className={css.row} style={{ height: sfxH }}>
            <Header name="Sound effects" sub={`${p.sfxCount}`} t={p.sfx} onChange={(t, c) => p.onTrack('sfx', t, c)} height={sfxH} />
            <div className={`${css.lane} ${css.laneSfx}${p.sfx.muted ? ` ${css.laneMuted}` : ''}`} style={{ width: laneW, height: sfxH }} onPointerDown={(e) => { if (e.button === 0) { p.onSelect(null); p.onSeek(Math.round(timeAt(e.clientX) * FPS) / FPS); } }}>
              {Array.from({ length: count - 1 }, (_, i) => <div key={i} className={css.laneLine} style={{ top: (i + 1) * H.lane }} />)}
              {p.clips.map((c) => {
                const at = drag?.key === c.key ? drag.at : c.at;
                const left = at * pps;
                const w = Math.max(3, c.dur * pps);
                if (left + w < sl - 50 || left > sl + vw + 50) return null; // hors écran
                const l = lane.get(c.key) ?? 0;
                return (
                  <div
                    key={c.key}
                    className={`${css.clip} ${css[`k_${c.kind}`] ?? css.k_other}${p.selected === c.key ? ` ${css.sel}` : ''}${c.muted ? ` ${css.clipMuted}` : ''}${drag?.key === c.key ? ` ${css.dragging}` : ''}`}
                    style={{ left, width: w, top: l * H.lane + 4, height: clipH }}
                    onPointerDown={(e) => clipDown(e, c)}
                    onPointerMove={(e) => clipMove(e, c)}
                    onPointerUp={(e) => clipUp(e, c)}
                    onPointerCancel={() => { dragRef.current = null; setDrag(null); }}
                    title={`${c.label}\n${c.kind} · ${fmtTC(at)} · ${c.dur.toFixed(2)} s${c.replaced ? ' · replaced' : ''}${c.added ? ' · added' : ''}`}
                  >
                    <ClipWave pk={p.clipPk(c.url)} pps={pps} width={w} />
                    {w > 26 && (
                      <div className={css.clipText}>
                        <span className={css.clipKind}>{c.kind}{c.replaced ? ' · new' : ''}{c.added ? ' · +' : ''}</span>
                        <span className={css.clipLabel}>{c.label}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tête de lecture */}
          <div className={css.playhead} style={{ left: HEAD + pos * pps, height: bodyH }}>
            <div className={css.playKnob} onPointerDown={scrub} />
          </div>
          {drag && <div className={css.snapLine} style={{ left: HEAD + drag.at * pps, top: lanesTop, height: sfxH }} />}
        </div>
      </div>
    </div>
  );
}
