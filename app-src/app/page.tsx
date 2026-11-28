'use client';
import Link from 'next/link';
import type { Job } from '@/lib/types';
import { STATUS_LABEL, styleLabel } from '@/lib/types';
import { CopyCmd, claudeCommand, statusClass } from './ui';
import { RUNNING, useStudio } from './shell';

const isRunning = (j: Job) => (RUNNING as readonly string[]).includes(j.status);
const styleName = (j: Job) => styleLabel(j.settings.style);
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function Stat({ label, value, note, hero }: { label: string; value: number | string; note: string; hero?: boolean }) {
  return (
    <div className={`stat${hero ? ' hero' : ''}`}>
      <div className="stat-l">{label}</div>
      <div className="stat-v">{value}</div>
      <div className="stat-n">{note}</div>
    </div>
  );
}

function Activity({ jobs }: { jobs: Job[] }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - (6 - i)); return d; });
  const counts = days.map((d) => jobs.filter((j) => dayKey(new Date(j.createdAt)) === dayKey(d)).length);
  const max = Math.max(1, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <div className="panel">
      <div className="card-h"><h2>Weekly activity</h2><span className="hint" style={{ margin: 0 }}>{total} video{total === 1 ? '' : 's'} created in the last 7 days</span></div>
      <div className="chart" role="img" aria-label={`Videos created per day: ${days.map((d, i) => `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${counts[i]}`).join(', ')}`}>
        {days.map((d, i) => (
          <div key={i} className="col">
            <span className="col-v">{counts[i] || ''}</span>
            <div className="track"><div className={`fill${counts[i] === max && counts[i] > 0 ? ' top' : ''}`} style={{ height: `${(counts[i] / max) * 100}%` }} /></div>
            <span className={`col-l${i === 6 ? ' now' : ''}`}>{d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Breakdown({ jobs }: { jobs: Job[] }) {
  const parts = [
    { k: 'Done', n: jobs.filter((j) => j.status === 'done').length, c: 'var(--accent)' },
    { k: 'In progress', n: jobs.filter(isRunning).length, c: '#4f9a6f' },
    { k: 'Waiting', n: jobs.filter((j) => j.status === 'waiting').length, c: 'var(--warn)' },
    { k: 'Failed', n: jobs.filter((j) => j.status === 'failed').length, c: 'var(--err)' },
  ];
  const total = jobs.length;
  const pct = total ? Math.round((parts[0].n / total) * 100) : 0;
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div className="panel">
      <div className="card-h"><h2>Completion</h2></div>
      <div className="donut-wrap">
        <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`${pct}% of videos done`}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--panel2)" strokeWidth="16" />
          {total > 0 && parts.map((p) => {
            const len = (p.n / total) * C;
            const el = p.n > 0 ? <circle key={p.k} cx="70" cy="70" r={R} fill="none" stroke={p.c} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" /> : null;
            off += len;
            return el;
          })}
          <text x="70" y="70" textAnchor="middle" className="donut-v">{pct}%</text>
          <text x="70" y="90" textAnchor="middle" className="donut-l">done</text>
        </svg>
        <ul className="legend">
          {parts.map((p) => <li key={p.k}><span style={{ background: p.c }} />{p.k}<b>{p.n}</b></li>)}
        </ul>
      </div>
    </div>
  );
}

function NextUp({ jobs }: { jobs: Job[] }) {
  const waiting = jobs.filter((j) => j.status === 'waiting');
  const running = jobs.filter(isRunning);
  const latest = jobs.filter((j) => j.renders[0]).sort((a, b) => b.renders[0].createdAt.localeCompare(a.renders[0].createdAt))[0];
  return (
    <div className="panel">
      <div className="card-h"><h2>Next up</h2></div>
      {running.length === 0 && waiting.length === 0 && <p className="hint">Nothing in progress. Start a <Link href="/new" className="link">new video</Link>.</p>}
      {running.length === 0 && waiting.length === 0 && latest && (
        <>
          <div className="side-h" style={{ padding: '4px 0 10px' }}>Latest render</div>
          <Link href={`/jobs/${latest.id}`} className="latest">
            {latest.cover && <img src={`/api/files/jobs/${latest.id}/${latest.cover.jpg}?v=${encodeURIComponent(latest.cover.createdAt)}`} alt="" style={{ aspectRatio: `${latest.settings.width}/${latest.settings.height}` }} />}
            <div style={{ minWidth: 0 }}>
              <div className="mini-t"><span>{latest.title}</span></div>
              <div className="mini-m">{latest.renders[0].duration.toFixed(1)} s · {new Date(latest.renders[0].createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
              <span className="link" style={{ fontSize: 12.5, display: 'inline-block', marginTop: 8 }}>Open →</span>
            </div>
          </Link>
        </>
      )}
      <div className="mini-list">
        {running.slice(0, 2).map((j) => (
          <Link key={j.id} href={`/jobs/${j.id}`} className="mini">
            <div className="mini-t"><span>{j.title}</span><span className="badge run">{Math.round((j.progress ?? 0) * 100)}%</span></div>
            <div className="mini-m">{STATUS_LABEL[j.status]}</div>
            <div className="bar"><div style={{ width: `${Math.round((j.progress ?? 0.05) * 100)}%` }} /></div>
          </Link>
        ))}
        {waiting.slice(0, 2).map((j) => (
          <div key={j.id} className="mini">
            <div className="mini-t"><Link href={`/jobs/${j.id}`}>{j.title}</Link><span className="badge wait">Waiting</span></div>
            <CopyCmd text={claudeCommand(j)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function JobRow({ j }: { j: Job }) {
  const short = j.settings.format === 'short';
  return (
    <Link href={`/jobs/${j.id}`} className="jrow">
      <div className={`jthumb${short ? ' tall' : ''}`}>
        {j.cover
          ? <img src={`/api/files/jobs/${j.id}/${j.cover.jpg}?v=${encodeURIComponent(j.cover.createdAt)}`} alt="" loading="lazy" />
          : <span aria-hidden="true">{short ? '9:16' : '16:9'}</span>}
      </div>
      <div className="jmain">
        <div className="jtitle">{j.title}</div>
        <div className="jmeta">{new Date(j.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {j.voice.duration.toFixed(0)} s voice · {j.settings.font} · {j.settings.pace} pace</div>
        {j.statusMessage && isRunning(j) && <div className="jmeta">{j.statusMessage}</div>}
        {isRunning(j) && <div className="bar"><div style={{ width: `${Math.round((j.progress ?? 0.05) * 100)}%` }} /></div>}
      </div>
      <div className="jtags">
        <span className="tag">{short ? 'Short 9:16' : 'YouTube 16:9'}</span>
        <span className="tag">{styleName(j)}</span>
      </div>
      <span className={`badge ${statusClass(j.status)}`}>{STATUS_LABEL[j.status]}</span>
      <span className="chev" aria-hidden="true">›</span>
    </Link>
  );
}

export default function Dashboard() {
  const { jobs, query } = useStudio();
  const all = jobs ?? [];
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((j) => [j.title, styleName(j), STATUS_LABEL[j.status], j.settings.format === 'short' ? 'short' : 'youtube', j.id].join(' ').toLowerCase().includes(q)) : all;
  const done = all.filter((j) => j.status === 'done').length;
  const running = all.filter(isRunning).length;
  const waiting = all.filter((j) => j.status === 'waiting').length;
  const failed = all.filter((j) => j.status === 'failed').length;
  const rendered = all.reduce((a, j) => a + (j.renders[0]?.duration ?? 0), 0);

  return (
    <>
      <div className="page-h">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">Turn a voice recording into a motion-design video, then track every job here.</p>
        </div>
        <div className="row">
          <Link href="/styles" className="btn">Browse styles</Link>
          <Link href="/new" className="btn primary">+ New video</Link>
        </div>
      </div>

      <div className="stats">
        <Stat hero label="Total videos" value={jobs ? all.length : '–'} note={`${Math.round(rendered)} s of video rendered`} />
        <Stat label="Done" value={jobs ? done : '–'} note="ready to download" />
        <Stat label="In progress" value={jobs ? running : '–'} note="transcribing, sound or render" />
        <Stat label="Waiting for Claude" value={jobs ? waiting : '–'} note="ready for motion design" />
        <Stat label="Failed" value={jobs ? failed : '–'} note={failed ? 'open the job to see the log' : 'no errors'} />
      </div>

      <div className="dash-grid">
        <Activity jobs={all} />
        <Breakdown jobs={all} />
        <NextUp jobs={all} />
      </div>

      <div className="panel">
        <div className="card-h">
          <h2>Videos</h2>
          <span className="hint" style={{ margin: 0 }}>{q ? `${shown.length} of ${all.length} match “${query.trim()}”` : `${all.length} total`}</span>
        </div>
        <div className="jlist">
          {jobs === null && <div className="empty">Loading…</div>}
          {jobs !== null && all.length === 0 && <div className="empty">No videos yet. <Link href="/new" className="link">Create the first one</Link>.</div>}
          {jobs !== null && all.length > 0 && shown.length === 0 && <div className="empty">No video matches your search.</div>}
          {shown.map((j) => <JobRow key={j.id} j={j} />)}
        </div>
      </div>
    </>
  );
}
