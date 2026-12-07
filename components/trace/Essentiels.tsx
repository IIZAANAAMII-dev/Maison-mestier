"use client";

import { useRef } from "react";
import { TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { atelierPlate } from "../../lib/pavillon";
import { useMotion } from "../../lib/motion";
import { homePlanY, homeReelMedia, subscribeHomeReel, usesHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { PLAN_PRINTS, PLAN_STOPS, PLAN_TURNS, clampPlan, latestPlanCard, planCursor, planCorner, planFrame, planSheets, printPresence, ramp, watchPlanCard, type PlanRect } from "./monde/plan-cadrage";
import { ACTES } from "./passages/actes";
import { bandFrame, mountRuban } from "./actes/ruban-laque";
import "./essentiels.css";

/* Each note's photograph is its print (PLAN_PRINTS: the same three as the world's sheets, galerie.ts). The first is the
   carousel's last card, Lancements, whose photograph flies and becomes it; then Digital, then Lieux. */
const notes = [
  { photo: PLAN_PRINTS[0], title: "Partir de l’intention",
    detail: "Que cherche la personne qui vous découvre ? On le note avant de dessiner le premier écran ou l’entrée du stand : ce qu’elle doit voir, puis le chemin qu’elle peut suivre.",
    offers: [{ name: "Salons", slug: "salons" }, { name: "Digital", slug: "digital" }] },
  { photo: PLAN_PRINTS[1], title: "Montrer le produit",
    detail: "Sur le stand, on choisit le détail qui se lit de loin. Sur le site, on le montre de près, avec les vues et les informations utiles pour choisir.",
    offers: [{ name: "Digital", slug: "digital" }] },
  { photo: PLAN_PRINTS[2], title: "Préparer l’ouverture",
    detail: "Qui accueille les invités ? Qui lance la présentation ? La feuille de régie donne à chacun son horaire, son emplacement et son rôle.",
    offers: [{ name: "Lancements", slug: "lancements" }] },
];

/*
 * « Ce que nous promettons » (acte IV, 6 Dec): the chapter speaks the ribbon's language.
 *   La laque monte  over the ring's last card (exit .03 → .58) a wide band of the portique's lacquer rises across the
 *                   screen, the act written on it; under it the vergé of the chapter is laid, its title and its notes
 *                   with it. The card the ring leaves is held above everything: it becomes the first print.
 *   Le signet       the band's end comes back as a bookmark ribbon on the page, under the index of the three notes; its
 *                   fishtail stops under the note being read and runs on to the next one (it lifts and twists as it
 *                   travels), a pure function of the scroll: reverse, jumps and back replay the same poses.
 *   (No relay since « Trois fenêtres », 6 Dec late: the chapter ends on its third note, and the night sheet of the
 *   études rises over it with its hem; no photograph flies from one room to the other.)
 * The prints are DOM prints on the paper, in the world as without it (?monde=0): the world draws the ring's exit under
 * the page and no longer the prints. Reduced motion / no reel: the same chapter in flow, on the same paper.
 */
const WIPE = [.03, .58] as const;
const ARRIVE = [.56, .88] as const;
const NB = 40, NS = 64;
/** How far past a turn of the prints (in plan progress: ≈ 8 px of scroll, phone or desktop) the note on screen changes. */
const TURN_HAIR = .003;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ mm, scope }) => {
    const stage = scope.closest<HTMLElement>(".home-reel-stage");
    if (!stage) return;
    const gallery = stage.querySelector<HTMLElement>("#ateliers");
    const entries = Array.from(scope.querySelectorAll<HTMLElement>(".ne-step"));
    const photos = Array.from(scope.querySelectorAll<HTMLImageElement>(".ne-flat-photo"));
    const art = scope.querySelector<HTMLElement>(".ne-stage-art")!;
    const verge = art.querySelector<HTMLElement>(".ne-verge")!;
    const spread = scope.querySelector<HTMLElement>(".ne-spread")!;
    const letter = scope.querySelector<HTMLElement>(".ne-letter")!;
    const notesEl = scope.querySelector<HTMLElement>(".ne-notes")!;
    const acte = scope.querySelector<HTMLElement>(".ne-acte")!;
    const index = scope.querySelector<HTMLElement>(".ne-index")!;
    const nums = Array.from(index.querySelectorAll<HTMLElement>("span"));
    mm.add(homeReelMedia, () => {
      if (!usesHomeReel(scope)) return;
      let last: HomeReelFrame | null = null;
      let current = -1;
      let width = stage.clientWidth, height = stage.clientHeight;
      // (Every per-frame value is written on the element that reads it, never on a section's root: an inherited
      // custom property changed there restyles the whole chapter, every frame.)
      // the ribbon: the rising band (over the stage art) and the signet (in the reading spread)
      const bandHost = art.querySelector<HTMLElement>(".ne-ruban")!;
      const signetHost = spread.querySelector<HTMLElement>(".ne-signet")!;
      const band = mountRuban(bandHost, NB, { edge: 1.2 });
      const signet = mountRuban(signetHost, NS, { edge: 1 });
      const B = bandFrame(NB), S = bandFrame(NS);
      // Every inline style the prints get goes through here: identical values are never written twice.
      const memo = new Map<HTMLElement, Map<string, string>>();
      const put = (el: HTMLElement, prop: string, value: string) => {
        let m = memo.get(el);
        if (!m) memo.set(el, m = new Map());
        if (m.get(prop) === value) return;
        m.set(prop, value);
        el.style.setProperty(prop, value);
      };
      // layout, measured on resize only: the prints' base box, the act card, the index and its ribbon line
      let baseW = 1, baseH = 1, acteW = 0, acteH = 0, acteX = 0, ribbonY = 0, phone = false, signetX = 0, signetHW = 9;
      let heads: number[] = [];
      const measure = () => {
        width = stage.clientWidth; height = stage.clientHeight; phone = width < 768;
        const rest = planFrame(width, height, 1, null);
        baseW = Math.max(1, rest.w); baseH = Math.max(1, rest.h);
        const radius = planCorner(baseW, baseH, phone).toFixed(1) + "px";
        photos.forEach(img => { put(img, "width", baseW.toFixed(1) + "px"); put(img, "height", baseH.toFixed(1) + "px"); put(img, "border-radius", radius); });
        acteW = acte.offsetWidth; acteH = acte.offsetHeight; acteX = letter.offsetLeft;
        const notesTop = notesEl.offsetTop;
        signetHW = phone ? 6.5 : 9.5;
        // the signet hangs in the page's margin, halfway between the paper's edge and the copy
        signetX = Math.max(phone ? 10 : 20, notesEl.offsetLeft * .42);
        const top = notesTop - (phone ? 58 : 72);
        index.style.top = top.toFixed(1) + "px";
        index.style.left = notesEl.offsetLeft.toFixed(1) + "px";
        const numH = nums[0]?.offsetHeight ?? 16;
        ribbonY = top + numH + (phone ? 9 : 12) + signetHW;
        heads = nums.map(n => notesEl.offsetLeft + n.offsetLeft + n.offsetWidth + 4);
      };
      // The plates' last card, measured while it is the carousel's subject (kept: it is where the first print leaves
      // from, with the card's own corners).
      let held: PlanRect | null = null, heldRadius = 0;
      function clear() {
        scope.removeAttribute("data-ne-tirages");
        held = null;
        band.hide(); signet.hide();
        acte.style.visibility = "hidden";
        put(verge, "clip-path", ""); put(spread, "clip-path", ""); put(notesEl, "opacity", ""); put(index, "opacity", "");
      }
      function paint(frame: HomeReelFrame) {
        last = frame;
        if (frame.exit <= 0 || frame.phase === "after" || !width || !height) { clear(); return; }
        const { exit, plan, studyEntry, stageTop } = frame;
        const world = scope.hasAttribute("data-plan-world");
        // the prints stay on the paper while the night sheet of the études rises over them (no relay: no fourth print)
        const print = printPresence(studyEntry, false);
        // Without the shared world, the flat rotonde hands over its own card (Folio marks it data-plan-source), taken
        // only while it is the subject: a neighbour is turned away in perspective and its box is not the photograph's.
        // With the world, the card is the one the world remembered on its last frame (latestPlanCard).
        const folio = !world && gallery?.dataset.gx === "folio";
        const lastCard = folio ? gallery!.querySelector<HTMLElement>(".gx-folio-slide[data-plan-source][data-subject] .gx-folio-media") : null;
        if (lastCard && (exit < .85 || !held)) {
          const r = lastCard.getBoundingClientRect();
          if (r.width > 4) {
            held = { x: r.left, y: r.top - stageTop, w: r.width, h: r.height };
            heldRadius = parseFloat(getComputedStyle(lastCard).borderTopLeftRadius) || 0;
          }
        }
        const source = folio && held ? held : undefined;
        const card = source ?? latestPlanCard();
        const rect = planFrame(width, height, exit, source);
        // The note on screen changes at the turn of the prints, once the plan is past it by a hair (a scroll that comes
        // to rest on the turn does not make it flicker), and in its own time (essentiels.css). (Jury, 6 Dec. 2026,
        // night: the scroll used to fade the titles, both nearly gone halfway, 120–140 px of a phone's scroll with no
        // title to read between two notes.)
        let at = current < 0 ? (plan < PLAN_TURNS[0] ? 0 : plan < PLAN_TURNS[1] ? 1 : 2) : current;
        while (at < 2 && plan >= PLAN_TURNS[at] + TURN_HAIR) at++;
        while (at > 0 && plan < PLAN_TURNS[at - 1] - TURN_HAIR) at--;
        if (at !== current) {
          current = at;
          scope.dataset.neStep = String(at + 1);
          entries.forEach((el, i) => { el.toggleAttribute("data-current", i === at); el.toggleAttribute("data-read", i < at); });
          nums.forEach((el, i) => { el.toggleAttribute("data-on", i === at); el.toggleAttribute("data-read", i < at); });
        }
        const cursor = planCursor(plan, false);
        const reading = ramp(.5, .78, exit);
        put(notesEl, "opacity", reading.toFixed(3));
        scope.toggleAttribute("data-ne-reading", reading > .75 && Math.abs(cursor - at) < .32);

        /* ── La laque monte: a wide band crosses the screen upward; the page is laid under it ─────────────── */
        const a = ramp(WIPE[0], WIPE[1], exit);
        const slope = phone ? -.105 : -.07;
        const hw = phone ? Math.max(28, height * .04) : Math.max(42, height * .066);
        const reach = hw * 2.6 + Math.abs(slope) * width * .5;
        const Y = height + reach - (height + 2 * reach) * a;
        const yAt = (x: number) => Y + (x - width / 2) * slope;
        const edge = (dy: number) => a >= 1 ? "none" : `polygon(0px ${(yAt(0) + dy).toFixed(1)}px, ${width}px ${(yAt(width) + dy).toFixed(1)}px, ${width}px ${height + 4}px, 0px ${height + 4}px)`;
        put(verge, "clip-path", edge(0));
        // (the copy comes out from under the band's lower edge, never drawn over the lacquer)
        put(spread, "clip-path", edge(hw * 1.1));
        if (a > 0 && a < 1) {
          for (let i = 0; i < NB; i++) {
            const u = i / (NB - 1), x = -.08 * width + 1.16 * width * u;
            B.x[i] = x;
            B.y[i] = yAt(x) + hw * .1 * Math.sin(Math.PI * 2 * (u * 1.2 + a * .7));
            B.hw[i] = hw * (1 - .05 * Math.sin(Math.PI * 2 * (u * .7 - a * .5)));
            B.tw[i] = .34 * Math.sin(Math.PI * 2 * (u * .85 - a * 1.3));
            B.z[i] = 14 + 6 * Math.sin(Math.PI * 2 * (u * .6 + a));
          }
          B.n = NB; B.tail = 0; B.sheen = .1 + .8 * a;
          band.draw(B);
          // the act, written on the lacquer (its left on the title's left), riding the band
          const cx = acteX + acteW / 2;
          put(acte, "transform", `translate3d(${acteX.toFixed(1)}px,${(yAt(cx) - acteH / 2).toFixed(1)}px,0) rotate(${Math.atan(slope).toFixed(4)}rad)`);
          put(acte, "visibility", "visible");
        } else { band.hide(); put(acte, "visibility", "hidden"); }
        // what lies under the band is revealed with it (the next prints included)
        const revealed = (x: number, y: number) => a >= 1 ? 1 : clampPlan((y - yAt(x) - hw * .6) / (hw * 1.2));

        /* ── The prints, on the paper ───────────────────────────────────────────────────────────────────────── */
        const settle = ramp(.21, .83, exit);
        const sheets = planSheets(plan, width, height, exit, source, false);
        const ready = !!photos[0].naturalWidth && (!world || !!card);
        sheets.forEach((sheet, i) => {
          const img = photos[i];
          let alpha = sheet.alpha * print;
          if (i > 0) alpha *= revealed(sheet.x + sheet.w / 2, sheet.y + sheet.h * .3);
          // the world draws the ring's card until .035 of the exit: the print is opaque on it by then
          else if (world) alpha *= ramp(0, .03, exit);
          const visible = ready && alpha > .002 && !!img.naturalWidth;
          img.toggleAttribute("data-visible", visible);
          if (!visible) return;
          put(img, "opacity", alpha.toFixed(3));
          put(img, "z-index", String(Math.round(12 * (1 - sheet.shade)) + (sheet.lift ? 14 : 0)));
          const sx = sheet.w / baseW, sy = sheet.h / baseH;
          const tx = sheet.x + sheet.w / 2 - baseW / 2, ty = sheet.y + sheet.h / 2 - baseH / 2;
          put(img, "transform", `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) perspective(${Math.round(baseW * 1.25)}px) rotateX(${sheet.tilt.toFixed(4)}rad) rotate(${(-(sheet.turn ?? 0)).toFixed(4)}rad) scale(${sx.toFixed(4)},${sy.toFixed(4)})`);
          // on the paper a print not being read is a faded proof, never a dark slab
          const s = Math.round(sheet.shade * 50) / 50;
          put(img, "filter", s > 0 ? `grayscale(${s}) contrast(${(1 - .32 * s).toFixed(3)}) brightness(${(1 + .09 * s).toFixed(3)})` : "none");
        });
        // the first print leaves the carousel with its card's own corners and takes the plan's as the chapter composes
        if (source && heldRadius) put(photos[0], "border-radius", (heldRadius + (planCorner(baseW, baseH, phone) - heldRadius) * settle).toFixed(1) + "px");
        scope.toggleAttribute("data-ne-tirages", ready);

        /* ── Le signet: the ribbon's end falls down the page's margin, turns at the index of the notes and runs
           under it to the note being read; it runs on to the next one as the reading moves (it lifts and turns as
           it travels, and lies flat again on its mark). Its path: down the margin, a quarter turn, along the index. */
        const arrive = ramp(ARRIVE[0], ARRIVE[1], exit);
        if (arrive > 0 && heads.length === 3) {
          const c = Math.min(2, cursor), k0 = Math.min(1, Math.floor(c)), f = c - k0;
          const goal = lerp(heads[k0], heads[k0 + 1], clampPlan(f));
          const r = phone ? 12 : 16, y0 = -24, sx = signetX;
          const Lv = Math.max(0, ribbonY - r - y0), La = Math.PI * r / 2;
          const sHead = arrive * (Lv + La + Math.max(0, goal - (sx + r)));
          const move = Math.max(Math.sin(Math.PI * clampPlan(f)) * (c < 2 ? 1 : 0), arrive < 1 ? Math.sin(Math.PI * arrive) : 0);
          for (let i = 0; i < NS; i++) {
            const s = sHead * i / (NS - 1), d = sHead - s;
            let x: number, y: number, fold: number;
            if (s <= Lv) { x = sx; y = y0 + s; fold = 0; }
            else if (s <= Lv + La) { const phi = Math.PI - (s - Lv) / r; x = sx + r + r * Math.cos(phi); y = ribbonY - r + r * Math.sin(phi); fold = (s - Lv) / La; }
            else { x = sx + r + (s - Lv - La); y = ribbonY; fold = 1; }
            const near = 1 - ramp(0, 34, d), lead = 1 - ramp(0, 130, d);
            S.x[i] = x;
            S.y[i] = y - 3 * move * lead * lead;
            S.hw[i] = signetHW;
            // the turn of the margin gives the band its volume (it rolls toward its edge and back); the head curls
            S.tw[i] = .95 * Math.sin(Math.PI * fold) + .42 * near + 1.1 * move * lead * lead;
            S.z[i] = 1.4 + 9 * move * lead;
          }
          S.n = NS; S.tail = signetHW * 1.2; S.sheen = clampPlan(.2 + .25 * c + .35 * arrive);
          signet.draw(S);
          put(index, "opacity", ramp(.35, 1, arrive).toFixed(3));
        } else { signet.hide(); put(index, "opacity", "0"); }
      }
      const repaint = () => { if (last) paint(last); };
      const resize = () => { measure(); repaint(); };
      function focus(event: FocusEvent) {
        const a = (event.target as HTMLElement).closest("a");
        if (!a) return;
        // (7 Dec, « des conflits de scroll ») a finger's tap focuses its link too: only the keyboard's focus brings the
        // step's pose; a tap goes on to the link itself, without the page jumping under the finger first
        let keyboard = true;
        try { keyboard = a.matches(":focus-visible"); } catch { /* an engine without :focus-visible keeps the jump */ }
        if (!keyboard) return;
        const i = entries.indexOf(a.closest<HTMLElement>(".ne-step")!);
        if (i < 0 || (i === current && last && last.exit >= .81 && last.studyEntry < .02)) return;
        const y = homePlanY(PLAN_STOPS[i]);
        if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
      }
      scope.dataset.neReel = "";
      measure();
      const stop = subscribeHomeReel(paint);
      const size = new ResizeObserver(resize); size.observe(stage);
      const mode = new MutationObserver(repaint); mode.observe(scope, { attributes: true, attributeFilter: ["data-plan-world"] });
      // (the world records the ring's card as it renders: the first print is painted as soon as it is known)
      const offCard = watchPlanCard(repaint);
      photos.forEach(img => img.addEventListener("load", repaint));
      scope.addEventListener("focusin", focus);
      document.fonts?.ready.then(() => { if (scope.dataset.neReel !== undefined) resize(); });
      return () => {
        stop(); size.disconnect(); mode.disconnect(); offCard(); clear();
        band.dispose(); signet.dispose();
        photos.forEach(img => { img.removeEventListener("load", repaint); img.removeAttribute("data-visible"); });
        scope.removeEventListener("focusin", focus);
        delete scope.dataset.neReel; delete scope.dataset.neStep; delete scope.dataset.neReading;
        memo.forEach((props, el) => props.forEach((_, prop) => el.style.removeProperty(prop)));
        entries.forEach(el => { el.removeAttribute("data-current"); el.removeAttribute("data-read"); });
        nums.forEach(el => { el.removeAttribute("data-on"); el.removeAttribute("data-read"); });
        index.style.removeProperty("top"); index.style.removeProperty("left");
        acte.style.removeProperty("visibility");
      };
    });
  }, []);
  return <section ref={root} id="essentiels" className="ne" data-section="essentiels"
    data-hour="jour" data-chrome-ground="" data-ground="jour" aria-labelledby="ne-title">
    <div className="reel-room">
      <div className="ne-stage-art" aria-hidden="true">
        <i className="ne-verge"/>
        <div className="ne-map"><svg className="ne-source" viewBox="0 0 703 489" focusable="false"/></div>
        {notes.map(note => <img className="ne-flat-photo" key={note.photo} alt="" width="600" height="400"
          src={path(atelierPlate[note.photo].window.webp)} decoding="async" fetchPriority="low"/>)}
        <div className="ne-ruban"/>
      </div>
      {/* The act, written on the lacquer that brings it in (passages/actes.ts); a decorative intertitle. */}
      <p className="ne-acte" aria-hidden="true"><i>{ACTES.essentiels.n}</i><b>·</b><span>{ACTES.essentiels.title}</span></p>
      <div className="ne-spread">
        <header className="ne-letter">
          <p className="ne-kicker t-caption">La méthode</p>
          <h2 id="ne-title" className="t-statement"><span className="ne-w ne-w--a">Nos</span>{" "}<span className="ne-w ne-w--b">essentiels<span className="ne-dot">.</span></span></h2>
        </header>
        <div className="ne-signet" aria-hidden="true"/>
        <p className="ne-index t-caption" aria-hidden="true">{notes.map((_, i) => <span key={i}>0{i + 1}</span>)}</p>
        <ol className="ne-notes" aria-labelledby="ne-title">
          {notes.map(({ photo, title, detail, offers }, i) => {
            const image = atelierPlate[photo].window;
            return <li key={photo} className="ne-step">
              <img className="ne-still" src={path(image.webp)} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async"/>
              <div className="ne-reading">
                <span className="ne-folio-no t-caption" aria-hidden="true">0{i+1} / 03</span>
                <h3>{title}</h3><p className="ne-detail">{detail}</p>
                <div className="ne-offers">{offers.map(({ name, slug }) =>
                  <TextLink key={slug} kind="go" href={atelierPath(slug)}>{name}</TextLink>)}
                  {i === 2 && <TextLink className="ne-methode" kind="go" href={path("/comment-nous-travaillons/")}>Notre méthode de travail</TextLink>}
                </div>
              </div>
            </li>;
          })}
        </ol>
      </div>
    </div>
  </section>;
}
