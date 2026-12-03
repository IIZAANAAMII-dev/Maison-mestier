import { notFound } from "next/navigation";
import { path } from "../../lib/maison";
import { reperes } from "../../lib/reperes";
import { routeMetadata } from "../../lib/seo";
import { TextLink } from "../../components/global/ui";
import "../interieur.css";

export const dynamicParams = false;
export const generateStaticParams = () => reperes.map(({ slug }) => ({ repere: slug }));
type Props = { params: Promise<{ repere: string }> };

export async function generateMetadata({ params }: Props) {
  return routeMetadata("/" + (await params).repere + "/");
}

export default async function ReperePage({ params }: Props) {
  const { repere } = await params;
  const item = reperes.find(r => r.slug === repere) ?? notFound();
  return <main id="contenu" tabIndex={-1} className="wrap" style={{ paddingBlock: "calc(var(--head) + var(--section))" }}>
    <article style={{ maxWidth: "46rem", display: "grid", gap: "var(--s-6)" }}>
      <h1 className="t-statement">{item.title}</h1>
      <p className="t-lead">{item.intro}</p>
      <p className="t-body">{item.body}</p>
      <TextLink href={path(item.href)}>{item.next}</TextLink>
      <TextLink href={path("/projet/")}>Écrire à la Maison</TextLink>
    </article>
  </main>;
}
