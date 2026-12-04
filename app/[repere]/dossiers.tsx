import type { ComponentType } from "react";
import { path } from "../../lib/maison";
import type { reperes } from "../../lib/reperes";

const supports = [
  { nom: "L’invitation", texte: "Un filet rouge souligne le nom de la collection sur le carton. Au verso, on donne l’adresse et l’heure du rendez-vous." },
  { nom: "Le stand", texte: "Depuis l’allée, on retrouve le nom au-dessus du comptoir. Le même filet court sur sa façade jusqu’aux échantillons à prendre en main." },
  { nom: "L’écran", texte: "Sur la fiche en ligne, le filet souligne de nouveau le nom. On reconnaît la collection et la photo du produit qu’on a tenu sur le stand." },
] as const;

function Marque() {
  return <>
    <section className="repere-section">
      <p className="t-caption repere-legende">Exemple de déclinaison</p>
      <h2 className="repere-titre">Une collection, trois supports.</h2>
      <ol className="repere-supports">{supports.map(({ nom, texte }, i) =>
        <li key={nom} className="repere-support">
          <div className="repere-epreuve" data-support={i} aria-hidden="true">
            <div className="repere-surface"><span>La collection</span></div>
          </div>
          <h3 className="repere-intertitre">{nom}</h3>
          <p className="t-body">{texte}</p>
        </li>
      )}</ol>
    </section>
    <section className="repere-bloc">
      <h2 className="repere-titre">Ce que l’on fixe ensemble</h2>
      <div className="repere-prose">
        <p>Votre équipe apporte les mots qu’elle emploie pour vendre. La nôtre dessine le signe, choisit les caractères et prépare les fichiers pour chaque format. Pour les questions et avis publics, on convient aussi du ton et de la personne qui répondra au nom de la marque.</p>
        <p>Selon le projet, on vérifie une épreuve d’impression, un marquage textile ou un essai de packaging avec le fabricant. On prépare avec le photographe ou le réalisateur les vues qui montrent le produit tel qu’on le recevra.</p>
      </div>
    </section>
  </>;
}

function Methode() {
  return <>
    <section className="repere-section">
      <h2 className="repere-titre">Du premier appel au feu vert</h2>
      <ol className="repere-decisions">
        <li><h3 className="repere-intertitre">Vingt minutes pour vous écouter</h3>
          <p className="t-body">Qui doit venir, essayer ou acheter ? On parle de votre produit, de la date qui compte et de ce que votre équipe a déjà préparé. Votre interlocutrice reprend ces éléments dans la proposition.</p></li>
        <li><h3 className="repere-intertitre">Trois options de budget</h3>
          <p className="t-body">Pour chaque option, on indique ce qu’elle couvre, ce que vous recevrez et à quelles dates vous aurez une décision à prendre. Vous choisissez où porter l’effort.</p></li>
        <li><h3 className="repere-intertitre">Valider sur pièce</h3>
          <p className="t-body">Pour un stand, vous relisez le plan et regardez un échantillon avant fabrication. Pour un site, vous essayez le parcours sur un prototype avant développement. Votre interlocutrice transmet vos arbitrages aux partenaires et suit la livraison.</p></li>
      </ol>
    </section>
    <section className="repere-bloc">
      <h2 className="repere-titre">De quel accompagnement avez-vous besoin ?</h2>
      <dl className="repere-formules">
        <div><dt>Le projet</dt><dd>Un atelier pour une demande précise, par exemple concevoir le stand de votre prochain salon.</dd></div>
        <div><dt>Le parcours</dt><dd>Plusieurs ateliers autour du même rendez-vous, de l’invitation au salon jusqu’à la suite donnée en ligne.</dd></div>
        <div><dt>La résidence</dt><dd>Une année aux côtés de votre équipe, pour préparer ensemble les rendez-vous et les livraisons au fil des saisons.</dd></div>
      </dl>
    </section>
  </>;
}

function Industrie() {
  return <>
    <section className="repere-section repere-duo">
      <div>
        <p className="t-caption repere-legende">Mise en situation</p>
        <h2 className="repere-titre">Essayer un logiciel de régie sur un salon</h2>
        <div className="repere-prose">
          <p>Un opérateur veut voir comment le logiciel passe d’une source vidéo à l’autre. On installe le pupitre face au moniteur pour qu’il puisse préparer la prochaine source, puis la mettre à l’antenne lui-même.</p>
          <p>Après la démonstration, une page reprend ce geste et les matériels compatibles que votre équipe a confirmés.</p>
        </div>
      </div>
      <figure className="repere-regie">
        <div className="repere-moniteurs" aria-hidden="true">
          <div><span>SOURCE A</span><b>En préparation</b></div>
          <div><span>SOURCE B</span><b>À l’antenne</b></div>
        </div>
        <figcaption className="t-caption">Deux vues pour distinguer ce qu’on prépare de ce que le public voit.</figcaption>
      </figure>
    </section>
    <section className="repere-bloc">
      <h2 className="repere-titre">Décider de ce qui peut sortir de la salle</h2>
      <div className="repere-prose">
        {/* Attribution exacte (mission du 4 déc. 2026) : cette expérience du broadcast précède la Maison et relève d’un
            employeur précédent. Aucun salon ni projet de cette période n’est attribué à la Maison. */}
        <p>Cette façon de préparer une démonstration vient d’une expérience antérieure à la Maison, sur des logiciels du broadcast, aux côtés des personnes qui les utilisent en régie.</p>
        <p>En santé, votre équipe valide les termes médicaux avant diffusion. En défense, on distingue avec vous ce qu’on peut montrer sur place, photographier et publier.</p>
      </div>
    </section>
  </>;
}

function Luxe() {
  const image = path("/ambiances/maison-mestier-lieux");
  return <>
    <section className="repere-section repere-duo">
      <div>
        <p className="t-caption repere-legende">Mise en situation</p>
        <h2 className="repere-titre">Présenter une collection en showroom</h2>
        <div className="repere-prose">
          <p>Une cliente découvre un tissu en vitrine. Dès le seuil, elle doit pouvoir le retrouver et le toucher. On règle la lumière à l’endroit où elle déplie l’étoffe, puis on ménage une place pour que la conseillère puisse lui présenter un autre coloris.</p>
          <p>Après l’essayage, la cliente retrouve la pièce sur une fiche envoyée par la boutique. On y reprend le nom employé en showroom et une vue rapprochée du tissage.</p>
        </div>
      </div>
      <figure className="repere-showroom">
        <div><img src={image + "-768.webp"} srcSet={image + "-768.webp 768w, " + image + ".webp 1536w"}
          sizes="(min-width: 800px) 44vw, 90vw" width="1536" height="1024"
          alt="Depuis le seuil ouvert, une étoffe ivoire repose sur une tablette près d’un socle rouge laqué." decoding="async" /></div>
        <figcaption className="t-caption">Vue d’ambiance générée. Le tissu reste visible depuis la rue.</figcaption>
      </figure>
    </section>
    <section className="repere-bloc">
      <h2 className="repere-titre">Préparer le service avec l’équipe</h2>
      <p className="t-body">Pour un pop-up, un showroom ou une boutique, on parcourt le lieu avec les personnes qui y travailleront. Où poser une pièce fragile ? Où retrouver sa référence et son prix ? Ces réponses déterminent le mobilier, les supports et les photos à préparer pour l’ouverture.</p>
    </section>
  </>;
}

type Dossier = { Contenu: ComponentType; question: string; invitation: string };
export const dossiers = {
  marque: { Contenu: Marque, question: "Où votre marque sera-t-elle vue ?", invitation: "Indiquez le rendez-vous à préparer et les supports que vous utilisez déjà." },
  "comment-nous-travaillons": { Contenu: Methode, question: "Que voulez-vous mettre en route ?", invitation: "Décrivez le projet et sa première échéance pour préparer notre échange." },
  "industrie-sante-hardware-software": { Contenu: Industrie, question: "Quel geste doit-on pouvoir essayer ?", invitation: "Présentez-nous le produit, les personnes attendues et le lieu de la démonstration." },
  "luxe-mode-art-de-vivre": { Contenu: Luxe, question: "Quelle collection allez-vous présenter ?", invitation: "Dites-nous où elle sera visible et comment vous souhaitez accueillir vos visiteurs." },
} satisfies Record<(typeof reperes)[number]["slug"], Dossier>;
