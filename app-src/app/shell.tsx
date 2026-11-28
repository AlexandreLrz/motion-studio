'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Job } from '@/lib/types';
import { CopyCmd } from './ui';

export interface Meta {
  fonts: { name: string; category: string; license: string }[];
  styles: { name: string; videos: string[]; images: string[]; analyzed: boolean; notes: string | null }[];
  stylesDir: string;
  elevenlabs: boolean;
}

interface Studio { jobs: Job[] | null; meta: Meta | null; query: string; setQuery: (q: string) => void; reload: () => void }
const Ctx = createContext<Studio>({ jobs: null, meta: null, query: '', setQuery: () => undefined, reload: () => undefined });
export const useStudio = () => useContext(Ctx);

const Icon = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const ICONS = {
  dash: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  plus: 'M12 5v14M5 12h14',
  styles: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9.5v5l4-2.5z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  queue: 'M5 7h14M5 12h14M5 17h9',
};
export const RUNNING = ['transcribing', 'creating', 'sound', 'rendering'] as const;

function Sidebar({ jobs }: { jobs: Job[] | null }) {
  const path = usePathname();
  const waiting = jobs?.filter((j) => j.status === 'waiting').length ?? 0;
  const running = jobs?.filter((j) => (RUNNING as readonly string[]).includes(j.status)).length ?? 0;
  const items = [
    { href: '/', label: 'Dashboard', icon: ICONS.dash, active: path === '/' || path.startsWith('/jobs/') },
    { href: '/new', label: 'New video', icon: ICONS.plus, active: path === '/new' },
    { href: '/styles', label: 'Styles', icon: ICONS.styles, active: path === '/styles' },
  ];
  return (
    <aside className="side">
      <Link href="/" className="logo"><span className="logo-mark" aria-hidden="true"><span /></span>Motion Studio</Link>
      <nav aria-label="Main">
        <div className="side-h">Menu</div>
        {items.map((it) => (
          <Link key={it.href} href={it.href} className={`nav${it.active ? ' on' : ''}`} aria-current={it.active ? 'page' : undefined}>
            <Icon d={it.icon} />{it.label}
            {it.href === '/' && running > 0 && <span className="nav-count">{running}</span>}
          </Link>
        ))}
      </nav>
      <div className="promo">
        <div className="promo-ic"><Icon d={ICONS.queue} /></div>
        <div className="promo-t">{waiting === 0 ? 'Queue is clear' : `${waiting} waiting for Claude`}</div>
        <p>{waiting === 0 ? 'New jobs appear here once their voice is transcribed.' : 'Paste this in Claude Desktop:'}</p>
        {waiting > 0 && <CopyCmd text="Run the pending motion designs" />}
      </div>
    </aside>
  );
}

function Topbar({ meta, query, setQuery }: { meta: Meta | null; query: string; setQuery: (q: string) => void }) {
  const path = usePathname();
  const router = useRouter();
  return (
    <header className="topbar">
      <label className="search">
        <Icon d={ICONS.search} />
        <input
          type="search" placeholder="Search videos by title, style, status…" aria-label="Search videos" value={query}
          onChange={(e) => { setQuery(e.target.value); if (path !== '/') router.push('/'); }}
        />
      </label>
      <div className="top-r">
        {meta && (
          <span className={`conn ${meta.elevenlabs ? 'ok' : 'err'}`} title={meta.elevenlabs ? 'API key found (stored by Claude Desktop on this computer)' : 'Optional: add it in Claude Desktop → Settings → Extensions → Motion Studio to get voices, music and sound effects'}>
            <span className="conn-dot" />{meta.elevenlabs ? 'ElevenLabs connected' : 'Sounds off (no ElevenLabs key)'}
          </span>
        )}
        {meta && <span className="conn">{meta.styles.length} styles · {meta.fonts.length} fonts</span>}
      </div>
    </header>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [query, setQuery] = useState('');
  const reload = () => { void fetch('/api/jobs').then((r) => r.json()).then(setJobs).catch(() => undefined); };
  useEffect(() => {
    fetch('/api/meta').then((r) => r.json()).then(setMeta).catch(() => undefined);
    reload();
    const t = setInterval(reload, 2500);
    return () => clearInterval(t);
  }, []);
  return (
    <Ctx.Provider value={{ jobs, meta, query, setQuery, reload }}>
      <div className="app">
        <Sidebar jobs={jobs} />
        <div className="main-col">
          <Topbar meta={meta} query={query} setQuery={setQuery} />
          <main>{children}</main>
        </div>
      </div>
    </Ctx.Provider>
  );
}
