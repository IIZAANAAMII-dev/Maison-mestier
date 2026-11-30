import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { carnetAteliers } from "../../../lib/maison";
import { routeMetadata } from "../../../lib/seo";
import Atelier from "./Atelier";
import "../../interieur.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => carnetAteliers.map(({ slug }) => ({ slug }));

async function readAtelier(params: Props["params"]) {
  const { slug } = await params;
  return carnetAteliers.find(item => item.slug === slug) ?? notFound();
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
