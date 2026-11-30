// The acts of the home's film (direction §9.16). Pure data (no imports): server components read it too.
// The numeral is set in Newsreader italic; the title follows a middle dot. The first act is announced with the
// hero's copy (« Acte I · Le seuil »), act IV on the rising lacquer of « Nos essentiels »; the others are the credit
// line of the letterbox (CinemaBars.tsx).
export type CinemaAct = { n: string; title: string };

export const ACTES = {
  seuil: { n: "I", title: "Le seuil" },
  gestes: { n: "II", title: "Un projet, trois gestes" },
  ateliers: { n: "III", title: "Les ateliers" },
  essentiels: { n: "IV", title: "Ce que nous promettons" },
  etudes: { n: "V", title: "Les études" },
  projet: { n: "VI", title: "Votre projet" },
} as const satisfies Record<string, CinemaAct>;
