import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CSSProperties, ReactNode } from "react";
import { preload } from "react-dom";
import { Annotation, Icon } from "../graphics";
import { Pill, TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import { studioEmail } from "../../lib/pavillon";
import Presentation from "./Presentation";
import BootScript from "../global/BootScript";
import SequenceMotion, { PlanDuStand } from "./SequenceMotion";
import { ANCHORS_RELEVE, sv } from "./monde/score";
import "./sequence.css";

// « Faire impression. » → « Le relevé » → « Un projet, trois gestes. » → « Le stand tourne » → « Replier »
// (owner: seuil · direction §4.2, §9.13.1, §9.16). One sticky stage. The hero is the rouge plates (the LCP, never
// WebGL); from the scan front on, the stand becomes its own survey in « Le monde » (components/trace/monde), its
// drawing, then it is built in daylight on the plates' own pixels; from p .80 the turntable frames turn it and the
// stage folds into the first atelier. Without the world (a gate, ?monde=0, a lost context) the same beats play on the
// plates. Without script, or with reduced motion: the hero still, then the three designed stills in flow.

const DIR = "public/seuil/v4";
const URL_BASE = path("/seuil/v4");
const RELEVE_DIR = "public/releve";
const RELEVE_URL = path("/releve");
const PORTRAIT = "(max-aspect-ratio: 4/5)";
const root = process.cwd();
const has = (file: string) => existsSync(join(root, DIR, file));
const hasReleve = (file: string) => existsSync(join(root, RELEVE_DIR, file));
const fragment = readFileSync(join(root, "components/trace/sequence-fragment.js"), "utf8")
  .replace(/^\s*\/\/.*$/gm, "").replace(/^\s+/gm, "");

type Annot = {
  frame: [number, number];
  cotes: { from: [number, number]; to: [number, number]; label: string; part?: string }[];
  counter: [number, number];
  standCenter: [number, number];
  crownTop: number;
  standBox: [number, number, number, number];
  useful?: { x: number; y: number; w: number; h: number };
};
function readAnnot(o: "l" | "p"): Annot | null {
  try { return JSON.parse(readFileSync(join(root, DIR, `annotations-${o}.json`), "utf8")) as Annot; } catch { return null; }
}
// Fallback geometry (the plates of lookdev’s first delivery), used only if a json is missing.
const FALLBACK: Record<"l" | "p", Annot> = {
  l: { frame: [3168, 1980], cotes: [], counter: [1321.7, 1228.5], standCenter: [1612, 956], crownTop: 567, standBox: [678, 567, 2543, 1559] },
  p: { frame: [1264, 2734], cotes: [], counter: [477, 1287], standCenter: [636.3, 1115.9], crownTop: 895.2, standBox: [106, 895, 1158, 1531] },
};

/** A plate as <picture>: portrait and landscape, AVIF then WebP. Lazy plates carry data-* URLs (SequenceMotion loads them). */
function Plate({ name, first, alt = "", className, portrait = true }: {
  name: string; first?: boolean; alt?: string; className?: string; portrait?: boolean;
}) {
  const l = `${name}-l`, p = `${name}-p`;
  const hasP = portrait && has(`${p}.webp`);
  const src = (base: string, e: string) => `${URL_BASE}/${base}.${e}`;
  const set = (url: string) => (first ? { srcSet: url } : { "data-srcset": url });
  return <picture className={className} data-plate={name}>
    {hasP && has(`${p}.avif`) && <source media={PORTRAIT} type="image/avif" {...set(src(p, "avif"))}/>}
    {hasP && <source media={PORTRAIT} type="image/webp" {...set(src(p, "webp"))}/>}
    {has(`${l}.avif`) && <source type="image/avif" {...set(src(l, "avif"))}/>}
    <img {...(first ? { src: src(l, "webp") } : { "data-src": src(l, "webp") })} alt={alt} width={3168} height={1980}
      decoding="async" draggable={false} fetchPriority={first ? "high" : undefined} data-plate-first={first ? "" : undefined}/>
  </picture>;
}

/** A designed still for the static mode (reduced motion, no script): lazy, real URLs; portrait phones get their own. */
function Still({ src, alt, className, w = 1600, h = 1000 }: { src: { l: string; p?: string; avif?: { l: string; p?: string } }; alt: string; className?: string; w?: number; h?: number }) {
  const PHONE = "(max-width: 767px) and (orientation: portrait)";
  return <figure className={["seuil-still", "sq", className].filter(Boolean).join(" ")}>
    <picture>
      {src.avif?.p && <source media={PHONE} type="image/avif" srcSet={src.avif.p}/>}
      {src.p && <source media={PHONE} srcSet={src.p}/>}
      {src.avif?.l && <source type="image/avif" srcSet={src.avif.l}/>}
      <img src={src.l} alt={alt} width={w} height={h} loading="lazy" decoding="async"/>
    </picture>
  </figure>;
}

/** The two cotes the world measures on the model (art/releve/bake.mjs from buildStand().measures). */
function readCotes(): { key: string; label: string }[] {
  try {
    const m = JSON.parse(readFileSync(join(root, RELEVE_DIR, "releve.json"), "utf8")) as { cotes: { key: string; label: string }[] };
    return m.cotes.map(c => ({ key: c.key, label: c.label }));
  } catch { return []; }
}

export default function Sequence() {
  const cotes = readCotes();
  const A = { l: readAnnot("l") ?? FALLBACK.l, p: readAnnot("p") ?? FALLBACK.p };
  const ok = {
    jour: has("jour-fond-l.webp") && has("jour-sujet-l.webp"),
    trait: has("trait-l.webp"),
    bati: has("bati-sujet-l.webp"),
    avant: has("avant-l.webp"),
    dock: has("dock-l.webp"),
    releve: hasReleve("releve.json") && hasReleve("releve-core.bin"),
  };
  // « Le stand tourne » (lead note 1): the turntable frames, mounted only when they are all there
  type Turn = { frames: number; pad: number; webp: string; alpha?: boolean; crop?: { x: number; y: number; w: number; h: number }; end?: { x: number; y: number; w: number; h: number }; land?: { x: number; y: number; w: number; h: number }; union?: { x: number; y: number; w: number; h: number } };
  const turnOf = (o: "l" | "p") => {
    try {
      const m = JSON.parse(readFileSync(join(root, DIR, "replier.json"), "utf8"))[o] as Turn;
      const f = (i: number) => m.webp.replace("{i}", String(i).padStart(m.pad, "0"));
      return m.alpha && m.crop && has(f(0)) && has(f(m.frames - 1)) ? m : null;
    } catch { return null; }
  };
  const turn = { l: turnOf("l"), p: turnOf("p") };
  const box = (r?: { x: number; y: number; w: number; h: number }) => (r ? [r.x, r.y, r.x + r.w, r.y + r.h] : undefined);
  const geometry = (a: Annot, o: "l" | "p") => ({
    crown: a.crownTop / a.frame[1],
    sb: a.standBox, sc: a.standCenter, ct: a.counter, frame: a.frame, useful: a.useful,
    // the turning stand: its last box (the landing fit) and the union of its boxes (the framing that keeps it whole)
    sbEnd: box(turn[o]?.end), sbTurn: box(turn[o]?.union), land: box(turn[o]?.land),
  });
  const data = JSON.stringify({
    l: geometry(A.l, "l"), p: geometry(A.p, "p"), ok, orbit: { l: !!turn.l, p: !!turn.p }, base: URL_BASE + "/", releve: RELEVE_URL + "/",
  });
  const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(4)}%`;
  const crop = (o: "l" | "p", a: Annot) => {
    const c = turn[o]?.crop;
    return c ? { [`--turn-${o}-x`]: pct(c.x, a.frame[0]), [`--turn-${o}-y`]: pct(c.y, a.frame[1]), [`--turn-${o}-w`]: pct(c.w, a.frame[0]), [`--turn-${o}-h`]: pct(c.h, a.frame[1]) } : {};
  };
  const vars = {
    "--crown-l": (A.l.crownTop / A.l.frame[1]).toFixed(5),
    "--crown-p": (A.p.crownTop / A.p.frame[1]).toFixed(5),
    ...crop("l", A.l), ...crop("p", A.p),
    "--laque-l": `url(${URL_BASE}/laque-l.webp)`, "--laque-p": `url(${URL_BASE}/laque-${has("laque-p.webp") ? "p" : "l"}.webp)`,
  } as CSSProperties;

  // The first screen (LCP): the rouge plates of the right camera, AVIF, before the stylesheet discovers them.
  for (const n of ["rouge-fond", "rouge-sujet"]) {
    if (has(`${n}-l.avif`)) preload(`${URL_BASE}/${n}-l.avif`, { as: "image", type: "image/avif", fetchPriority: "high", media: `not all and ${PORTRAIT}` });
    if (has(`${n}-p.avif`)) preload(`${URL_BASE}/${n}-p.avif`, { as: "image", type: "image/avif", fetchPriority: "high", media: PORTRAIT });
  }
  // the film's first intertitle (§9.16), small, with the hero's copy: « Acte I · Le seuil » (the acts that follow are
  // named on the letterbox's credit line, components/trace/passages)
  // The first screen says who the Maison is, what it does and how to reach it (texts of the Trello card « Accueil »,
  // 1 Dec. 2026: the signature, the first words of its opening paragraph, « Votre projet », « Écrire à la Maison »).
  const hero = <>
    {/* (shown only where the masthead's signature is not: a phone on its side, sequence.css) */}
    <p className="seuil-acte"><span className="seuil-in seuil-in--0">Maison Mestier · Maison de marketing &amp; événementiel 360</span></p>
    <p className="seuil-lead t-lead"><span className="seuil-in">On monte vos stands, on développe vos sites et vos applications, on ouvre vos lieux et on lance vos produits.</span></p>
    <div className="seuil-actions">
      <span className="seuil-in seuil-in--1"><Pill variant="on-dark" href="#projet" magnetic className="seuil-cta">Votre projet</Pill></span>
      <nav className="seuil-offres" aria-label="Nos quatre ateliers">{offres.map(({ slug, label }) => <TextLink key={slug} href={atelierPath(slug)} className="seuil-link">{label}</TextLink>)}</nav>
    </div>
    <p className="seuil-contact t-caption"><span className="seuil-in seuil-in--2">
      <a className="seuil-contact__link" href={"mailto:" + studioEmail}>Écrire à la Maison</a>
      <span className="seuil-contact__mail">{studioEmail}</span>
    </span></p>
  </>;
  // « Un projet, trois gestes. » (§9.8): each gesture opens with a line of the thread (§9.9).
  const gestures: { n: string; thread: string; title: string; text: string; link?: ReactNode }[] = [
    { n: "01", thread: "Tout commence par une conversation.", title: "Écouter.",
      text: "Votre ambition, vos contraintes, ce qui vous rend singulier. Chaque projet commence par une conversation, puis une direction claire." },
    { n: "02", thread: "Puis vient le premier trait.", title: "Donner forme.",
      text: "Un signe, un lieu, une expérience. On dessine votre identité, puis on la décline du carton d’invitation au stand et à l’écran." },
    { n: "03", thread: "Le jour J, tout est en place.", title: "Faire vivre.",
      text: "Du premier dessin au dernier détail sur place, une interlocutrice coordonne la réalisation. Vous la gardez du début à la fin." },
  ];
  const gesture = (g: (typeof gestures)[number], heading: "h3" | "p" = "h3") => <>
    <p className="t-caption seuil-thread">{g.thread}</p>
    {heading === "h3" ? <h3 className="t-title">{g.title}</h3> : <p className="t-title" role="heading" aria-level={3}>{g.title}</p>}
    <p className="t-body seuil-step-p">{g.text}</p>
    {g.link && <p className="seuil-step-go">{g.link}</p>}
  </>;
  const titleText = "Un projet, trois gestes.";
  const lead = "Du premier croquis au jour J, une seule maison dessine et suit votre projet.";
  // the hour of the room behind the header, in flow, for the light watcher (the film forces it on the exact frame)
  const hourAt = (p: number) => ({ "--at": p } as CSSProperties);
  const stillSrc = (name: string, fb: string) => {
    const hasL = hasReleve(`releve-${name}-l.webp`), hasP = hasReleve(`releve-${name}-p.webp`);
    return hasL ? {
      l: `${RELEVE_URL}/releve-${name}-l.webp`, p: hasP ? `${RELEVE_URL}/releve-${name}-p.webp` : undefined,
      avif: { l: hasReleve(`releve-${name}-l.avif`) ? `${RELEVE_URL}/releve-${name}-l.avif` : "", p: hasReleve(`releve-${name}-p.avif`) ? `${RELEVE_URL}/releve-${name}-p.avif` : undefined },
    } : { l: `${URL_BASE}/${fb}` };
  };

  return <section id="seuil" className="seuil" data-section="seuil" data-hour="laque" aria-labelledby="seuil-titre"
    data-film-data={data} suppressHydrationWarning style={vars}>
    <BootScript code={fragment}/>
    <div className="seuil-track">
      <span className="seuil-anchor" id="ecouter" style={{ "--at": ANCHORS_RELEVE.ecouter } as CSSProperties} aria-hidden="true"/>
      <span className="seuil-anchor" id="maison" style={{ "--at": ANCHORS_RELEVE.maison } as CSSProperties} aria-hidden="true"/>
      <span className="seuil-anchor" id="montage" style={{ "--at": ANCHORS_RELEVE.montage } as CSSProperties} aria-hidden="true"/>
      <span className="seuil-hour" data-hour="nuit" style={hourAt(sv(72))} aria-hidden="true"/>
      <span className="seuil-hour" data-hour="jour" style={hourAt(sv(384))} aria-hidden="true"/>
      <div className="seuil-stage" data-chrome-ground="" data-ground="laque" suppressHydrationWarning>
        <div className="seuil-window" suppressHydrationWarning>
          {/* the graphite night of the survey (the études' night): one warm light from the upper left */}
          <div className="seuil-night" aria-hidden="true"/>
          <div className="seuil-zoom" id="seuil-zoom" suppressHydrationWarning>
            {/* P−3 · the room: the red studio dims to the night; the day rises from the floor with the house fold */}
            <div className="seuil-plane seuil-plane--fond" suppressHydrationWarning><div className="seuil-drift" suppressHydrationWarning><div className="seuil-frame seuil-frame--fond">
              <Plate name="rouge-fond" first className="seuil-plate seuil-plate--rouge"/>
              {ok.jour && <Plate name="jour-fond" className="seuil-plate seuil-plate--jour"/>}
            </div></div></div>
            {/* the fold's warm edge, in the stage's own px over the room: one static gradient the film only moves */}
            <i className="seuil-fold-glow" aria-hidden="true"/>
            {/* P−2 · the masthead, behind the stand: the portique crown covers 12–20 % of its letters */}
            <div className="seuil-plane seuil-plane--mast" suppressHydrationWarning><div className="seuil-drift" suppressHydrationWarning><div className="seuil-frame">
              {/* the logo's signature above the title (Trello « Accueil »: « la petite ligne du haut », not a title),
                  with the house's name: who the Maison is, on the first screen, clear of the stand */}
              <p className="seuil-signature t-hero"><span>Maison Mestier · Maison de marketing &amp; événementiel 360</span></p>
              <h1 className="seuil-h1 t-hero" id="seuil-titre"><span className="ln"><span>L’art du</span></span> <span className="ln"><span>bien fait.</span></span></h1>
            </div></div></div>
            {/* P−1 · the stand: photographed, scanned (the world draws its points over this plane), drawn, built, turning */}
            <div className="seuil-plane seuil-plane--sujet" suppressHydrationWarning><div className="seuil-drift" suppressHydrationWarning><div className="seuil-frame seuil-frame--sujet">
              <div className="seuil-lights">
                <Plate name="rouge-sujet" first className="seuil-plate seuil-plate--rouge"
                  alt="Le stand de la Maison Mestier dans un studio rouge : un ruban de laque forme une arche au-dessus d’un socle de pierre claire, devant un comptoir ivoire cannelé et un mur d’image au monogramme."/>
                <canvas className="seuil-matiere" aria-hidden="true"/>
                {/* the plate film's drawing (no world): ivory on the night, ink where the day has risen */}
                {ok.trait && <Plate name="trait" className="seuil-plate seuil-plate--trait-nuit"/>}
                {ok.trait && <Plate name="trait" className="seuil-plate seuil-plate--trait"/>}
                {ok.bati && <Plate name="bati-sujet" className="seuil-plate seuil-plate--bati"/>}
                {/* « Le jour J, tout est en place »: once built, the stand's lights come on (a warm light, the film's
                    own; inside the lights' box, so it follows the stand where phones move it) */}
                <i className="seuil-allume" aria-hidden="true"/>
              </div>
              {/* the lacquer catches the light while the hero holds (§9.9) */}
              {has("laque-l.webp") && <div className="seuil-sheen" aria-hidden="true"><i/></div>}
              {(turn.l || turn.p) && <canvas className="seuil-turn" aria-hidden="true"/>}
              <div className="seuil-annots seuil-annots--l on-dark" aria-hidden="true" style={{ "--plate-w": A.l.frame[0], "--plate-h": A.l.frame[1] } as CSSProperties}>
                {A.l.cotes.map(c => <Annotation key={c.label + c.from} kind="cote" from={c.from} to={c.to} label={c.label} scrub className="seuil-cote"
                  side={c.part === "portique" ? "left" : "below"}/>)}
              </div>
              <div className="seuil-annots seuil-annots--p on-dark" aria-hidden="true" style={{ "--plate-w": A.p.frame[0], "--plate-h": A.p.frame[1] } as CSSProperties}>
                {A.p.cotes.map(c => <Annotation key={c.label + c.from} kind="cote" from={c.from} to={c.to} label={c.label} scrub className="seuil-cote"
                  side={c.part === "portique" ? "left" : "below"}/>)}
              </div>
            </div></div></div>
            {/* P+2.5 · l’air: the champagne handrail passes close to the lens (desktop) */}
            {ok.avant && <div className="seuil-plane seuil-plane--avant" aria-hidden="true" suppressHydrationWarning><div className="seuil-drift" suppressHydrationWarning>
              <picture>
                {has("avant-l.avif") && <source type="image/avif" data-srcset={`${URL_BASE}/avant-l.avif`}/>}
                <img data-src={`${URL_BASE}/avant-l.webp`} alt="" width={3200} height={700} decoding="async" draggable={false}/>
              </picture>
            </div></div>}
          </div>
          {/* « Le monde »: the world's canvas is moved here (never inside a scaled plane: it projects itself) */}
          <div className="seuil-scan" aria-hidden="true"/>
          {/* the world's cotes, measured on the model and projected on screen (written by the film each frame) */}
          <div className="seuil-annots seuil-annots--monde on-dark" aria-hidden="true">
            <Annotation kind="cote" from={[0, 0]} to={[100, 0]} label="6,60 m" scrub className="seuil-cote" side="below"/>
            <Annotation kind="cote" from={[0, 100]} to={[0, 0]} label="3,14 m" scrub className="seuil-cote" side="left"/>
          </div>
          {ok.dock && <picture className="seuil-dock" aria-hidden="true">
            {has("dock-m.webp") && <source media="(max-width: 767px)" data-srcset={`${URL_BASE}/dock-m.webp`}/>}
            <img data-src={`${URL_BASE}/dock-l.webp`} alt="" width={1600} height={1066} decoding="async"/>
          </picture>}
        </div>

        {/* « Replier » (§9.11, §9.17: never an empty screen): when « Faire vivre » has left, the stand's measured plan
            draws itself in its place; as the photographed stand folds away into the first card of the ateliers, the
            plan rides up with the page, just above the ateliers' title, and leaves as that title arrives */}
        <div className="seuil-plan"><PlanDuStand/></div>

        {/* P0 · reading copy: never inside a clipped or scaled layer; one block at a time */}
        <div className="seuil-copy">
          <div className="seuil-floor" aria-hidden="true"/>
          <div className="seuil-hero">{hero}</div>
          {/* phones: the first intertitle takes the hero copy's place as it leaves (the film writes its moment) */}
          <p className="seuil-acte seuil-acte--m" aria-hidden="true">Maison de marketing &amp; événementiel 360</p>
          <p className="seuil-cue t-caption" aria-hidden="true"><span className="seuil-in seuil-in--3">Défiler pour entrer<Icon name="defiler" size={16}/></span></p>
          <div className="seuil-title">
            <h2 className="seuil-lit t-statement">{titleText}</h2>
            <p className="seuil-small t-lead">{lead}</p>
          </div>
          <div className="seuil-column">
            <div className="seuil-gestes">
              <ol aria-label="Les trois gestes">
                {gestures.map((g, i) => <li key={g.n} className="t-index" data-g={i}><span className="sr-only">Geste </span><span className="seuil-n"><span>{g.n}</span></span><span className="sr-only"> : {g.title}</span></li>)}
              </ol>
            </div>
            <div className="seuil-steps">
              {gestures.map((g, i) => <div key={g.n} className="seuil-step" data-step={i + 1}>{gesture(g)}</div>)}
            </div>
          </div>
        </div>
        <p className="seuil-shortcut"><TextLink kind="go" href="#ateliers">Aller aux ateliers</TextLink></p>
      </div>
    </div>

    {/* « La Maison » (first scroll): who the Maison is, « Mestier », the four ateliers. In flow right after the first
        screen; on the animated home the reel lays it over the stage (Presentation.tsx, presentation.css). */}
    <Presentation/>

    {/* The designed stills, in flow (reduced motion, no script): the hero above, then the method in three stills,
        one per gesture: points (the survey), traits (the drawing and its cotes), matière (the built stand) */}
    <div className="seuil-stills" data-nosnippet="">
      <div className="seuil-stills-night on-dark" data-hour="nuit" data-chrome-ground="" data-ground="nuit">
        <div className="seuil-stills-in">
          <div className="seuil-stills-lit">
            <p className="t-statement" role="heading" aria-level={2}>{titleText}</p>
            <p className="t-lead">{lead}</p>
          </div>
          <div className="seuil-stills-row">
            <div className="seuil-stills-copy"><span className="t-index seuil-stills-n">01</span>{gesture(gestures[0], "p")}</div>
            <Still src={stillSrc("points", "trait-l.webp")} alt="Le relevé du lieu en nuage de points : le sol du hall, ses allées et l’emplacement du stand ; le volume du futur stand y paraît en filigrane."/>
          </div>
          <div className="seuil-stills-row">
            <div className="seuil-stills-copy"><span className="t-index seuil-stills-n">02</span>{gesture(gestures[1], "p")}</div>
            <Still src={stillSrc("traits", "trait-l.webp")} alt="Le stand dessiné au trait, avec ses cotes mesurées : 6,60 m de socle et 3,14 m de portique."/>
          </div>
        </div>
      </div>
      <div className="seuil-stills-day on-light" data-hour="jour" data-chrome-ground="" data-ground="jour">
        <div className="seuil-stills-in">
          <div className="seuil-stills-row">
            <div className="seuil-stills-copy"><span className="t-index seuil-stills-n">03</span>{gesture(gestures[2], "p")}</div>
            <Still src={stillSrc("matiere", "bati-sujet-l.webp")} alt="Le stand construit et éclairé à la lumière du jour, prêt pour l’ouverture des portes."/>
          </div>
        </div>
      </div>
    </div>
    <SequenceMotion/>
  </section>;
}
