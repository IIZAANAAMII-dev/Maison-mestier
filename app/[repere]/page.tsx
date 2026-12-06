import { Fragment, type CSSProperties } from "react";
import { notFound } from "next/navigation";
import { Pill, TextLink } from "../../components/global/ui";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import { crumbOf, reperes } from "../../lib/reperes";
import { routeMetadata } from "../../lib/seo";
import { Crumbs } from "../_salles/Salle";
import { Ambiance } from "./ambiances/Ambiance";
import { dossiers, type Dossier } from "./dossiers";
import "./reperes.css";
import "./ambiances/marque.css";
import "./ambiances/methode.css";
import "./ambiances/industrie.css";
import "./ambiances/luxe.css";

export const dynamicParams = false;
export const generateStaticParams = () => reperes.map(({ slug }) => ({ repere: slug }));
type Props = { params: Promise<{ repere: string }> };

export async function generateMetadata({ params }: Props) {
  return routeMetadata("/" + (await params).repere + "/");
}

/**
 * The H1, word for word. "mots": each word in its own mask (the entrances of the method and the univers luxe write or
 * unveil it word by word); "bloc": one block (the Marque inks it with a roller over its blind impression, the
 * industrie plots it). The text is the title either way; data-titre carries it for the Marque's blind impression.
 */
function Titre({ texte, entree }: { texte: string; entree: Dossier["entree"] }) {
  return <h1 className="t-statement repere-titre" data-titre={texte}>
    <span className="repere-titre__encre">{entree === "mots"
      ? texte.split(" ").map((mot, i) => <Fragment key={i}>{i > 0 && " "}<span className="repere-mot" style={{ "--i": i } as CSSProperties}><span className="repere-mot__i">{mot}</span></span></Fragment>)
      : texte}</span>
  </h1>;
}

/**
 * One page beside the ateliers, as its Trello card reads (1 Dec. 2026): the H1 and the card’s first paragraph, the
 * rest of its text, its call to action with « Écrire à la Maison », then the ateliers its card lists at the foot of
 * the page. One visible title: the H1 (the captions are not headings). Each page has its own ambiance
 * (ambiances/Ambiance.tsx): its sign beside the title (decorative), its objects in the text, its motion.
 */
export default async function ReperePage({ params }: Props) {
  const { repere } = await params;
  const item = reperes.find(r => r.slug === repere) ?? notFound();
  const { chapeau, Texte, Signe, entree, appel, liens }: Dossier = dossiers[item.slug];
  const ateliers = liens.map(slug => offres.find(o => o.slug === slug)!);

  return <main id="contenu" tabIndex={-1} className="repere wrap" data-dossier={item.slug}>
    <article className="repere-cahier">
      <header className="repere-entete">
        <Crumbs className="repere-crumbs" items={[{ label: "Accueil", href: path("/") }, { label: crumbOf(item) }]} />
        <div className="repere-frontispice"><p className="t-caption repere-legende">Cahier de la Maison</p>
        <Titre texte={item.title} entree={entree} /></div>
        {Signe && <div className="repere-signe" aria-hidden="true"><Signe /></div>}
        <p className="t-lead repere-chapeau">{chapeau}</p>
      </header>
      <div className="repere-corps"><Texte /></div>
      <footer className="repere-suite">
        <div className="repere-action">
          <p className="repere-appel">{appel}</p>
          <Pill href={path("/projet/")} variant="red" icon="fleche" sceau>Écrire à la Maison</Pill>
        </div>
        {ateliers.length > 0 && <nav aria-labelledby="repere-liens" className="repere-offres">
          <p className="t-caption repere-legende" id="repere-liens">{ateliers.length === offres.length ? "Les quatre ateliers" : "Les ateliers"}</p>
          <ul>{ateliers.map(({ slug, label }) =>
            <li key={slug}><TextLink kind="go" href={atelierPath(slug)}>{label}</TextLink></li>
          )}</ul>
        </nav>}
      </footer>
    </article>
    <Ambiance dossier={item.slug} />
  </main>;
}
