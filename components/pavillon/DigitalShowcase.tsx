"use client";

// The three prototypes of the digital atelier (direction §3.1, §4.5, §4.13): a boutique, a site vitrine and an
// application de suivi de projet, shown as real pages inside quiet device frames (a browser window with a
// labelled bar and no traffic lights; a phone with a 6 px bezel and no notch drawing). The pages are laid out
// in container units (cqi) of a 1280 px browser or a 390 px phone, so they are crisp at every size, and they
// are taller than their screen: the home scrolls them under the scroll, the atelier page on hover.
//
// Exports used elsewhere:
//   examples, Mode                     the prototypes and their copy (home segmented control, atelier page)
//   StoreScreen, WebsiteScreen, ApplicationScreen   one page each; `compact` = the phone layout
//   BrowserFrame, PhoneFrame           the quiet frames (children = screens, stacked)
//   default DigitalShowcase            the atelier page block `#prototypes` (§4.13)
//
// `live` (the atelier page only): the screens carry the few parts a hand needs to act out the journey (a quantity,
// a cart count, a toast, the hand itself; prototypes-vivants.ts plays them). Without it, the still prototype.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { path } from "../../lib/maison";
import { Segmented } from "../global/ui";
import { clearPrototypes, playPrototype } from "./prototypes-vivants";
import "./digital-showcase.css";

export const examples = {
  store: {
    label: "Boutique",
    heading: "De la collection à la commande.",
    copy: "On conçoit le catalogue, les fiches, le panier et le paiement autour de vos produits. Côté gestion, votre équipe retrouve ses commandes dans la boutique ou dans son logiciel habituel.",
    features: ["Catalogue, variantes et stock", "Panier et paiement en ligne", "Gestion des commandes et des livraisons"],
  },
  site: {
    label: "Site vitrine",
    heading: "De la découverte au premier échange.",
    copy: "Un visiteur découvre vos métiers, trouve ce qui lui correspond et vous contacte. On dessine ce parcours, on développe les pages et votre équipe garde la main sur les contenus.",
    features: ["Site et direction artistique sur mesure", "Gestion des contenus", "Formulaires et connexion CRM"],
  },
  app: {
    label: "Application",
    heading: "Simplifier le travail au quotidien.",
    copy: "Une application web ou mobile pour piloter un projet, suivre des commandes ou réunir vos documents. On conçoit les écrans autour de vos usages et on les relie aux outils que vous avez déjà.",
    features: ["Application web et mobile", "Comptes, rôles et espace client", "Tableaux de bord et intégrations métier"],
  },
} as const;

export type Mode = keyof typeof examples;
export const MODES: Mode[] = ["store", "site", "app"];

type ScreenProps = {
  compact?: boolean;
  /** The screen is the one shown (others stay stacked under it, hidden). */
  on?: boolean;
  /** The atelier page's frames: the parts the hand acts on (prototypes-vivants.ts). */
  live?: boolean;
};

/** « Le fil de fer » draws its pictures as crossed boxes: under it a picture is only its box (an empty drawing of the
 *  same proportions, written in the page: no request, the same layout as the real picture). */
const Ghost = createContext(false);

/** A picture with an AVIF source and a WebP fallback (the page images are small: lazy, async). */
function Pic({ base, alt = "", width, height, className, dock, avif = true }: { base: string; alt?: string; width: number; height: number; className?: string; dock?: string; avif?: boolean }) {
  const ghost = useContext(Ghost);
  if (ghost) return <picture className={className}>
    <img src={`data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} ${height}'/%3E`} alt="" width={width} height={height}/>
  </picture>;
  return <picture className={className}>
    {avif && <source type="image/avif" srcSet={path(base + ".avif")}/>}
    <img src={path(base + ".webp")} alt={alt} width={width} height={height} loading="lazy" decoding="async" data-dock-target={dock}/>
  </picture>;
}

/** A screen: a fixed bar (and a fixed sidebar for the application) over a page that scrolls under them. Live, a
 *  last layer above both holds the toast and the hand. */
function Screen({ kind, compact, on, live, bar, aside, toast, children }: { kind: Mode; compact?: boolean; on?: boolean; live?: boolean; bar?: ReactNode; aside?: ReactNode; toast?: ReactNode; children: ReactNode }) {
  return <div className={"ds-screen ds-screen--" + kind + (compact ? " ds-screen--compact" : "")} data-nosnippet="" data-screen={kind} data-on={on ? "" : undefined}>
    <div className="ds-page"><div className="ds-page__inner">{children}</div></div>
    {aside && <div className="ds-fixed ds-fixed--aside"><div className="ds-page__inner">{aside}</div></div>}
    {bar && <div className="ds-fixed ds-fixed--bar"><div className="ds-page__inner">{bar}</div></div>}
    {live && <div className="ds-fixed ds-fixed--over"><div className="ds-page__inner">{toast}<Hand compact={compact}/></div></div>}
  </div>;
}

/** The visitor's hand in a live prototype: a pointer in the browser, a fingertip on the phone. */
function Hand({ compact }: { compact?: boolean }) {
  return <span className="ds-ghost" data-kind={compact ? "tap" : "pointer"}>
    <span className="ds-ghost__y">
      {compact ? <i className="ds-ghost__dot"/> : <svg viewBox="0 0 16 22" width="16" height="22" focusable="false"><path d="M1 1v17l4.4-4.1 3 6.5 2.8-1.2-2.9-6.4 5.9-.2z"/></svg>}
      <i className="ds-ghost__ring"/>
    </span>
  </span>;
}

/** What the screen says back once the hand has acted: the data the journey must keep (« La donnée qui traverse »). */
function Toast({ title, detail }: { title: string; detail: string }) {
  return <div className="ds-toast">
    <svg viewBox="0 0 20 20" width="20" height="20" focusable="false"><circle cx="10" cy="10" r="10"/><path d="M6 10.4l2.6 2.6L14.2 7.4"/></svg>
    <span><b>{title}</b><small>{detail}</small></span>
  </div>;
}

/** Two states of one label in one cell (the cell keeps the wider): the second rises in when its token is set. */
function Swap({ a, b, className }: { a: ReactNode; b: ReactNode; className?: string }) {
  return <span className={"ds-swap" + (className ? " " + className : "")}><span>{a}</span><span>{b}</span></span>;
}

/* ── Boutique: Éditions Mestier, papeterie d’atelier ─────────────────────────────────────────────────── */

/**
 * The product image is the landing target of L’empreinte’s flight (`[data-dock-target="ecran-produit"]`,
 * direction §4.5): pass `dock` on the one screen that receives it (the browser on desktop, the phone on phones).
 */
export function StoreScreen({ compact = false, on, live, dock = false }: ScreenProps & { dock?: boolean }) {
  const product = <Pic className="ds-store__product" base="/images/v4/empreinte-carte" width={1600} height={1200} avif
    dock={dock ? "ecran-produit" : undefined}/>;
  const bar = <div className="ds-bar">
    <b className="ds-wordmark">Éditions Mestier</b>
    <span className="ds-nav">{compact ? null : <><span>Collections</span><span>L’atelier</span></>}<span>Panier{live && <b className="ds-badge">2</b>}</span></span>
  </div>;
  return <Screen kind="store" compact={compact} on={on} live={live} bar={bar}
    toast={live && <Toast title="Ajouté au panier" detail="Coffret de correspondance · Cachet · 2"/>}>
    <div className="ds-bar-space" aria-hidden="true"/>
    <div className="ds-store__hero">
      <div className="ds-store__media">{product}</div>
      <div className="ds-store__info">
        <small>Papeterie d’atelier</small>
        <strong className="ds-serif">Le coffret de correspondance</strong>
        <p>Cartes gaufrées et enveloppes assorties.</p>
        {live ? <Swap className="ds-store__label" a="Choisir la finition" b={"Finition\u202f: Cachet"}/> : <span className="ds-store__label">Choisir la finition</span>}
        <span className="ds-store__swatches"><i/><i/><i/></span>
        {live ? <span className="ds-store__buy">
          <span className="ds-qty"><i>−</i><Swap className="ds-qty__n" a="1" b="2"/><i>+</i></span>
          <b className="ds-cta"><Swap a="Ajouter au panier" b={<>Ajouté<svg viewBox="0 0 16 16" width="16" height="16" focusable="false"><path d="M3.5 8.4l2.9 2.9 6.1-6.1"/></svg></>}/></b>
        </span> : <b className="ds-cta">Ajouter au panier</b>}
      </div>
    </div>
    <div className="ds-section">
      <strong className="ds-serif ds-h">Dans la même collection</strong>
      <div className="ds-tiles">
        {/* the Maison’s own études photographs (no seal, no envelope: §7.2, §9.4) */}
        <figure><Pic base="/metiers/v4/proto-cartes" width={480} height={480}/><figcaption>Cartes gaufrées</figcaption></figure>
        <figure><Pic base="/metiers/v4/proto-matrice" width={480} height={480}/><figcaption>Matrice en laiton</figcaption></figure>
        <figure><Pic base="/metiers/v4/proto-papier" width={480} height={480}/><figcaption>Papier à lettres</figcaption></figure>
      </div>
    </div>
    <div className="ds-foot"><span>Livraison et retours</span><span>Nous écrire</span></div>
  </Screen>;
}

/* ── Site vitrine ────────────────────────────────────────────────────────────────────────────────────── */

export function WebsiteScreen({ compact = false, on, live }: ScreenProps) {
  const bar = <div className="ds-bar">
    <img className="ds-signature" src={path("/charte/signature-encre.svg")} alt="" width={124} height={15} loading="lazy"/>
    <span className="ds-nav">{compact ? <span>Menu</span> : <><span>Expertises</span><span>Réalisations</span><span>Contact</span></>}</span>
  </div>;
  return <Screen kind="site" compact={compact} on={on} live={live} bar={bar}
    toast={live && <Toast title="Demande de rendez-vous" detail={"Atelier\u202f: Salons"}/>}>
    <div className="ds-bar-space" aria-hidden="true"/>
    <div className="ds-site__hero">
      <div className="ds-site__copy">
        <small>Marketing &amp; événementiel 360</small>
        <strong className="ds-serif">Votre marque en grand.</strong>
        <b className="ds-cta">Découvrir la Maison</b>
      </div>
      <Pic className="ds-site__image" base="/metiers/v4/evenements" width={1280} height={853}/>
    </div>
    <div className="ds-section">
      {/* (the four ateliers of the Trello, lib/offres.ts: no former savoir-faire in a prototype either) */}
      <strong className="ds-serif ds-h">Nos ateliers</strong>
      <div className="ds-cards">
        <figure><Pic base="/metiers/v4/stands-tile" width={480} height={480}/><figcaption>Salons</figcaption></figure>
        <figure><Pic base="/metiers/v4/digital-tile" width={480} height={480}/><figcaption>Digital</figcaption></figure>
        <figure><Pic base="/metiers/v4/ephemere-tile" width={480} height={480}/><figcaption>Lieux</figcaption></figure>
        <figure><Pic base="/metiers/v4/evenements-tile" width={480} height={480}/><figcaption>Lancements</figcaption></figure>
      </div>
    </div>
    <div className="ds-band"><strong className="ds-serif">Votre projet</strong><b className="ds-cta ds-cta--light">Nous écrire</b></div>
  </Screen>;
}

/* ── Application de suivi de projet ──────────────────────────────────────────────────────────────────── */

const milestones = [
  { day: "08", title: "Valider les plans", meta: "Architecture", status: "Validé" },
  { day: "14", title: "Déposer le dossier", meta: "Dossier exposant", status: "À faire" },
  { day: "23", title: "Organiser le montage", meta: "Équipe et accès", status: "Planifié" },
];
const documents = ["Plan du stand", "Dossier exposant", "Règlement technique"];
// (Trello: one person follows everything; no architect yet, « Changements faits » and the Lieux checklist)
const team = [
  { role: "Maison Mestier", meta: "Une seule personne suit tout" },
  { role: "Direction artistique", meta: "Visuels 3D" },
  { role: "Atelier de fabrication", meta: "Mobilier et signalétique" },
  { role: "Équipe de montage", meta: "Sur place, jour J" },
];

export function ApplicationScreen({ compact = false, on, live }: ScreenProps) {
  const aside = compact ? undefined : <div className="ds-app__side">
    <img src={path("/charte/monogramme-ivoire.svg")} alt="" width={32} height={28} loading="lazy"/>
    <span data-current="">Vue d’ensemble</span><span>Planning</span><span>Documents</span>
  </div>;
  const bar = compact ? <div className="ds-bar"><b className="ds-wordmark">Espace exposant</b><span className="ds-nav"><span>Compte</span></span></div> : undefined;
  return <Screen kind="app" compact={compact} on={on} live={live} aside={aside} bar={bar}
    toast={live && <Toast title="Version validée" detail="Dossier exposant"/>}>
    <div className="ds-app__main">
      {compact && <div className="ds-bar-space" aria-hidden="true"/>}
      <div className="ds-app__head">
        {!compact && <small>Espace exposant</small>}
        <strong className="ds-serif">{compact ? "Planning" : "Votre prochain salon"}</strong>
      </div>
      {!compact && <div className="ds-app__summary">
        <div><small>Échéances</small><b>{live ? <Swap a="03" b="02"/> : "03"}</b></div>
        <div><small>Documents</small><b>08</b></div>
        <div><small>Intervenants</small><b>04</b></div>
      </div>}
      <div className="ds-app__list">
        {milestones.map((item, i) => <div key={item.day}>
          <b>{item.day}</b><span>{item.title}<small>{item.meta}</small></span>
          <em data-status={item.status === "Validé" ? "done" : undefined}>{live && i === 1 ? <Swap a={item.status} b="Validé"/> : item.status}</em>
        </div>)}
      </div>
      <strong className="ds-serif ds-h">Documents</strong>
      <div className="ds-app__docs">
        {documents.map(d => <div key={d}><span>{d}</span><em>PDF</em></div>)}
      </div>
      <strong className="ds-serif ds-h">Intervenants</strong>
      <div className="ds-app__team">
        {team.map(t => <div key={t.role}><i/><span>{t.role}<small>{t.meta}</small></span></div>)}
      </div>
    </div>
  </Screen>;
}

/* ── The quiet frames ─────────────────────────────────────────────────────────────────────────────────── */

/** A browser window: --r-m, 1 px rim, a 36 px bar with a centred --r-xs label pill, the screen inset 8 px at --r-s. */
export function BrowserFrame({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <div className={"ds-browser sq" + (className ? " " + className : "")}>
    <div className="ds-browser__bar"><span className="ds-browser__label" data-browser-label="">{label}</span></div>
    <div className="ds-browser__screen sq">{children}</div>
  </div>;
}

/** A phone: body --r-xl, 6 px bezel, the screen concentric (--r-xl − 6). */
export function PhoneFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={"ds-phone" + (className ? " " + className : "")}>
    <div className="ds-phone__screen">{children}</div>
  </div>;
}

/**
 * Both frames with the three prototypes stacked. `mode` names the prototype in the browser bar; `screen` is the
 * page shown at first paint (the home then swaps them itself); `only` renders a single prototype (the stills).
 */
export function Devices({ mode, screen, only, dock, planes, live, className }: {
  mode: Mode; screen?: Mode; only?: Mode; dock?: "browser" | "phone" | null;
  /** The atelier page: the prototypes act out their journey (prototypes-vivants.ts). */
  live?: boolean;
  /** Depth planes for the depth engine (lib/motion depth.ts): [browser, phone], e.g. [-1, 1.5]. */
  planes?: [number, number];
  className?: string;
}) {
  const shown = screen ?? mode;
  const has = (m: Mode) => !only || only === m;
  return <div className={"ds-devices" + (className ? " " + className : "")}>
    <div className="ds-devices__browser" data-plane="browser" data-depth={planes?.[0]}>
      <BrowserFrame label={examples[mode].label}>
        {has("store") && <StoreScreen on={shown === "store"} live={live} dock={dock === "browser"}/>}
        {has("site") && <WebsiteScreen on={shown === "site"} live={live}/>}
        {has("app") && <ApplicationScreen on={shown === "app"} live={live}/>}
      </BrowserFrame>
    </div>
    <div className="ds-devices__phone" data-plane="phone" data-depth={planes?.[1]}>
      <PhoneFrame>
        {has("store") && <StoreScreen compact on={shown === "store"} live={live} dock={dock === "phone"}/>}
        {has("site") && <WebsiteScreen compact on={shown === "site"} live={live}/>}
        {has("app") && <ApplicationScreen compact on={shown === "app"} live={live}/>}
      </PhoneFrame>
    </div>
  </div>;
}

/* ── The atelier page’s window: the prototypes, one state per step (Atelier.tsx) ───────────────────────── */

/** One state of the window: what each frame shows, the browser bar’s label, the caption under the window. */
export type WindowState = { browser: Mode; phone: Mode; label: string; caption: string };

/** At rest, before the steps: the site vitrine on both frames (the home’s window picture is this state, still). */
export const WINDOW_REST: WindowState = { browser: "site", phone: "site", label: examples.site.label, caption: "Une interface, deux formats" };

/**
 * « Comment ça se passe », one state per chapter of the digital atelier (index = step). The story goes forward, from
 * the pages a visitor meets to the tools a team uses, then to the site put online: never from the screen back to a sketch.
 *   01 Sites vitrines et boutiques     the site in the browser, the boutique on the phone
 *   02 Applications et espaces clients  the application on both screens
 *   03 Modèles 3D et outils connectés   the product page, a finish chosen (data-step="2" moves the swatch ring)
 *   04 Mise en ligne et suivi           the site again, under its own address
 */
export const WINDOW_STEPS: WindowState[] = [
  { browser: "site", phone: "store", label: examples.site.label, caption: "Un site vitrine, une boutique" },
  { browser: "app", phone: "app", label: examples.app.label, caption: "Un espace client, sur les deux écrans" },
  { browser: "store", phone: "store", label: examples.store.label, caption: "Le produit et ses finitions" },
  { browser: "site", phone: "site", label: "votre-site.fr", caption: "Testé, puis mis en ligne" },
];

/**
 * The window of the digital atelier page: the browser and the phone on a designer’s sheet of points, with the three
 * prototypes stacked in each (Atelier.tsx swaps them by the steps and scrolls their pages with the reading). Decorative:
 * the window’s picture underneath carries the alternative text; this layer shows once its pictures are decoded
 * (data-ready), over the picture it reproduces, so the swap is never seen. Hidden on phones (the picture stays).
 */
export function DigitalWindow() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // only where the window beside the reading shows it (its lazy pictures never load on phones)
    const wide = window.matchMedia("(min-width: 768px)");
    let live = true, started = false;
    const start = () => {
      if (started || !wide.matches) return;
      started = true;
      const imgs = Array.from(el.querySelectorAll("img"));
      const ready = Promise.all(imgs.map(img => (img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => undefined))));
      // never wait for ever: a slow picture is shown when it comes, the layer is there after 2.5 s at worst
      // (« ds:ready »: the camera of the window may come alive, vue-eclatee.ts)
      Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(() => {
        if (!live) return;
        el.setAttribute("data-ready", "");
        el.dispatchEvent(new Event("ds:ready"));
      });
    };
    start();
    wide.addEventListener("change", start);
    return () => { live = false; wide.removeEventListener("change", start); };
  }, []);
  const at = WINDOW_REST;
  // « La vue éclatée » (vue-eclatee.ts): the rig is the camera; in it the sheet of points lies behind, the browser on
  // it and the phone above. Flat, the rig is exactly the window’s picture underneath.
  return <div className="ds-window" ref={root} aria-hidden="true" data-nosnippet="">
    <div className="ds-window__rig">
      <i className="ds-window__sheet"/>
      <div className="ds-window__browser">
        <BrowserFrame label={at.label}>
          <WebsiteScreen on={at.browser === "site"}/>
          <StoreScreen on={at.browser === "store"}/>
          <ApplicationScreen on={at.browser === "app"}/>
        </BrowserFrame>
      </div>
      <div className="ds-window__phone">
        <PhoneFrame>
          <WebsiteScreen compact on={at.phone === "site"}/>
          <StoreScreen compact on={at.phone === "store"}/>
          <ApplicationScreen compact on={at.phone === "app"}/>
        </PhoneFrame>
      </div>
    </div>
  </div>;
}

/**
 * « Le fil de fer » (12 déc. 2026): the same window at rest drawn as its wireframe (frames outlined, pictures as
 * crossed boxes, every line of text a bar, the buttons as outlines), laid in the cover’s entrance under the scan line:
 * the prototype is drawn first, then rendered (ambiances/entrees.ts). Its pictures are empty boxes of the same
 * proportions (Ghost): nothing to load. Out of the layout but for its entrance (ambiances.css, entrees.ts). Decorative.
 */
export function DigitalWire() {
  return <Ghost.Provider value={true}>
    <div className="ds-window ds-wire" aria-hidden="true" data-nosnippet="">
      <div className="ds-window__rig">
        <div className="ds-window__browser">
          <BrowserFrame label={WINDOW_REST.label}><WebsiteScreen on/></BrowserFrame>
        </div>
        <div className="ds-window__phone">
          <PhoneFrame><WebsiteScreen compact on/></PhoneFrame>
        </div>
      </div>
    </div>
  </Ghost.Provider>;
}

/* ── Atelier page block « Les prototypes » (§4.13: `#prototypes`, in the quiet frames of §4.5)─────────── */

const journeys = {
  store: [
    ["Dans la boutique", "Le client choisit la finition du coffret de correspondance et la quantité. La commande doit conserver les deux."],
    ["Dans le stock", "On vérifie quelle référence désigne cette finition et quel outil tient à jour la quantité disponible."],
    ["Dans l’équipe", "La personne qui prépare le colis retrouve la référence et l’adresse dans son outil habituel. On teste ce passage avec une commande d’essai."],
  ],
  site: [
    ["Sur la page", "Le visiteur découvre les métiers de la Maison. Il ouvre la rubrique qui l’intéresse, par exemple l’architecture de stand, puis choisit de prendre rendez-vous."],
    ["Dans la demande", "La demande précise le métier qui a retenu son attention. L’équipe peut ainsi préparer le rendez-vous en fonction du projet."],
    ["Dans l’équipe", "On suit la demande jusqu’à la personne qui doit y répondre et on vérifie les informations qu’elle reçoit."],
  ],
  app: [
    ["Dans le dossier", "Le client consulte un document et retrouve la version à valider."],
    ["Dans le suivi", "On distingue une version à relire d’une version approuvée et on définit qui peut changer son état."],
    ["Dans l’équipe", "La personne chargée de la suite retrouve le document validé dans l’extranet. On vérifie ses droits avec un compte d’essai."],
  ],
} as const;

/* « La donnée qui traverse » (4 déc. 2026) : ce que le parcours doit garder intact, résumé de son propre texte, change
   de forme à chaque poste — une puce d’interface à l’écran, une étiquette de référence dans l’outil, un bordereau
   dans l’équipe. Le curseur de saisie (le signe de l’atelier) se pose sur le poste lu. Décoratif : le texte est dans dd. */
const carried: Record<Mode, readonly [string, string, string]> = {
  store: ["Finition · quantité", "Réf. finition · stock", "Colis · réf. + adresse"],
  site: ["Métier choisi", "Demande · métier", "Réponse · la bonne personne"],
  app: ["Version à valider", "À relire → approuvée", "Document validé"],
};

function PrototypeJourney({ mode, at }: { mode: Mode; at?: number | null }) {
  const example = examples[mode];
  return <>
    <h3 className="t-title">{example.heading}</h3>
    <p className="t-body t-2">{example.copy}</p>
    <dl className="ds-workshop-journey" data-at={at ?? undefined}>
      {journeys[mode].map(([label, action], k) => <div key={label} data-k={k}>
        <dt data-carry={carried[mode][k]}>{label}</dt>
        <dd>{action}</dd>
      </div>)}
    </dl>
  </>;
}

export default function DigitalShowcase() {
  const [mode, setMode] = useState<Mode>("store");
  /** The post being read (null: reduced motion or no observer, every form printed; −1: none reached yet). */
  const [at, setAt] = useState<number | null>(null);
  const root = useRef<HTMLElement>(null);

  // The post on the reading line (the middle band of the screen) holds the cursor; the last one met stays lit when
  // the reading goes on below. Measured again for each prototype (the list is rebuilt). Reduced motion: all three
  // forms are printed, no cursor.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setAt(null); return; }
    const posts = Array.from(el.querySelectorAll<HTMLElement>(".ds-workshop-journey > div"));
    const band = () => window.innerHeight * 0.54;
    // the last post whose top has crossed the reading line (54 % of the screen): forward and back alike
    const read = () => {
      let k = -1;
      posts.forEach((p, i) => { if (p.getBoundingClientRect().top < band()) k = i; });
      setAt(k);
    };
    const io = new IntersectionObserver(read, { rootMargin: "0px 0px -46% 0px", threshold: [0, 1] });
    posts.forEach(p => io.observe(p));
    read();
    return () => { io.disconnect(); setAt(null); };
  }, [mode]);

  // The pages are printed before they arrive: two screens ahead, every picture of the three prototypes loads and
  // decodes at once (a lazy picture would show its empty well in a frame as the block enters, or as a choice swaps).
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      el.querySelectorAll<HTMLImageElement>(".ds-showcase__stage img").forEach(img => {
        if (img.loading === "lazy") img.loading = "eager";
        img.decode?.().catch(() => {});
      });
    }, { rootMargin: "200% 0px 200% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // « Les prototypes vivants » (prototypes-vivants.ts): while the frames are in view, the chosen prototype acts out
  // the first post of its journey, three times at most, then stays in its last state. Started again for each
  // prototype and on each return to view; stopped off screen, in a hidden tab and under a real pointer (a fine
  // pointer peeks instead, below); never with reduced motion (the still prototype).
  useEffect(() => {
    const stage = root.current?.querySelector<HTMLElement>(".ds-showcase__stage");
    if (!stage || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let run: AbortController | null = null;
    let seen = false, over = false, resume = 0;
    const stop = () => { run?.abort(); run = null; clearPrototypes(stage); };
    const start = () => {
      if (run || !seen || over || document.hidden) return;
      run = new AbortController();
      playPrototype(stage, mode, run.signal).catch(() => {});
    };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) start(); else stop(); }, { threshold: 0.45 });
    io.observe(stage);
    const frames = Array.from(stage.querySelectorAll<HTMLElement>(".ds-browser, .ds-phone"));
    const enter = () => { if (!fine.matches) return; over = true; window.clearTimeout(resume); stop(); };
    const leave = () => { if (!over) return; over = false; window.clearTimeout(resume); resume = window.setTimeout(start, 900); };
    const shown = () => { if (document.hidden) stop(); else start(); };
    frames.forEach(f => { f.addEventListener("pointerenter", enter); f.addEventListener("pointerleave", leave); });
    document.addEventListener("visibilitychange", shown);
    return () => {
      io.disconnect();
      window.clearTimeout(resume);
      frames.forEach(f => { f.removeEventListener("pointerenter", enter); f.removeEventListener("pointerleave", leave); });
      document.removeEventListener("visibilitychange", shown);
      stop();
    };
  }, [mode]);

  // Hovering a device scrolls its page a little (24 px, .6 s mm-out): CSS reads data-peek.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const frames = Array.from(el.querySelectorAll<HTMLElement>(".ds-browser, .ds-phone"));
    const enter = (e: Event) => { if (fine.matches) (e.currentTarget as HTMLElement).setAttribute("data-peek", ""); };
    const leave = (e: Event) => (e.currentTarget as HTMLElement).removeAttribute("data-peek");
    frames.forEach(f => { f.addEventListener("pointerenter", enter); f.addEventListener("pointerleave", leave); });
    return () => frames.forEach(f => { f.removeEventListener("pointerenter", enter); f.removeEventListener("pointerleave", leave); });
  }, []);

  return <section id="prototypes" className="ds-showcase" aria-labelledby="prototypes-title" data-mode={mode} ref={root}>
    <div className="ds-showcase__head">
      <h2 id="prototypes-title" className="t-index ws-h2">Les prototypes</h2>
      <p className="t-lead t-2">Trois exemples conçus à l’atelier : une boutique, un site vitrine et une application de suivi de projet. Le même écran, sur un ordinateur et sur un téléphone.</p>
      <Segmented label="Choisir un prototype" value={mode} onChange={v => setMode(v as Mode)}
        options={MODES.map(m => ({ value: m, label: examples[m].label }))}/>
    </div>
    {/* (data-holo: the pointer's light crosses the glass, pointeur.ts; fine pointers only, never in reduced motion) */}
    <div className="ds-showcase__stage" aria-hidden="true" data-holo="">
      <Devices mode={mode} className="ds-devices--page" live/>
    </div>
    <div className="ds-showcase__details">
      <div className="ds-showcase__copy" aria-live="polite" aria-atomic="true">
        <PrototypeJourney mode={mode} at={at}/>
      </div>
      {/* no action of its own: the page's one action (« Parler de votre projet », §4.13) follows the block */}
    </div>
    <noscript><div className="ds-showcase__static">
      {MODES.filter(m => m !== "store").map(m => <section className="ds-showcase__copy" key={m}>
        <p className="t-caption">{examples[m].label}</p>
        <PrototypeJourney mode={m}/>
      </section>)}
    </div></noscript>
  </section>;
}
