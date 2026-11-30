// The études as pages (owner: études · direction §4.14). Shared by the server shell (metadata) and the page.
import { path } from "../../../lib/maison";

/** The house order: « Étude 1 sur 3 » is Le portique; the last, L’empreinte, leads to the ateliers. */
export const ETUDE_ORDER = ["le-portique", "lentracte", "lempreinte"] as const;
export type EtudeSlug = (typeof ETUDE_ORDER)[number];

const KEY: Record<EtudeSlug, string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };

/** public/images/v4/<key><suffix>.<ext>: "" = 2560 × 1920 full frame, "-p" = 1170 × 1950 portrait master,
 * "-geste" = 1000 × 1250 detail, "-usage" = 1200 × 900 detail. */
export const etudeImage = (slug: string, suffix = "", ext: "webp" | "avif" = "webp") =>
  path(`/images/v4/${KEY[slug as EtudeSlug] ?? "portique"}${suffix}.${ext}`);
