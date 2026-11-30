import { path } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import { identity, routeMetadata } from "../../lib/seo";
import { ACompleter } from "../../components/graphics";
import { Facts, LegalPage, Missing } from "../../components/legal/LegalPage";
import type { LegalArticle } from "../../components/legal/cahier";

// « Mentions légales » (direction §4.17, §8 G-1). Owner: cahier.
// Draft to be reviewed by a lawyer. Every identity fact is an « À compléter » (nothing invented).
const LEAD = "Ce que la loi demande d’afficher, et qui fait ce site.";

export const metadata = routeMetadata("/mentions-legales/"); // noindex until identityComplete() (lib/seo)

const mail = <a href={"mailto:" + studioEmail} className="nh">{studioEmail}</a>;

/** One source of facts (lib/seo `identity`): a fact the Maison has supplied, else its « À compléter ». */
const fact = (value: string | null | undefined, field: string) => (value ? <span key="a">{value}</span> : <Missing key="a" field={field}/>);
const siege = identity.address
  ? `${identity.address.streetAddress}, ${identity.address.postalCode} ${identity.address.addressLocality}` : null;

const articles: LegalArticle[] = [
  {
    id: "editeur", title: "Éditeur du site",
    body: <>
      <p>Ce site est édité par Maison Mestier, maison de communication, d’événements, de stands et de numérique.</p>
      <Facts label="Éditeur du site" rows={[
        ["Raison sociale", fact(identity.legalName, "Raison sociale")],
        ["Forme juridique", fact(identity.legalForm, "Forme juridique")],
        ["Capital social", <Missing key="a" field="Capital social"/>],
        ["Siège social", fact(siege, "Adresse du siège social")],
        ["Immatriculation", fact(identity.siren && "SIREN " + identity.siren, "RCS (ville) et numéro SIREN")],
        ["TVA intracommunautaire", fact(identity.vatId, "Numéro de TVA intracommunautaire")],
        ["Téléphone", fact(identity.telephone, "Numéro de téléphone")],
        ["E-mail", <span key="a" className="cahier-mail">{mail} <ACompleter field="Adresse e-mail de contact" label="À confirmer"
          hint="L’adresse affichée sur le site&#8239;: la Maison confirme que c’est bien l’adresse de contact de l’éditeur."/></span>],
      ]}/>
    </>,
  },
  {
    id: "directeur-publication", title: "Directeur de la publication", short: "Directeur de la publication",
    body: <p>Le directeur de la publication est {identity.publicationDirector ?? <ACompleter field="Nom et qualité du directeur de la publication"/>}.</p>,
  },
  {
    id: "hebergement", title: "Hébergement",
    body: <>
      <p>Le site est hébergé par&#8239;:</p>
      <Facts label="Hébergeur" rows={[
        ["Hébergeur", <Missing key="a" field="Nom ou raison sociale de l’hébergeur"/>],
        ["Adresse", <Missing key="a" field="Adresse de l’hébergeur"/>],
        ["Téléphone", <Missing key="a" field="Téléphone de l’hébergeur"/>],
      ]}/>
    </>,
  },
  {
    id: "conception", title: "Conception et crédits", short: "Conception et crédits",
    body: <>
      <p>Conception et réalisation du site&#8239;: <ACompleter field="Concepteur et réalisateur du site"/>.</p>
      <p>Typographies&#8239;: Newsreader (The Newsreader Project Authors, Production Type) et Inter (The Inter Project Authors),
        sous licence SIL Open Font License 1.1. Les licences sont publiées avec le site&#8239;: <a href={path("/licences/newsreader-OFL.txt")}>Newsreader</a>,{" "}
        <a href={path("/licences/inter-OFL.txt")}>Inter</a>.</p>
      <p>Photographies et images&#8239;: <ACompleter field="Crédits des photographies et des images"/>.</p>
    </>,
  },
  {
    id: "propriete-intellectuelle", title: "Propriété intellectuelle",
    body: <>
      <p>Les textes, photographies, images de synthèse, maquettes, logotype et monogramme présentés sur ce site sont protégés par le
        droit de la propriété intellectuelle. Ils appartiennent à Maison Mestier ou sont utilisés avec l’autorisation de leurs auteurs.</p>
      <p>Toute reproduction, représentation, modification ou adaptation, totale ou partielle, sans l’autorisation écrite préalable de
        Maison Mestier est interdite et constituerait une contrefaçon sanctionnée par les articles L.&#8239;335-2 et suivants du Code de la
        propriété intellectuelle.</p>
      <p>Marques&#8239;: <ACompleter field="Dépôt éventuel du nom et du monogramme (office, numéro)"/>.</p>
      <p>Les études présentées sur ce site sont des études de création&#8239;: elles montrent une manière de faire, pas un projet livré.</p>
    </>,
  },
  {
    id: "donnees-personnelles", title: "Données personnelles",
    body: <p>Ce site ne collecte aucune donnée par lui-même&#8239;: le formulaire prépare un message dans votre messagerie, et rien
      n’est envoyé avant votre relecture. Le détail figure sur la page <a href={path("/confidentialite/")}>Confidentialité</a>.</p>,
  },
  {
    id: "cookies", title: "Cookies",
    body: <p>Ce site ne dépose aucun cookie. Ce que votre navigateur garde pendant la visite est listé sur la
      page <a href={path("/cookies/")}>Cookies</a>.</p>,
  },
  {
    id: "liens", title: "Liens vers d’autres sites", short: "Liens",
    body: <p>Le site renvoie vers d’autres sites, en particulier depuis la page des repérages, qui crédite les références qui ont
      nourri ce travail. Maison Mestier n’exerce aucun contrôle sur ces sites et n’est pas responsable de leur contenu.</p>,
  },
  {
    id: "responsabilite", title: "Responsabilité",
    body: <>
      <p>Maison Mestier veille à l’exactitude des informations publiées sur ce site, sans pouvoir garantir l’absence d’erreur ou
        d’omission. Les images et les études sont présentées à titre d’illustration et n’ont pas de valeur contractuelle.</p>
      <p>Le site peut être interrompu, notamment pour maintenance. Maison Mestier ne saurait être tenue responsable des dommages
        résultant de cette interruption ou de l’usage du site.</p>
    </>,
  },
  {
    id: "droit-applicable", title: "Droit applicable et contact", short: "Droit applicable",
    body: <>
      <p>Les présentes mentions sont soumises au droit français.</p>
      <p>Pour toute question sur ce site&#8239;: {mail}.</p>
    </>,
  },
];

export default function Page() {
  return <LegalPage slug="mentions-legales" title="Mentions légales" lead={LEAD} articles={articles}/>;
}
