// Polices proposées : uniquement des polices Google Fonts sous licence SIL Open Font License (OFL 1.1),
// libres d'usage commercial (vidéos YouTube monétisées comprises), sans attribution obligatoire à l'écran.
// Pour en ajouter une : l'ajouter ici ET dans remotion/fonts.ts (import statique du loader).
export interface FontInfo { name: string; category: 'sans' | 'display' | 'serif' | 'condensed'; license: 'OFL-1.1' }

export const FONTS: FontInfo[] = [
  { name: 'Inter', category: 'sans', license: 'OFL-1.1' },
  { name: 'Montserrat', category: 'sans', license: 'OFL-1.1' },
  { name: 'Poppins', category: 'sans', license: 'OFL-1.1' },
  { name: 'DM Sans', category: 'sans', license: 'OFL-1.1' },
  { name: 'Manrope', category: 'sans', license: 'OFL-1.1' },
  { name: 'Plus Jakarta Sans', category: 'sans', license: 'OFL-1.1' },
  { name: 'Outfit', category: 'sans', license: 'OFL-1.1' },
  { name: 'Sora', category: 'sans', license: 'OFL-1.1' },
  { name: 'Space Grotesk', category: 'sans', license: 'OFL-1.1' },
  { name: 'Lexend', category: 'sans', license: 'OFL-1.1' },
  { name: 'Rubik', category: 'sans', license: 'OFL-1.1' },
  { name: 'Work Sans', category: 'sans', license: 'OFL-1.1' },
  { name: 'Syne', category: 'display', license: 'OFL-1.1' },
  { name: 'Unbounded', category: 'display', license: 'OFL-1.1' },
  { name: 'Archivo Black', category: 'display', license: 'OFL-1.1' },
  { name: 'Bebas Neue', category: 'condensed', license: 'OFL-1.1' },
  { name: 'Anton', category: 'condensed', license: 'OFL-1.1' },
  { name: 'Oswald', category: 'condensed', license: 'OFL-1.1' },
  { name: 'Barlow Condensed', category: 'condensed', license: 'OFL-1.1' },
  { name: 'Playfair Display', category: 'serif', license: 'OFL-1.1' },
  { name: 'Fraunces', category: 'serif', license: 'OFL-1.1' },
  { name: 'Instrument Serif', category: 'serif', license: 'OFL-1.1' },
];

export const FONT_NAMES = FONTS.map((f) => f.name);
export const DEFAULT_FONT = 'Inter';

export const googleFontsCss = () =>
  'https://fonts.googleapis.com/css2?' + FONTS.map((f) => `family=${f.name.replace(/ /g, '+')}`).join('&') + '&display=swap';
