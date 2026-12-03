"use client";

import { useRef } from "react";
import { STAND_VUES } from "../dessins/geometrie-stand";
import { TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { ScrollTrigger, useMotion } from "../../lib/motion";
import "./essentiels.css";

const plan = STAND_VUES.plan;
const axo = STAND_VUES.axo;
const A = plan.anchors;
const notes = [
  {
    part: "Le seuil", title: "Dessiner l’arrivée",
    detail: "Depuis l’allée, que voit-on en premier ? On place l’entrée et on garde le passage libre jusqu’au comptoir. Le même travail guide l’accueil d’une boutique.",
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

type Matrix = [number, number, number, number, number, number];
const flat: Matrix = [1, 0, 0, 1, 24, 30];
const clamp = (n: number) => Math.min(1, Math.max(0, n));

// These three corners are projections of the same physical points of stand-v4.
// Recover their affine map, so every detail follows the floor as it turns flat.
function projectFloor(): Matrix {
  const corner = axo.anchors.plinthBackLeft;
  const right = axo.anchors.plinthBackRight;
  const front = axo.anchors.plinthFrontLeft;
  const width = A.plinthBackRight[0] - A.plinthBackLeft[0];
  const depth = A.plinthFrontLeft[1] - A.plinthBackLeft[1];
  const a = (right[0] - corner[0]) / width, b = (right[1] - corner[1]) / width;
  const c = (front[0] - corner[0]) / depth, d = (front[1] - corner[1]) / depth;
  return [a, b, c, d, corner[0] - a * A.plinthBackLeft[0] - c * A.plinthBackLeft[1],
    corner[1] - b * A.plinthBackLeft[0] - d * A.plinthBackLeft[1]];
}
const folded = projectFloor();

export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ gsap, mm, scope }) => {
    const source = scope.querySelector<SVGSVGElement>(".ne-source")!;
    const floor = source.querySelector<SVGGElement>(".ne-projection")!;
    const edge = source.querySelector<SVGGElement>(".ne-origin")!;
    const links = scope.querySelector<SVGSVGElement>(".ne-construction")!;
    const inlet = links.querySelector<SVGPathElement>(".ne-in")!;
    const outlet = links.querySelector<SVGPathElement>(".ne-out")!;
    const leaders = Array.from(links.querySelectorAll<SVGPathElement>(".ne-callout"));
    const marks = Array.from(floor.querySelectorAll<SVGCircleElement>(".ne-survey-point"));
    const rows = Array.from(scope.querySelectorAll<HTMLElement>(".ne-step"));
    const heads = rows.map(row => row.querySelector<HTMLElement>(".ne-key")!);
    const inverseFold = new DOMMatrix(folded).inverse();

    mm.add({ motion: "(prefers-reduced-motion: no-preference)", still: "(prefers-reduced-motion: reduce)" }, ctx => {
      const motion = Boolean(ctx.conditions?.motion);
      const pose = { unfold: 0, cut: 0, ink: 0 };
      const score = gsap.timeline({ paused: true });
      score.to(pose, { unfold: 1, duration: .72, ease: "sine.inOut" }, 0)
        .to(pose, { cut: 1, duration: .62, ease: "power1.inOut" }, .16)
        .to(pose, { ink: 1, duration: .65, ease: "power1.inOut" }, .35);

      function paint() {
        const bounds = scope.getBoundingClientRect();
        const height = document.documentElement.clientHeight;
        const phone = window.matchMedia("(max-width: 767px)").matches;
        const receiving = !phone && scope.previousElementSibling?.hasAttribute("data-gx-ready");
        const start = height * (phone ? .88 : receiving ? .24 : .68);
        const p = motion ? clamp((start - bounds.top) / (height * (phone ? .65 : .44))) : 1;
        score.progress(p);
        const labels = heads.map(el => el.getBoundingClientRect());
        const focusLine = height * .47;
        const turn = (i: number) => {
          const distance = Math.min(height * .18, (labels[i].top - labels[i - 1].top) * .5);
          const t = clamp(.5 + (focusLine - labels[i].top) / Math.max(1, distance));
          return t * t * (3 - 2 * t);
        };
        const second = turn(1), third = turn(2);
        const attention = [1 - second, second - third, third];
        const active = attention.indexOf(Math.max(...attention));
        let matrix = new DOMMatrix(folded.map((v, i) => v + (flat[i] - v) * pose.unfold));
        if (phone && pose.unfold < 1) {
          // The phone sheet hangs lengthways. Meet the gallery in its upright
          // camera first, then turn the footprint along the long axis of the sheet.
          const lift = 1 - pose.unfold;
          const camera = new DOMMatrix().translate(axo.w / 2, axo.h / 2)
            .rotate(90 * lift).scale(1 - .28 * lift).translate(-axo.w / 2, -axo.h / 2);
          matrix = camera.multiply(matrix);
        }
        if (motion && pose.unfold > 0) {
          // A short optical push follows the same point that writes the note's leader.
          // It changes neither the size of the sheet nor the position of any link.
          const x = notes.reduce((sum, note, i) => sum + note.point[0] * attention[i], 0);
          const y = notes.reduce((sum, note, i) => sum + note.point[1] * attention[i], 0);
          const focus = new DOMPoint(x, y).matrixTransform(matrix);
          const scale = 1 + pose.unfold * (.055 + .085 * attention[1] + .06 * attention[2]);
          const lens = new DOMMatrix().translate(focus.x, focus.y).scale(scale).translate(-focus.x, -focus.y);
          matrix = lens.multiply(matrix);
        }
        floor.setAttribute("transform", matrix.toString());
        edge.setAttribute("transform", matrix.multiply(inverseFold).toString());
        edge.style.opacity = String(1 - pose.unfold);
        scope.style.setProperty("--ne-cut", pose.cut.toFixed(3));
        scope.style.setProperty("--ne-ink", pose.ink.toFixed(3));
        scope.dataset.neUnfold = pose.unfold.toFixed(3);

        const screen = floor.getScreenCTM();
        if (!screen || !bounds.width) return;
        const toSheet = (point: readonly number[]) => {
          const v = new DOMPoint(point[0], point[1]).matrixTransform(screen);
          return { x: v.x - bounds.left, y: v.y - bounds.top };
        };
        scope.dataset.neStep = String(active + 1);
        const corner = toSheet(A.plinthFrontRight);
        const middle = bounds.width / 2;
        // The two projected edges of the rail meet this corner, then turn with the floor.
        const approach = Math.min(26, Math.max(8, corner.y * .18));
        const gutter = Math.min(middle, labels[0].left - bounds.left - 14);
        inlet.setAttribute("d", `M${middle} 0 V8 L${gutter} ${approach} L${corner.x} ${corner.y}`);
        inlet.style.opacity = String(.9 * clamp(1 + bounds.top / Math.max(height * .4, 1)));
        rows.forEach((row, i) => {
          const pt = toSheet(notes[i].point);
          const end = { x: labels[i].left - bounds.left - 7, y: labels[i].top - bounds.top + labels[i].height / 2 };
          const bend = Math.max(pt.x + 7, end.x - Math.min(72, bounds.width * .075));
          leaders[i].setAttribute("d", `M${pt.x} ${pt.y} L${bend} ${pt.y} L${end.x - 7} ${end.y} H${end.x}`);
          leaders[i].style.opacity = String(.10 + .84 * attention[i]);
          leaders[i].toggleAttribute("data-current", i === active);
          marks[i].toggleAttribute("data-current", i === active);
          row.toggleAttribute("data-current", i === active);
        });
        const exit = toSheet(A.plinthFrontLeft);
        const foot = bounds.height;
        outlet.setAttribute("d", `M${exit.x} ${exit.y} V${Math.max(exit.y, foot - 30)} L${middle} ${foot - 1} H${bounds.width}`);
      }

      const trigger = ScrollTrigger.create({
        trigger: scope, start: "top bottom", end: "bottom top",
        onUpdate: paint, onRefresh: paint,
      });
      const observer = new ResizeObserver(paint);
      observer.observe(scope);
      observer.observe(source);
      scope.setAttribute("data-ne-drawn", "");
      paint();
      return () => {
        observer.disconnect();
        trigger.kill();
        score.kill();
        scope.removeAttribute("data-ne-drawn");
        delete scope.dataset.neUnfold;
        delete scope.dataset.neStep;
      };
    });
  }, []);

  return <section ref={root} id="essentiels" className="ne on-dark" data-section="essentiels"
    data-hour="nuit" data-chrome-ground="" data-ground="nuit" aria-labelledby="ne-title">
    <svg className="ne-construction" aria-hidden="true" focusable="false">
      <path className="ne-in"/>
      {notes.map(note => <path key={note.part} className="ne-callout"/>)}
      <path className="ne-out"/>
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
  </section>;
}
