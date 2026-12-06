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
  /** Landscape (or card) master for tablets and desktops (with its 1280 / 1920 variants as a srcset, when the study
   *  has them); portrait master for phones. */
  l: { webp: string; avif: string; w: number; h: number; set?: Srcset };
  p: { webp: string; avif: string; w: number; h: number };
  /** The landscape master for every study (L’entracte included), for the home's three windows (Gallery.tsx). */
  scene: { webp: string; avif: string; w: number; h: number; set: Srcset };
};
/** A srcset per format: the 1280 and 1920 variants (the same 4:3 frame) and the 2560 master for very wide 2x screens. */
export type Srcset = { webp: string; avif: string };

const ORDER = ["le-portique", "lentracte", "lempreinte"] as const;
const KEY: Record<(typeof ORDER)[number], string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };
const v4 = (name: string, ext: "webp" | "avif") => path(`/images/v4/${name}.${ext}`);
const srcset = (name: string): Srcset => {
  const one = (ext: "webp" | "avif") => `${v4(`${name}-1280`, ext)} 1280w, ${v4(`${name}-1920`, ext)} 1920w, ${v4(name, ext)} 2560w`;
  return { webp: one("webp"), avif: one("avif") };
};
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
    l: { webp: v4(land, "webp"), avif: v4(land, "avif"), w: upright ? 1200 : 2560, h: upright ? 1500 : 1920, ...(upright ? {} : { set: srcset(key) }) },
    p: { webp: v4(`${key}-p`, "webp"), avif: v4(`${key}-p`, "avif"), w: 1170, h: 1950 },
    scene: { webp: v4(key, "webp"), avif: v4(key, "avif"), w: 2560, h: 1920, set: srcset(key) },
  };
});
