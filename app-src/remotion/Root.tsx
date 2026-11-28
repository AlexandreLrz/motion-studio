import React from 'react';
import { AbsoluteFill, Composition, Freeze } from 'remotion';
import type { VideoCtx } from '../lib/types';
import { VideoContext } from './kit';
import { Subtitles } from './Subtitles';

type MainComponent = React.FC & { theme?: { fg: string; accent: string; bg?: string }; subtitles?: { bottom?: number }; Cover?: React.FC };

/** Racine Remotion d'un job : composition du job + sous-titres (si activés). Le son est mixé à part (ffmpeg). */
export const makeRoot = (Main: MainComponent) => {
  const Video: React.FC<{ ctx: VideoCtx }> = ({ ctx }) => (
    <VideoContext.Provider value={ctx}>
      <AbsoluteFill style={{ background: '#000' }}>
        <Main />
        {ctx.subtitles && <Subtitles ctx={ctx} accent={Main.theme?.accent ?? '#ffcc33'} fg={Main.theme?.fg ?? '#ffffff'} bg={Main.theme?.bg ?? '#000000'} bottom={Main.subtitles?.bottom} />}
      </AbsoluteFill>
    </VideoContext.Provider>
  );
  /** Cover : celle dessinée par la composition, sinon l'image de la vidéo à 40 % (sans sous-titres). */
  const Cover: React.FC<{ ctx: VideoCtx }> = ({ ctx }) => (
    <VideoContext.Provider value={ctx}>
      <AbsoluteFill style={{ background: '#000' }}>
        {Main.Cover ? <Main.Cover /> : <Freeze frame={Math.round(ctx.durationInFrames * 0.4)}><Main /></Freeze>}
      </AbsoluteFill>
    </VideoContext.Provider>
  );
  const meta = ({ props }: { props: Record<string, unknown> }) => {
    const ctx = (props as { ctx: VideoCtx }).ctx;
    return { width: ctx.width, height: ctx.height, fps: ctx.fps, durationInFrames: ctx.durationInFrames };
  };
  const Root: React.FC = () => (
    <>
    <Composition
      id="Video"
      component={Video as React.FC<Record<string, unknown>>}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={30}
      defaultProps={{} as Record<string, unknown>}
      calculateMetadata={({ props }) => {
        const ctx = (props as { ctx: VideoCtx }).ctx;
        return { width: ctx.width, height: ctx.height, fps: ctx.fps, durationInFrames: ctx.durationInFrames };
      }}
    />
    <Composition
      id="Cover"
      component={Cover as React.FC<Record<string, unknown>>}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={1}
      defaultProps={{} as Record<string, unknown>}
      calculateMetadata={({ props }) => ({ ...meta({ props }), durationInFrames: Main.Cover ? 1 : (props as { ctx: VideoCtx }).ctx.durationInFrames })}
    />
    </>
  );
  return Root;
};
