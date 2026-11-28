// Échantillons de style originaux (5 s, 1280×720, 30 fps) : un générateur par famille, piloté par une fiche de thème.
// La fiche ne donne que le THÈME extrait d'une référence (palette, clair/sombre, énergie) : l'animation est entièrement originale.
import type React from 'react';

export interface StyleSpec {
  id: string; // ex. "neon-3"
  family: string; // ex. "neon"
  familyLabel: string;
  name: string;
  bg: string; // couleur de fond dominante
  fg: string; // encre lisible sur le fond
  accents: string[]; // couleurs d'accent, de la plus saturée à la moins saturée (1 à 5)
  palette: string[];
  dark: boolean;
  energy: number; // 0.5 (calme) → 1.6 (très nerveux) : multiplie les vitesses
  variant: number; // 0..5 : chaque variante d'une famille doit donner une composition / des formes différentes
  seed: number; // graine pour les tirages pseudo-aléatoires
}

/** Générateur d'une famille. Dessine tout le cadre 1280×720 (fond compris). `f` = frame (0..149). */
export type Generator = React.FC<{ s: StyleSpec; f: number }>;

export const W = 1280, H = 720, FPS = 30, FRAMES = 150;

/** Accent n° i (cyclique). */
export const acc = (s: StyleSpec, i: number) => s.accents[((i % s.accents.length) + s.accents.length) % s.accents.length];
/** Pseudo-aléatoire déterministe dans [0,1). */
export const rnd = (s: StyleSpec, i: number) => { const x = Math.sin((i + 1) * 12.9898 + s.seed * 78.233) * 43758.5453; return x - Math.floor(x); };
/** Mélange de deux couleurs hex (t = 0 → a, 1 → b). */
export const mix = (a: string, b: string, t: number) => {
  const full = (h: string) => (h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h);
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(full(h).slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `#${A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('')}`;
};
/** Éclaircit (k > 0) ou assombrit (k < 0). */
export const shade = (h: string, k: number) => mix(h, k > 0 ? '#ffffff' : '#000000', Math.abs(k));
