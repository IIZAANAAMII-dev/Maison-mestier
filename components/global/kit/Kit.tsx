"use client";

// The dev-only kit (/kit/, direction §6.1, §6.5.6): every control in every state on porcelain, night and
// lacquer; fields, chips, segmented, toggles, icons; the cookie card, the toast, the dialog over a receded
// page; the materials, type roles, radii, elevation and glass; and the v4 moves running on real helpers.
// Nothing here ships: app/kit/page.tsx calls notFound() in production.
import { useRef, useState, type ReactNode } from "react";
import { path } from "../../../lib/maison";
import { studioEmail } from "../../../lib/pavillon";
import {
  EASE, gsap, litWords, markModal, recede, sheetClose, sheetFrom, stageLight, useMotion, windowOpen,
  ScrollTrigger, depthScene, flight,
} from "../../../lib/motion";
import {
  Chip, ChipGroup, CopyButton, Field, Pill, PillButton, Segmented, TextLink, Textarea, Toggle, UiIcon,
  type PillVariant, type UiIconName,
} from "../ui";
import "./kit.css";

type Ground = "jour" | "nuit" | "laque";
const STATES = [
  { key: "rest", label: "Repos" },
  { key: "hover", label: "Survol" },
  { key: "active", label: "Pression" },
  { key: "focus", label: "Focus clavier" },
  { key: "disabled", label: "Indisponible" },
] as const;
type StateKey = (typeof STATES)[number]["key"];
const forced = (k: StateKey) => (k === "hover" || k === "active" || k === "focus" ? k : undefined);

const VARIANTS: Record<Ground, { variant: PillVariant; name: string; label: string; icon?: UiIconName }[]> = {
  jour: [
    { variant: "ink", name: "Principal", label: "Écrire à la Maison", icon: "fleche" },
    { variant: "red", name: "Action de marque", label: "Parlons projet" },
    { variant: "tint", name: "Secondaire", label: "Voir les ateliers" },
    { variant: "glass", name: "Verre", label: "Menu" },
  ],
  nuit: [
    { variant: "on-dark", name: "Principal", label: "Voir l’étude", icon: "fleche" },
    { variant: "on-dark-2", name: "Secondaire", label: "Les études" },
    { variant: "tint", name: "Teinte", label: "Copier l’adresse" },
    { variant: "glass", name: "Verre", label: "Menu" },
  ],
  laque: [
    { variant: "on-red", name: "Principal", label: "Parlons projet", icon: "fleche" },
    { variant: "on-red-2", name: "Secondaire", label: "Copier l’adresse" },
    { variant: "glass", name: "Verre", label: "Menu" },
  ],
};

const ICONS: { name: UiIconName; label: string }[] = [
  { name: "fleche", label: "Aller" }, { name: "oblique", label: "Externe" }, { name: "defiler", label: "Défiler" },
  { name: "suite", label: "Suite" }, { name: "deplier", label: "Déplier" }, { name: "menu", label: "Menu" },
  { name: "fermer", label: "Fermer" }, { name: "plus", label: "Ajouter" }, { name: "valider", label: "Choisi" },
  { name: "copier", label: "Copier" }, { name: "lecture", label: "Lire" }, { name: "pause", label: "Pause" },
  { name: "alerte", label: "Préciser" },
];

const GROUND_TITLE: Record<Ground, string> = { jour: "Sur la porcelaine", nuit: "Sur la nuit", laque: "Sur la laque" };

function Panel({ title, note, children, className }: { title: string; note?: string; children: ReactNode; className?: string }) {
  return <div className={["kit-panel sq", className].filter(Boolean).join(" ")}>
    <h3 className="kit-panel__title"><span>{title}</span>{note && <span className="t-2"> {note}</span>}</h3>
    {children}
  </div>;
}

function ButtonMatrix({ ground }: { ground: Ground }) {
  return <div className="kit-scroll" data-scroll-native="">
    <table className="kit-matrix">
      <caption className="sr-only">Boutons, cinq états, {GROUND_TITLE[ground].toLowerCase()}</caption>
      <thead><tr><th scope="col"><span className="sr-only">Variante</span></th>{STATES.map(s => <th key={s.key} scope="col" className="t-caption t-2">{s.label}</th>)}</tr></thead>
      <tbody>
        {VARIANTS[ground].map(v => <tr key={v.variant}>
          <th scope="row" className="t-caption t-2">{v.name}</th>
          {STATES.map(s => <td key={s.key}>
            <PillButton variant={v.variant} icon={v.icon} state={forced(s.key)} disabled={s.key === "disabled"} tabIndex={-1}>{v.label}</PillButton>
          </td>)}
        </tr>)}
        <tr>
          <th scope="row" className="t-caption t-2">Liens</th>
          {STATES.map(s => <td key={s.key}>
            {s.key === "disabled"
              ? <TextLink kind="go" className="is-disabled" aria-disabled="true" tabIndex={-1}>Ouvrir l’atelier</TextLink>
              : <TextLink kind={s.key === "focus" ? "out" : "go"} state={forced(s.key)} href="#kit" tabIndex={-1}>{s.key === "focus" ? "Les repérages" : "Ouvrir l’atelier"}</TextLink>}
          </td>)}
        </tr>
      </tbody>
    </table>
  </div>;
}

function Sizes({ ground }: { ground: Ground }) {
  const v = ground === "jour" ? "ink" : ground === "nuit" ? "on-dark" : "on-red";
  return <div className="kit-sizes">
    <div><PillButton variant={v} size="sm">Compris</PillButton><p className="t-caption t-2">Petite, 36 px (cible 44)</p></div>
    <div><PillButton variant={v} icon="fleche">Écrire à la Maison</PillButton><p className="t-caption t-2">Moyenne, 48 px</p></div>
    <div className="kit-sizes__block"><PillButton variant={ground === "jour" ? "red" : v} size="block">Préparer le message</PillButton><p className="t-caption t-2">Pleine largeur, 52 px (48 sur téléphone)</p></div>
  </div>;
}

function Fields({ ground }: { ground: Ground }) {
  return <div className="kit-fields">
    <Field label="Votre nom" placeholder="Prénom et nom" name={"nom-" + ground} />
    <Field label="Votre e-mail" defaultValue="prenom.nom@" state="focus" name={"mail-" + ground} />
    <Field label="Votre e-mail" defaultValue="prenom.nom.fr" error="Ajoutez le « @ » de votre adresse." name={"err-" + ground} />
    <Field label="Votre ville" placeholder="Lyon" state="hover" name={"ville-" + ground} />
    <Field label="Référence" value="Indisponible" disabled readOnly name={"ref-" + ground} />
    <Textarea label="Projet. Où et quand ?" placeholder="Un lieu, une date ou une idée : deux lignes suffisent." name={"projet-" + ground}
      validate={v => (v.trim() ? null : "Écrivez quelques mots, même une simple idée.")} />
  </div>;
}

function Choices({ ground }: { ground: Ground }) {
  const [seg, setSeg] = useState("boutique");
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return <div className="kit-choices">
    <ChipGroup label="Ateliers">
      <Chip name={"c1" + ground} defaultChecked>Stands de salon</Chip>
      <Chip name={"c2" + ground}>Événements</Chip>
      <Chip name={"c3" + ground} state="hover">Identité visuelle</Chip>
      <Chip name={"c4" + ground} state="active">Intendance</Chip>
      <Chip name={"c5" + ground} state="focus">Je ne sais pas encore</Chip>
      <Chip name={"c6" + ground} disabled>Photo et film</Chip>
    </ChipGroup>
    <p className="t-caption t-2">Pastilles : choisie, repos, survol, pression, focus, indisponible.</p>
    <Segmented label="Prototype" value={seg} onChange={setSeg}
      options={[{ value: "boutique", label: "Boutique" }, { value: "vitrine", label: "Site vitrine" }, { value: "application", label: "Application" }]} />
    <Segmented label="Vue (états)" value="ensemble" onChange={() => {}} state={{ index: 1, state: "hover" }}
      options={[{ value: "ensemble", label: "Ensemble" }, { value: "matieres", label: "Matières" }, { value: "accueil", label: "Accueil", disabled: true }]} />
    <div className="kit-toggles">
      <Toggle label="Réduire les animations" description="Les scènes s’affichent fixes." checked={a} onChange={setA} />
      <Toggle label="Rotation lente" description="Un tour en quarante secondes." checked={b} onChange={setB} state="hover" />
      <Toggle label="Mesure d’audience" description="Aucune sur ce site aujourd’hui." checked={false} onChange={() => {}} disabled />
    </div>
  </div>;
}

const CARDS = [
  { src: "/images/atelier.webp", w: 1240, h: 930, name: "Le portique", note: "Papier, laiton et pierre" },
  { src: "/images/entracte.webp", w: 1240, h: 930, name: "L’entracte", note: "Scénographie" },
  { src: "/images/empreinte.webp", w: 1240, h: 930, name: "L’empreinte", note: "Identité imprimée" },
];

/** Media cards: the picture scales 1 → 1.03 inside its fixed frame, siblings dim to 45 %, the cursor label. */
function Cards() {
  return <ul className="kit-cards dim-siblings">
    {CARDS.map(c => <li key={c.name}>
      <a className="media-card" href="#kit" data-cursor-label="Voir l’étude">
        <figure className="media sq"><img src={path(c.src)} alt="" width={c.w} height={c.h} loading="lazy" decoding="async" /></figure>
        <span className="kit-cards__name t-ui">{c.name}</span>
        <span className="t-caption t-2">{c.note}</span>
      </a>
    </li>)}
  </ul>;
}

function Icons() {
  return <ul className="kit-icons">
    {ICONS.map(i => <li key={i.name} className="kit-icon sq"><UiIcon name={i.name} size={24} /><span className="t-caption">{i.label}</span></li>)}
  </ul>;
}

function GroundSection({ ground }: { ground: Ground }) {
  return <section className={`kit-ground kit-ground--${ground}`} data-hour={ground} aria-labelledby={`kit-${ground}`}>
    {ground === "laque" && <div className="lacquer kit-ground__field" aria-hidden="true" />}
    <div className="wrap kit-ground__inner">
      <h2 id={`kit-${ground}`} className="t-statement">{GROUND_TITLE[ground]}.</h2>
      <Panel title="Boutons" note="cinq états, une seule action rouge par page"><ButtonMatrix ground={ground} /><Sizes ground={ground} /></Panel>
      <div className="kit-cols">
        <Panel title="Champs" note="libellé au-dessus, erreur en une phrase"><Fields ground={ground} /></Panel>
        <Panel title="Choix" note="pastilles, sélecteur, interrupteurs"><Choices ground={ground} /></Panel>
      </div>
      <Panel title="Liens" note="dans une phrase, autonome, externe">
        <p className="t-body kit-sentence">Chaque atelier a sa page : <TextLink href="#kit">les stands de salon</TextLink>, l’événementiel et <TextLink href="#kit" state="hover">l’identité visuelle</TextLink> (survol). Le soulignement passe de 35 à 100 %.</p>
        <div className="kit-links"><TextLink kind="go" href="#kit">Voir les ateliers</TextLink><TextLink kind="out" href="#kit">Les repérages</TextLink></div>
      </Panel>
      {ground === "jour" && <Panel title="Cartes" note="l’image grandit dans son cadre, les voisines s’effacent, l’étiquette suit le pointeur"><Cards /></Panel>}
      {ground === "jour" && <Panel title="Icônes" note="une famille, grille de 24, trait 1,5"><Icons /></Panel>}
    </div>
  </section>;
}

/* ── Pop-ups ──────────────────────────────────────────────────────────── */
function Popups() {
  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => {
    const d = dialog.current;
    if (!d || !opener.current) return;
    d.showModal();
    markModal(true);
    sheetFrom(opener.current, d, { radius: [24, 34], ease: EASE.sheet, contentAt: 0.7 }).play();
  };
  const close = () => {
    const d = dialog.current;
    if (!d || !opener.current) return;
    sheetClose(opener.current, d, { radius: [24, 34] }).eventCallback("onComplete", () => {
      d.close();
      markModal(false);
      d.style.visibility = "";
      gsap.set(d.querySelectorAll("[data-sheet-content]"), { clearProps: "all" });
    });
  };
  return <section className="kit-ground kit-ground--jour" data-hour="jour" aria-labelledby="kit-popups">
    <div className="wrap kit-ground__inner">
      <h2 id="kit-popups" className="t-statement">Ce qui flotte.</h2>
      <div className="kit-cols">
        <Panel title="Carte cookies" note="verre, au-dessus du contenu">
          <div className="kit-stage sq" style={{ backgroundImage: `url(${path("/seuil/vue.webp")})` }}>
            <div className="kit-cookie glass-thick sq" role="group" aria-label="Exemple de carte cookies">
              <p className="kit-cookie__title">Aucun cookie de suivi.</p>
              <p className="kit-cookie__text">Ce site ne dépose ni publicité ni mesure d’audience. Votre navigateur garde seulement, le temps de la visite, ce que vous écrivez dans le formulaire, et se souvient que vous avez lu cette note.</p>
              <div className="kit-cookie__actions"><PillButton size="sm">Compris</PillButton><Pill size="sm" variant="tint" href="#kit">En savoir plus</Pill></div>
            </div>
          </div>
          <div className="kit-phone sq" style={{ backgroundImage: `url(${path("/seuil/vue-mobile.webp")})` }}>
            <div className="kit-cookie kit-cookie--compact glass sq" role="group" aria-label="Exemple de carte cookies, téléphone">
              <p className="kit-cookie__line">Aucun cookie de suivi sur ce site.</p>
              <div className="kit-cookie__actions"><PillButton size="sm">Compris</PillButton><Pill size="sm" variant="tint" href="#kit">Détails</Pill></div>
            </div>
          </div>
        </Panel>
        <Panel title="Notification" note="verre sombre, en bas au centre, 4 s">
          <div className="kit-stage kit-stage--red sq">
            <div className="lacquer kit-stage__field" aria-hidden="true" />
            <div className="mm-toast glass-dark kit-toast"><span className="mm-toast__icon"><UiIcon name="valider" /></span><span>Adresse copiée.</span></div>
            <div className="mm-toast glass-dark kit-toast kit-toast--2"><span className="mm-toast__icon" style={{ color: "var(--maison-signal)" }}><UiIcon name="alerte" /></span><span>Ce lien n’est pas encore disponible.</span></div>
          </div>
          <div className="kit-actions">
            <PillButton variant="tint" onClick={() => window.dispatchEvent(new CustomEvent("mm:toast", { detail: { message: "Message préparé. Votre messagerie s’ouvre.", tone: "info" } }))}>Afficher une notification</PillButton>
            <CopyButton text={studioEmail} toast="Adresse copiée.">Copier l’adresse</CopyButton>
          </div>
        </Panel>
      </div>
      <Panel title="Fenêtre sur une page en retrait" note="la page recule (,965), s’assombrit (,45), la feuille grandit depuis son bouton">
        <div className="kit-recede sq" data-collide-ignore="">
          <div className="kit-recede__page sq" aria-hidden="true">
            <p className="t-statement">Quel est votre projet ?</p>
            <p className="t-body t-2">Trois questions, puis votre messagerie s’ouvre avec le message prêt.</p>
            <div className="kit-recede__veil" />
          </div>
          <div className="kit-recede__dialog sq on-light" role="group" aria-label="Exemple de fenêtre">
            <p className="t-caption t-2">Étape 1 sur 2</p>
            <p className="t-title">Un projet avec Maison Mestier</p>
            <div className="chips"><Chip name="d1" defaultChecked>Stands de salon</Chip><Chip name="d2">Événements</Chip><Chip name="d3">Je ne sais pas encore</Chip></div>
            <div className="kit-recede__bar"><span className="t-caption t-2">1 atelier · Rien n’est envoyé avant votre relecture.</span><PillButton variant="red" size="sm">Préparer le message</PillButton></div>
          </div>
        </div>
        <div className="kit-actions"><PillButton ref={opener} variant="ink" icon="fleche" onClick={open} aria-haspopup="dialog" className="kit-opener">Ouvrir la fenêtre</PillButton></div>
        <dialog ref={dialog} className="kit-dialog sq on-light" aria-labelledby="kit-dialog-title" onCancel={e => { e.preventDefault(); close(); }}>
          <div className="kit-dialog__head" data-sheet-content="">
            <p id="kit-dialog-title" className="t-title">Un projet avec Maison Mestier</p>
            <PillButton variant="tint" size="sm" iconStart="fermer" onClick={close}>Fermer</PillButton>
          </div>
          <div className="kit-dialog__body" data-sheet-content="">
            <Field label="Votre e-mail" type="email" placeholder="prenom@domaine.fr" validate={v => (v.includes("@") ? null : "Ajoutez le « @ » de votre adresse.")} />
            <div className="kit-actions">
              <CopyButton text={studioEmail} toast="Adresse copiée.">Copier l’adresse</CopyButton>
              <PillButton variant="red" onClick={close}>Préparer le message</PillButton>
            </div>
          </div>
        </dialog>
      </Panel>
    </div>
  </section>;
}

/* ── Materials, type, geometry, glass ─────────────────────────────────── */
const SWATCHES = [
  { name: "Porcelaine", hex: "#F6F3ED", cls: "kit-sw--porcelain" },
  { name: "Papier", hex: "#FCFBF8", cls: "kit-sw--paper" },
  { name: "Ivoire", hex: "#EDE6D8", cls: "kit-sw--ivory" },
  { name: "Noir d’encre", hex: "#15181F", cls: "kit-sw--ink" },
  { name: "Nuit", hex: "#0E0E10", cls: "kit-sw--night" },
  { name: "Nuit relevée", hex: "#19191C", cls: "kit-sw--raised" },
  { name: "Rouge Maison", hex: "#8E2A23", cls: "kit-sw--maison" },
  { name: "Rouge profond", hex: "#5C1A16", cls: "kit-sw--deep" },
];
const ROLES = [
  { cls: "t-hero", name: "Héros · Newsreader 300", text: "Faire impression." },
  { cls: "t-statement", name: "Énoncé · Newsreader 300", text: "Huit ateliers." },
  { cls: "t-lit", name: "Paragraphe éclairé · Newsreader 300", text: "Du premier croquis au jour J." },
  { cls: "t-index", name: "Index · Newsreader 300", text: "Stands de salon" },
  { cls: "t-quote", name: "Phrase citée · Newsreader 300 italique", text: "Une feuille devient architecture." },
  { cls: "t-title", name: "Titre · Inter 600", text: "Du premier trait." },
  { cls: "t-lead", name: "Chapeau · Inter 500", text: "Stands de salon, événements, identités visuelles, sites web et applications." },
  { cls: "t-body", name: "Texte · Inter 400", text: "Un croquis, un plan 3D et un budget. Avec vous, nous dessinons le stand et préparons son dossier exposant." },
  { cls: "t-ui", name: "Commande · Inter 500", text: "Voir les ateliers" },
  { cls: "t-caption", name: "Légende · Inter 500", text: "Étape 1 sur 2" },
  { cls: "t-micro", name: "Micro · Inter 400", text: "© 2026 Maison Mestier" },
];

function Materials() {
  return <section className="kit-ground kit-ground--jour" data-hour="jour" aria-labelledby="kit-matieres">
    <div className="wrap kit-ground__inner">
      <h2 id="kit-matieres" className="t-statement">Matières et lettres.</h2>
      <Panel title="Matières" note="trois sols, un rouge, une encre">
        <ul className="kit-swatches">
          {SWATCHES.map(s => <li key={s.name} className={`kit-sw sq ${s.cls}`}><span className="t-caption">{s.name}</span><span className="t-micro tnum">{s.hex}</span></li>)}
          <li className="kit-sw kit-sw--lacquer sq">
            <div className="lacquer kit-sw__field" data-kit="lacquer" aria-hidden="true" />
            <span className="t-caption">Laque (champ)</span><span className="t-micro">une source, une chute</span>
          </li>
        </ul>
      </Panel>
      <Panel title="Rôles typographiques" note="Newsreader pour la voix, Inter pour tout ce qu’on lit et touche">
        <ul className="kit-roles">
          {ROLES.map(r => <li key={r.cls}><span className="t-caption t-2">{r.name} · .{r.cls}</span><span className={r.cls}>{r.text}</span></li>)}
        </ul>
      </Panel>
      <div className="kit-cols">
        <Panel title="Coins continus" note="10 · 16 · 24 · 34 · 44 · pilule">
          <ul className="kit-radii">
            {["xs", "s", "m", "l", "xl"].map(r => <li key={r}><span className="kit-radius sq" style={{ ["--r" as string]: `var(--r-${r})` }} /><span className="t-caption t-2">r-{r}</span></li>)}
            <li><span className="kit-radius kit-radius--pill" /><span className="t-caption t-2">pilule</span></li>
          </ul>
        </Panel>
        <Panel title="Élévation" note="ombres teintées d’encre, jamais animées">
          <ul className="kit-elev">
            {["e0", "e1", "e2", "e3"].map(e => <li key={e} className="sq" style={{ boxShadow: `var(--${e})` }}><span className="t-caption">{e}</span></li>)}
          </ul>
        </Panel>
      </div>
      <Panel title="Verre" note="seulement le chrome et ce qui flotte">
        <div className="kit-glass sq" style={{ backgroundImage: `url(${path("/images/atelier.webp")})` }}>
          <span className="pill pill--glass">Verre fin</span>
          <span className="kit-glass__card glass sq t-caption">Verre · carte cookies, rail</span>
          <span className="kit-glass__card glass-thick sq t-caption">Verre épais · menu</span>
          <span className="pill glass-dark kit-glass__dark">Verre sombre</span>
        </div>
      </Panel>
    </div>
  </section>;
}

/* ── The v4 moves on the real helpers ─────────────────────────────────── */
function Moves() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ reduce }) => {
    const el = root.current!;
    const cleanups: (() => void)[] = [];
    // « Monter »: the porcelain block recedes under the night sheet.
    const prev = el.querySelector<HTMLElement>(".kit-monter__prev");
    const next = el.querySelector<HTMLElement>(".kit-monter__next");
    if (prev && next) cleanups.push(recede(prev, next));
    // T03: night → porcelain over 50 vh around the boundary.
    const boundary = el.querySelector<HTMLElement>("[data-boundary='kit-t03']");
    if (boundary) cleanups.push(stageLight(boundary, "var(--night)", "var(--porcelain)", { tone: ["light", "dark"] }));
    // The lit paragraph.
    const lit = el.querySelector<HTMLElement>(".kit-lit");
    if (lit) {
      const words = litWords(lit);
      if (!reduce) {
        const st = ScrollTrigger.create({ trigger: lit, start: "top 78%", end: "bottom 42%", scrub: true, onUpdate: s => words.set(s.progress) });
        cleanups.push(() => st.kill());
      } else words.set(1);
      cleanups.push(() => words.revert());
    }
    // « Ouvrir → tenir → replier ».
    const stage = el.querySelector<HTMLElement>(".kit-open__stage");
    const track = el.querySelector<HTMLElement>(".kit-open");
    const img = el.querySelector<HTMLElement>(".kit-open__img");
    const slot = el.querySelector<HTMLElement>(".kit-open__slot");
    const back = el.querySelector<HTMLElement>(".kit-open__back");
    if (stage && track && img && slot && back && !reduce) {
      const w = windowOpen(stage, {
        card: () => slot.getBoundingClientRect(), back: () => back.getBoundingClientRect(),
        radius: [34, 34], image: img, zoom: [1.18, 1],
      });
      const st = ScrollTrigger.create({ trigger: track, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true, onUpdate: s => w.set(s.progress) });
      w.set(0);
      cleanups.push(() => { st.kill(); w.kill(); });
    }
    // A flight: the card flies into the screen of the next layout and the real target takes over on landing.
    const fTrack = el.querySelector<HTMLElement>(".kit-flight");
    const fFrom = el.querySelector<HTMLElement>(".kit-flight__from");
    const fTo = el.querySelector<HTMLElement>(".kit-flight__to");
    if (fTrack && fFrom && fTo && !reduce) {
      const img = fFrom.querySelector("img");
      const start = () => {
        const f = flight(fFrom, fTo, {
          radius: [24, 16],
          onLand: () => { fTo.dataset.landed = ""; window.dispatchEvent(new CustomEvent("mm:dock", { detail: { target: "kit", phase: "land" } })); },
          onLeave: () => { delete fTo.dataset.landed; window.dispatchEvent(new CustomEvent("mm:dock", { detail: { target: "kit", phase: "leave" } })); },
        });
        const st = ScrollTrigger.create({ trigger: fTrack, start: "top top", end: "bottom bottom", scrub: true, onUpdate: s => f.set(s.progress) });
        cleanups.push(() => { st.kill(); f.kill(); });
      };
      if (img && !img.complete) img.addEventListener("load", start, { once: true }); else start();
    }
    // A pin scene fed by hand (the stand film’s mode).
    const pin = el.querySelector<HTMLElement>(".kit-pin");
    if (pin && !reduce) {
      const d = depthScene(pin, { mode: "pin", pointer: true });
      const st = ScrollTrigger.create({ trigger: pin, start: "top bottom", end: "bottom top", scrub: true, onUpdate: s => d.setProgress(s.progress * 2 - 1) });
      cleanups.push(() => { st.kill(); d.destroy(); });
    }
    return () => cleanups.forEach(fn => fn());
  }, []);

  return <section ref={root} className="kit-moves" aria-labelledby="kit-moves">
    <div className="kit-ground kit-ground--jour" data-hour="jour">
      <div className="wrap kit-ground__inner"><h2 id="kit-moves" className="t-statement">Les mouvements.</h2>
        <p className="t-lead t-2">Les plans, monter, la lumière change, ouvrir puis replier, le paragraphe éclairé. Les assistants de lib/motion, tels que les sections les utilisent.</p></div>
    </div>
    {/* Les plans: a scroll + pointer scene, six planes. */}
    <div className="kit-plans" data-depth-scene="pointer" data-hour="jour">
      <div className="kit-plans__far" data-depth="-3" aria-hidden="true" />
      <div className="kit-plans__frame sq" data-depth-frame="">
        <img data-depth="-2" src={path("/seuil/vue.webp")} alt="" width={1280} height={960} />
      </div>
      <div className="kit-plans__card sq" data-depth="-1"><span className="t-caption">P−1 · sujet</span></div>
      <div className="kit-plans__text" data-depth="0" data-depth-text=""><p className="t-statement">Les plans.</p><p className="t-body t-2">Texte au plan 0 : il ne bouge pas et ne grandit jamais.</p></div>
      <div className="kit-plans__chip glass sq" data-depth="1.5"><span className="t-caption">P+1,5 · avant-plan</span></div>
      <div className="kit-plans__air" data-depth="2.5" aria-hidden="true" />
    </div>
    {/* Monter. */}
    <div className="kit-monter">
      <div className="kit-monter__prev porcelain"><div className="wrap kit-ground__inner"><p className="t-statement">Huit ateliers.</p><p className="t-lead t-2">Cette section recule quand la feuille de nuit monte.</p></div></div>
      <div className="kit-monter__next sheet-rise night on-dark" data-hour="nuit"><div className="wrap kit-ground__inner"><p className="t-statement">Trois études.</p><p className="t-lead t-2">La feuille monte, coins de 44 px, ombre fixe.</p>
        <div className="kit-pin sq" aria-hidden="true"><div className="kit-pin__a" data-depth="-2" /><div className="kit-pin__b" data-depth="1.5" /></div>
      </div></div>
    </div>
    {/* T03 light. */}
    <div className="kit-t03 kit-t03--a" data-hour="nuit"><div className="wrap kit-ground__inner"><p className="t-statement">La nuit.</p><p className="t-lead t-2">Le sol se mélange en OKLCH sur 50 vh.</p></div></div>
    <div data-boundary="kit-t03" />
    <div className="kit-t03 kit-t03--b" data-hour="jour"><div className="wrap kit-ground__inner"><p className="t-statement">Le jour.</p>
      <p className="t-lit kit-lit">Du premier croquis au jour J, une seule maison dessine, fabrique et suit votre projet.</p></div></div>
    {/* Flight. */}
    <div className="kit-flight" data-hour="jour">
      <div className="kit-flight__sticky">
        <figure className="kit-flight__from media sq"><img src={path("/images/empreinte.webp")} alt="" width={1240} height={930} /></figure>
        <div className="kit-flight__screen sq"><div className="kit-flight__to sq"><img src={path("/images/empreinte.webp")} alt="" width={1240} height={930} /></div></div>
        <p className="t-caption t-2 kit-flight__note">La carte vole jusqu’à l’écran ; la vraie cible prend le relais à l’atterrissage.</p>
      </div>
    </div>
    {/* Ouvrir → tenir → replier. */}
    <div className="kit-open" data-hour="jour">
      <div className="kit-open__sticky">
        <div className="kit-open__slot sq" aria-hidden="true" />
        <div className="kit-open__back sq" aria-hidden="true" />
        <div className="kit-open__stage"><img className="kit-open__img" src={path("/images/atelier.webp")} alt="" width={1240} height={930} /></div>
      </div>
    </div>
  </section>;
}

export default function Kit() {
  return <main id="contenu" tabIndex={-1} className="kit">
    <section className="kit-ground kit-ground--jour kit-head" data-hour="jour" aria-labelledby="kit-title">
      <div className="wrap kit-ground__inner">
        <div className="kit-head__row">
          <h1 id="kit-title" className="t-statement">Les composants.</h1>
          <p className="t-lead t-2">Pilules pour les commandes, rectangles continus pour le reste. Une seule action rouge par page, le verre réservé à ce qui flotte au-dessus du contenu.</p>
        </div>
      </div>
    </section>
    <GroundSection ground="jour" />
    <GroundSection ground="nuit" />
    <GroundSection ground="laque" />
    <Popups />
    <Materials />
    <Moves />
  </main>;
}
