import { path } from "../../lib/maison";
import { routeMetadata } from "../../lib/seo";
import { studioEmail } from "../../lib/pavillon";
import { Facts, LegalPage } from "../../components/legal/LegalPage";
import { COMPTAGE_INSTALLE, COMPTAGE_OUTIL, GTM_ID, MESURE_INSTALLEE, MESURE_OUTIL } from "../../components/consent/consent";
import type { LegalArticle } from "../../components/legal/cahier";

// « Confidentialité » (direction §4.17, §8 G-1). Owner: cahier.
// It describes the code as it is: the brief never reaches a server (it opens the visitor’s mail client), the
// draft lives in sessionStorage until the tab closes, no cookie, no audience tool, fonts served by the site.
// 7 Dec. 2026: with a Google Analytics ID at build (components/consent/consent.ts), the page names it, consent only.
// The controller, the retention period, the rights and the contact are the Trello card « Texte de la page
// /mentions-legales » (27 Nov 2026): NEXORA STRATEGY, 3 years, discutons@. To be reviewed by the chartered
// accountant or a lawyer before going live (Trello « Mentions légales et conditions d'utilisation (montage) »).
const LEAD = "Ce que ce site fait de vos données, et ce qu’il ne fait pas.";

export const metadata = routeMetadata("/confidentialite/"); // noindex until identityComplete() (lib/seo)

const mail = <a href={"mailto:" + studioEmail} className="nh">{studioEmail}</a>;

const articles: LegalArticle[] = [
  {
    id: "responsable", title: "Qui est responsable", short: "Responsable",
    body: <>
      <p>Maison Mestier est une marque de NEXORA STRATEGY, qui traite vos données comme responsable de traitement.</p>
      <Facts label="Responsable du traitement" rows={[
        ["Raison sociale et siège", "NEXORA STRATEGY, 772 chemin de Carrière (VC 129), 83500 La Seyne-sur-Mer"],
        ["Contact pour vos données", mail],
      ]}/>
    </>,
  },
  {
    id: "en-bref", title: "Ce que fait le site, et ce qu’il ne fait pas", short: "Ce que fait le site",
    body: <>
      <p>Ce site ne demande pas de compte, ne propose pas de lettre d’information et ne collecte rien par lui-même{MESURE_INSTALLEE
        ? ", hormis, avec votre accord, une mesure d’audience" : ""}.</p>
      <ul>
        {MESURE_INSTALLEE
          ? <li>Aucune publicité. Une mesure d’audience, {MESURE_OUTIL}, seulement si vous l’acceptez.</li>
          : <li>Aucun cookie, aucune mesure d’audience, aucune publicité.</li>}
        <li>Aucun bouton de réseau social, aucune vidéo ni carte intégrée depuis un autre site.</li>
        <li>Les polices de caractères et les images sont servies par le site lui-même&#8239;: {MESURE_INSTALLEE
          ? "sans votre accord à la mesure d’audience, " : ""}votre visite n’est signalée à aucun service tiers.</li>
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
        ["Finalité", "Répondre à votre demande, uniquement."],
        ["Destinataires", "Les personnes de Maison Mestier chargées de votre projet. Vos données ne sont jamais transmises à des tiers."],
        ["Durée de conservation", "3 ans après votre dernier échange avec nous."],
      ]}/>
    </>,
  },
  ...(MESURE_INSTALLEE ? [{
    id: "mesure-audience", title: "La mesure d’audience", short: "Mesure d’audience",
    body: <>
      <p>Si vous l’acceptez, et seulement dans ce cas, {MESURE_OUTIL} {COMPTAGE_INSTALLE ? "mesurent" : "mesure"} la fréquentation du site. Vous pouvez retirer votre
        accord à tout moment avec «&#8239;Gérer les cookies&#8239;» (page <a href={path("/cookies/")}>Cookies</a>)&#8239;: la mesure
        s’arrête et ses cookies sont effacés.</p>
      <Facts label="Mesure d’audience" rows={[
        ["Outil", GTM_ID
          ? "Google Analytics, chargé par Google Tag Manager ; tous deux fournis par Google Ireland Limited (Irlande)."
          : "Google Analytics, fourni par Google Ireland Limited (Irlande)."],
        ["Finalité", "Savoir quelles pages sont lues, pour améliorer le site. Ni publicité, ni recoupement avec d’autres sites."],
        ["Base légale", "Votre consentement, que vous pouvez retirer à tout moment."],
        ["Données", "Pages vues, durée des visites, type d’appareil et de navigateur, ville approximative et l’identifiant aléatoire du cookie. Google indique ne pas conserver votre adresse IP."],
        ["Durée de conservation", "Cookies : 13 mois au plus. Données détaillées : 14 mois au plus."],
        ["Destinataires", "Maison Mestier, et Google comme sous-traitant. Google peut traiter ces données aux États-Unis, dans le cadre du Data Privacy Framework UE–États-Unis."],
      ]}/>
      {/* (8 Dec. 2026: the host's counter, under the same accord. Its rows say what Vercel publishes about it, and no
          more: the page sends its address cut down to the path, components/consent/Comptage.tsx) */}
      {COMPTAGE_INSTALLE
        ? <Facts label="Compteur de visites" rows={[
          ["Outil", `${COMPTAGE_OUTIL}, le compteur de visites de l’hébergeur du site, Vercel Inc. (États-Unis).`],
          ["Finalité", "Compter les visites et les pages lues, pour améliorer le site. Ni publicité, ni recoupement avec d’autres sites."],
          ["Base légale", "Votre consentement, que vous pouvez retirer à tout moment."],
          ["Données", "Adresse de la page lue, sans ses paramètres, site d’où vous venez, date et heure, pays, région et ville approximative, système, navigateur et type d’appareil. Aucun cookie : Vercel indique distinguer deux visites par une empreinte calculée à partir de la requête, abandonnée après 24 heures."],
          ["Durée de conservation", "Empreinte d’une visite : 24 heures. Statistiques, sans identifiant : consultables pendant un mois."],
          ["Destinataires", "Maison Mestier, et Vercel comme sous-traitant. Vercel peut traiter ces données aux États-Unis, dans le cadre du Data Privacy Framework UE–États-Unis."],
        ]}/>
        : null}
    </>,
  } satisfies LegalArticle] : []),
  {
    id: "hebergement", title: "Hébergement et journaux techniques", short: "Hébergement",
    body: <p>Comme tout site, celui-ci est servi par un hébergeur, Vercel Inc. (États-Unis, voir les <a href={path("/mentions-legales/#hebergement")}>mentions
      légales</a>). Pour la sécurité du service, l’hébergeur peut enregistrer des journaux techniques (adresse IP, date et page demandée).</p>,
  },
  {
    id: "vos-droits", title: "Vos droits",
    body: <>
      <p>Vous pouvez à tout moment demander à accéder à vos données, à les corriger ou à les supprimer en écrivant à {mail}. Si vous
        n’obtenez pas de réponse, vous pouvez porter réclamation auprès de la CNIL (<a href="https://www.cnil.fr/" rel="noopener">cnil.fr</a>).</p>
    </>,
  },
];

export default function Page() {
  return <LegalPage slug="confidentialite" title="Confidentialité" lead={LEAD} articles={articles}/>;
}
