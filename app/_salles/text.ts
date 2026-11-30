// « Les salles »: the four new pages of direction §9.3 (owner: finesse-pages): /ateliers/, /recherches/,
// /la-maison/ and /projet/. Shared text helpers. Nothing here invents a fact: every sentence the pages show
// comes from lib/ateliers.json, lib/maison.ts or direction §8; the few assembled ones are marked « nouveau ».
import { carnetAteliers } from "../../lib/maison";

export const NNBSP = " ";

/** French typography on the copy of ateliers.json: ’ for ', U+202F before ; : ! ? and inside « ». */
export function fr(text: string) {
  return text
    .replace(/'/g, "’")
    .replace(/[   ]*([;:!?])/g, NNBSP + "$1")
    .replace(/«[   ]*/g, "«" + NNBSP)
    .replace(/[   ]*»/g, NNBSP + "»");
}

/** The first sentence of a paragraph (« Une feuille devient architecture. »). */
export const firstSentence = (text: string) => (/^.+?[.!?](?=\s|$)/.exec(text)?.[0] ?? text).trim();

/** An atelier’s own copy (ateliers.json), French typography applied. */
export function atelierCopy(slug: string) {
  const a = carnetAteliers.find(x => x.slug === slug);
  return {
    headline: a ? fr(a.headline) : "",
    intro: a ? fr(a.intro) : "",
    cta: a ? fr(a.cta) : "",
    chapters: a ? a.chapters.map(c => ({ title: fr(c.title), body: fr(c.body) })) : [],
  };
}
