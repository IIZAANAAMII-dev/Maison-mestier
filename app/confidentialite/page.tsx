import { path } from "../../lib/maison";
import { routeMetadata } from "../../lib/seo";
import { ACompleter } from "../../components/graphics";
import { Facts, LegalPage, Missing } from "../../components/legal/LegalPage";
import type { LegalArticle } from "../../components/legal/cahier";

// « Confidentialité » (direction §4.17, §8 G-1). Owner: cahier.
// It describes the code as it is: the brief never reaches a server (it opens the visitor’s mail client), the
// draft lives in sessionStorage until the tab closes, no cookie, no audience tool, fonts served by the site.
// Rights, contacts, durations and providers are « À compléter ». Draft to be reviewed by a lawyer.
const LEAD = "Ce que ce site fait de vos données, et ce qu’il ne fait pas.";

export const metadata = routeMetadata("/confidentialite/"); // noindex until identityComplete() (lib/seo)

const articles: LegalArticle[] = [
  {
    id: "responsable", title: "Qui est responsable", short: "Responsable",
    body: <>
      <p>Le responsable du traitement des données personnelles est Maison Mestier.</p>
      <Facts label="Responsable du traitement" rows={[
        ["Raison sociale et siège", <Missing key="a" field="Raison sociale et adresse du siège"/>],
        ["Contact pour vos données", <Missing key="a" field="Adresse e-mail ou postale dédiée aux données personnelles"/>],
        ["Délégué à la protection des données", <Missing key="a" field="Nom et contact du délégué, s’il en a été désigné un"/>],
      ]}/>
    </>,
  },
  {
    id: "en-bref", title: "Ce que fait le site, et ce qu’il ne fait pas", short: "Ce que fait le site",
    body: <>
      <p>Ce site ne demande pas de compte, ne propose pas de lettre d’information et ne collecte rien par lui-même.</p>
      <ul>
        <li>Aucun cookie, aucune mesure d’audience, aucune publicité.</li>
        <li>Aucun bouton de réseau social, aucune vidéo ni carte intégrée depuis un autre site.</li>
        <li>Les polices de caractères et les images sont servies par le site lui-même&#8239;: votre visite n’est signalée à aucun service tiers.</li>
      </ul>
    </>,
  },
  {
    id: "formulaire", title: "Le formulaire « Votre projet »", short: "Le formulaire",
    body: <>
      <p>Le formulaire ne transmet rien à un serveur. Il prépare un message que votre messagerie ouvre, prêt à relire&#8239;: rien
        n’est envoyé avant votre relecture, et c’est vous qui l’envoyez.</p>
      <p>Pendant la visite, votre navigateur garde le brouillon (votre projet, votre nom, votre e-mail et les ateliers cochés) pour
        que rien ne se perde d’une page à l’autre. Ce brouillon reste dans votre navigateur, dans son stockage de session, et
        s’efface à la fermeture de l’onglet. La page <a href={path("/cookies/")}>Cookies</a> en donne le détail.</p>
    </>,
  },
  {
    id: "messages", title: "Quand vous nous écrivez",
    body: <>
      <p>Le message que vous envoyez arrive dans la messagerie de Maison Mestier. Il contient ce que vous avez choisi d’y écrire&#8239;:
        en général votre nom, votre adresse e-mail et la description de votre projet.</p>
      <Facts label="Traitement des messages" rows={[
        ["Finalité", "Répondre à votre demande, préparer un devis et suivre votre projet."],
        ["Base légale", "Les mesures précontractuelles prises à votre demande, puis l’exécution du contrat (article 6.1.b du RGPD)."],
        ["Destinataires", "Les personnes de Maison Mestier chargées de votre projet."],
        ["Prestataire de messagerie", <Missing key="a" field="Prestataire de messagerie de la Maison"/>],
        ["Durée de conservation", <Missing key="a" field="Durée de conservation des messages et des devis"/>],
      ]}/>
    </>,
  },
  {
    id: "hebergement", title: "Hébergement et journaux techniques", short: "Hébergement",
    body: <p>Comme tout site, celui-ci est servi par un hébergeur, <ACompleter field="Nom et adresse de l’hébergeur"/>. Pour la
      sécurité du service, l’hébergeur peut enregistrer des journaux techniques (adresse IP, date et page demandée), conservés
      pendant <ACompleter field="Durée de conservation des journaux"/>.</p>,
  },
  {
    id: "transferts", title: "Transferts hors de l’Union européenne", short: "Transferts hors UE",
    body: <p><ACompleter field="Transferts éventuels hors de l’Union européenne (hébergeur, messagerie) et garanties applicables"/></p>,
  },
  {
    id: "vos-droits", title: "Vos droits",
    body: <>
      <p>Vous disposez d’un droit d’accès, de rectification et d’effacement de vos données, d’un droit à la limitation du traitement,
        d’un droit d’opposition et d’un droit à la portabilité (articles 15 à 21 du RGPD). Vous pouvez aussi définir des directives
        sur le sort de vos données après votre décès.</p>
      <p>Pour exercer ces droits&#8239;: <ACompleter field="Adresse de contact pour exercer vos droits"/>. Une réponse vous est apportée
        dans un délai d’un mois.</p>
      <p>Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL
        (<a href="https://www.cnil.fr/" rel="noopener">cnil.fr</a>).</p>
    </>,
  },
  {
    id: "mise-a-jour", title: "Mise à jour",
    body: <p>Cette page décrit le site tel qu’il est aujourd’hui. Elle change dès qu’un outil ou un service est ajouté, et la note
      sur les cookies vous le signale.</p>,
  },
];

export default function Page() {
  return <LegalPage slug="confidentialite" title="Confidentialité" lead={LEAD} articles={articles}/>;
}
