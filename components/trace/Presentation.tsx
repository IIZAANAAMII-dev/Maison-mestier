import { LOGO_M_PATH, LOGO_M_VIEWBOX } from "../graphics/paths";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import PresentationMotion from "./PresentationMotion";
import { DessinConsole, DessinStock } from "./presentation/Dessins";
import "./presentation.css";

/*
 * « La Maison » : ce qu'on découvre en quittant le stand (accueil, au premier geste de défilement), dans l'ordre de la
 * carte Trello « Accueil » (réécrite le 1er décembre 2026 à partir des mots d'Anne-Laure) : la citation, qui on est et
 * ce qu'on fait, l'approche ; les quatre ateliers, la marque et la coordination, les deux univers ; deux histoires de
 * terrain ; le nom « Mestier » ; l'équipe. Tous les textes viennent mot pour mot du Trello : rien n'est ajouté. Un
 * seul titre visible sur l'accueil (le H1 « L'art du bien fait. ») : les repères des chapitres sont de petites
 * étiquettes, pas des titres.
 *
 * Le fil conducteur est le ruban laqué du portique (presentation/ruban-gl.ts) : il descend du stand sur la feuille,
 * passe sous la citation, prend la forme de chaque atelier autour de son image (le portique, l'écran, l'arche, le
 * ruban d'inauguration), relie les deux histoires et finit en signant le M. Il est lacé dans la feuille : entre deux
 * passages il glisse dessous par une fente du papier, si bien qu'il ne couvre jamais un texte. Tout reste en HTML ;
 * le ruban est un décor (aria-hidden). Sans script : une section ordinaire, entière, sans ruban.
 */
const LIGNES: Record<string, string> = {
  salons: "du dossier exposant au dernier contact relancé.",
  digital: "des sites et des applications reliés à vos outils, qu’on trouve sur Google comme dans les IA.",
  lieux: "ouvrir ou rouvrir une boutique, un showroom, un hôtel, ou un pop-up de quelques semaines.",
  lancements: "soirées, lancements de produit et relations presse.",
};
/** Each atelier's own picture (the same « mise en situation » as its page). */
const VUES: Record<string, { stem: string; alt: string }> = {
  salons: { stem: "salons", alt: "Mise en situation d’un stand de salon." },
  digital: { stem: "digital", alt: "Mise en situation du travail sur une interface numérique." },
  lieux: { stem: "lieux", alt: "Mise en situation d’un espace d’accueil." },
  lancements: { stem: "lancements", alt: "Mise en situation de la préparation d’un lancement." },
};
/** The shape the ribbon takes round each atelier's picture (presentation/route.ts), and the way the picture opens
 *  (presentation.css): the stand's portique rises, the screen lights from its middle line, the arch opens like a
 *  door, the launch is a ribbon stretched across, under a spotlight. */
const FORMES: Record<string, "portique" | "ecran" | "arche" | "inauguration"> = {
  salons: "portique", digital: "ecran", lieux: "arche", lancements: "inauguration",
};
const N = " ";
const vue = (slug: string, w: 768 | 1536) => path(`/ambiances/maison-mestier-${VUES[slug].stem}${w === 768 ? "-768" : ""}.webp`);
const nn = (i: number) => String(i).padStart(2, "0");

export default function Presentation() {
  return <section id="presentation" className="presentation on-light" data-section="presentation" data-hour="jour"
    data-chrome-ground="" data-ground="jour" aria-labelledby="presentation-titre">
    {/* the lacquered ribbon (canvas, or its still drawing): filled by PresentationMotion */}
    <div className="pr-ruban" aria-hidden="true"/>
    <div className="wrap presentation-in">

      {/* 01 · La Maison : qui on est, ce qu'on fait, pourquoi on nous choisit */}
      <div className="pr-chapitre pr-maison" data-pr-chapitre="">
        <p className="t-caption pr-k"><span className="pr-k__n" aria-hidden="true">01</span> <span id="presentation-titre" role="heading" aria-level={2}>La Maison</span></p>
        <figure className="pr-citation pr-carte" data-pr-carte="">
          {/* les mots de la carte, signés par la Maison (retour client du 6 décembre 2026 : le site parle de la Maison) */}
          <blockquote>
            <p data-pr-lit="">«{N}On fait quelque chose qui nous passionne{N}: mettre nos connaissances et nos idées au service des
              sociétés qui veulent grandir, évoluer, se lancer, ou qui ont simplement besoin d’un coup de main. Comme une
              extension de leurs équipes.{N}»</p>
          </blockquote>
          <figcaption className="t-caption">Maison Mestier</figcaption>
        </figure>
        <div className="pr-deux">
          {/* (6 Dec 2026, evening) the user's own wording: « ceux qui fabriquent du matériel ou développent des logiciels »
              in place of « hardware » and « software », and l'industrie with the santé and the défense */}
          <p className="t-lead pr-texte" data-pr-rise="">On monte vos stands, on développe vos sites et vos applications, on
            ouvre vos lieux et on lance vos produits. Pour ceux qui fabriquent du matériel ou développent des logiciels,
            dans la santé, la défense ou l’industrie, comme pour les marques de mode et d’art de vivre. Basés dans le Var
            et les Bouches-du-Rhône, on travaille partout en France et à l’étranger.</p>
          <p className="t-body pr-approche" data-pr-rise="">Avant de proposer quoi que ce soit, on rentre dans votre
            produit{N}: ce que vous vendez, à qui, et pourquoi on vous l’achète. On garde aussi un regard extérieur, presque
            sous forme d’audit, pour vous dire ce qui fonctionne et ce qui coince.</p>
        </div>
      </div>

      {/* 02 · Les ateliers : une scène par atelier, son image, et la forme du ruban autour */}
      <div className="pr-chapitre pr-ateliers" data-pr-chapitre="">
        <p className="t-caption pr-k"><span className="pr-k__n" aria-hidden="true">02</span> <span>Les ateliers</span></p>
        <ol className="pr-scenes" aria-label="Les quatre ateliers">
          {offres.map(({ slug, label }, i) => <li key={slug} className="pr-scene" data-pr-scene={i} data-forme={FORMES[slug]}>
            <a className="pr-atelier" href={atelierPath(slug)}>
              <span className="t-caption pr-n" aria-hidden="true">{nn(i + 1)}<span className="pr-n__total">{N}/{N}{nn(offres.length)}</span></span>
              <span className="pr-nom">{label}</span>
              <span className="t-body pr-ligne">{LIGNES[slug]}</span>
              <span className="pr-fleche" aria-hidden="true">→</span>
            </a>
            <figure className="pr-vue" data-pr-vue="">
              <div className="pr-vue__cadre">
                <img src={vue(slug, 1536)} srcSet={`${vue(slug, 768)} 768w, ${vue(slug, 1536)} 1536w`}
                  sizes="(max-width: 767px) 80vw, (max-width: 1023px) 64vw, 38vw" alt={VUES[slug].alt}
                  width={1536} height={1024} loading="lazy" decoding="async"/>
              </div>
              <figcaption className="t-caption pr-vue__cap">Mise en situation</figcaption>
            </figure>
          </li>)}
        </ol>
        <p className="t-body pr-socle" data-pr-rise="">Dans chaque projet, on s’occupe aussi de <a className="link" href={path("/marque/")}>votre
          marque</a>{N}: identité, images, réputation. Et <a className="link" href={path("/comment-nous-travaillons/")}>une seule
          personne suit l’ensemble</a>, du premier rendez-vous au bilan.</p>
        <p className="t-caption pr-univers" data-pr-rise="">
          <span>Vous développez un logiciel ou fabriquez du matériel{N}? <a className="link" href={path("/industrie-sante-hardware-software/")}>Industrie,
            santé, hardware et software</a></span>
          <span>Vous lancez une collection ou ouvrez une adresse{N}? <a className="link" href={path("/luxe-mode-art-de-vivre/")}>Luxe,
            mode et art de vivre</a></span>
        </p>
      </div>

      {/* 03 · Sur le terrain : les deux histoires du Trello, côte à côte sur ordinateur, l'une sous l'autre sur téléphone */}
      <div className="pr-chapitre pr-terrain" data-pr-chapitre="">
        <p className="t-caption pr-k"><span className="pr-k__n" aria-hidden="true">03</span> <span>Sur le terrain</span></p>
        <div className="pr-histoires">
          <article className="pr-histoire pr-carte" data-pr-carte="" data-pr-histoire="">
            <div className="pr-dessin"><DessinConsole/></div>
            <p className="pr-histoire__texte">Sur Euronaval, une console est arrivée à la mauvaise taille le jour du montage.
              Notre standiste l’a reprise sur place en deux heures, et le stand a ouvert à l’heure.</p>
            <a className="link pr-histoire__lien t-ui" href={atelierPath("salons")}>Salons <span aria-hidden="true">→</span></a>
          </article>
          <article className="pr-histoire pr-carte" data-pr-carte="" data-pr-histoire="">
            <div className="pr-dessin"><DessinStock/></div>
            <p className="pr-histoire__texte">Pour un client, notre développeur a relié un site marchand au logiciel de stock que
              l’entreprise avait développé elle-même, alors qu’aucun connecteur n’existait.</p>
            <a className="link pr-histoire__lien t-ui" href={atelierPath("digital")}>Digital <span aria-hidden="true">→</span></a>
          </article>
        </div>
      </div>

      {/* 04 · Le nom (le ruban y signe le M), puis l'équipe */}
      <div className="pr-chapitre pr-nom-maison" data-pr-chapitre="">
        <p className="t-caption pr-k"><span className="pr-k__n" aria-hidden="true">04</span> <span>Le nom</span></p>
        <div className="pr-mestier">
          <div className="pr-m-zone" data-pr-m="">
            <svg className="pr-m" viewBox={LOGO_M_VIEWBOX} aria-hidden="true" focusable="false"><path d={LOGO_M_PATH}/></svg>
          </div>
          <p className="pr-mestier__texte" data-pr-rise=""><strong className="pr-mot">Mestier</strong>, c’est «{N}métier{N}» tel qu’on
            l’écrivait autrefois. On a gardé l’ancienne orthographe parce que l’essentiel de notre travail reste fait par des
            personnes. On utilise l’IA pour gagner du temps sur ce qui peut l’être, jamais pour dessiner votre stand, votre
            identité ou votre site.</p>
        </div>
        {/* l’équipe sans prénom hors de la page La Maison (6 décembre 2026) : les mots de la carte et de l’accroche de
            « Page · La Maison » (« des salons pilotés depuis Singapour… puis une équipe réunie autour des mêmes exigences ») */}
        <p className="t-body pr-equipe" data-pr-rise="">Derrière la Maison, il y a des salons pilotés depuis Singapour pour une
          entreprise du broadcast, puis une équipe réunie autour des mêmes exigences{N}: notre directrice artistique et un
          développeur venu de l’UX. Autour d’eux, des partenaires qu’on connaît bien{N}: un standiste qui a sa propre
          menuiserie, une galeriste, un photographe, des ateliers d’impression et de broderie. <a className="link"
          href={path("/la-maison/")}>Faire connaissance</a></p>
      </div>
    </div>
    <PresentationMotion/>
  </section>;
}
