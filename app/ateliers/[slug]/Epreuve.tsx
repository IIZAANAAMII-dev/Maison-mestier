import { useRef, type ReactNode } from "react";
import { useMotion } from "../../../lib/motion";
import Archives from "./Archives";
import { pic } from "./data";
import "./epreuves.css";
import "./recits.css";

const plans = [
  { view: "trait", tag: "Le plan coté", title: "Depuis l’allée", alt: "Plan coté du stand avec son portique et son comptoir.", text: "On place la démonstration là où elle se voit depuis l’allée, sans couper le passage des visiteurs qui souhaitent simplement regarder." },
  { view: "jour", tag: "La vue de jour", title: "À hauteur de visiteur", alt: "Vue de jour du comptoir, du portique rouge et du mur d’image.", text: "On vérifie ce que le portique laisse voir du produit et la place qu’il reste pour accueillir une deuxième personne." },
  { view: "rouge", tag: "La mise en lumière", title: "Une fois éclairé", alt: "Le même stand sous un éclairage rouge.", text: "On décide ce qui doit attirer le regard de loin et ce qui doit rester lisible de près. Ces choix rejoignent le dossier de montage." },
];

const parcours = [
  { title: "La vitrine", text: "Depuis le trottoir, peut-on reconnaître le produit et trouver l’entrée quand la porte est ouverte ?" },
  { title: "Le seuil", text: "On prévoit où orienter à la fois la personne qui s’arrête pour regarder et celle qui vient à un rendez-vous." },
  { title: "La table d’essai", text: "On laisse de la place pour manipuler le produit de deux côtés, sans que la personne qui conseille doive tourner le dos au visiteur." },
];

const cues = [
  ["Ouverture des portes", "Accueil", "Repérer les invités attendus, orienter la presse et prévenir la régie de l’arrivée des intervenants."],
  ["Prise de parole", "Régie", "Attendre le signal de la présentation avant de lancer le son et de changer la lumière."],
  ["Présentation du produit", "Équipe produit", "Garder le produit accessible pour la démonstration et laisser un passage aux photographes."],
  ["Après le départ", "Relations presse", "Rassembler les questions et transmettre les demandes de visuels et d’entretien à la bonne personne."],
];

function Stand() {
  return <section className="epreuve epreuve--stand" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Étude de la Maison · Plan, volume, lumière</p><h2 id="epreuve-titre">Un même stand, trois lectures.</h2></header>
    <div className="epreuve-vues">{plans.map(({ view, tag, title, alt, text }, i) => <figure key={view} data-recit-beat>
      <div className="epreuve-vues__plate" data-recit-frame><picture><source type="image/avif" srcSet={pic("stands-salons", "-" + view + "-m", "avif") + " 1050w, " + pic("stands-salons", "-" + view, "avif") + " 1600w"} sizes="(min-width: 768px) 57vw, 92vw"/>
        <img src={pic("stands-salons", "-" + view + "-m")} alt={alt} width="1600" height="1067" loading="lazy" decoding="async"/></picture></div>
      <figcaption><p className="t-caption epreuve-key"><b aria-hidden="true">0{i + 1}</b>{tag}</p><h3>{title}</h3><p>{text}</p></figcaption>
    </figure>)}</div>
  </section>;
}

function Parcours() {
  return <section className="epreuve epreuve--lieux" aria-labelledby="epreuve-titre">
    <div className="epreuve-lieux__copy">
      <header><p className="t-caption">Exemple de parcours en showroom</p><h2 id="epreuve-titre">De la rue à la prise en main.</h2></header>
      <ol className="epreuve-parcours">{parcours.map(({ title, text }, i) => <li key={title} data-recit-beat>
        <span className="t-caption epreuve-parcours__point" aria-hidden="true">0{i + 1}</span><h3>{title}</h3><p>{text}</p>
      </li>)}</ol>
    </div>
    <figure className="epreuve-lieux__photo" data-recit-frame>
      <picture><source type="image/avif" srcSet={pic("ephemere", "-b", "avif")}/><img src={pic("ephemere", "-b")} alt="Comptoir rouge au premier plan d’un showroom lumineux." width="720" height="540" loading="lazy" decoding="async"/></picture>
      <figcaption><span className="t-caption">Mise en situation · image générée</span><p>Le comptoir donne un repère dès l’entrée ; la table d’essai laisse du champ autour du produit.</p></figcaption>
    </figure>
  </section>;
}

function Regie() {
  return <section className="epreuve epreuve--regie" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Extrait illustratif · conducteur</p><h2 id="epreuve-titre">Qui donne le départ&nbsp;?</h2></header>
    <div className="epreuve-regie__score">
      <figure className="epreuve-regie__photo" data-recit-frame>
        <picture><source type="image/avif" srcSet={pic("evenement", "-b", "avif")}/><img src={pic("evenement", "-b")} alt="Tenture rouge et table dans une mise en scène de lancement." width="720" height="540" loading="lazy" decoding="async"/></picture>
        <figcaption className="t-caption">Mise en situation · image générée</figcaption>
      </figure>
      <ol className="epreuve-regie__cues" aria-label="Les relais pendant un lancement">{cues.map(([when, who, action],i) =>
        <li key={when} data-recit-beat><span aria-hidden="true" className="epreuve-regie__cue t-caption">TOP 0{i + 1}</span><div><h3>{when}</h3><p className="t-caption epreuve-regie__who">{who}</p><p>{action}</p></div></li>)}</ol>
    </div>
  </section>;
}

/* A native-scroll score, not a second scroller: one progress signal per proof.
   Text, images and links stay in flow. Only photo planes and ink accents move. */
export default function Epreuve({ slug, children }: { slug: string; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useMotion(root, ({ scope, ScrollTrigger, gsap, reduce }) => {
    if (reduce) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const frames = Array.from(scope.querySelectorAll<HTMLElement>("[data-recit-frame], .ds-showcase__stage"));
    const beats = Array.from(scope.querySelectorAll<HTMLElement>("[data-recit-beat]"));
    const score = gsap.timeline({ paused: true }).fromTo(scope, { "--recit": 0 }, { "--recit": 1, duration: 1, ease: "none" });
    frames.forEach(frame => gsap.set(frame, { "--recit-travel": touch ? "5px" : "15px", "--recit-angle": touch ? "2deg" : "6deg" }));
    let bounds: { top: number; bottom: number }[] = [], readingLine = 0;
    let active = -2;
    const measure = () => {
      readingLine = window.innerHeight * .64;
      const y = window.scrollY;
      bounds = beats.map(beat => { const r = beat.getBoundingClientRect(); return { top: r.top + y, bottom: r.bottom + y }; });
    };
    const sync = (y: number) => {
      let next = -1;
      bounds.forEach(({ top, bottom }, index) => {
        if (top < y + readingLine && bottom > y) next = index;
      });
      if (next === active) return;
      active = next;
      if (active >= 0) scope.dataset.recitActif = String(active + 1);
      else scope.removeAttribute("data-recit-actif");
    };
    measure();
    const st = ScrollTrigger.create({
      trigger: scope, start: "top 88%", end: "bottom 26%", animation: score, scrub: touch ? .24 : .42,
      onRefresh: self => { measure(); sync(self.scroll()); },
      onUpdate: self => sync(self.scroll()),
    });
    scope.dataset.recitAnime = "";
    return () => { st.kill(); score.kill(); delete scope.dataset.recitActif; delete scope.dataset.recitAnime; };
  }, [slug]);
  return <div ref={root} className="ws-recits" data-recit={slug}>
    {children ?? (slug === "stands-salons" ? <Stand/> : slug === "ephemere" ? <Parcours/> : slug === "evenement" ? <Regie/> : <Archives slug={slug}/>)}
  </div>;
}
