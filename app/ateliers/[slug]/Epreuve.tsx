import { useRef, type ReactNode } from "react";
import { useMotion } from "../../../lib/motion";
import Archives from "./Archives";
import { pic } from "./data";
import "./epreuves.css";
import "./recits.css";
import "./scenes.css";

/* « Le repère qui survit » (Salons) : les trois vues partagent exactement le même cadrage (1050 × 700). Un même
   comptoir — la démonstration — est regardé depuis trois points : l’allée (le plan coté : deux cotes tirées vers
   lui), l’œil du visiteur (la vue de jour : son champ de vision), le projecteur (la mise en lumière : le faisceau).
   Le sommet du triangle pivote d’une vue à l’autre ; les deux rayons et l’anneau du comptoir ne changent pas. */
const REPERE = {
  cible: [414, 391] as const,
  coins: [[322, 386], [506, 396]] as const,
  sommets: [[262, 636], [30, 292], [452, 42]] as const,
  libelles: ["Depuis l’allée", "À hauteur d’yeux", "Le faisceau"],
};
const rayons = (s: readonly [number, number]) =>
  `M${s[0].toFixed(1)} ${s[1].toFixed(1)}L${REPERE.coins[0][0]} ${REPERE.coins[0][1]}M${s[0].toFixed(1)} ${s[1].toFixed(1)}L${REPERE.coins[1][0]} ${REPERE.coins[1][1]}`;

function Repere({ i }: { i: number }) {
  const s = REPERE.sommets[i];
  const [cx, cy] = REPERE.cible;
  return <div className="epreuve-repere" data-vue={i} aria-hidden="true">
    <svg viewBox="0 0 1050 700" preserveAspectRatio="xMidYMid slice">
      {i === 2 && <ellipse className="epreuve-repere__flaque" cx={cx} cy={cy + 4} rx="118" ry="26" />}
      <path className="epreuve-repere__rayons" d={rayons(s)} />
      {/* le plan coté : la largeur du comptoir, cotée sur le plateau (attaches, trait, deux obliques) */}
      {i === 0 && <path className="epreuve-repere__cote" d="M325 520L322 560M505 522L506 570M322 550L506 560M314 558L330 542M498 568L514 552" />}
      <circle className="epreuve-repere__sommet" cx={s[0]} cy={s[1]} r="7" />
      <circle className="epreuve-repere__anneau" cx={cx} cy={cy} r="15" />
      <circle className="epreuve-repere__point" cx={cx} cy={cy} r="3.4" />
    </svg>
    <span className="epreuve-repere__libelle t-caption" style={{ left: (s[0] / 10.5).toFixed(2) + "%", top: (s[1] / 7).toFixed(2) + "%" }}>{REPERE.libelles[i]}</span>
  </div>;
}

const plans = [
  { view: "trait", tag: "Le plan coté", title: "Depuis l’allée", alt: "Plan coté du stand avec son portique et son comptoir.", text: "On place la démonstration là où elle se voit depuis l’allée, sans couper le passage des visiteurs qui souhaitent simplement regarder." },
  { view: "jour", tag: "La vue de jour", title: "À hauteur de visiteur", alt: "Vue de jour du comptoir, du portique rouge et du mur d’image.", text: "On vérifie ce que le portique laisse voir du produit et la place qu’il reste pour accueillir une deuxième personne." },
  { view: "rouge", tag: "La mise en lumière", title: "Une fois éclairé", alt: "Le même stand sous un éclairage rouge.", text: "On décide ce qui doit attirer le regard de loin et ce qui doit rester lisible de près. Ces choix rejoignent le dossier de montage." },
];

const parcours = [
  { title: "La vitrine", text: "Depuis le trottoir, peut-on reconnaître le produit et trouver l’entrée quand la porte est ouverte ?" },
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
      <div className="epreuve-vues__plate" data-recit-frame><picture><source type="image/avif" srcSet={pic("salons", "-" + view + "-m", "avif") + " 1050w, " + pic("salons", "-" + view, "avif") + " 1600w"} sizes="(min-width: 768px) 57vw, 92vw"/>
        <img src={pic("salons", "-" + view + "-m")} alt={alt} width="1600" height="1067" loading="lazy" decoding="async"/></picture><Repere i={i} /></div>
      <figcaption><p className="t-caption epreuve-key">{tag}</p><h3>{title}</h3><p>{text}</p></figcaption>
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
      {/* « Le seuil » : le signe de l’atelier (une arche qui monte du sol) à l’échelle de la photo. On voit d’abord le
          showroom par l’embrasure d’une porte ; elle s’élargit pendant le parcours, et l’arche ouverte devient le cadre. */}
      <div className="epreuve-lieux__cadre">
        <picture><source type="image/avif" srcSet={pic("lieux", "-b", "avif")}/><img src={pic("lieux", "-b")} alt="Comptoir rouge au premier plan d’un showroom lumineux." width="720" height="540" loading="lazy" decoding="async"/></picture>
        <span className="epreuve-seuil" aria-hidden="true" />
      </div>
      <figcaption><span className="t-caption">Mise en situation</span><p>Le comptoir donne un repère dès l’entrée ; la table d’essai laisse du champ autour du produit.</p></figcaption>
    </figure>
  </section>;
}

function Regie() {
  return <section className="epreuve epreuve--regie" aria-labelledby="epreuve-titre">
    <header><p className="t-caption">Extrait illustratif · conducteur</p><h2 id="epreuve-titre">Qui donne le départ&#8239;?</h2></header>
    <div className="epreuve-regie__score">
      <figure className="epreuve-regie__photo" data-recit-frame>
        <picture><source type="image/avif" srcSet={pic("lancements", "-b", "avif")}/><img src={pic("lancements", "-b")} alt="Tenture rouge et table dans une mise en scène de lancement." width="720" height="540" loading="lazy" decoding="async"/></picture>
        <figcaption className="t-caption">Mise en situation</figcaption>
      </figure>
      <ol className="epreuve-regie__cues" aria-label="Les relais pendant un lancement">{cues.map(([when, who, action],i) =>
        <li key={when} data-recit-beat><span aria-hidden="true" className="epreuve-regie__cue t-caption"><i className="epreuve-regie__lampe" />TOP 0{i + 1}</span><div><h3>{when}</h3><p className="t-caption epreuve-regie__who">{who}</p><p>{action}</p></div></li>)}</ol>
    </div>
  </section>;
}

/* The elements that read the score (--recit: recits.css, scenes.css). The score is written on them alone: written on
   the whole proof, the inherited variable re-styled every element of it at each frame of the scrub (6 Dec., phone
   slowed 4×: 69 elements and ~17 ms a frame on Salons, 52 and ~15 ms on Lancements, 31 and ~11 ms on Lieux); and it is
   registered as not inherited (epreuves.css), so a reader's own content is not re-styled either. A new rule that reads
   --recit adds its element here; a pseudo-element (::after) takes its element's (epreuves.css, --recit: inherit). */
const LECTEURS = [
  ".epreuve-vues__plate img", ".epreuve-repere svg",                     // Salons
  ".ds-showcase__stage .ds-devices",                                      // Digital
  ".epreuve-lieux__photo img",                                            // Lieux
  ".epreuve-regie__photo picture",                                        // Lancements (its veil, ::after)
  ".archives-identite__relief", ".archives-contenu__film img",            // the archived ateliers
  ".archives-visibilite figure img", ".archives-visibilite ol", ".archives-intendance figure img",
].join(", ");

/* A native-scroll score, not a second scroller: one progress signal per proof.
   Text, images and links stay in flow. Only photo planes and ink accents move. */
export default function Epreuve({ slug, children }: { slug: string; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useMotion(root, ({ scope, ScrollTrigger, gsap, reduce }) => {
    if (reduce) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const frames = Array.from(scope.querySelectorAll<HTMLElement>("[data-recit-frame], .ds-showcase__stage"));
    const beats = Array.from(scope.querySelectorAll<HTMLElement>("[data-recit-beat]"));
    const lecteurs = Array.from(scope.querySelectorAll<HTMLElement>(LECTEURS));
    const score = gsap.timeline({ paused: true }).fromTo(lecteurs.length ? lecteurs : scope, { "--recit": 0 }, { "--recit": 1, duration: 1, ease: "none" });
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
    const local: (() => void)[] = [];
    const smooth = (t: number) => t * t * (3 - 2 * t);

    /* Salons · « Le repère qui survit » : dans chaque vue, le sommet arrive de la position qu’il avait dans la vue
       précédente et tourne autour du comptoir jusqu’à la sienne (interpolation polaire : il orbite, il ne traverse
       pas l’image). La première vue tire ses rayons depuis le comptoir lui-même. Sous la lecture, sans épinglage. */
    if (slug === "salons") {
      const [cx, cy] = REPERE.cible;
      const polar = (s: readonly [number, number]) => ({ a: Math.atan2(s[1] - cy, s[0] - cx), r: Math.hypot(s[0] - cx, s[1] - cy) });
      Array.from(scope.querySelectorAll<HTMLElement>(".epreuve-vues__plate")).forEach((plate, i) => {
        const rays = plate.querySelector<SVGPathElement>(".epreuve-repere__rayons");
        const apex = plate.querySelector<SVGCircleElement>(".epreuve-repere__sommet");
        const box = plate.querySelector<HTMLElement>(".epreuve-repere");
        if (!rays || !apex || !box) return;
        const to = polar(REPERE.sommets[i]);
        const from = i ? polar(REPERE.sommets[i - 1]) : { a: to.a, r: 0 };
        let da = to.a - from.a;
        if (da > Math.PI) da -= 2 * Math.PI;
        if (da < -Math.PI) da += 2 * Math.PI;
        const proxy = { p: 0 };
        const render = () => {
          const e = smooth(proxy.p);
          const a = from.a + da * e, r = from.r + (to.r - from.r) * e;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          rays.setAttribute("d", rayons([x, y]));
          apex.setAttribute("cx", x.toFixed(1));
          apex.setAttribute("cy", y.toFixed(1));
          box.style.setProperty("--repere", proxy.p.toFixed(3));
        };
        box.setAttribute("data-anime", "");
        const tw = gsap.to(proxy, { p: 1, ease: "none", onUpdate: render,
          scrollTrigger: { trigger: plate, start: "top 86%", end: "top 26%", scrub: touch ? .3 : .5, invalidateOnRefresh: true } });
        render();
        local.push(() => { tw.scrollTrigger?.kill(); tw.kill(); box.removeAttribute("data-anime"); box.style.removeProperty("--repere");
          rays.setAttribute("d", rayons(REPERE.sommets[i])); apex.setAttribute("cx", String(REPERE.sommets[i][0])); apex.setAttribute("cy", String(REPERE.sommets[i][1])); });
      });
    }

    /* Lieux · « Le seuil » : la photo se lit d’abord dans une embrasure en arche (un tiers de la largeur, le haut en
       plein cintre), qui s’élargit et s’aplatit jusqu’au cadre entier. Le filet rouge suit le bord de l’arche : ouvert,
       il reste comme le cadre de la photo. À côté du parcours (≥ 768 px) l’ouverture suit les trois étapes ; sur
       téléphone, l’entrée de la photo dans l’écran. */
    if (slug === "lieux") {
      const cadre = scope.querySelector<HTMLElement>(".epreuve-lieux__cadre");
      const list = scope.querySelector<HTMLElement>(".epreuve-parcours");
      if (cadre && list) {
        const beside = window.matchMedia("(min-width: 768px)").matches;
        const proxy = { s: 0 };
        let W = 0, H = 0;
        const size = () => { W = cadre.clientWidth; H = cadre.clientHeight; };
        // the straight edges land on device pixels: the red line is the 1px between two cuts (scenes.css), kept sharp
        const dpr = Math.max(1, window.devicePixelRatio || 1);
        const snap = (v: number) => (Math.round(v * dpr) / dpr).toFixed(2) + "px";
        const render = () => {
          const k = 1 - smooth(proxy.s);
          const side = k * W * 0.31, top = k * H * 0.1, rad = Math.max(0, W / 2 - side) * k;
          cadre.style.setProperty("--seuil-c", snap(side));
          cadre.style.setProperty("--seuil-h", snap(top));
          cadre.style.setProperty("--seuil-r", rad.toFixed(1) + "px");
        };
        size();
        cadre.setAttribute("data-anime", "");
        const tw = gsap.to(proxy, { s: 1, ease: "none", onUpdate: render,
          scrollTrigger: { trigger: beside ? list : cadre, start: beside ? "top 72%" : "top 94%", end: beside ? "bottom 66%" : "center 46%",
            scrub: touch ? .3 : .5, invalidateOnRefresh: true, onRefresh: () => { size(); render(); } } });
        render();
        local.push(() => { tw.scrollTrigger?.kill(); tw.kill(); cadre.removeAttribute("data-anime"); ["--seuil-c", "--seuil-h", "--seuil-r"].forEach(v => cadre.style.removeProperty(v)); });
      }
    }
    return () => { st.kill(); score.kill(); lecteurs.forEach(el => el.style.removeProperty("--recit")); local.forEach(f => f()); delete scope.dataset.recitActif; delete scope.dataset.recitAnime; };
  }, [slug]);
  return <div ref={root} className="ws-recits" data-recit={slug}>
    {children ?? (slug === "salons" ? <Stand/> : slug === "lieux" ? <Parcours/> : slug === "lancements" ? <Regie/> : <Archives slug={slug}/>)}
  </div>;
}
