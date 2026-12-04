import { path, studies } from "../../../lib/maison";
import { plates, studyPath } from "../../../lib/pavillon";

/** One photograph of « La salle »: a study, its real masters and one quiet line taken from its own text. */
export type Tirage = {
  slug: string;
  name: string;
  discipline: string;
  material: string;
  /** The first sentence of the study's introduction (never a new claim). */
  line: string;
  href: string;
  alt: string;
  /** Landscape (or card) master for tablets and desktops; portrait master for phones. */
  l: { webp: string; avif: string; w: number; h: number };
  p: { webp: string; avif: string; w: number; h: number };
};

const ORDER = ["le-portique", "lentracte", "lempreinte"] as const;
const KEY: Record<(typeof ORDER)[number], string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };
const v4 = (name: string, ext: "webp" | "avif") => path(`/images/v4/${name}.${ext}`);
const firstSentence = (text: string) => (text.match(/^.*?[.!?…](?=\s|$)/)?.[0] ?? text).trim();

/** The three études de création in the house order. L’entracte keeps its 4:5 card master: one upright print
 *  between two landscapes gives the room its rhythm. */
export const TIRAGES: Tirage[] = ORDER.map(slug => {
  const s = studies.find(x => x.slug === slug)!;
  const key = KEY[slug];
  const upright = slug === "lentracte";
  const land = upright ? `${key}-carte` : key;
  return {
    slug, name: s.name, material: s.material, alt: s.alt,
    discipline: plates.find(p => p.slug === slug)?.category ?? "",
    line: firstSentence(s.intro),
    href: studyPath(slug),
    l: { webp: v4(land, "webp"), avif: v4(land, "avif"), w: upright ? 1200 : 2560, h: upright ? 1500 : 1920 },
    p: { webp: v4(`${key}-p`, "webp"), avif: v4(`${key}-p`, "avif"), w: 1170, h: 1950 },
  };
});
