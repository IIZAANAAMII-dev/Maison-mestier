/*
 * « Quatre ambiances » (5 déc. 2026) : chaque offre a sa propre manière de bouger, tirée de son métier.
 *   salons      le montage   : le trait du plan, les cotes, les lignes de coupe, les repères d’assemblage
 *   digital     le prototype : la grille de mise en page, le curseur de saisie, les données reliées
 *   lieux       le seuil     : la porte qui s’ouvre, la lumière qui entre, le plan au sol
 *   lancements  la soirée    : la poursuite, le rideau, le flash discret de la presse
 * Le gabarit (Atelier.tsx) reste commun ; chaque ambiance pose ses coutures entre les sections (Seam), son entrée
 * (entrees.ts), ses battements (marques « data-amb » posées par installAmbiance) et ses styles (ambiances.css).
 * Les anciennes adresses des offres (stands-salons, ephemere, evenement) redirigent vers les nouvelles (vercel.json).
 */
export type Ambiance = "salons" | "digital" | "lieux" | "lancements";

const BY_SLUG: Record<string, Ambiance> = {
  salons: "salons",
  digital: "digital",
  lieux: "lieux",
  lancements: "lancements",
};

export const ambianceOf = (slug: string): Ambiance | undefined => BY_SLUG[slug];

/** « Coupe A », « Coupe B »… : les coutures de Salons sont nommées comme les coupes d’un plan (libellés décoratifs). */
export const COUPES = ["A", "B", "C", "D", "E", "F"];

export { installAmbiance } from "./install";
export { installTrame, type Trame } from "./trame";
export { entree } from "./entrees";
export { Seam, Passage, Vignette, Veil, Grille } from "./Seam";
