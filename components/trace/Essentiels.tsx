"use client";

import { useRef } from "react";
import { STAND_VUES } from "../dessins/geometrie-stand";
import { TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { ScrollTrigger, useMotion } from "../../lib/motion";
import { homePlanY, homeReelMedia, subscribeHomeReel, usesHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { foldedFloor, measurePlanPlate, planAttention, planPose, ramp } from "./monde/plan-cadrage";
import "./essentiels.css";

const plan = STAND_VUES.plan;
const axo = STAND_VUES.axo;
const A = plan.anchors;
const notes = [
  {
    part: "Le seuil", title: "Dessiner l’arrivée",
    detail: "Les pieds du portique marquent l’entrée. On garde le comptoir en vue et le passage libre depuis l’allée. En boutique, on dessine la même arrivée.",
    offers: [{ name: "Salons", slug: "stands-salons" }, { name: "Lieux", slug: "ephemere" }],
    point: A.portiqueFoot,
  },
  {
    part: "Le mur d’image", title: "Montrer le produit",
    detail: "On choisit ce qui se lit de loin sur le stand. Sur le site, on reprend ces repères et on prépare les vues de détail qui aident à choisir.",
    offers: [{ name: "Digital", slug: "digital" }],
    point: A.wallTopRight,
  },
  {
    part: "Le comptoir", title: "Préparer l’ouverture",
    detail: "Qui accueille, où se placent les invités, quand lance-t-on la présentation ? On inscrit les rôles et les horaires sur la feuille de régie.",
    offers: [{ name: "Lancements", slug: "evenement" }],
    point: A.counterRightFront,
  },
];

const flat = [1, 0, 0, 1, 24, 30];
const focusPosition = [.22, .52, .83];
export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ mm, scope }) => {
    const stage = scope.closest<HTMLElement>(".home-reel-stage");
    const source = scope.querySelector<SVGSVGElement>(".ne-source")!;
    const floor = source.querySelector<SVGGElement>(".ne-projection")!;
    const edge = source.querySelector<SVGGElement>(".ne-origin")!;
    const relief = source.querySelector<SVGGElement>(".ne-relief")!;
    const plot = scope.querySelector<HTMLElement>(".ne-map")!;
    const overlay = scope.querySelector<SVGSVGElement>(".ne-construction")!;
    const outlet = overlay.querySelector<SVGPathElement>(".ne-study-edge")!;
    const leaders = Array.from(overlay.querySelectorAll<SVGPathElement>(".ne-callout"));
    const pins = Array.from(overlay.querySelectorAll<SVGCircleElement>(".ne-cue"));
    const marks = Array.from(floor.querySelectorAll<SVGCircleElement>(".ne-survey-point"));
    const rows = Array.from(scope.querySelectorAll<HTMLElement>(".ne-step"));
    const labels = rows.map(row => row.querySelector<HTMLElement>(".ne-key")!);
    const target = document.querySelector<HTMLElement>(".etude-card--portique .media");
    const inverseFold = foldedFloor().inverse();
    mm.add({ shared: homeReelMedia, still: "(prefers-reduced-motion: reduce)", short: "(max-height: 500px)" }, () => {
      const shared = usesHomeReel(scope);
      let current = 0;
      let last: HomeReelFrame | null = null;
      scope.toggleAttribute("data-ne-reel", shared);

      function paint(frame: HomeReelFrame | null) {
        last = frame;
        if (frame && (frame.exit === 0 || frame.phase === "after")) return;
        const bounds = (shared && stage ? stage : scope).getBoundingClientRect();
        const width = bounds.width, height = document.documentElement.clientHeight;
        const labelBoxes = labels.map(el => el.getBoundingClientRect());
        const inFlow = !shared || !frame;
        let progress = 0;
        if (inFlow) {
          labelBoxes.forEach((r, i) => { if (r.top < height * .47) progress = focusPosition[i]; });
        } else progress = frame.plan;
        const exit = inFlow ? 1 : frame.exit;
        const study = inFlow ? 0 : frame.studyEntry;
        const attention = planAttention(progress);
        current = attention.indexOf(Math.max(...attention));
        scope.dataset.neStep = String(current + 1);
        rows.forEach((row, i) => row.toggleAttribute("data-current", i === current));
        scope.style.setProperty("--ne-copy-alpha", String(inFlow ? 1 : ramp(.045, .19, exit)));
        scope.style.setProperty("--ne-settle", String(ramp(.28, .98, exit)));
        const ctm = source.getScreenCTM();
        if (!ctm || !width || Math.abs(ctm.a * ctm.d - ctm.b * ctm.c) < 1e-9) return;
        const svgScreen = new DOMMatrix([ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f]);
        let sheet = svgScreen.translate(24,30);
        let yPerMetre = 0, raise = 1, unfold = 1;
        if (!inFlow) {
          const pose = planPose(frame, width, bounds.height, measurePlanPlate(plot, bounds));
          sheet = new DOMMatrix().translate(bounds.left, bounds.top).multiply(pose.floor);
          yPerMetre = pose.yPerMetre; raise = pose.raise; unfold = pose.open;
        }
        const local = svgScreen.inverse().multiply(sheet);
        floor.setAttribute("transform", local.toString());
        const outline = local.multiply(inverseFold);
        edge.setAttribute("transform", outline.toString());
        relief.setAttribute("transform", outline.toString());
        scope.dataset.neUnfold = unfold.toFixed(3);
        scope.style.setProperty("--ne-cut", String(inFlow ? 1 : .35 + .65 * unfold));
        scope.style.setProperty("--ne-ink", String(inFlow ? 1 : unfold));
        scope.style.setProperty("--ne-relief", String(inFlow ? 0 : raise * (1 - ramp(.12, .67, unfold))));
        scope.style.setProperty("--ne-plate-alpha", String(inFlow ? 1 : ramp(.12, .38, exit)));
        const toSheet = (point: readonly number[], elevation = 0) => {
          const p = new DOMPoint(point[0], point[1]).matrixTransform(sheet);
          return { x: p.x - bounds.left, y: p.y - bounds.top + elevation * yPerMetre * raise };
        };
        rows.forEach((row, i) => {
          const heightFactor = scope.hasAttribute("data-plan-world") ? 1 : 1 - unfold;
          const pt = toSheet(notes[i].point, inFlow ? 0 : [0, 2.62, 1.05][i] * heightFactor);
          const end = { x: labelBoxes[i].left - bounds.left - 7, y: labelBoxes[i].top - bounds.top + labelBoxes[i].height / 2 };
          const bend = end.x < pt.x ? Math.max(9, end.x - 16) : Math.max(pt.x + 5, end.x - Math.min(60, width * .07));
          leaders[i].setAttribute("d", `M${pt.x} ${pt.y} L${bend} ${pt.y} L${end.x - 6} ${end.y} H${end.x}`);
          leaders[i].style.opacity = String(inFlow ? .12 + .72 * attention[i] : current === i ? .86 * ramp(.06, .20, exit) : 0);
          leaders[i].toggleAttribute("data-current", i === current);
          pins[i].setAttribute("cx", String(pt.x)); pins[i].setAttribute("cy", String(pt.y));
          pins[i].style.opacity = leaders[i].style.opacity;
          marks[i].toggleAttribute("data-current", i === current);
        });
        const left = toSheet(A.plinthFrontLeft), right = toSheet(A.plinthFrontRight);
        const photo = target?.getBoundingClientRect();
        const t = photo ? ramp(0, .92, study) : 0;
        const mix = (from: number, to: number) => from + (to - from) * t;
        outlet.setAttribute("d", `M${mix(left.x, (photo?.left ?? 0) - bounds.left)} ${mix(left.y, (photo?.top ?? 0) - bounds.top)} L${mix(right.x, (photo?.right ?? width) - bounds.left)} ${mix(right.y, (photo?.top ?? 0) - bounds.top)}`);
        outlet.style.opacity = String(inFlow ? .28 : ramp(.59, .88, progress) * (1 - ramp(.85, 1, study)));
      }
      const focus = (event: FocusEvent) => {
        if (!shared || !last) return;
        const anchor = (event.target as Element).closest<HTMLElement>("a");
        if (!anchor) return;
        const index = anchor.classList.contains("ne-methode") ? 2 : rows.indexOf(anchor.closest(".ne-step")!);
        if (index < 0 || index === current) return;
        const y = homePlanY(focusPosition[index]);
        if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
      };
      scope.addEventListener("focusin", focus);
      const release = shared ? subscribeHomeReel(paint) : undefined;
      const trigger = shared ? undefined : ScrollTrigger.create({ trigger: scope, start: "top bottom", end: "bottom top", onRefresh: () => paint(null), onUpdate: () => paint(null) });
      const resize = new ResizeObserver(() => paint(last));
      resize.observe(plot);
      if (!shared) paint(null);
      return () => {
        resize.disconnect();
        release?.();
        trigger?.kill();
        scope.removeEventListener("focusin", focus);
        scope.removeAttribute("data-ne-reel");
        delete scope.dataset.neStep; delete scope.dataset.neUnfold;
      };
    });
  }, []);

  return <section ref={root} id="essentiels" className="ne on-dark" data-section="essentiels"
    data-hour="nuit" data-chrome-ground="" data-ground="nuit" aria-labelledby="ne-title">
    <div className="reel-room">
    <svg className="ne-construction" aria-hidden="true" focusable="false">
      {notes.map(note => <path key={note.part} className="ne-callout"/>)}
      {notes.map(note => <circle key={note.part} className="ne-cue" r="2.7"/>)}
      <path className="ne-out ne-study-edge"/>
    </svg>
    <div className="ne-spread">
      <figure className="ne-plate">
        <div className="ne-map">
          <svg className="ne-source" viewBox="0 0 703 489" role="img" aria-label="Le stand de la Maison en coupe. Le portique, le mur d’image et le comptoir d’accueil sont repérés sur le même socle.">
            <defs>
              <pattern id="ne-metre" x="64" y="44" patternUnits="userSpaceOnUse" width={plan.scale} height={plan.scale}>
                <path d="M80 0H0V80" fill="none" stroke="currentColor" strokeWidth=".65" strokeOpacity=".28"/>
                <circle r="2.2" fill="currentColor" opacity=".5"/>
              </pattern>
              <pattern id="ne-hatch" patternUnits="userSpaceOnUse" width="9" height="9">
                <path d="M0 9L9 0" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1"/>
              </pattern>
            </defs>
            <g className="ne-origin"><path d={axo.paths.socle}/></g>
            <g className="ne-relief">
              <path d={axo.paths.mur}/><path d={axo.paths.comptoir}/><path className="ne-band-edge" d={axo.paths.portique}/>
            </g>
            <g className="ne-projection" transform={`matrix(${flat.join(" ")})`}>
              <path className="ne-slab" d={plan.paths.socle}/>
              <g className="ne-cut">
                <path fill="url(#ne-metre)" d={plan.paths.socle}/>
                <path className="ne-fill" d={plan.paths.lavis}/>
                <path className="ne-cutline" d={plan.paths.coupe}/>
                <path className="ne-counter" d={plan.paths.comptoir}/>
              </g>
              <g className="ne-ink">
                <path className="ne-canopy" d={plan.paths.surplomb}/>
                <path className="ne-ribbon" d={plan.paths.portique} pathLength="1"/>
                <path className="ne-measure" d="M64 374v26m528-26v26M61 392h534M70 386l-12 12m540-12-12 12"/>
              </g>
              {notes.map(({ part, point }) => <circle key={part} className="ne-survey-point" cx={point[0]} cy={point[1]} r="7"/>)}
            </g>
          </svg>
        </div>
        <figcaption><strong>Stand de la Maison</strong><span>6,60 × 4,00 m</span></figcaption>
      </figure>
      <div className="ne-notes">
        <header><p className="ne-legend">Plan d’implantation</p><h2 className="t-statement" id="ne-title">Du premier trait <em>au jour J.</em></h2></header>
        <ol>
          {notes.map(({ part, title, detail, offers }) => <li key={part} className="ne-step">
            <p className="ne-key">{part}</p>
            <h3>{title}</h3>
            <p className="ne-detail">{detail}</p>
            <div className="ne-offers">{offers.map(({ name, slug }) =>
              <TextLink key={slug} kind="go" href={atelierPath(slug)}>{name}</TextLink>)}</div>
          </li>)}
        </ol>
        <TextLink className="ne-methode" kind="go" href={path("/comment-nous-travaillons/")}>Notre méthode de travail</TextLink>
      </div>
    </div>
    </div>
  </section>;
}
