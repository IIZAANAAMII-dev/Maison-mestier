import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { studies } from "../../../lib/maison";
import { routeMetadata } from "../../../lib/seo";
import Etude from "./Etude";
import { ETUDE_ORDER } from "./data";
import "./etude.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => studies.map(({ slug }) => ({ slug }));

async function readStudy(params: Props["params"]) {
  const { slug } = await params;
  return studies.find(item => item.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await readStudy(params);
  return routeMetadata("/recherches/" + item.slug + "/"); // lib/seo: §9.6 strings, the « etude-<slug> » card
}

// « Entrer dans l’étude, c’est rester dans la salle » (direction §4.14). The page itself is a client component
// (its cover, its reading sheet and its door are scroll scenes); this server shell only resolves the study.
export default async function Study({ params }: Props) {
  const item = await readStudy(params);
  return <Etude slug={item.slug as (typeof ETUDE_ORDER)[number]} />;
}
