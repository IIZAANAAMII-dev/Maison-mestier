import { notFound } from "next/navigation";
import { Pill, TextLink } from "../../components/global/ui";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import { reperes } from "../../lib/reperes";
import { routeMetadata } from "../../lib/seo";
import { Crumbs } from "../_salles/Salle";
import { dossiers } from "./dossiers";
import "./reperes.css";

// The visible way back (the JSON-LD BreadcrumbList already names the page): short, as the menu says it.
const crumbLabel = (slug: string, label: string) => slug === "marque" ? "Votre marque" : label;

export const dynamicParams = false;
export const generateStaticParams = () => reperes.map(({ slug }) => ({ repere: slug }));
type Props = { params: Promise<{ repere: string }> };

export async function generateMetadata({ params }: Props) {
  return routeMetadata("/" + (await params).repere + "/");
}

export default async function ReperePage({ params }: Props) {
  const { repere } = await params;
  const item = reperes.find(r => r.slug === repere) ?? notFound();
  const { Contenu, question, invitation } = dossiers[item.slug];

  return <main id="contenu" tabIndex={-1} className="repere wrap" data-dossier={item.slug}>
    <article className="repere-cahier">
      <header className="repere-entete">
        <Crumbs className="repere-crumbs" items={[{ label: "Accueil", href: path("/") }, { label: crumbLabel(item.slug, item.label) }]} />
        <div className="repere-frontispice"><p className="t-caption repere-legende">Cahier de la Maison</p>
        <h1 className="t-statement">{item.title}</h1></div>
        <p className="t-lead">{item.intro}</p>
      </header>
      <div className="repere-chapitres"><Contenu /></div>
      <footer className="repere-suite">
        <div>
          <h2 className="repere-titre">{question}</h2>
          <p className="t-body">{invitation}</p>
          <Pill href={path("/projet/")} variant="red" icon="fleche" sceau>Écrire à la Maison</Pill>
        </div>
        <nav aria-label="Les quatre ateliers" className="repere-offres">
          <h2 className="t-title">Les quatre ateliers</h2>
          <ul>{offres.map(({ slug, label }) =>
            <li key={slug}><TextLink kind="go" href={atelierPath(slug)}>{label}</TextLink></li>
          )}</ul>
        </nav>
      </footer>
    </article>
  </main>;
}
