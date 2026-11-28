// Loaders statiques des polices (OFL 1.1) — doit refléter lib/fonts.ts.
import { loadFont as f0 } from '@remotion/google-fonts/Inter';
import { loadFont as f1 } from '@remotion/google-fonts/Montserrat';
import { loadFont as f2 } from '@remotion/google-fonts/Poppins';
import { loadFont as f3 } from '@remotion/google-fonts/DMSans';
import { loadFont as f4 } from '@remotion/google-fonts/Manrope';
import { loadFont as f5 } from '@remotion/google-fonts/PlusJakartaSans';
import { loadFont as f6 } from '@remotion/google-fonts/Outfit';
import { loadFont as f7 } from '@remotion/google-fonts/Sora';
import { loadFont as f8 } from '@remotion/google-fonts/SpaceGrotesk';
import { loadFont as f9 } from '@remotion/google-fonts/Lexend';
import { loadFont as f10 } from '@remotion/google-fonts/Rubik';
import { loadFont as f11 } from '@remotion/google-fonts/WorkSans';
import { loadFont as f12 } from '@remotion/google-fonts/Syne';
import { loadFont as f13 } from '@remotion/google-fonts/Unbounded';
import { loadFont as f14 } from '@remotion/google-fonts/ArchivoBlack';
import { loadFont as f15 } from '@remotion/google-fonts/BebasNeue';
import { loadFont as f16 } from '@remotion/google-fonts/Anton';
import { loadFont as f17 } from '@remotion/google-fonts/Oswald';
import { loadFont as f18 } from '@remotion/google-fonts/BarlowCondensed';
import { loadFont as f19 } from '@remotion/google-fonts/PlayfairDisplay';
import { loadFont as f20 } from '@remotion/google-fonts/Fraunces';
import { loadFont as f21 } from '@remotion/google-fonts/InstrumentSerif';

const LOADERS: Record<string, () => { fontFamily: string }> = {
  'Inter': () => f0('normal', { subsets: ['latin'] }),
  'Montserrat': () => f1('normal', { subsets: ['latin'] }),
  'Poppins': () => f2('normal', { subsets: ['latin'] }),
  'DM Sans': () => f3('normal', { subsets: ['latin'] }),
  'Manrope': () => f4('normal', { subsets: ['latin'] }),
  'Plus Jakarta Sans': () => f5('normal', { subsets: ['latin'] }),
  'Outfit': () => f6('normal', { subsets: ['latin'] }),
  'Sora': () => f7('normal', { subsets: ['latin'] }),
  'Space Grotesk': () => f8('normal', { subsets: ['latin'] }),
  'Lexend': () => f9('normal', { subsets: ['latin'] }),
  'Rubik': () => f10('normal', { subsets: ['latin'] }),
  'Work Sans': () => f11('normal', { subsets: ['latin'] }),
  'Syne': () => f12('normal', { subsets: ['latin'] }),
  'Unbounded': () => f13('normal', { subsets: ['latin'] }),
  'Archivo Black': () => f14('normal', { subsets: ['latin'] }),
  'Bebas Neue': () => f15('normal', { subsets: ['latin'] }),
  'Anton': () => f16('normal', { subsets: ['latin'] }),
  'Oswald': () => f17('normal', { subsets: ['latin'] }),
  'Barlow Condensed': () => f18('normal', { subsets: ['latin'] }),
  'Playfair Display': () => f19('normal', { subsets: ['latin'] }),
  'Fraunces': () => f20('normal', { subsets: ['latin'] }),
  'Instrument Serif': () => f21('normal', { subsets: ['latin'] }),
};

const cache = new Map<string, string>();
/** Charge (une fois) et renvoie la font-family CSS à utiliser. */
export const font = (name: string): string => {
  if (!cache.has(name)) {
    cache.set(name, LOADERS[name] ? LOADERS[name]().fontFamily : name);
  }
  return cache.get(name)!;
};
export const AVAILABLE_FONTS = Object.keys(LOADERS);
