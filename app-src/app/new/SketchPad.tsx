'use client';
// Storyboard en croquis : des cases dessinées à la main (souris, trackpad, stylet) ou importées en image,
// chacune avec une note (« quand la voix dit… ce qui se passe »). Claude les suit comme consignes de mise en scène.
import { useEffect, useRef, useState } from 'react';

export interface SketchFrame { id: string; kind: 'draw' | 'image'; file?: File; preview?: string; note: string }

const COLORS = ['#111111', '#e4572e', '#2e86de', '#20a46b'];
const SIZES = [4, 10, 22];
let seq = 0;
export const newFrame = (kind: 'draw' | 'image', file?: File): SketchFrame => ({ id: `f${Date.now()}_${seq++}`, kind, file, preview: file ? URL.createObjectURL(file) : undefined, note: '' });

/** Convertit les cases en fichiers PNG/images (dans l'ordre) pour l'envoi du formulaire. */
export async function framesToFiles(frames: SketchFrame[], canvases: Record<string, HTMLCanvasElement | null>): Promise<{ file: File; note: string }[]> {
  const out: { file: File; note: string }[] = [];
  for (const [i, f] of frames.entries()) {
    if (f.kind === 'image' && f.file) { out.push({ file: f.file, note: f.note }); continue; }
    const c = canvases[f.id];
    if (!c) continue;
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (blob) out.push({ file: new File([blob], `sketch_${i + 1}.png`, { type: 'image/png' }), note: f.note });
  }
  return out;
}

function DrawCanvas({ w, h, id, canvases }: { w: number; h: number; id: string; canvases: React.MutableRefObject<Record<string, HTMLCanvasElement | null>> }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[0]);
  const [eraser, setEraser] = useState(false);
  const history = useRef<ImageData[]>([]);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    const reg = canvases.current;
    reg[id] = c;
    return () => { delete reg[id]; };
    // Une seule fois par case : redessiner le fond effacerait le croquis.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = eraser ? '#ffffff' : color;
    ctx.lineWidth = eraser ? size * 3 : size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.setPointerCapture(e.pointerId);
    history.current.push(ctx.getImageData(0, 0, c.width, c.height));
    if (history.current.length > 30) history.current.shift();
    last.current = pos(e);
    line(last.current, last.current);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!last.current) return;
    const p = pos(e);
    line(last.current, p);
    last.current = p;
  };
  const up = () => { last.current = null; };
  const undo = () => {
    const ctx = ref.current?.getContext('2d');
    const prev = history.current.pop();
    if (ctx && prev) ctx.putImageData(prev, 0, 0);
  };
  const clear = () => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    history.current.push(ctx.getImageData(0, 0, c.width, c.height));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
  };

  return (
    <>
      <canvas ref={ref} width={w} height={h} className="sketch-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} />
      <div className="sketch-tools">
        {COLORS.map((c) => (
          <button type="button" key={c} className={`swatch${!eraser && color === c ? ' sel' : ''}`} style={{ background: c }} onClick={() => { setColor(c); setEraser(false); }} aria-label={`Color ${c}`} />
        ))}
        <span className="sep" />
        {SIZES.map((s) => (
          <button type="button" key={s} className={`size${size === s ? ' sel' : ''}`} onClick={() => setSize(s)} aria-label={`Brush ${s}`}><span style={{ width: Math.min(18, s), height: Math.min(18, s) }} /></button>
        ))}
        <span className="sep" />
        <button type="button" className={`btn sm${eraser ? ' primary' : ''}`} onClick={() => setEraser(!eraser)}>Eraser</button>
        <button type="button" className="btn sm" onClick={undo}>Undo</button>
        <button type="button" className="btn sm" onClick={clear}>Clear</button>
      </div>
    </>
  );
}

export default function SketchPad({ frames, setFrames, canvases, vertical }: {
  frames: SketchFrame[];
  setFrames: (f: SketchFrame[] | ((prev: SketchFrame[]) => SketchFrame[])) => void;
  canvases: React.MutableRefObject<Record<string, HTMLCanvasElement | null>>;
  vertical: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [w, h] = vertical ? [720, 1280] : [1280, 720];
  const update = (id: string, note: string) => setFrames((fs) => fs.map((f) => (f.id === id ? { ...f, note } : f)));
  const remove = (id: string) => setFrames((fs) => fs.filter((f) => f.id !== id));
  const moveBy = (id: string, d: number) => setFrames((fs) => {
    const i = fs.findIndex((f) => f.id === id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= fs.length) return fs;
    const copy = [...fs];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  });

  return (
    <div className="stack" style={{ gap: 16 }}>
      {frames.length > 0 && (
        <div className={`sketches${vertical ? ' vertical' : ''}`}>
          {frames.map((f, i) => (
            <div key={f.id} className="sketch">
              <div className="sketch-h">
                <strong>Frame {i + 1}</strong>
                <span className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn sm" onClick={() => moveBy(f.id, -1)} disabled={i === 0} aria-label="Move left">←</button>
                  <button type="button" className="btn sm" onClick={() => moveBy(f.id, 1)} disabled={i === frames.length - 1} aria-label="Move right">→</button>
                  <button type="button" className="btn sm danger" onClick={() => remove(f.id)}>Remove</button>
                </span>
              </div>
              {f.kind === 'image' && f.preview
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={f.preview} alt={`Sketch ${i + 1}`} className="sketch-canvas" />
                : <DrawCanvas w={w} h={h} id={f.id} canvases={canvases} />}
              <input type="text" placeholder='When the voice says… e.g. "Meet Okto": the logo slides in from the left' value={f.note} onChange={(e) => update(f.id, e.target.value)} />
            </div>
          ))}
        </div>
      )}
      <div className="row">
        <button type="button" className="btn" onClick={() => setFrames((fs) => [...fs, newFrame('draw')])} disabled={frames.length >= 12}>+ Draw a frame</button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()} disabled={frames.length >= 12}>+ Import sketch images</button>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          setFrames((fs) => [...fs, ...files.slice(0, 12 - fs.length).map((file) => newFrame('image', file))]);
          e.target.value = '';
        }} />
      </div>
    </div>
  );
}
