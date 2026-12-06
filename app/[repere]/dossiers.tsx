import { Fragment, type ReactNode } from "react";
import BootScript from "../../components/global/BootScript";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import type { reperes } from "../../lib/reperes";
import { NNBSP } from "../_salles/text";
import { Epreuves, GaufrageM } from "./ambiances/objets-marque";
import { Pli } from "./ambiances/objets-methode";
import { Eclate } from "./ambiances/objets-industrie";
import { Etiquettes } from "./ambiances/objets-luxe";

/*
 * The four pages beside the ateliers, from their Trello cards of 1 December 2026 (« Page · Marque », « Page · Comment
 * nous travaillons », « Page · Industrie, santé, hardware et software », « Page · Luxe, mode et art de vivre »), word
 * for word: only the French typography is set (’, U+202F before : ; ! ? and inside « »). The cards’ « Pour le
 * développeur » boxes give the H1 (lib/reperes.ts), the title and description (lib/seo.ts) and the links. As the cards
 * ask: one visible title, continuous text, the card’s quote set apart when it has one (signed by the Maison since
 * 6 Dec. 2026: the site speaks of the Maison, never of one person), the three formulas in bold on the method page,
 * then the call to action.
 *   chapeau  the card’s first paragraph, beside the H1
 *   Texte    the rest of the card, in its order
 *   appel    the card’s call to action, before « Écrire à la Maison »
 *   liens    the ateliers listed at the foot of the card (« Liens en bas de page »). The univers cards list the four
 *            in their text instead (« Selon votre projet »), before the call.
 * The ambiance of each page (ambiances/, 5 Dec. 2026) only adds what is decorative (aria-hidden) and sets the text:
 *   Signe    its sign beside the title (the Marque's dry-embossed M)
 *   entree   how the H1 arrives: "mots" word by word, "bloc" as one block (ambiances/*.css)
 */
type Offre = (typeof offres)[number]["slug"];

/* The house faces before the cahier is painted (reperes.css, « waits for the house faces »): on a page loaded directly
   or asked for by the sheet, the cahier stays hidden until the two roman faces are in, at 1.2 s at the latest, so its
   titles never break their lines in the fallback faces first (6 Dec., jury P1-9). It runs once, from the server
   document; a client render keeps it inert (components/global/BootScript.tsx). Each text below carries it, between
   two of its blocks (marque.css reads the first and the last child of the text). */
const FACES = `(()=>{var h=document.documentElement,o=function(){h.setAttribute("data-faces","")};try{if(h.hasAttribute("data-faces"))return;var f=document.fonts;if(!f||!f.load)return o();setTimeout(o,1200);Promise.all([f.load('400 1em "MM Serif"'),f.load('400 1em "MM Sans"')]).then(o,o)}catch(e){o()}})()`;
export type Dossier = {
  chapeau: string; Texte: () => ReactNode; appel: string; liens: readonly Offre[];
  Signe?: () => ReactNode; entree: "mots" | "bloc";
};

/** « Selon votre projet : Salons · Digital · Lieux · Lancements » (univers cards: each atelier links to its page). */
function SelonVotreProjet() {
  return <p className="repere-selon">Selon votre projet{NNBSP}: {offres.map(({ slug, label }, i) => <Fragment key={slug}>
    {i > 0 && " · "}<a className="link" href={atelierPath(slug)}>{label}</a>
  </Fragment>)}</p>;
}

/** The card’s quote, set apart (cards: « mise en valeur, Bodoni italique »; the house serif until Bodoni ships). The
 *  site speaks of the Maison, never of one person (client’s feedback, 6 Dec. 2026): it is signed by the Maison. */
function Citation({ texte }: { texte: string }) {
  return <figure className="repere-citation">
    <blockquote><p>«{NNBSP}{texte}{NNBSP}»</p></blockquote>
    <figcaption className="t-caption">Maison Mestier</figcaption>
  </figure>;
}

/*
 * Marque · « L'empreinte ». The text in the card's order, in two blocks around the proofs: on phones the proofs come
 * right after the paragraph that names the four supports; on desktop they hold in the other column while the whole
 * text is read, one proof laid on the table after the other (ambiances/marque.ts).
 */
function Marque() {
  return <>
    <div className="repere-texte">
      <p>Les supports qu’on nous montre sont souvent faits avec l’IA. Nous, on ne le fait pas{NNBSP}: votre identité est dessinée par <a className="link" href={path("/la-maison/")}>notre équipe</a>. Avant de dessiner, on parle à vos clients et à vos équipes, et on regarde ce que font vos concurrents. Il en sort un document court qui dit ce que vous faites et pourquoi on vous choisit, et que vos commerciaux peuvent reprendre dans leurs présentations.</p>
      <p>On ne propose pas l’identité seule, beaucoup de graphistes le font. Chez nous, elle se construit avec <a className="link" href={atelierPath("digital")}>votre site</a>, et selon votre projet avec votre stand, votre lieu ou votre lancement. C’est la même équipe qui la dessine et qui la met en place partout.</p>
      <p>Pour les délais, on colle à vos impératifs. On sait combien il est important de ne pas rater un lancement, quand l’actualité impose une date par exemple.</p>
      <p>On teste l’identité là où elle va vivre{NNBSP}: en grand sur une cloison de stand vue de loin, en tout petit sur un téléphone, sur un carton d’invitation, sur une tenue brodée. À la fin, vous avez le document de marque, le logo et ses déclinaisons, et une charte courte qui explique comment s’en servir.</p>
    </div>
    <BootScript code={FACES} />
    <Epreuves />
    <div className="repere-texte">
      <p>Pour tout ce qui s’imprime, des cartons d’invitation aux coffrets, on choisit le papier et les finitions avec un atelier d’impression partenaire, et on suit la fabrication jusqu’à la livraison. Les tenues d’équipe sont dessinées avec une créatrice textile et réalisées par un atelier de broderie.</p>
      <p>Les images comptent autant. Un photographe partenaire est présent sur vos salons et vos soirées, et les premières photos arrivent le lendemain. On fait aussi vos portraits d’équipe, vos produits et votre film de présentation, et on prépare les publications LinkedIn et Instagram autour de chaque temps fort.</p>
      <p>Pour la réputation, on s’appuie sur la presse, dont on s’occupe nous-mêmes, et sur ce qu’on trouve en ligne quand on cherche votre nom{NNBSP}: les avis, les articles, les résultats sur Google.</p>
    </div>
  </>;
}

/*
 * Comment nous travaillons · « Le parcours ». The four paragraphs run as one continuous phrase (each keeps its own <p>):
 * the one being read is in ink, the others in pencil, as one person follows the project from end to end
 * (ambiances/methode.ts). Then the three formulas in bold (card: « Les trois formules en gras, sans autres titres
 * visibles »), each beside its fold of paper: one atelier, a card folded once; several ateliers around one aim, four
 * panels; a year, twelve, one marked by the salon or the opening for which the file is already ready.
 */
function Methode() {
  return <>
    <div className="repere-texte methode-phrase">
      <p data-pas="01">Concrètement, on peut venir chez vous, organiser des réunions sur place et rencontrer vos équipes.</p>
      <p data-pas="02">Tout commence par un appel de vingt minutes. On regarde votre projet ensemble, puis vous recevez une proposition avec trois options de budget et un calendrier. Les deux sont mis à jour à chaque étape, et les décisions sont écrites, pour que personne ne les oublie entre deux réunions.</p>
      <p data-pas="03">Sur un gros projet, des équipes partenaires viennent renforcer la nôtre, en développement ou en production, et vous gardez le même interlocuteur.</p>
      <p data-pas="04">Il n’y a ni forfait ni prix au mètre carré. On travaille de trois façons.</p>
    </div>
    <BootScript code={FACES} />
    <ul className="repere-formules" role="list">
      <li><Pli volets={2} /><p><strong>Le projet.</strong> Un seul atelier{NNBSP}: un salon, un site, un lieu ou un lancement.</p></li>
      <li><Pli volets={4} /><p><strong>Le parcours.</strong> Plusieurs ateliers autour d’un même objectif. Pour le lancement d’un produit, par exemple{NNBSP}: la page produit sur votre site, la soirée, la presse et les photos qui serviront ensuite pendant des mois. Ou pour l’ouverture d’une boutique{NNBSP}: le lieu, son site et la soirée d’ouverture.</p></li>
      <li><Pli volets={12} marque={7} /><p><strong>La résidence.</strong> On travaille pour vous toute l’année. On connaît vos produits et vos outils, et quand arrive un salon ou une ouverture, le dossier est déjà prêt.</p></li>
    </ul>
  </>;
}

/*
 * Industrie, santé, hardware et software · « L'éclaté ». The card's quote on the page's one ground of ink
 * (data-hour="nuit" for the header), beside a device drawn at the line that comes apart, layer by layer, as the band
 * passes; then the text and the four ateliers (ambiances/industrie.ts).
 */
function Industrie() {
  return <>
    {/* « lent » (the wheel's tempo, lib/motion/partition.ts): the band is a scene the scroll plays, the device opening
        layer by layer as it passes; the text around it keeps the cahier's « pose » */}
    <div className="industrie-planche" data-hour="nuit" data-tempo="lent">
      <Citation texte="Les agences classiques ne sont pas connectées au produit de leurs clients, tout reste en surface. Nous, on a fait tous les salons de nos clients, on a rencontré leurs partenaires, on a parlé de leurs difficultés, qu’elles soient logistiques ou business." />
      <Eclate />
    </div>
    <BootScript code={FACES} />
    <div className="repere-texte">
      <p>Dans la santé, ce qu’on peut dire d’un dispositif médical est encadré, et on le sait avant d’écrire la première ligne. Dans la défense, on travaille sous accord de confidentialité par défaut. Pour un logiciel, il n’y a rien à poser sur le stand{NNBSP}: on montre l’outil en démonstration, et le site prend le relais après le salon.</p>
      <SelonVotreProjet />
    </div>
  </>;
}

/*
 * Luxe, mode et art de vivre · « La matière ». Beside the text, three hang tags on brass threads that come down from
 * the seam (laid paper, ink with a brass foil, linen), swaying with the scroll; the gallery's paragraph gets its
 * light as it comes (ambiances/luxe.ts).
 */
function Luxe() {
  return <>
    <Etiquettes />
    <BootScript code={FACES} />
    <div className="repere-texte">
      <p>On vient des salons de la tech et de la santé, où l’on présente des produits extrêmement onéreux. Les exigences sont les mêmes que dans la mode et le luxe, à commencer par les détails.</p>
      {/* Morgane Goulot: agreement to name her and TGL gallery (card « À confirmer »); her references stay hers */}
      <p className="luxe-galerie">Pour vos soirées et vos lieux, Morgane Goulot, galeriste et fondatrice de <a className="link" href="https://tglgallery.com" rel="noopener">TGL gallery</a>, choisit des œuvres d’art contemporain en lien avec votre marque. Sa dernière exposition s’est tenue à l’Hôtel &amp; Spa du Castellet, un cinq-étoiles Relais &amp; Châteaux du Var.</p>
      <SelonVotreProjet />
    </div>
  </>;
}

export const dossiers = {
  marque: {
    chapeau: "Une identité réussie, c’est d’abord un logo qu’on reconnaît hors contexte. C’est aussi une marque qui parle d’elle-même partout, sur ses supports physiques comme sur ses supports digitaux. Et une identité passe aussi par sa réputation.",
    Texte: Marque,
    Signe: GaufrageM,
    entree: "bloc",
    appel: "Montrez-nous votre logo actuel. On vous dira franchement ce qu’on en pense.",
    liens: ["digital", "stands-salons", "evenement"],
  },
  "comment-nous-travaillons": {
    chapeau: "On travaille comme une extension de vos équipes. Une seule personne suit votre projet du premier rendez-vous au bilan. Elle connaît votre marque et vos contraintes, et elle parle elle-même au standiste, au développeur ou au traiteur : vous n’avez pas à répéter la même chose à chacun.",
    Texte: Methode,
    entree: "mots",
    appel: "Listez vos projets de l’année, même en vrac. On vous propose une façon de les mener ensemble.",
    liens: ["stands-salons", "digital", "ephemere", "evenement"],
  },
  "industrie-sante-hardware-software": {
    chapeau: "On travaille dans cet univers depuis plusieurs années : d’abord dans une entreprise de logiciels pour le broadcast, puis pour des clients du software comme du hardware, dans la santé, la défense, l’image et la tech.",
    Texte: Industrie,
    entree: "bloc",
    appel: "Envoyez-nous le nom du salon, ou du produit que vous lancez.",
    liens: [],
  },
  "luxe-mode-art-de-vivre": {
    chapeau: "Une marque de mode ou d’art de vivre vit au rythme de ses collections, de ses lancements et de ses adresses. On est là à chacun de ces moments : la journée presse et le showroom pour présenter une collection aux acheteurs et aux journalistes, le pop-up pour tester une ville, la boutique en ligne avec votre lookbook, les étiquettes et les coffrets.",
    Texte: Luxe,
    entree: "mots",
    appel: "Racontez-nous votre projet, même s’il n’a encore ni date ni lieu.",
    liens: [],
  },
} satisfies Record<(typeof reperes)[number]["slug"], Dossier>;
