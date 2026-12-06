import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { carnetAteliers } from "../../../lib/maison";
import { offres } from "../../../lib/offres";
import { routeMetadata } from "../../../lib/seo";
import Atelier from "./Atelier";
import "../../interieur.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
// The four ateliers of the Trello (« 8 ateliers ramenés à 4 », 1 Dec. 2026). Identité, Contenu, Visibilité and
// L’Intendance are no longer pages of their own: vercel.json redirects them (301) to /marque/, /ateliers/digital/ and
// /comment-nous-travaillons/, as the card « Pages sources · Plan du site · Navigation » asks.
export const generateStaticParams = () => offres.map(({ slug }) => ({ slug }));

async function readAtelier(params: Props["params"]) {
  const { slug } = await params;
  return (offres.some(o => o.slug === slug) ? carnetAteliers.find(item => item.slug === slug) : undefined) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await readAtelier(params);
  return routeMetadata("/ateliers/" + item.slug + "/"); // lib/seo: §9.6 strings, the « atelier-<slug> » card
}

// « Un atelier, une manière de faire » (direction §4.13). The page is a client component (its cover, its
// reading sheet and its door are scroll scenes); this server shell only resolves the atelier.
export default async function AtelierPage({ params }: Props) {
  const item = await readAtelier(params);
  return <Atelier slug={item.slug} />;
}
