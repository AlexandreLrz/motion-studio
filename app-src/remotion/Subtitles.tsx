import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { VideoCtx, Word } from '../lib/types';
import { font } from './fonts';

// Sous-titres mot à mot (activables dans l'app). Groupes courts, mot prononcé mis en couleur.
interface Chunk { words: Word[]; start: number; end: number }

const MIN_CHUNK_S = 0.8;

function chunk(words: Word[], maxChars: number): Chunk[] {
  const out: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) out.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end }); cur = []; };
  words.forEach((w, i) => {
    const len = cur.map((x) => x.text).join(' ').length;
    if (cur.length && (len + 1 + w.text.length > maxChars || w.start - cur[cur.length - 1].end > 0.45)) flush();
    cur.push(w);
    if (/[.!?…,;:]$/.test(w.text) && (i === words.length - 1 || cur.length > 1 || /[.!?…]$/.test(w.text))) flush();
  });
  flush();
  // Un groupe trop bref (« Did », « So »…) ne s'affiche pas seul : il est fusionné avec le suivant (min. 0,8 s, dans la limite de 1,5× la longueur).
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i], b = out[i + 1];
    const len = [...a.words, ...b.words].map((x) => x.text).join(' ').length;
    if (a.end - a.start < MIN_CHUNK_S && b.start - a.end < 0.6 && len <= maxChars * 1.5) {
      out.splice(i, 2, { words: [...a.words, ...b.words], start: a.start, end: b.end });
      i--;
    }
  }
  // Chaque groupe reste affiché jusqu'au suivant (si l'écart est court) pour éviter le clignotement.
  return out.map((c, i) => ({ ...c, end: out[i + 1] && out[i + 1].start - c.end < 0.6 ? out[i + 1].start : Math.max(c.end + 0.25, c.start + MIN_CHUNK_S) }));
}

/**
 * Sous-titres animés : le groupe entre en glissant, le mot prononcé saute dans une pastille (couleur d'accent,
 * texte couleur du fond), les mots déjà dits restent pleins, les mots à venir sont atténués.
 */
export const Subtitles: React.FC<{ ctx: VideoCtx; accent: string; fg: string; bg?: string; bottom?: number }> = ({ ctx, accent, fg, bg = '#000000', bottom }) => {
  const f = useCurrentFrame();
  const t = f / ctx.fps;
  const short = ctx.format === 'short';
  const chunks = useMemo(() => chunk(ctx.words, short ? 18 : 40), [ctx.words, short]);
  const c = chunks.find((x) => t >= x.start - 0.04 && t < x.end);
  if (!c) return null;
  const local = f - Math.round((c.start - 0.04) * ctx.fps);
  const enter = ease(Math.min(1, local / 5));
  const size = short ? 78 : 54;
  // Fond clair → halo clair ; texte de la pastille contrasté avec l'accent.
  void fg; void bg;
  const onAccent = lum(accent) > 0.6 ? '#111111' : '#ffffff';
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: bottom ?? (short ? 560 : 80), pointerEvents: 'none' }}>
      <div
        style={{
          fontFamily: font(ctx.font), fontSize: size, fontWeight: 800, color: TXT, textAlign: 'center', lineHeight: 1.3,
          maxWidth: short ? 900 : 1500, padding: '0 40px', opacity: enter, transform: `translateY(${(1 - enter) * 26}px)`,
          // Texte blanc + contour sombre épais : lisible sur fond clair comme sur fond sombre (scènes qui alternent).
          WebkitTextStroke: `${Math.round(size * 0.16)}px ${OUTLINE}`, paintOrder: 'stroke fill', textShadow: `0 ${Math.round(size * 0.08)}px ${Math.round(size * 0.2)}px rgba(0,0,0,.45)`, textTransform: short ? 'uppercase' : undefined, letterSpacing: short ? '0.01em' : undefined,
        }}
      >
        {c.words.map((w, i) => {
          const from = w.start - 0.03;
          const to = c.words[i + 1]?.start ?? c.end;
          const active = t >= from && t < to;
          const past = t >= to;
          const k = active ? (f - from * ctx.fps) : 0;
          // saut élastique du mot en cours (0 → 1 en ~5 frames, léger dépassement)
          const pop = active ? back(Math.min(1, Math.max(0, k / 5))) : 0;
          return (
            <span
              key={i}
              style={{
                display: 'inline-block', marginRight: '0.12em', marginLeft: '0.12em', padding: '0 0.14em', borderRadius: '0.16em',
                color: active ? onAccent : TXT, opacity: active || past ? 1 : 0.62,
                WebkitTextStroke: active ? '0px transparent' : undefined,
                background: active ? accent : 'transparent',
                boxShadow: active ? `0 0 ${24 * pop}px ${accent}66` : undefined,
                textShadow: active ? 'none' : undefined,
                transform: `translateY(${-6 * pop}px) scale(${active ? 0.86 + 0.18 * pop : 1})`,
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const TXT = '#ffffff';
const OUTLINE = '#141414';
const back = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lum = (hex: string) => {
  const m = hex.replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (!m) return 0;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
