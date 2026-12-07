import { path } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import { routeMetadata } from "../../lib/seo";
import { Facts, LegalPage } from "../../components/legal/LegalPage";
import type { LegalArticle } from "../../components/legal/cahier";
import { MESURE_INSTALLEE } from "../../components/consent/consent";

// « Mentions légales » (direction §4.17). Owner: cahier.
// The text is the Trello card « Texte de la page /mentions-legales » (27 Nov 2026), word for word. The card leaves
// two blanks: the hosting block (« à compléter par le développeur »: the site is deployed on Vercel, vercel.json;
// Vercel Inc. publishes no telephone number on its own pages) and the telephone, which stays off the page until the
// Maison confirms a number (Trello « À confirmer (positionnement) »). The card asks for a review by the chartered
// accountant or a lawyer before going live (« Mentions légales et conditions d'utilisation (montage) »).
const LEAD = "Le site maisonmestier.fr est édité par NEXORA STRATEGY. Maison Mestier est une marque de NEXORA STRATEGY.";

export const metadata = routeMetadata("/mentions-legales/");

const mail = <a href={"mailto:" + studioEmail} className="nh">{studioEmail}</a>;

const articles: LegalArticle[] = [
  {
    id: "editeur", title: "Éditeur du site",
    body: <Facts label="Éditeur du site" rows={[
      ["Raison sociale", "NEXORA STRATEGY"],
      ["Forme juridique", "EURL au capital de 1 000 €"],
      ["Siège social", "772 chemin de Carrière (VC 129), 83500 La Seyne-sur-Mer"],
      ["Immatriculation", "RCS Toulon 941 758 013"],
      ["N° TVA intracommunautaire", "FR59941758013"],
      ["E-mail", mail],
    ]}/>,
  },
  {
    id: "directrice-publication", title: "Directrice de la publication", short: "Directrice de la publication",
    body: <p>Mme Anne-Laure Pageault, gérante de NEXORA STRATEGY.</p>,
  },
  {
    id: "hebergement", title: "Hébergement",
    body: <Facts label="Hébergeur" rows={[
      ["Hébergeur", "Vercel Inc."],
      ["Adresse", "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis"],
      ["Site", <a key="a" href="https://vercel.com/" rel="noopener">vercel.com</a>],
    ]}/>,
  },
  {
    id: "propriete-intellectuelle", title: "Propriété intellectuelle",
    body: <p>Tout le contenu du site (textes, logos, visuels, photos, vidéos, éléments graphiques et 3D) appartient à NEXORA STRATEGY
      ou à ses partenaires. La marque Maison Mestier aussi. Il est interdit de les reproduire, les modifier ou les diffuser, en tout
      ou en partie, sans autorisation écrite.</p>,
  },
  {
    id: "donnees-personnelles", title: "Données personnelles",
    body: <>
      <p>Les données envoyées par le formulaire de contact servent uniquement à répondre à votre demande. NEXORA STRATEGY les traite
        comme responsable de traitement et ne les transmet jamais à des tiers. Elles sont conservées 3 ans après votre dernier
        échange avec nous.</p>
      <p>Vous pouvez à tout moment demander à y accéder, à les corriger ou à les supprimer en écrivant à {mail}. Si vous
        n’obtenez pas de réponse, vous pouvez porter réclamation auprès de la CNIL (<a href="https://www.cnil.fr/" rel="noopener">cnil.fr</a>).</p>
      <p>Le détail figure sur la page <a href={path("/confidentialite/")}>Confidentialité</a>.</p>
    </>,
  },
  {
    id: "cookies", title: "Cookies",
    // (the card’s sentence; with Google Analytics installed, 7 Dec. 2026, it names the measure it may add)
    body: MESURE_INSTALLEE
      ? <p>Le site n’utilise que des cookies nécessaires à son fonctionnement et, avec votre accord, ceux de sa mesure d’audience
        (Google Analytics). La page <a href={path("/cookies/")}>Cookies</a> en donne le détail.</p>
      : <p>Le site n’utilise que des cookies nécessaires à son fonctionnement.</p>,
  },
  {
    id: "credits", title: "Crédits",
    body: <>
      <p>Conception et réalisation&#8239;: Maison Mestier.</p>
      {/* (6 Dec. 2026: the pictures captioned « Mise en situation » are said for what they are once, here) */}
      <p>Les visuels légendés «&#8239;Mise en situation&#8239;» sont des images de synthèse créées pour illustrer nos ateliers&#8239;; ils ne montrent pas des réalisations livrées.</p>
      <p>Typographies&#8239;: Newsreader (The Newsreader Project Authors, Production Type) et Inter (The Inter Project Authors),
        sous licence SIL Open Font License 1.1. Les licences sont publiées avec le site&#8239;: <a href={path("/licences/newsreader-OFL.txt")}>Newsreader</a>,{" "}
        <a href={path("/licences/inter-OFL.txt")}>Inter</a>.</p>
    </>,
  },
];

export default function Page() {
  return <LegalPage slug="mentions-legales" title="Mentions légales" lead={LEAD} articles={articles}/>;
}
