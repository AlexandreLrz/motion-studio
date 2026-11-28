'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useStudio, type Meta } from '../shell';

type S = Meta['styles'][number];

/** Reads the "- **Key**: value" lines of a style.md theme sheet. */
function parseNotes(md: string | null) {
  const out: Record<string, string> = {};
  for (const line of (md ?? '').split('\n')) {
    const m = line.match(/^\s*-\s*\*\*(.+?)\*\*\s*:?\s*(.+)$/);
    if (m) out[m[1].replace(/:$/, '').trim().toLowerCase()] = m[2].replace(/`/g, '').trim();
  }
  const colors = (out.palette ?? '').match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? [];
  return { colors: [...new Set(colors)].slice(0, 8), mood: out.mood, materials: out.materials, family: out['graphic family'], sound: out['sound world'] };
}

function StyleTile({ s }: { s: S }) {
  const [hover, setHover] = useState(false);
  const n = parseNotes(s.notes);
  return (
    <article className="panel style-tile" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="thumb" style={{ backgroundImage: `url(/api/styles/${encodeURIComponent(s.name)}/thumb)` }}>
        {hover && s.videos[0] && <video src={`/api/files/styles/${encodeURIComponent(s.name)}/${encodeURIComponent(s.videos[0])}`} autoPlay muted loop playsInline />}
      </div>
      <div className="style-b">
        <div className="card-h" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>{s.name}</h2>
          {s.analyzed ? <span className="badge ok">Theme sheet</span> : <span className="badge">No notes</span>}
        </div>
        {n.colors.length > 0 && (
          <div className="swatches" aria-label={`Palette: ${n.colors.join(', ')}`}>
            {n.colors.map((c) => <span key={c} style={{ background: c }} title={c} />)}
          </div>
        )}
        {n.mood && <p className="style-l"><b>Mood</b>{n.mood}</p>}
        {n.materials && <p className="style-l"><b>Materials</b>{n.materials}</p>}
        {n.sound && <p className="style-l"><b>Sound</b>{n.sound}</p>}
        {!s.notes && <p className="hint">{s.videos.length ? `${s.videos.length} example video${s.videos.length > 1 ? 's' : ''}` : `${s.images.length} brand image${s.images.length > 1 ? 's' : ''}`}. Claude writes the theme sheet the first time the style is used.</p>}
        <Link href={`/new?style=${encodeURIComponent(s.name)}`} className="btn sm style-use">Use this style</Link>
      </div>
    </article>
  );
}

export default function Styles() {
  const { meta } = useStudio();
  return (
    <>
      <div className="page-h">
        <div>
          <h1>Styles</h1>
          <p className="sub">The theme library: colors, mood and materials. Hover a card to play its example. Every video stays an original design.</p>
        </div>
        <Link href="/new" className="btn primary">+ New video</Link>
      </div>
      {!meta && <div className="empty">Loading…</div>}
      {meta && meta.styles.length === 0 && <div className="panel empty">No styles yet. Add a folder with an example video in <code>{meta.stylesDir}</code>.</div>}
      <div className="style-grid">
        {meta?.styles.map((s) => <StyleTile key={s.name} s={s} />)}
      </div>
    </>
  );
}
