'use client';
import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PACE, STATUS_LABEL, styleLabel } from '@/lib/types';
import { CopyCmd, claudeCommand, statusClass } from '../../ui';
import { Mixer, type MixJob } from './Mixer';

type J = MixJob & { hasComposition: boolean };
const fileUrl = (id: string, rel: string) => `/api/files/jobs/${id}/${rel.split('/').map(encodeURIComponent).join('/')}`;
const fmtT = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

export default function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [job, setJob] = useState<J | null>(null);
  const [err, setErr] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const load = () => fetch(`/api/jobs/${id}`).then(async (r) => { if (r.ok) setJob(await r.json()); else setErr('Job not found'); }).catch(() => undefined);
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [id]);

  const action = async (a: string) => {
    const r = await fetch(`/api/jobs/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: a }) });
    if (!r.ok) setErr((await r.json()).error ?? 'Error');
  };
  const del = async () => {
    if (!window.confirm('Delete this job and its files?')) return;
    await fetch(`/api/jobs/${id}`, { method: 'DELETE' });
    router.push('/');
  };

  if (err && !job) return <div className="panel empty"><p className="err">{err}</p><Link href="/" className="btn">Back to dashboard</Link></div>;
  if (!job) return <p className="hint">Loading…</p>;
  const s = job.settings;
  const last = job.renders[0];
  const busy = ['transcribing', 'sound', 'rendering'].includes(job.status);
  const pct = Math.round((job.progress ?? 0.05) * 100);
  const showMsg = !!job.statusMessage && job.status !== 'done';

  return (
    <>
      <Link href="/" className="crumb">← Dashboard</Link>
      <div className="page-h">
        <div>
          <div className="row" style={{ gap: 12 }}>
            <h1>{job.title}</h1>
            <span className={`badge lg ${statusClass(job.status)}`}>{STATUS_LABEL[job.status]}</span>
          </div>
          <p className="sub">
            {s.format === 'short' ? 'Short 9:16' : 'YouTube 16:9'} · {s.style.type === 'custom' ? 'Custom style' : styleLabel(s.style)} · {job.voice.duration.toFixed(1)} s voice · created {new Date(job.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" disabled={busy || !job.hasComposition} onClick={() => action('render')} title="Rebuilds the sound and the video from the current composition">Re-render</button>
          <button className="btn" disabled={busy} onClick={() => action('transcribe')}>Re-transcribe</button>
          <button className="btn danger" onClick={del}>Delete</button>
          {last && <a className="btn primary" href={`${fileUrl(job.id, last.file)}?download`}>Download MP4</a>}
        </div>
      </div>

      {(busy || showMsg || job.error || err) && (
        <div className="panel status-card">
          {showMsg && <p className="hint" style={{ marginTop: 0 }}>{job.statusMessage}</p>}
          {busy && <div className="row" style={{ flexWrap: 'nowrap' }}><div className="bar lg" style={{ flex: 1, marginTop: 0 }}><div style={{ width: `${pct}%` }} /></div><span className="num">{pct}%</span></div>}
          {job.error && <pre className="err" style={{ whiteSpace: 'pre-wrap', fontSize: 12, margin: busy ? '12px 0 0' : 0 }}>{job.error}</pre>}
          {err && <p className="err" style={{ marginBottom: 0 }}>{err}</p>}
        </div>
      )}

      <div className={`job-grid${s.format === 'short' ? ' tall' : ''}`}>
        <div className="panel">
          <div className="card-h"><h2>Video</h2>{last && <span className="hint" style={{ margin: 0 }}>{last.duration.toFixed(1)} s · {last.sizeMb} MB{last.lufs != null ? ` · ${last.lufs} LUFS` : ''} · {new Date(last.createdAt).toLocaleString('en-US')}</span>}</div>
          {last ? (
            <div className="player"><video ref={videoRef} key={last.file} src={fileUrl(job.id, last.file)} controls playsInline style={{ aspectRatio: `${s.width}/${s.height}` }} /></div>
          ) : (
            <div className="empty">
              {job.status === 'transcribing' ? (job.script && !job.transcript ? 'Generating the voice from the script…' : 'Transcribing the voice…') : job.script?.auto && !job.script.text ? 'Claude writes the script from your instructions, then creates the video. Paste this in Claude Desktop:' : 'No video yet. Paste this in Claude Desktop:'}
              {job.status !== 'transcribing' && <div style={{ marginTop: 12, textAlign: 'left' }}><CopyCmd text={claudeCommand(job)} /></div>}
            </div>
          )}
        </div>

        <div className="stack">
          {job.cover && (
            <div className="panel">
              <div className="card-h"><h2>Cover</h2>{!job.cover.custom && <span className="badge">Video frame</span>}</div>
              <img className="cover" src={`${fileUrl(job.id, job.cover.jpg)}?v=${encodeURIComponent(job.cover.createdAt)}`} alt="Cover" style={{ aspectRatio: `${s.width}/${s.height}` }} />
              {!job.cover.custom && <p className="hint" style={{ marginTop: 10 }}>Frame taken from the video: ask Claude to design a real cover.</p>}
              <div className="row" style={{ marginTop: 12, gap: 8 }}>
                <a className="btn primary sm" href={`${fileUrl(job.id, job.cover.jpg)}?download`}>Download JPG</a>
                <a className="btn sm" href={`${fileUrl(job.id, job.cover.file)}?download`}>PNG</a>
                <button className="btn sm" disabled={busy || !job.hasComposition} onClick={() => action('cover')}>Regenerate</button>
              </div>
            </div>
          )}
          <div className="panel">
            <div className="card-h"><h2>Settings</h2></div>
            <dl className="kv">
              <dt>Format</dt><dd>{s.format === 'short' ? 'Short 9:16' : 'YouTube 16:9'} · {s.width}×{s.height}</dd>
              <dt>Style</dt><dd>{s.style.type === 'custom' ? (s.style.source ? <a href={s.style.source} target="_blank" rel="noreferrer">YouTube · {s.style.sourceTitle ?? 'video'}</a> : `custom${s.style.savedAs ? ` (→ ${s.style.savedAs})` : ''}`) : styleLabel(s.style)}</dd>
              <dt>Font</dt><dd style={{ fontFamily: `'${s.font}'` }}>{s.font}</dd>
              <dt>Pace</dt><dd>{PACE[s.pace].label}</dd>
              <dt>Subtitles</dt><dd>{s.subtitles ? 'yes' : 'no'}</dd>
              <dt>Music</dt><dd>{s.music ? 'yes' : 'no'}</dd>
              <dt>Sound effects</dt><dd>{s.sfx !== false ? 'yes' : 'no'}</dd>
              <dt>Sketches</dt><dd>{s.sketches?.length ? `${s.sketches.length} frame${s.sketches.length > 1 ? 's' : ''}` : 'none'}</dd>
              <dt>Voice</dt><dd>{job.voice.originalName} · {job.voice.duration.toFixed(1)} s</dd>
              {s.notes && <><dt>Instructions</dt><dd>{s.notes}</dd></>}
              <dt>ID</dt><dd><code>{job.id}</code></dd>
            </dl>
            {s.style.type === 'images' && s.style.source && <p className="hint" style={{ marginTop: 14, marginBottom: 0 }}>Branding captured from <a href={s.style.source} target="_blank" rel="noreferrer">{s.style.source.replace(/^https?:\/\//, '')}</a></p>}
            {s.style.type === 'images' && (
              <div className="style-imgs" style={{ marginTop: 14 }}>
                {s.style.files.map((f) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <figure key={f}><img src={fileUrl(job.id, f)} alt="Brand reference" /></figure>
                ))}
              </div>
            )}
            {s.style.type === 'custom' && s.style.files[0] && (
              <video src={fileUrl(job.id, s.style.files[0])} muted loop autoPlay playsInline style={{ width: '100%', borderRadius: 14, marginTop: 14 }} />
            )}
            {!!s.sketches?.length && (
              <div className="sketch-list">
                {s.sketches.map((sk, i) => (
                  <figure key={sk.file}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fileUrl(job.id, sk.file)} alt={`Sketch ${i + 1}`} />
                    <figcaption><strong>{i + 1}.</strong> {sk.note || 'No note'}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {job.sound && (
        <div className="slot-full">
          <Mixer job={job} videoRef={videoRef} busy={busy} />
          {(job.sound.warnings.length > 0 || (s.music && job.musicPrompt)) && (
            <div className="panel">
              {job.sound.warnings.length > 0 && <p className="hint">{job.sound.warnings.join(' · ')}</p>}
              {s.music && job.musicPrompt && <p className="hint" style={{ margin: 0 }}>Music: {job.musicPrompt}</p>}
            </div>
          )}
        </div>
      )}

      <div className="job-grid2">
        {job.transcript && (
          <div className="panel">
            <div className="card-h"><h2>Transcript</h2><span className="hint" style={{ margin: 0 }}>{job.transcript.sentences.length} sentences</span></div>
            <div className="scroll">
              <table><tbody>
                {job.transcript.sentences.map((x, i) => <tr key={i}><td className="num" style={{ width: 70, color: 'var(--muted)' }}>{fmtT(x.start)}</td><td>{x.text}</td></tr>)}
              </tbody></table>
            </div>
          </div>
        )}
        <div className="stack">
          <div className="panel">
            <div className="card-h"><h2>Log</h2></div>
            <div className="logs">
              {[...job.logs].reverse().map((l, i) => <div key={i}><span className="num" style={{ opacity: 0.6 }}>{new Date(l.at).toLocaleTimeString('en-US')}</span> {l.msg}</div>)}
            </div>
          </div>
          {job.renders.length > 1 && (
            <div className="panel">
              <div className="card-h"><h2>Previous versions</h2><span className="hint" style={{ margin: 0 }}>{job.renders.length - 1}</span></div>
              <div className="versions">
                {job.renders.slice(1).map((r) => (
                  <a key={r.id} href={fileUrl(job.id, r.file)} target="_blank" rel="noreferrer" className="version">
                    <span className="link">{r.file}</span>
                    <span className="hint" style={{ margin: 0 }}>{new Date(r.createdAt).toLocaleString('en-US')}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
