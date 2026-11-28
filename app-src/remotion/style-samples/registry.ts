// Registre des générateurs (un fichier par famille dans ./families).
import type { Generator } from './types';
import { Gen as Minimal } from './families/minimal';
import { Gen as Isometric } from './families/isometric';
import { Gen as KineticType } from './families/kinetic-type';
import { Gen as Abstract3d } from './families/abstract-3d';
import { Gen as LiquidGlass } from './families/liquid-glass';
import { Gen as Explainer2d } from './families/explainer-2d';
import { Gen as Flat } from './families/flat';
import { Gen as RetroGrain } from './families/retro-grain';
import { Gen as Neon } from './families/neon';
import { Gen as Characters2d } from './families/characters-2d';
import { Gen as Paper } from './families/paper';
import { Gen as Line } from './families/line';
import { Gen as AbstractShapes } from './families/abstract-shapes';
import { Gen as Infographic } from './families/infographic';
import { Gen as Logo } from './families/logo';
import { Gen as Soft3d } from './families/soft-3d';
import { Gen as Pixel } from './families/pixel';
import { Gen as Collage } from './families/collage';
import { Gen as FrameByFrame } from './families/frame-by-frame';
import { Gen as Gradients } from './families/gradients';
import { Gen as Space } from './families/space';

export const GENERATORS: Record<string, Generator> = {
  minimal: Minimal,
  'isometric': Isometric,
  'kinetic-type': KineticType,
  'abstract-3d': Abstract3d,
  'liquid-glass': LiquidGlass,
  'explainer-2d': Explainer2d,
  'flat': Flat,
  'retro-grain': RetroGrain,
  'neon': Neon,
  'characters-2d': Characters2d,
  'paper': Paper,
  'line': Line,
  'abstract-shapes': AbstractShapes,
  'infographic': Infographic,
  'logo': Logo,
  'soft-3d': Soft3d,
  'pixel': Pixel,
  'collage': Collage,
  'frame-by-frame': FrameByFrame,
  'gradients': Gradients,
  'space': Space,
};
