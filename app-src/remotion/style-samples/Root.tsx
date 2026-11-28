import React from 'react';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from 'remotion';
import { FPS, FRAMES, H, W, type StyleSpec } from './types';
import { GENERATORS } from './registry';

const Sample: React.FC<{ spec: StyleSpec }> = ({ spec }) => {
  // `offset` : décale le départ pour que la vidéo commence en pleine action (la construction se joue avant la frame 0).
  const f = useCurrentFrame() + ((spec as StyleSpec & { offset?: number }).offset ?? 0);
  const G = GENERATORS[spec.family];
  return (
    <AbsoluteFill style={{ background: spec.bg, overflow: 'hidden' }}>
      {G ? <G s={spec} f={f} /> : <div style={{ color: spec.fg, fontSize: 40, padding: 40 }}>Générateur manquant : {spec.family}</div>}
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition id="Sample" component={Sample as React.FC<Record<string, unknown>>} width={W} height={H} fps={FPS} durationInFrames={FRAMES} defaultProps={{} as Record<string, unknown>} />
);
registerRoot(Root);
