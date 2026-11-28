'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Job } from '@/lib/types';
import { CopyCmd, claudeCommand } from '../ui';
import { useStudio } from '../shell';
import SketchPad, { framesToFiles, type SketchFrame } from './SketchPad';

function Toggle({ on, set, label, hint }: { on: boolean; set: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" className={`toggle ${on ? 'on' : ''}`} onClick={() => set(!on)} role="switch" aria-checked={on}>
      <span className="sw" />
      <span><span className="toggle-l">{label}</span>{hint && <span className="toggle-h">{hint}</span>}</span>
    </button>
  );
}

function StyleCard({ name, videos, sel, onClick }: { name: string; videos: string[]; sel: boolean; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button type="button" className={`card${sel ? ' sel' : ''}`} onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)} aria-pressed={sel}>
      <div className="thumb" style={{ backgroundImage: `url(/api/styles/${encodeURIComponent(name)}/thumb)` }}>
        {hover && videos[0] && <video src={`/api/files/styles/${encodeURIComponent(name)}/${encodeURIComponent(videos[0])}`} autoPlay muted loop playsInline />}
        {sel && <span className="check" aria-hidden="true">✓</span>}
      </div>
      <div className="name">{name}</div>
    </button>
  );
}

const Step = ({ n, title, hint, children }: { n: number; title: string; hint?: React.ReactNode; children: React.ReactNode }) => (
  <section className="panel step">
    <div className="step-h"><span className="step-n">{n}</span><h2>{title}</h2></div>
    {hint && <p className="hint">{hint}</p>}
    {children}
  </section>
);

const STEPS = ['Voice', 'Format', 'Style', 'Font', 'Pace & options', 'Instructions', 'Sketches'];

const LANGUAGES: [string, string][] = [['', 'Auto-detect'], ['fr', 'French'], ['en', 'English'], ['es', 'Spanish'], ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese']];

export default function NewVideo() {
  const { meta, reload } = useStudio();
  const [voice, setVoice] = useState<File | null>(null);
  const [source, setSource] = useState<'file' | 'script' | 'auto'>('file');
  const [targetSeconds, setTargetSeconds] = useState(30);
  const [script, setScript] = useState('');
  const [voices, setVoices] = useState<{ id: string; name: string; description: string; previewUrl?: string; language?: string; gender?: string; tones: string[] }[] | null>(null);
  const [fLang, setFLang] = useState('');
  const [fTone, setFTone] = useState('');
  const [fGender, setFGender] = useState('');
  const [voiceId, setVoiceId] = useState('');
  const [voicesError, setVoicesError] = useState('');
  const [language, setLanguageState] = useState('');
  useEffect(() => { try { setLanguageState(localStorage.getItem('motion.language') ?? ''); } catch { /* stockage indisponible */ } }, []);
  const setLanguage = (l: string) => { setLanguageState(l); try { localStorage.setItem('motion.language', l); } catch { /* stockage indisponible */ } };
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState<'short' | 'long'>('long');
  const [style, setStyle] = useState<string>('');
  const [custom, setCustom] = useState<File | null>(null);
  const [saveAs, setSaveAs] = useState('');
  const [font, setFont] = useState('Inter');
  const [pace, setPace] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [subtitles, setSubtitles] = useState(false);
  const [music, setMusic] = useState(true);
  const [sfx, setSfx] = useState(true);
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState(0);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [styleImgs, setStyleImgs] = useState<{ file: File; url: string }[]>([]);
  const imagesInput = useRef<HTMLInputElement>(null);
  const addStyleImages = (list: FileList | File[]) => {
    const ok = [...list].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type));
    setStyleImgs((cur) => [...cur, ...ok.slice(0, 12 - cur.length).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };
  const [frames, setFrames] = useState<SketchFrame[]>([]);
  const canvases = useRef<Record<string, HTMLCanvasElement | null>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Job | null>(null);
  const [drag, setDrag] = useState(false);
  const voiceInput = useRef<HTMLInputElement>(null);
  const customInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!meta) return;
    const wanted = new URLSearchParams(window.location.search).get('style');
    setStyle((s) => s || (wanted && meta.styles.some((x) => x.name === wanted) ? wanted : meta.styles[0]?.name) || '__custom');
  }, [meta]);

  // Voix ElevenLabs du compte, chargées la première fois que l'on passe en mode script.
  useEffect(() => {
    if (source === 'file' || voices) return;
    let off = false;
    fetch('/api/voices').then(async (r) => {
      const j = await r.json();
      if (off) return;
      if (!r.ok) return setVoicesError(j.error ?? 'Could not load the voices');
      setVoices(j.voices);
      setVoiceId((v) => v || (j.voices.some((x: { id: string }) => x.id === j.defaultVoiceId) ? j.defaultVoiceId : ''));
    }).catch((e) => { if (!off) setVoicesError(String(e.message ?? e)); });
    return () => { off = true; };
  }, [source, voices]);
  const pickedVoice = voices?.find((v) => v.id === voiceId);
  // Filtres de voix : langue native (suit la langue du job), ton, genre. La voix choisie reste toujours listée.
  const voiceLangs = [...new Set((voices ?? []).map((v) => v.language).filter((l): l is string => !!l))].sort();
  useEffect(() => { if (voices) setFLang(language && voices.some((v) => v.language === language) ? language : ''); }, [language, voices]);
  const shownVoices = (voices ?? []).filter((v) => v.id === voiceId || ((!fLang || v.language === fLang) && (!fTone || v.tones.includes(fTone)) && (!fGender || v.gender === fGender)));
  const matches = shownVoices.filter((v) => v.id !== voiceId || ((!fLang || v.language === fLang) && (!fTone || v.tones.includes(fTone)) && (!fGender || v.gender === fGender))).length;

  // Script écrit par Claude : une source suffit (site, images de marque, croquis ou consignes).
  const autoHasSource = notes.trim().length >= 20 || style === '__website' || style === '__images' || frames.length > 0;
  /** Ce qui manque pour quitter l'étape i ('' = rien). */
  const missing = (i: number): string => {
    if (i === 0 && source === 'file' && !voice) return 'Add the voice (audio or video).';
    if (i === 0 && source === 'script' && !script.trim()) return 'Write the script to be read.';
    if (i === 5 && source === 'auto' && !autoHasSource) return 'Claude needs something to write the script from: describe the video here, or go back and pick a website or brand images (or draw sketches in the next step).';
    if (i === 2 && style === '__custom' && !custom) return 'Add the example video for the custom style.';
    if (i === 2 && style === '__website' && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+/i.test(websiteUrl.trim())) return 'Type the website address (e.g. stripe.com).';
    if (i === 2 && style === '__images' && !styleImgs.length) return 'Add at least one image: screenshots of your app, your design system, your brand guidelines…';
    if (i === 2 && style === '__youtube' && !/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(youtubeUrl.trim())) return 'Paste a YouTube video link.';
    return '';
  };
  const goTo = (i: number) => {
    // On peut toujours revenir en arrière ; pour avancer, chaque étape franchie doit être complète.
    for (let k = step; k < i; k++) { const m = missing(k); if (m) { setStep(k); setError(m); return; } }
    setError('');
    setStep(i);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async () => {
    setError('');
    for (let k = 0; k < STEPS.length; k++) { const m = missing(k); if (m) { setStep(k); return setError(m); } }
    const fd = new FormData();
    if (source === 'file' && voice) fd.append('voice', voice);
    else if (source === 'auto') { fd.append('autoScript', 'true'); fd.append('targetSeconds', String(targetSeconds)); fd.append('voiceId', voiceId); fd.append('voiceName', pickedVoice?.name ?? ''); }
    else { fd.append('script', script); fd.append('voiceId', voiceId); fd.append('voiceName', pickedVoice?.name ?? ''); }
    fd.append('title', title);
    fd.append('format', format);
    fd.append('style', style);
    if (custom && style === '__custom') { fd.append('customVideo', custom); fd.append('saveCustomAs', saveAs); }
    if (style === '__website') { fd.append('websiteUrl', websiteUrl.trim()); fd.append('saveCustomAs', saveAs); }
    if (style === '__images') { for (const im of styleImgs) fd.append('styleImage', im.file); fd.append('saveCustomAs', saveAs); }
    if (style === '__youtube') { fd.append('youtubeUrl', youtubeUrl.trim()); fd.append('saveCustomAs', saveAs); }
    for (const s of await framesToFiles(frames, canvases.current)) { fd.append('sketch', s.file); fd.append('sketchNote', s.note); }
    fd.append('font', font);
    fd.append('pace', pace);
    fd.append('subtitles', String(subtitles));
    fd.append('music', String(music));
    fd.append('sfx', String(sfx));
    fd.append('notes', notes);
    fd.append('language', language);
    setBusy(true);
    try {
      const r = await fetch('/api/jobs', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'Error');
      setCreated(j);
      reload();
      setVoice(null); setScript(''); setTitle(''); setNotes(''); setCustom(null); setSaveAs(''); setYoutubeUrl(''); setWebsiteUrl(''); setStyleImgs([]); setFrames([]); setStep(0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const summary: [string, string][] = [
    ['Voice', source === 'auto' ? `Script by Claude · ~${targetSeconds} s · ${pickedVoice?.name ?? 'default voice'}` : source === 'script' ? `Generated · ${pickedVoice?.name ?? 'default voice'}${script.trim() ? ` · ${script.trim().length} chars` : ''}` : voice ? voice.name : '—'],
    ['Language', LANGUAGES.find(([c]) => c === language)?.[1] ?? 'Auto-detect'],
    ['Format', format === 'short' ? 'Short · 9:16' : 'YouTube · 16:9'],
    ['Style', style === '__none' ? 'No style · from your instructions' : style === '__images' ? `Brand images · ${styleImgs.length}` : style === '__website' ? `Website${websiteUrl.trim() ? ` · ${websiteUrl.trim().replace(/^https?:\/\//, '').slice(0, 40)}` : ''}` : style === '__youtube' ? (youtubeUrl.trim() ? 'YouTube video' : 'YouTube') : style === '__custom' ? (custom ? `Custom · ${custom.name}` : 'Custom') : style || '—'],
    ['Font', font],
    ['Pace', pace[0].toUpperCase() + pace.slice(1)],
    ['Subtitles', subtitles ? 'On' : 'Off'],
    ['Music', music ? 'On' : 'Off'],
    ['Sound effects', sfx ? 'On' : 'Off'],
    ['Sketches', frames.length ? `${frames.length} frame${frames.length > 1 ? 's' : ''}` : 'None'],
  ];

  return (
    <>
      <div className="page-h">
        <div>
          <h1>New video</h1>
          <p className="sub">Upload a voice or just write a script, pick a format and a theme. Claude designs an original animation on every word.</p>
        </div>
        <Link href="/" className="btn">Back to dashboard</Link>
      </div>
      {meta && !meta.elevenlabs && <p className="alert">No ElevenLabs key: upload a voice file and the video is made <strong>without sound effects or music</strong> (no voice generation, no word-by-word sync). To get sounds, add your key in Claude Desktop → Settings → Extensions → Motion Studio. It stays on your computer.</p>}

      <div className="grid2">
        <div className="stack">
          <div className="panel wizard">
            <div className="wizard-top">
              <span className="wizard-count">Step {step + 1} of {STEPS.length}</span>
              <strong>{STEPS[step]}</strong>
            </div>
            <div className="wizard-bar" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
            <div className="wizard-steps">
              {STEPS.map((name, i) => (
                <button type="button" key={name} className={`${i === step ? 'cur' : ''}${i < step ? ' done' : ''}`} onClick={() => goTo(i)} aria-current={i === step ? 'step' : undefined}>
                  <span className="dot">{i < step ? '✓' : i + 1}</span>{name}
                </button>
              ))}
            </div>
          </div>
          <div hidden={step !== 0}>
          <Step n={1} title="Voice" hint={source === 'file' ? 'Your voice-over (mp3, wav, m4a… or a video whose audio is kept). It is transcribed word by word so every animation and sound lands on the speech.' : source === 'auto' ? 'Nothing to write: Claude writes the script from what you give in the next steps (your instructions, sketches, brand images, format and pace), then an ElevenLabs voice reads it.' : 'No recording needed: write the script, an ElevenLabs voice reads it. Word timings come with the generated voice, so every animation and sound still lands on the speech.'}>
            <div className="seg" role="group" aria-label="Voice source" style={{ marginBottom: 14 }}>
              <button type="button" className={source === 'file' ? 'sel' : ''} onClick={() => setSource('file')} aria-pressed={source === 'file'}>Upload a voice</button>
              <button type="button" className={source === 'script' ? 'sel' : ''} onClick={() => setSource('script')} aria-pressed={source === 'script'}>Write a script</button>
              <button type="button" className={source === 'auto' ? 'sel' : ''} onClick={() => setSource('auto')} aria-pressed={source === 'auto'}>Let Claude write it</button>
            </div>
            {source === 'auto' && (
              <div className="stack" style={{ gap: 12, marginBottom: 14 }}>
                <div className="field" style={{ marginTop: 0 }}><span>Target length</span>
                  <div className="seg" role="group" aria-label="Target length">
                    {[15, 30, 45, 60, 90].map((t) => <button type="button" key={t} className={targetSeconds === t ? 'sel' : ''} onClick={() => setTargetSeconds(t)} aria-pressed={targetSeconds === t}>{t} s</button>)}
                  </div>
                </div>
                <p className="hint" style={{ margin: 0 }}>Claude needs one source: a website or brand images (step 3), sketches (step 7), or a few words of instructions (step 6). With a website, it reads what the site says about the product. The more you give, the closer the script gets to what you have in mind.</p>
              </div>
            )}
            {source !== 'file' && (
              <div className="stack" style={{ gap: 12, marginBottom: 14 }}>
                {source === 'script' && <textarea style={{ minHeight: 180 }} placeholder="The text to be read, exactly as it should be said…" value={script} onChange={(e) => setScript(e.target.value)} maxLength={10000} />}
                {voices && (
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    {([
                      ['Voice language', fLang, setFLang, [['', 'All'], ...voiceLangs.map((l) => [l, l.toUpperCase()])]],
                      ['Voice tone', fTone, setFTone, [['', 'Any tone'], ['dynamic', 'Dynamic'], ['calm', 'Calm'], ['narration', 'Narration']]],
                      ['Voice gender', fGender, setFGender, [['', 'Any'], ['male', 'Male'], ['female', 'Female']]],
                    ] as [string, string, (v: string) => void, string[][]][]).map(([label, val, set, opts]) => (
                      <div className="seg" role="group" aria-label={label} key={label}>
                        {opts.map(([id, l]) => <button type="button" key={id} className={val === id ? 'sel' : ''} onClick={() => set(id)} aria-pressed={val === id} style={{ padding: '6px 12px', fontSize: 13 }}>{l}</button>)}
                      </div>
                    ))}
                  </div>
                )}
                <label className="field" style={{ marginTop: 0 }}><span>ElevenLabs voice{voices ? ` · ${matches} match${matches === 1 ? '' : 'es'}` : ''}</span>
                  <select value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
                    <option value="">Default voice</option>
                    {shownVoices.map((v) => <option key={v.id} value={v.id}>{v.name}{v.description ? ` — ${v.description}` : ''}</option>)}
                  </select>
                </label>
                {pickedVoice?.previewUrl && <audio key={pickedVoice.id} src={pickedVoice.previewUrl} controls preload="none" style={{ width: '100%' }} />}
                {voicesError && <p className="hint" style={{ margin: 0 }}>Voice list unavailable ({voicesError}) — the default voice will be used.</p>}
              </div>
            )}
            {source === 'file' && <div
              className={`drop ${drag ? 'on' : ''}${voice ? ' has' : ''}`} role="button" tabIndex={0}
              onClick={() => voiceInput.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); voiceInput.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) setVoice(f); }}
            >
              <span className="drop-ic" aria-hidden="true">↑</span>
              <strong>{voice ? voice.name : 'Drop your voice here or click to browse'}</strong>
              <span className="hint" style={{ margin: 0 }}>{voice ? `${(voice.size / 1e6).toFixed(1)} MB` : 'audio or video file'}</span>
              <input ref={voiceInput} type="file" accept="audio/*,video/*" hidden onChange={(e) => setVoice(e.target.files?.[0] ?? null)} />
            </div>}
            <label className="field"><span>Language</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map(([code, l]) => <option key={code} value={code}>{l}</option>)}
              </select>
            </label>
            <label className="field"><span>Title</span><input type="text" placeholder={source === 'file' ? 'Optional — defaults to the file name' : source === 'auto' ? 'Optional — Claude names it' : 'Optional — defaults to the first words of the script'} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          </Step>
          </div>

          <div hidden={step !== 1}>
          <Step n={2} title="Format">
            <div className="fmt">
              {([['short', 'Short', '9:16 · 1080×1920', 18, 32], ['long', 'YouTube', '16:9 · 1920×1080', 36, 20]] as const).map(([id, l, d, w, h]) => (
                <button type="button" key={id} className={`card${format === id ? ' sel' : ''}`} onClick={() => setFormat(id)} aria-pressed={format === id}>
                  <span className="ratio" style={{ width: w, height: h }} />
                  <span><span className="name" style={{ marginTop: 0, display: 'block' }}>{l}</span><span className="meta">{d}</span></span>
                </button>
              ))}
            </div>
          </Step>
          </div>

          <div hidden={step !== 2}>
          <Step n={3} title="Style" hint={<>Only the theme is used (colors, mood, textures): the motion design is always original. Hover a card to preview. Library folder: <code>{meta?.stylesDir ?? 'styles/'}</code>.</>}>
            <div className="cards">
              <button type="button" className={`card${style === '__none' ? ' sel' : ''}`} onClick={() => setStyle('__none')} aria-pressed={style === '__none'}>
                <div className="thumb plus">∅</div>
                <div className="name">No style</div>
              </button>
              {meta?.styles.map((s) => <StyleCard key={s.name} name={s.name} videos={s.videos} sel={style === s.name} onClick={() => setStyle(s.name)} />)}
              <button type="button" className={`card${style === '__website' ? ' sel' : ''}`} onClick={() => setStyle('__website')} aria-pressed={style === '__website'}>
                <div className="thumb plus">◎</div>
                <div className="name">Website</div>
              </button>
              <button type="button" className={`card${style === '__images' ? ' sel' : ''}`} onClick={() => setStyle('__images')} aria-pressed={style === '__images'}>
                <div className="thumb plus" style={styleImgs[0] ? { backgroundImage: `url(${styleImgs[0].url})`, backgroundSize: 'cover', backgroundPosition: 'center', fontSize: 0 } : undefined}>▦</div>
                <div className="name">Brand images</div>
              </button>
              <button type="button" className={`card${style === '__youtube' ? ' sel' : ''}`} onClick={() => setStyle('__youtube')} aria-pressed={style === '__youtube'}>
                <div className="thumb plus">▶</div>
                <div className="name">YouTube video</div>
              </button>
              <button type="button" className={`card${style === '__custom' ? ' sel' : ''}`} onClick={() => setStyle('__custom')} aria-pressed={style === '__custom'}>
                <div className="thumb plus">+</div>
                <div className="name">Custom</div>
              </button>
            </div>
            {style === '__website' && (
              <div className="stack" style={{ marginTop: 14, gap: 12 }}>
                <input type="url" inputMode="url" placeholder="yourbrand.com" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
                <p className="hint" style={{ margin: 0 }}>The app opens the site in a hidden browser (nothing to install), takes screenshots (desktop, full page, mobile) and measures its branding: the exact colors on screen, the fonts, the buttons and cards (corner radius, shadows), and the logo. Claude reproduces that branding faithfully; only the animation is invented. Use your own site or one you are allowed to use.</p>
                <input type="text" placeholder="Add it to the library under the name… (optional)" value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
              </div>
            )}
            {style === '__images' && (
              <div className="stack" style={{ marginTop: 14, gap: 12 }}>
                <div className={`drop${drag ? ' on' : ''}${styleImgs.length ? ' has' : ''}`} role="button" tabIndex={0}
                  onClick={() => imagesInput.current?.click()}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); imagesInput.current?.click(); } }}
                  onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); addStyleImages(e.dataTransfer.files); }}>
                  <strong>{styleImgs.length ? `${styleImgs.length} image${styleImgs.length > 1 ? 's' : ''} · add more` : 'Drop your images here, or click to choose'}</strong>
                  <span className="hint" style={{ margin: 0 }}>PNG, JPEG or WebP · up to 12 images</span>
                  <input ref={imagesInput} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { addStyleImages(e.target.files ?? []); e.target.value = ''; }} />
                </div>
                {styleImgs.length > 0 && (
                  <div className="style-imgs">
                    {styleImgs.map((im, i) => (
                      <figure key={im.url}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={im.url} alt={im.file.name} />
                        <button type="button" className="btn sm danger" onClick={() => setStyleImgs((cur) => cur.filter((_, k) => k !== i))} aria-label={`Remove ${im.file.name}`}>×</button>
                      </figure>
                    ))}
                  </div>
                )}
                <p className="hint" style={{ margin: 0 }}>Screenshots of your app or website, your design system, your brand guidelines, your logo… Unlike a video reference, this look is reproduced faithfully: exact colors, typography, corner radius, shadows, buttons, cards and icon style. The video will look like your brand made it. Only the animation is invented.</p>
                <input type="text" placeholder="Add it to the library under the name… (optional)" value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
              </div>
            )}
            {style === '__youtube' && (
              <div className="stack" style={{ marginTop: 14, gap: 12 }}>
                <input type="url" placeholder="https://www.youtube.com/watch?v=…" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} />
                <p className="hint" style={{ margin: 0 }}>Nothing to install: the first time, the app sets up its YouTube downloader by itself (about 35 MB). The first 90 seconds are downloaded (image only) and used as a theme reference: colors, mood, textures. The animations are never copied. Only use videos you are allowed to use as a reference.</p>
                <input type="text" placeholder="Add it to the library under the name… (optional)" value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
              </div>
            )}
            {style === '__custom' && (
              <div className="stack" style={{ marginTop: 14, gap: 12 }}>
                <div className="drop" role="button" tabIndex={0} onClick={() => customInput.current?.click()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); customInput.current?.click(); } }}>
                  <strong>{custom ? custom.name : 'Choose the example video'}</strong>
                  <span className="hint" style={{ margin: 0 }}>mp4, mov, webm…</span>
                  <input ref={customInput} type="file" accept="video/*" hidden onChange={(e) => setCustom(e.target.files?.[0] ?? null)} />
                </div>
                <input type="text" placeholder="Add it to the library under the name… (optional)" value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
              </div>
            )}
          </Step>
          </div>

          <div hidden={step !== 3}>
          <Step n={4} title="Font" hint="Only fonts under the SIL Open Font License: royalty-free, commercial and YouTube use allowed.">
            <div className="fonts">
              {meta?.fonts.map((f) => (
                <button type="button" key={f.name} className={`font${font === f.name ? ' sel' : ''}`} onClick={() => setFont(f.name)} aria-pressed={font === f.name}>
                  <span className="s" style={{ fontFamily: `'${f.name}'`, fontWeight: f.category === 'serif' ? 500 : 700 }}>Motion 24</span>
                  <span className="l">{f.name}</span>
                </button>
              ))}
            </div>
          </Step>
          </div>

          <div hidden={step !== 4}>
          <Step n={5} title="Pace and options">
            <div className="row">
              <div className="seg" role="group" aria-label="Pace">
                {([['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']] as const).map(([id, l]) => (
                  <button type="button" key={id} className={pace === id ? 'sel' : ''} onClick={() => setPace(id)} aria-pressed={pace === id}>{l}</button>
                ))}
              </div>
              <Toggle on={subtitles} set={setSubtitles} label="Subtitles" hint="word by word, burned in" />
              <Toggle on={music && !!meta?.elevenlabs} set={setMusic} label="Music" hint={meta && !meta.elevenlabs ? "needs an ElevenLabs key" : "generated, under the voice"} />
              <Toggle on={sfx && !!meta?.elevenlabs} set={setSfx} label="Sound effects" hint={meta && !meta.elevenlabs ? "needs an ElevenLabs key" : "synced to the animations"} />
            </div>
          </Step>
          </div>

          <div hidden={step !== 5}>
          <Step n={6} title="Instructions" hint={source === 'auto' ? (style === '__website' || style === '__images' || frames.length > 0 ? `Optional: Claude writes the script from your ${style === '__website' ? 'website' : style === '__images' ? 'brand images' : 'sketches'}. Add a few words to steer it: the angle, the audience, the tone, the call to action.` : 'Required: Claude writes the script from this (or pick a website or brand images at step 3). Topic or product, the key message, who it is for, the tone, the call to action.') : 'Optional.'}>
            <textarea style={source === 'auto' ? { minHeight: 180 } : undefined} placeholder={source === 'auto' ? 'E.g. A 30-second ad for Okto, a focus app that splits your day into 25-minute blocks. For freelancers drowning in notifications. Energetic tone. End with the slogan "Focus, one block at a time."' : 'E.g. topic, things to show, colors to avoid, key moments…'} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Step>
          </div>

          <div hidden={step !== 6}>
          <Step n={7} title="Sketches" hint="Optional. Draw your storyboard, one frame per key moment, or import photos of your paper sketches. Claude follows your layout and movements. Tip: arrows for movements, numbers for the order, and say in the note which words trigger the frame.">
            <SketchPad frames={frames} setFrames={setFrames} canvases={canvases} vertical={format === 'short'} />
          </Step>
          </div>
          {busy && style === '__website' && <p className="hint" style={{ margin: 0, textAlign: 'right' }}>Opening the website, taking screenshots and measuring its branding. It usually takes 10–30 seconds.</p>}
          {busy && style === '__youtube' && <p className="hint" style={{ margin: 0, textAlign: 'right' }}>Getting the first 90 seconds of the YouTube video. It usually takes 20–40 seconds (a bit longer the very first time, and for videos over 40 minutes).</p>}
          <div className="wizard-nav">
            <button type="button" className="btn" onClick={() => goTo(step - 1)} disabled={step === 0 || busy}>← Back</button>
            {error && <p className="err" style={{ margin: 0, flex: 1, textAlign: 'center' }}>{error}</p>}
            {step < STEPS.length - 1
              ? <button type="button" className="btn primary" onClick={() => goTo(step + 1)}>Next →</button>
              : <button type="button" className="btn primary" disabled={busy} onClick={submit}>{busy ? (style === '__youtube' ? 'Downloading the YouTube video…' : style === '__website' ? 'Capturing the website…' : 'Sending…') : 'Create job'}</button>}
          </div>
        </div>

        <aside className="stack sticky">
          <div className="panel">
            <div className="card-h"><h2>Summary</h2></div>
            <dl className="kv">{summary.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
            <p className="hint" style={{ marginTop: 14, marginBottom: 0 }}>{source === 'auto' ? 'Claude writes the script, then the voice is generated and the motion design created' : source === 'script' ? 'The voice is generated in the background; the job then waits for Claude' : 'The voice is transcribed in the background; the job then waits for Claude'}.</p>
          </div>
          {created && (
            <div className="panel hero-card">
              <h2>Job created — {created.script?.auto ? 'waiting for Claude' : created.script ? 'generating the voice' : 'transcribing'}</h2>
              <p>{created.script?.auto ? 'Paste this in Claude Desktop; Claude writes the script first:' : 'When it is ready, paste this in Claude Desktop:'}</p>
              <CopyCmd text={claudeCommand(created)} />
              <p style={{ marginTop: 12, marginBottom: 0 }}>or “run the pending motion designs”. <Link href={`/jobs/${created.id}`} className="link-inv">Open job →</Link></p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
