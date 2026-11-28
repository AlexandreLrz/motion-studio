'use client';
import { useEffect, useRef, useState } from 'react';
import { CUE_KINDS, type CueKind } from '@/lib/types';
import { FPS } from './engine';
import { fmtTC } from './Timeline';
import css from './Timeline.module.css';

// Inspecteur du bloc sélectionné + sélecteur de sons (bibliothèque / génération ElevenLabs).

export interface LibItem { file: string; url: string | null; kind: CueKind; desc: string; duration: number; score?: number }
export interface InspClip {
  key: string; at: number; dur: number; kind: CueKind; label: string; file: string; url: string | null; gainDb: number; db: number; muted: boolean;
  added: boolean; replaced: boolean; edited: boolean; desc?: string;
}

/** Recherche dans la bibliothèque + génération. `onUse` reçoit le son choisi (calé ensuite côté serveur). */
export function SoundPicker({ jobId, kind, dur, onUse, onAudition, busy, current }: {
  jobId: string; kind: CueKind | ''; dur?: number; busy: boolean; current?: string;
  onUse: (s: LibItem) => void; onAudition: (url: string) => void;
}) {
  const [tab, setTab] = useState<'library' | 'generate'>('library');
  const [q, setQ] = useState('');
  const [k, setK] = useState<CueKind | ''>(kind);
  const [items, setItems] = useState<LibItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [gKind, setGKind] = useState<CueKind>(kind || 'other');
  const [gDur, setGDur] = useState(Math.min(10, Math.max(0.5, Math.round((dur ?? 1) * 10) / 10)));
  const [gen, setGen] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { setK(kind); if (kind) setGKind(kind); }, [kind]);
  useEffect(() => { if (dur) setGDur(Math.min(10, Math.max(0.5, Math.round(dur * 10) / 10))); }, [dur]);

  useEffect(() => {
    if (tab !== 'library') return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      fetch(`/api/library?${new URLSearchParams({ q, kind: k, n: '60' })}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((j) => { setItems(j.items ?? []); setTotal(j.total ?? 0); })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 220);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, k, tab]);

  const generate = async () => {
    setGen(true);
    setErr('');
    try {
      const r = await fetch(`/api/jobs/${jobId}/sounds/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, kind: gKind, duration: gDur }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? 'Generation failed'); return; }
      onUse({ file: j.file, url: j.url, kind: gKind, desc: j.desc ?? prompt, duration: j.duration });
    } catch (x) {
      setErr((x as Error).message);
    } finally { setGen(false); }
  };

  return (
    <div className={css.picker}>
      <div className={css.tabs}>
        <button className={tab === 'library' ? css.tabOn : ''} onClick={() => setTab('library')}>Library</button>
        <button className={tab === 'generate' ? css.tabOn : ''} onClick={() => setTab('generate')}>Generate</button>
      </div>
      {tab === 'library' ? (
        <>
          <div className={css.searchRow}>
            <input type="text" placeholder="Search sounds (e.g. soft paper whoosh)" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={k} onChange={(e) => setK(e.target.value as CueKind | '')}>
              <option value="">All kinds</option>
              {CUE_KINDS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <div className={css.results}>
            {loading && items.length === 0 && <p className={css.note}>Searching…</p>}
            {!loading && items.length === 0 && <p className={css.note}>No sound found{k ? ` of kind “${k}”` : ''}. Try another word or “All kinds”.</p>}
            {items.map((s) => (
              <div key={s.file} className={css.result}>
                <button className={css.playSm} disabled={!s.url} onClick={() => s.url && onAudition(s.url)} title="Listen">▶</button>
                <div className={css.resText}>
                  <span className={`${css.kindDot} ${css[`k_${s.kind}`] ?? css.k_other}`}>{s.kind}</span>
                  <span className={css.resDesc} title={s.desc}>{s.desc || '(no description)'}</span>
                  <span className={css.resDur}>{s.duration.toFixed(1)} s</span>
                </div>
                <button className={css.useBtn} disabled={busy || s.file === current} onClick={() => onUse(s)}>{s.file === current ? 'In use' : 'Use'}</button>
              </div>
            ))}
          </div>
          <p className={css.note}>{total} sounds in the library{q ? ' · ranked by similarity' : ' · newest first'}</p>
        </>
      ) : (
        <div className={css.gen}>
          <textarea placeholder="Describe the sound in English, e.g. “soft cardboard box sliding on a wooden table”" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={450} />
          <div className={css.genRow}>
            <label>Kind
              <select value={gKind} onChange={(e) => setGKind(e.target.value as CueKind)}>{CUE_KINDS.map((x) => <option key={x} value={x}>{x}</option>)}</select>
            </label>
            <label>Length (s)
              <input type="number" min={0.5} max={10} step={0.1} value={gDur} onChange={(e) => setGDur(Math.min(10, Math.max(0.5, Number(e.target.value) || 1)))} />
            </label>
            <button className="btn primary sm" disabled={gen || busy || prompt.trim().length < 3} onClick={() => void generate()}>{gen ? 'Generating…' : 'Generate'}</button>
          </div>
          <p className={css.cost}>Uses ElevenLabs credits (one sound effect per click). The result is trimmed, normalised, levelled under the voice and saved to the library.</p>
          {err && <p className={css.errTxt}>{err}</p>}
        </div>
      )}
    </div>
  );
}

export function Inspector({ jobId, clip, total, busy, onChange, onMove, onDelete, onReset, onDuplicate, onSolo, onReplace, onAudition }: {
  jobId: string; clip: InspClip; total: number; busy: boolean;
  onChange: (p: { db?: number; muted?: boolean }, coalesce?: boolean) => void;
  onMove: (at: number) => void; onDelete: () => void; onReset: () => void; onDuplicate: () => void; onSolo: () => void;
  onReplace: (s: LibItem) => void; onAudition: (url: string) => void;
}) {
  const [atTxt, setAtTxt] = useState(clip.at.toFixed(3));
  const [replacing, setReplacing] = useState(false);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setAtTxt(clip.at.toFixed(3)); }, [clip.at]);
  useEffect(() => { setReplacing(false); }, [clip.key]);
  const commitAt = () => {
    const v = Number(atTxt.replace(',', '.'));
    if (Number.isFinite(v)) onMove(Math.max(0, Math.min(total - 0.05, Math.round(v * FPS) / FPS)));
    else setAtTxt(clip.at.toFixed(3));
  };

  return (
    <div className={css.insp}>
      <div className={css.inspHead}>
        <span className={`${css.kindDot} ${css[`k_${clip.kind}`] ?? css.k_other}`}>{clip.kind}</span>
        {clip.added && <span className={css.flag}>added</span>}
        {clip.replaced && <span className={css.flag}>replaced</span>}
        <strong className={css.inspLabel} title={clip.label}>{clip.label}</strong>
      </div>
      {clip.desc && <p className={css.note} title={clip.desc}>Sound: {clip.desc}</p>}
      <div className={css.fields}>
        <label>Start (s)
          <input
            type="text" inputMode="decimal" value={atTxt}
            onFocus={() => { focused.current = true; }}
            onBlur={() => { focused.current = false; commitAt(); }}
            onChange={(e) => setAtTxt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setAtTxt(clip.at.toFixed(3)); (e.target as HTMLInputElement).blur(); } }}
          />
          <span className={css.fieldSub}>{fmtTC(clip.at)} · frame {Math.round(clip.at * FPS)}</span>
        </label>
        <label>Duration
          <span className={css.static}>{clip.dur.toFixed(2)} s</span>
          <span className={css.fieldSub}>{Math.round(clip.dur * FPS)} frames</span>
        </label>
      </div>
      <div className={css.volRow}>
        <span>Volume</span>
        <input type="range" min={-24} max={12} step={0.5} value={clip.db} onChange={(e) => onChange({ db: Number(e.target.value) }, true)} onDoubleClick={() => onChange({ db: 0 })} title="Relative to the automatic level · double-click: 0 dB" />
        <span className={css.volVal}>{clip.muted ? 'muted' : `${clip.db > 0 ? '+' : ''}${clip.db.toFixed(1)} dB`}</span>
        <button className={`${css.mute}${clip.muted ? ` ${css.on}` : ''}`} onClick={() => onChange({ muted: !clip.muted })} title={clip.muted ? 'Unmute' : 'Mute'}>M</button>
      </div>
      <div className={css.actions}>
        <button className="btn sm" onClick={onSolo} disabled={!clip.url} title="Play only this sound">▶ Solo preview</button>
        <button className={`btn sm${replacing ? ' primary' : ''}`} onClick={() => setReplacing((x) => !x)} title="Pick another sound from the library or generate one">Replace sound…</button>
        <button className="btn sm" onClick={onDuplicate} title="Add a copy at the playhead">Duplicate</button>
        <button className="btn sm" onClick={onReset} disabled={!clip.edited} title={clip.added ? 'Reset volume and mute' : 'Undo all edits on this sound'}>Reset</button>
        <button className="btn sm danger" onClick={onDelete} title="Delete (Backspace)">Delete</button>
      </div>
      {replacing && (
        <SoundPicker jobId={jobId} kind={clip.kind} dur={clip.dur} busy={busy} current={clip.file} onAudition={onAudition} onUse={(s) => { onReplace(s); setReplacing(false); }} />
      )}
    </div>
  );
}
