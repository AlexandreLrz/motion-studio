'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { AddedSound, Job, MixSettings, SoundEdit, TrackMix } from '@/lib/types';
import { DEFAULT_MIX, effectiveSounds } from '@/lib/types';
import { Engine, FPS, peaks, type EngineClip } from './engine';
import { Timeline, MIN_PPS, MAX_PPS, fmtTC, type TLClip } from './Timeline';
import { Inspector, SoundPicker, type InspClip, type LibItem } from './Inspector';
import css from './Timeline.module.css';

// Éditeur de son : timeline (voix, musique, bruitages déplaçables), inspecteur du bloc sélectionné (volume, remplacement,
// duplication, suppression), ajout de sons de la bibliothèque, annuler/rétablir, aperçu live (Web Audio) synchronisé avec la vidéo.
// Les éditions sont enregistrées dans job.mix puis le serveur remixe (lib/sound.ts mixSound).

export type MixJob = Job & { audio: { sounds: (string | null)[]; music: string | null; files?: Record<string, string>; hasMix: boolean } | null };

const fileUrl = (id: string, rel: string) => `/api/files/jobs/${id}/${rel.split('/').map(encodeURIComponent).join('/')}`;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const snapF = (t: number) => Math.round(t * FPS) / FPS;
const HEAD_W = 176;
const newId = () => Math.random().toString(36).slice(2, 10);

/** Réglages normalisés (sans entrées neutres, champs dans un ordre fixe) pour comparer et enregistrer. */
const norm = (m?: Partial<MixSettings>): MixSettings => {
  const t = (x?: Partial<TrackMix>): TrackMix => ({ db: r1(x?.db ?? 0), ...(x?.muted ? { muted: true } : {}) });
  const sounds: Record<string, SoundEdit> = {};
  for (const k of Object.keys(m?.sounds ?? {}).sort()) {
    const v = m!.sounds![k];
    const e: SoundEdit = t(v);
    if (v.shift && Math.abs(v.shift) >= 0.0005) e.shift = r3(v.shift);
    if (v.file) { e.file = v.file; if (v.gainDb != null) e.gainDb = r1(v.gainDb); if (v.desc) e.desc = v.desc; }
    if (v.removed) e.removed = true;
    if (e.db || e.muted || e.shift || e.file || e.removed) sounds[k] = e;
  }
  const added: AddedSound[] = (m?.added ?? []).map((a) => ({ id: a.id, at: r3(a.at), dur: r3(a.dur), kind: a.kind, label: a.label, file: a.file, gainDb: r1(a.gainDb), ...t(a), ...(a.desc ? { desc: a.desc } : {}) }));
  return { voice: t(m?.voice), music: t(m?.music), sfx: t(m?.sfx), sounds, ...(added.length ? { added } : {}) };
};
const same = (a: MixSettings, b: MixSettings) => JSON.stringify(a) === JSON.stringify(b);

export function Mixer({ job, videoRef, busy }: { job: MixJob; videoRef: RefObject<HTMLVideoElement | null>; busy: boolean }) {
  const sound = job.sound!;
  const total = job.voice.duration + 0.6;
  const savedKey = JSON.stringify(norm(job.mix));
  const savedMix = useMemo(() => JSON.parse(savedKey) as MixSettings, [savedKey]);
  const [mix, setMixState] = useState<MixSettings>(savedMix);
  const mixRef = useRef(mix);
  const past = useRef<MixSettings[]>([]);
  const future = useRef<MixSettings[]>([]);
  const lastCo = useRef({ key: '', t: 0 });
  const [, bump] = useState(0);
  const [mode, setMode] = useState<'live' | 'final'>('live');
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [loading, setLoading] = useState('Loading tracks…');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [working, setWorking] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pps, setPps] = useState(20);
  const [extraUrls, setExtraUrls] = useState<Record<string, string>>({});
  const engine = useRef<Engine | null>(null);
  const pk = useRef(new Map<string, Float32Array>());
  const [voicePk, setVoicePk] = useState<Float32Array | null>(null);
  const [musicPk, setMusicPk] = useState<Float32Array | null>(null);
  const ourSeek = useRef(false);
  const wrap = useRef<HTMLDivElement>(null);
  const dirty = !same(mix, savedMix);
  const buildKey = `${sound.builtAt}|${sound.sounds.length}`;

  const setMix = (m: MixSettings) => { mixRef.current = m; setMixState(m); };

  /** Toute édition passe par ici (pile d'annulation ; `co` regroupe les réglages continus d'un même contrôle). */
  const commit = useCallback((fn: (m: MixSettings) => MixSettings, co?: string) => {
    const cur = mixRef.current;
    const next = norm(fn(cur));
    if (same(next, cur)) return;
    const now = Date.now();
    const merge = !!co && lastCo.current.key === co && now - lastCo.current.t < 1200;
    if (!merge) { past.current.push(cur); if (past.current.length > 200) past.current.shift(); }
    future.current = [];
    lastCo.current = { key: co ?? '', t: now };
    setMix(next);
    bump((x) => x + 1);
  }, []);
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(mixRef.current); lastCo.current = { key: '', t: 0 }; setMix(p); bump((x) => x + 1); };
  const redo = () => { const f = future.current.pop(); if (!f) return; past.current.push(mixRef.current); lastCo.current = { key: '', t: 0 }; setMix(f); bump((x) => x + 1); };

  // Réglages enregistrés → état local, tant que l'utilisateur n'a rien modifié.
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => { if (!dirtyRef.current) setMix(savedMix); }, [savedMix]);

  // Zoom initial : toute la vidéo dans la largeur.
  useLayoutEffect(() => {
    const el = wrap.current;
    const cs = el ? getComputedStyle(el) : null;
    const w = el && cs ? el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2 : 900;
    setPps(Math.max(MIN_PPS, Math.min(MAX_PPS, (w - HEAD_W - 10) / total)));
  }, [total]);

  // URLs des fichiers (sons d'origine, remplacements, ajouts).
  const urls = useMemo(() => {
    const u: Record<string, string> = { ...(job.audio?.files ?? {}), ...extraUrls };
    sound.sounds.forEach((s, i) => { const x = job.audio?.sounds[i]; if (x) u[s.file] = x; });
    return u;
  }, [job.audio, sound.sounds, extraUrls]);

  const eff = useMemo(() => effectiveSounds(sound.sounds, mix), [sound.sounds, mix]);
  const visible = useMemo(() => eff.filter((s) => !s.removed), [eff]);

  // Moteur audio + formes d'onde (chargés dès l'ouverture).
  useEffect(() => {
    const e = new Engine(total, sound.voiceGainDb ?? 0, sound.speechDb ?? -20);
    engine.current = e;
    e.onBuffer = (url) => { const b = e.buffer(url); if (b) { pk.current.set(url, peaks(b)); bump((x) => x + 1); } };
    let alive = true;
    setLoading('Loading tracks…');
    e.loadBase(fileUrl(job.id, job.voice.file), job.audio?.music ?? null)
      .then(() => { if (!alive) return; setVoicePk(e.voice ? peaks(e.voice) : null); setMusicPk(e.music ? peaks(e.music) : null); setLoading(''); })
      .catch((x) => { if (alive) { setLoading(''); setErr(`Could not load the tracks: ${(x as Error).message}`); } });
    return () => { alive = false; e.stop(); e.stopSolo(); void e.ctx.close(); if (engine.current === e) engine.current = null; setPlaying(false); };
  }, [buildKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nouveau mix enregistré → mix.wav à recharger.
  useEffect(() => { if (engine.current) engine.current.final = null; }, [sound.mixedAt]);

  // Chaque édition est aussitôt reflétée dans l'aperçu.
  const engineClips: EngineClip[] = useMemo(() => visible.map((s) => ({ key: s.key, at: s.at, dur: s.dur, url: urls[s.file] ?? null, gainDb: s.gainDb, db: s.db, muted: s.muted })), [visible, urls]);
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    e.setClips(engineClips);
    for (const c of engineClips) if (c.url && !e.buffer(c.url)) void e.load(c.url);
  }, [engineClips, buildKey]);
  useEffect(() => { engine.current?.setTracks({ voice: mix.voice, music: mix.music, sfx: mix.sfx }); }, [mix.voice, mix.music, mix.sfx, buildKey]);

  const seekVideo = (t: number) => {
    const v = videoRef.current;
    if (!v || Math.abs(v.currentTime - t) < 0.02) return;
    ourSeek.current = true;
    v.currentTime = t;
  };

  const ensureFinal = async (e: Engine) => {
    if (e.final) return;
    setLoading('Loading the saved mix…');
    try { e.final = await e.decode(`${fileUrl(job.id, 'audio/mix.wav')}?v=${encodeURIComponent(sound.mixedAt ?? sound.builtAt)}`); } finally { setLoading(''); }
  };

  const play = async (from = pos, m = mode) => {
    const e = engine.current;
    if (!e) return;
    try {
      setErr('');
      if (m === 'final') await ensureFinal(e);
      await e.ctx.resume();
      e.mode = m;
      const start = from >= total - 0.05 ? 0 : from;
      const v = videoRef.current;
      if (v) { v.muted = true; seekVideo(start); void v.play().catch(() => undefined); }
      e.start(start);
      setPlaying(true);
    } catch (x) {
      setErr(`Preview failed: ${(x as Error).message}`);
    }
  };

  const pause = () => {
    const e = engine.current;
    if (!e) return;
    e.stop();
    setPos(e.pos());
    setPlaying(false);
    const v = videoRef.current;
    if (v) { v.pause(); v.muted = false; }
  };

  const seek = (t: number) => {
    const x = Math.max(0, Math.min(total, t));
    setPos(x);
    seekVideo(x);
    engine.current?.seek(x);
  };

  // Horloge : le moteur audio est maître, la vidéo suit.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const e = engine.current;
      if (!e) return;
      const p = e.pos();
      if (p >= total) { e.stop(false); setPlaying(false); setPos(0); const v = videoRef.current; if (v) { v.pause(); v.muted = false; } return; }
      setPos(p);
      const v = videoRef.current;
      if (v && !v.seeking && Math.abs(v.currentTime - p) > 0.15) seekVideo(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]); // eslint-disable-line react-hooks/exhaustive-deps

  // Commandes natives du lecteur pendant l'aperçu : pause → pause, déplacement → l'audio suit.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onPause = () => { if (engine.current?.playing && !v.ended) pause(); };
    const onSeeking = () => {
      if (ourSeek.current) return;
      setPos(v.currentTime);
      if (engine.current?.playing) engine.current.seek(v.currentTime);
    };
    const onSeeked = () => { ourSeek.current = false; };
    v.addEventListener('pause', onPause);
    v.addEventListener('seeking', onSeeking);
    v.addEventListener('seeked', onSeeked);
    return () => { v.removeEventListener('pause', onPause); v.removeEventListener('seeking', onSeeking); v.removeEventListener('seeked', onSeeked); };
  }); // ré-attaché à chaque rendu : le <video> change avec le dernier rendu

  const switchMode = (m: 'live' | 'final') => {
    setMode(m);
    if (playing) void play(engine.current?.pos() ?? pos, m);
  };

  // ---------- éditions ----------
  const find = (key: string | null) => (key ? eff.find((s) => s.key === key && !s.removed) ?? null : null);
  const sel = find(selected);

  const patchClip = (key: string, fn: (e: SoundEdit) => SoundEdit, co?: string) => commit((m) => {
    if (key.startsWith('a:')) {
      const id = key.slice(2);
      return { ...m, added: (m.added ?? []).map((a) => (a.id === id ? { ...a, ...fn({ db: a.db, muted: a.muted }) } : a)) };
    }
    return { ...m, sounds: { ...m.sounds, [key]: fn(m.sounds[key] ?? { db: 0 }) } };
  }, co);

  const moveClip = (key: string, at: number, co?: string) => {
    const t = r3(Math.max(0, Math.min(total - 0.05, at)));
    if (key.startsWith('a:')) {
      const id = key.slice(2);
      commit((m) => ({ ...m, added: (m.added ?? []).map((a) => (a.id === id ? { ...a, at: t } : a)) }), co);
    } else {
      const p = eff.find((s) => s.key === key);
      if (p?.index == null) return;
      const orig = sound.sounds[p.index].at;
      commit((m) => ({ ...m, sounds: { ...m.sounds, [key]: { ...(m.sounds[key] ?? { db: 0 }), shift: r3(t - orig) } } }), co);
    }
  };

  const deleteClip = (key: string) => {
    if (key.startsWith('a:')) { const id = key.slice(2); commit((m) => ({ ...m, added: (m.added ?? []).filter((a) => a.id !== id) })); }
    else commit((m) => ({ ...m, sounds: { ...m.sounds, [key]: { ...(m.sounds[key] ?? { db: 0 }), removed: true } } }));
    setSelected(null);
  };

  const resetClip = (key: string) => {
    if (key.startsWith('a:')) patchClip(key, () => ({ db: 0 }));
    else commit((m) => { const s = { ...m.sounds }; delete s[key]; return { ...m, sounds: s }; });
  };

  const duplicateClip = (key: string) => {
    const c = find(key);
    if (!c) return;
    const id = newId();
    const at = r3(Math.max(0, Math.min(total - 0.05, snapF(pos))));
    commit((m) => ({ ...m, added: [...(m.added ?? []), { id, at, dur: r3(Math.min(c.dur, total - at)), kind: c.kind, label: `${c.label} (copy)`.slice(0, 200), file: c.file, gainDb: c.gainDb, db: c.db, ...(c.muted ? { muted: true } : {}), ...(c.desc ? { desc: c.desc } : {}) }] }));
    setSelected(`a:${id}`);
  };

  const level = async (file: string, kind: string, dur?: number) => {
    const r = await fetch(`/api/jobs/${job.id}/sounds/level`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file, kind, dur }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? 'Could not level this sound');
    return j as { gainDb: number; duration: number; url: string | null };
  };

  const replaceClip = async (key: string, s: LibItem) => {
    const c = find(key);
    if (!c) return;
    setWorking('Levelling the new sound under the voice…');
    setErr('');
    try {
      const r = await level(s.file, c.kind, c.dur);
      const url = s.url ?? r.url;
      if (url) setExtraUrls((u) => ({ ...u, [s.file]: url }));
      const origFile = c.index != null ? sound.sounds[c.index].file : null;
      if (key.startsWith('a:')) {
        const id = key.slice(2);
        commit((m) => ({ ...m, added: (m.added ?? []).map((a) => (a.id === id ? { ...a, file: s.file, gainDb: r.gainDb, desc: s.desc } : a)) }));
      } else {
        patchClip(key, (e) => {
          const { file: _f, gainDb: _g, desc: _d, ...rest } = e;
          return s.file === origFile ? rest : { ...rest, file: s.file, gainDb: r.gainDb, desc: s.desc };
        });
      }
    } catch (x) { setErr((x as Error).message); } finally { setWorking(''); }
  };

  const addSound = async (s: LibItem) => {
    setWorking('Levelling the sound under the voice…');
    setErr('');
    try {
      const r = await level(s.file, s.kind);
      const url = s.url ?? r.url;
      if (url) setExtraUrls((u) => ({ ...u, [s.file]: url }));
      const at = r3(Math.max(0, Math.min(total - 0.05, snapF(pos))));
      const dur = r3(Math.max(0.05, Math.min(r.duration || s.duration || 1, 22, total - at)));
      const id = newId();
      const label = (s.desc || s.kind).split(/[.,;]/)[0].slice(0, 80);
      commit((m) => ({ ...m, added: [...(m.added ?? []), { id, at, dur, kind: s.kind, label, file: s.file, gainDb: r.gainDb, db: 0, desc: s.desc }] }));
      setSelected(`a:${id}`);
      setAdding(false);
    } catch (x) { setErr((x as Error).message); } finally { setWorking(''); }
  };

  const solo = async (url: string | null, gainDb: number, dur?: number) => {
    if (!url || !engine.current) return;
    if (playing) pause();
    try { await engine.current.playSolo(url, gainDb, dur); } catch (x) { setErr((x as Error).message); }
  };

  const setTrack = (k: 'voice' | 'music' | 'sfx', t: TrackMix, co?: boolean) => commit((m) => ({ ...m, [k]: t }), co ? `track:${k}` : undefined);

  const send = async (exp: boolean) => {
    setSending(true);
    setErr('');
    try {
      const r = await fetch(`/api/jobs/${job.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'mix', mix: norm(mix), export: exp }) });
      if (!r.ok) setErr((await r.json()).error ?? 'Error');
      else if (playing) pause();
    } finally { setSending(false); }
  };

  // ---------- clavier ----------
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (t.tagName === 'INPUT' && !['range', 'checkbox', 'button'].includes((t as HTMLInputElement).type)));
    if (typing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod) return;
    if (e.code === 'Space') { e.preventDefault(); if (playing) pause(); else void play(); return; }
    if (!sel) return;
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); deleteClip(sel.key); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (t?.tagName === 'INPUT') return; // un curseur de volume a le focus
      e.preventDefault();
      const n = (e.shiftKey ? 10 : 1) / FPS;
      moveClip(sel.key, snapF(sel.at) + (e.key === 'ArrowLeft' ? -n : n), `nudge:${sel.key}`);
      return;
    }
    if (e.key === 'Escape') setSelected(null);
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current(e);
    // Espace sur un bouton : pas de « clic » en plus de lecture/pause.
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && (e.target as HTMLElement)?.tagName === 'BUTTON') e.preventDefault(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  // ---------- rendu ----------
  const tlClips: TLClip[] = useMemo(() => visible.map((s) => ({ key: s.key, at: s.at, dur: s.dur, kind: s.kind, label: s.label, url: urls[s.file] ?? null, muted: s.muted, replaced: s.replaced, added: s.origin === 'added' })), [visible, urls]);
  const clipPk = (u: string | null) => (u ? pk.current.get(u) ?? null : null);
  const inspClip: InspClip | null = sel ? {
    key: sel.key, at: sel.at, dur: sel.dur, kind: sel.kind, label: sel.label, file: sel.file, url: urls[sel.file] ?? null, gainDb: sel.gainDb, db: sel.db, muted: sel.muted,
    added: sel.origin === 'added', replaced: sel.replaced, desc: sel.desc,
    edited: sel.origin === 'added' ? !!(sel.db || sel.muted) : !!mix.sounds[sel.key],
  } : null;
  const removedCount = eff.filter((s) => s.removed).length;
  const canExport = job.renders.length > 0;
  const sfxLabel = `${visible.length}${removedCount ? ` · ${removedCount} removed` : ''}`;

  return (
    <div className={`panel ${css.editor}`} ref={wrap}>
      <div className={css.topBar}>
        <div className={css.titleBlock}>
          <h2 className={css.title}>Sound editor</h2>
          <span className={css.sub}>Drag sounds to retime them · click one to edit or replace it</span>
        </div>
        <div className={css.topRight}>
          <button className={css.iconBtn} onClick={undo} disabled={!past.current.length} title="Undo (Cmd/Ctrl+Z)">↶</button>
          <button className={css.iconBtn} onClick={redo} disabled={!future.current.length} title="Redo (Shift+Cmd/Ctrl+Z)">↷</button>
          <div className={css.seg}>
            <button className={mode === 'live' ? css.segOn : ''} onClick={() => switchMode('live')} title="Your current edits, computed live">Live preview</button>
            <button className={mode === 'final' ? css.segOn : ''} disabled={!job.audio?.hasMix} onClick={() => switchMode('final')} title="The mix computed by the server: what the export will contain">Saved mix</button>
          </div>
        </div>
      </div>

      <div className={css.transport}>
        <button className={css.playBtn} onClick={() => (playing ? pause() : void play())} disabled={!!loading && !voicePk} title="Play / pause (Space)">{playing ? '❚❚' : '▶'}</button>
        <button className={css.iconBtn} onClick={() => seek(0)} title="Back to start">⏮</button>
        <span className={css.bigTc}>{fmtTC(pos)}</span>
        <span className={css.secs}>{pos.toFixed(2)} s</span>
        <div className={css.grow} />
        <button className={`btn sm${adding ? ' primary' : ''}`} onClick={() => { setAdding((x) => !x); setSelected(null); }} title="Add a sound from the library at the playhead">+ Add sound</button>
      </div>
      {(loading || working) && <p className={css.note}>{working || loading}</p>}
      {err && <p className={css.errTxt}>{err}</p>}

      <Timeline
        total={total} pps={pps} setPps={setPps} pos={pos} playing={playing} onSeek={seek}
        clips={tlClips} selected={selected} onSelect={(k) => { setSelected(k); if (k) setAdding(false); }} onMove={(k, at) => moveClip(k, at)}
        voicePk={voicePk} musicPk={musicPk} clipPk={clipPk}
        voice={mix.voice} music={mix.music} sfx={mix.sfx} hasMusic={!!sound.music} sfxCount={visible.length}
        onTrack={setTrack}
      />
      <div className={css.legend}>
        <span>{sfxLabel} sound effects</span>
        <span>Space play/pause · ←/→ nudge 1 frame (Shift 10) · Backspace delete · Cmd/Ctrl+Z undo · Ctrl/Cmd+wheel zoom</span>
      </div>

      <div className={css.panelBox}>
        {adding ? (
          <>
            <div className={css.inspHead}><strong>Add a sound at {fmtTC(pos)}</strong><button className={css.textBtn} onClick={() => setAdding(false)}>Close</button></div>
            <SoundPicker jobId={job.id} kind="" busy={!!working} onAudition={(u) => void solo(u, -12)} onUse={(s) => void addSound(s)} />
          </>
        ) : inspClip ? (
          <Inspector
            jobId={job.id} clip={inspClip} total={total} busy={!!working}
            onChange={(p, co) => patchClip(inspClip.key, (e) => ({ ...e, ...p }), co ? `vol:${inspClip.key}` : undefined)}
            onMove={(at) => moveClip(inspClip.key, at)}
            onDelete={() => deleteClip(inspClip.key)}
            onReset={() => resetClip(inspClip.key)}
            onDuplicate={() => duplicateClip(inspClip.key)}
            onSolo={() => void solo(inspClip.url, inspClip.gainDb + inspClip.db, inspClip.dur)}
            onReplace={(s) => void replaceClip(inspClip.key, s)}
            onAudition={(u) => void solo(u, -12)}
          />
        ) : (
          <p className={css.empty}>Select a sound on the timeline to edit its time, volume or sound — or add a new one at the playhead.</p>
        )}
      </div>

      <div className={css.footer}>
        <div className={css.footLeft}>
          <button className="btn sm" onClick={() => commit(() => norm(DEFAULT_MIX))} disabled={same(mix, norm(DEFAULT_MIX))} title="Remove every edit (undoable)">Reset all edits</button>
          {dirty && <button className="btn sm" onClick={() => commit(() => savedMix)}>Discard changes</button>}
        </div>
        <div className={css.footRight}>
          <span className={css.status}>{busy ? 'Processing…' : dirty ? 'Unsaved changes' : sound.mixedAt ? `Mix saved · ${sound.lufs ?? ''} LUFS` : ''}</span>
          <button className="btn sm" disabled={busy || sending || !dirty} onClick={() => void send(false)} title="Saves the edits and computes the final mix (listen to it with “Saved mix”)">Save mix</button>
          <button className="btn primary sm" disabled={busy || sending || !canExport} onClick={() => void send(true)} title={canExport ? 'Saves, computes the mix and applies it to the picture of the last render (a few seconds)' : 'Do a full render first'}>Export video with this mix</button>
        </div>
      </div>
    </div>
  );
}
