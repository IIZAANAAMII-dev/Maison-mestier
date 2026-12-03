"use client";

import { useRef } from "react";
import { TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { atelierPlate } from "../../lib/pavillon";
import { useMotion } from "../../lib/motion";
import { homePlanY, homeReelMedia, subscribeHomeReel, usesHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { measurePlanPlate, planSheets, ramp, sheetPoint } from "./monde/plan-cadrage";
import "./essentiels.css";

const notes = [
  { photo: "visibilite", title: "Dessiner l’arrivée",
    // (the first print is the research notebook handed over by the rotonde: the text starts where the picture does)
    detail: "Comment vous trouve-t-on, puis que voit-on en premier depuis l’allée ou la rue ? On trace le chemin jusqu’au comptoir et on garde le passage libre.",
    offers: [{ name: "Salons", slug: "stands-salons" }, { name: "Lieux", slug: "ephemere" }] },
  { photo: "digital", title: "Montrer le produit",
    detail: "Sur le stand, on choisit le détail qui se lit de loin. Sur le site, on le montre de près, avec les vues et les informations utiles pour choisir.",
    offers: [{ name: "Digital", slug: "digital" }] },
  { photo: "evenement", title: "Préparer l’ouverture",
    detail: "Qui accueille les invités ? Qui lance la présentation ? La feuille de régie donne à chacun son horaire, son emplacement et son rôle.",
    offers: [{ name: "Lancements", slug: "evenement" }] },
];
const positions = [.22, .52, .83];
type Sheet = ReturnType<typeof planSheets>[number];

// The flat renderer uses the same projected surface and photograph as the GPU.
// Crop centre/cover to 3:2 once, then sample that texture over a small mesh. The
// canvas moves as one element; its ink/greyscale and hit testing remain in CSS.
function paperRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  let previous = "", painted: HTMLImageElement | null = null;
  let texture: Uint32Array | null = null;
  const columns = 12, rows = 10;
  const cw = canvas.width, ch = canvas.height, tw = 600, th = 400;
  const frame = ctx?.createImageData(cw, ch);
  const pixels = frame && new Uint32Array(frame.data.buffer);
  return (sheet: Sheet, img: HTMLImageElement) => {
    if (!ctx || !frame || !pixels || !img.complete || !img.naturalWidth || !sheet.w || !sheet.h) return false;
    const width = sheet.w * 1.8, height = sheet.h * 2;
    const left = sheet.x - .4 * sheet.w, top = sheet.y - .5 * sheet.h;
    canvas.style.transform = `translate3d(${left}px,${top}px,0) scale(${width/cw},${height/ch})`;
    canvas.style.filter = `grayscale(${sheet.shade})`;
    canvas.style.opacity = String(sheet.alpha);
    if (painted !== img || !texture) {
      const sampling = document.createElement("canvas");
      sampling.width = tw; sampling.height = th;
      const sample = sampling.getContext("2d", { willReadFrequently: true });
      if (!sample) return false;
      const iw = img.naturalWidth, ih = img.naturalHeight, sw = Math.min(iw, 1.5*ih), sh = sw/1.5;
      sample.drawImage(img, (iw-sw)/2, (ih-sh)/2, sw, sh, 0, 0, tw, th);
      texture = new Uint32Array(sample.getImageData(0,0,tw,th).data.buffer);
      painted = img; previous = "";
    }
    const key = [sheet.bow/sheet.w, sheet.h/sheet.w].map(n => n.toFixed(3)).join("/");
    if (key === previous) return true;
    previous = key; pixels.fill(0);
    function point(i: number, j: number) {
      const p = sheetPoint(sheet, i/columns, 1-j/rows);
      return { x:(p.x-left)*cw/width, y:(p.y-top)*ch/height };
    }
    type Corner = ReturnType<typeof point>;
    // Sample each pixel once from the continuous photographic surface. Native
    // canvas clip paths antialias each triangle separately, exposing dark seams.
    function triangle(a: Corner, b: Corner, c: Corner, u: number, v: number, sign: number) {
      const bx=b.x-a.x, by=b.y-a.y, cx=c.x-a.x, cy=c.y-a.y, area=bx*cy-by*cx;
      if (Math.abs(area)<.001) return;
      const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)));
      const x1=Math.min(cw,Math.ceil(Math.max(a.x,b.x,c.x)));
      const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)));
      const y1=Math.min(ch,Math.ceil(Math.max(a.y,b.y,c.y)));
      for (let y=y0; y<y1; y++) {
        const py=y+.5-a.y;
        let h=((x0+.5-a.x)*cy-py*cx)/area, k=(bx*py-by*(x0+.5-a.x))/area;
        for (let x=x0; x<x1; x++,h+=cy/area,k-=by/area) {
          if (h<-.00001 || k<-.00001 || h+k>1.00001) continue;
          const tx=Math.min(tw-1,Math.max(0,Math.floor((u+sign*h)*tw/columns)));
          const ty=Math.min(th-1,Math.max(0,Math.floor((v+sign*k)*th/rows)));
          pixels![y*cw+x]=texture![ty*tw+tx];
        }
      }
    }
    let upper = Array.from({ length: columns + 1 }, (_, i) => point(i, 0));
    for (let j=0; j<rows; j++) {
      const lower = Array.from({ length: columns + 1 }, (_, i) => point(i, j+1));
      for (let i=0; i<columns; i++) {
        triangle(upper[i], upper[i+1], lower[i], i, j, 1);
        triangle(lower[i+1], lower[i], upper[i+1], i+1, j+1, -1);
      }
      upper = lower;
    }
    ctx.putImageData(frame,0,0);
    ctx.beginPath();
    for (let i=0; i<=columns; i++) {
      const hem = point(i, rows);
      if (i === 0) ctx.moveTo(hem.x, hem.y - 1);
      else ctx.lineTo(hem.x, hem.y - 1);
    }
    ctx.strokeStyle = "#a23932"; ctx.lineWidth = 2; ctx.stroke();
    return true;
  };
}

export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ mm, scope }) => {
    const stage = scope.closest<HTMLElement>(".home-reel-stage");
    if (!stage) return;
    const gallery = stage.querySelector<HTMLElement>("#ateliers");
    const target = document.querySelector<HTMLElement>(".etude-card--portique .media");
    const entries = Array.from(scope.querySelectorAll<HTMLElement>(".ne-step"));
    const photos = Array.from(scope.querySelectorAll<HTMLImageElement>(".ne-flat-photo"));
    const canvases = Array.from(scope.querySelectorAll<HTMLCanvasElement>(".ne-sheet"));
    const register = scope.querySelector<SVGPathElement>(".ne-print-register")!;
    const trace = scope.querySelector<SVGPathElement>(".ne-return-trace")!;
    const outlet = scope.querySelector<SVGPathElement>(".ne-study-edge")!;
    const match = scope.querySelector<HTMLElement>(".ne-portique-match")!;
    mm.add(homeReelMedia, () => {
      if (!usesHomeReel(scope)) return;
      const draw = canvases.map(paperRenderer);
      let last: HomeReelFrame | null = null;
      let current = -1;
      function paint(frame: HomeReelFrame) {
        last = frame;
        if (frame.exit <= 0 || frame.phase === "after") {
          scope.removeAttribute("data-ne-flat");
          scope.removeAttribute("data-ne-match");
          return;
        }
        const bounds = stage!.getBoundingClientRect();
        const lastCard = gallery?.dataset.gx === "folio"
          ? gallery.querySelector<HTMLElement>('.gx-folio-media[href$="/visibilite/"]') : null;
        const source = lastCard ? measurePlanPlate(lastCard, bounds) : undefined;
        const sheets = planSheets(frame.plan, bounds.width, bounds.height, frame.exit, source);
        const index = sheets.reduce((best, sheet, i) => sheet.weight > sheets[best].weight ? i : best, 0);
        if (index !== current) {
          current = index;
          scope.dataset.neStep = String(index+1);
          entries.forEach((el,i) => el.toggleAttribute("data-current", i === index));
        }
        const { exit, studyEntry } = frame;
        const leaving = ramp(.07, .64, studyEntry);
        // Clear the caption before the Portique print crosses its reading area.
        const reading = ramp(.68, .86, exit) * (1 - ramp(.045, .36, studyEntry));
        scope.style.setProperty("--ne-ground-in", String(ramp(.14,.43,exit)));
        scope.style.setProperty("--ne-letter-lift", String(ramp(.23,.89,exit)));
        scope.style.setProperty("--ne-letter-pass", String(ramp(.22,.32,exit) * (1-ramp(.72,.86,exit)) * (1-leaving)));
        scope.style.setProperty("--ne-letter-rest", String(ramp(.74,.86,exit) * (1-leaving)));
        scope.style.setProperty("--ne-read", String(reading));
        scope.style.setProperty("--ne-leave", String(1-leaving));
        scope.style.setProperty("--ne-progress", String(index+1));
        scope.toggleAttribute("data-ne-reading", reading > .75);
        const fallback = !scope.hasAttribute("data-plan-world");
        if (fallback) {
          let ready = false;
          const fade = 1 - ramp(.03,.78,studyEntry);
          sheets.forEach((sheet,i) => {
            const subject = i === 0 ? lastCard?.querySelector<HTMLImageElement>("img") : null;
            const surface = { ...sheet, alpha: sheet.alpha * fade };
            const img = photos[i], bitmap = subject?.naturalWidth ? subject : img;
            // Keep most of the strip on inexpensive native image layers.
            const drawn = surface.bow > 1 && surface.alpha > .015 && draw[i](surface, bitmap);
            const layer = String(1 + Math.round(3 * sheet.weight));
            canvases[i].style.zIndex = layer;
            img.style.zIndex = layer;
            canvases[i].toggleAttribute("data-painted", drawn);
            img.toggleAttribute("data-visible", !drawn && !!img.naturalWidth);
            if (!drawn) {
              img.style.width = surface.w+"px"; img.style.height = surface.h+"px";
              img.style.transform = `translate3d(${surface.x}px,${surface.y}px,0)`;
              img.style.opacity = String(surface.alpha);
              img.style.filter = `grayscale(${surface.shade}) brightness(${1-.38*surface.shade})`;
            }
            if (i === 0) ready = drawn || !!img.naturalWidth;
          });
          scope.toggleAttribute("data-ne-flat", ready);
        } else scope.removeAttribute("data-ne-flat");

        // A short, illuminated registration marks the same print that
        // survives the turn, rather than a separate diagram/screen.
        const first = sheets[0];
        const scan = ramp(.015,.18,exit);
        // Paper registration follows the most visible print, including its
        // real projected corners, instead of drawing a second still frame.
        const active = sheets[index];
        const ticks = [[0,0],[1,0],[1,1],[0,1]].map(([u,v]) => {
          const p = sheetPoint(active,u,v);
          const x = p.x + (u ? 7 : -7), y = p.y + (v ? -7 : 7);
          return `M${x+(u ? 10 : -10)} ${y}H${x}v${v ? -10 : 10}`;
        }).join(" ");
        register.setAttribute("d", ticks);
        register.style.opacity = String(ramp(.49,.85,exit) * active.weight * (1-ramp(.03,.46,studyEntry)));
        trace.setAttribute("d", `M${first.x} ${first.y+first.h}V${first.y}H${first.x+first.w}V${first.y+first.h}Z M${first.x} ${first.y+first.h*(1-scan)}H${first.x+first.w}`);
        trace.style.opacity = String(ramp(.025,.15,exit) * (1-ramp(.25,.57,exit)));

        // The last print gives its top edge to the actual first study.
        const back = sheets[2];
        const photo = target?.getBoundingClientRect();
        const activeMatch = !!photo && photo.width > 4 && frame.plan > .86 && studyEntry > .045 && studyEntry < .96;
        scope.toggleAttribute("data-ne-match", activeMatch);
        if (photo && activeMatch) {
          const t = ramp(.045,.86,studyEntry);
          const x = back.x + (photo.left-bounds.left-back.x)*t;
          const y = back.y + (photo.top-bounds.top-back.y)*t;
          const w = back.w + (photo.width-back.w)*t;
          const h = back.h + (photo.height-back.h)*t;
          match.style.transform = `translate3d(${x}px,${y}px,0)`;
          match.style.width = `${w}px`; match.style.height = `${h}px`;
          match.style.opacity = String(ramp(.06,.27,studyEntry)*(1-ramp(.69,.96,studyEntry)));
          outlet.setAttribute("d", `M${x} ${y}H${x+w}`);
          outlet.style.opacity = String(ramp(.045,.27,studyEntry)*(1-ramp(.70,.96,studyEntry)));
        } else {
          outlet.style.opacity = "0";
        }
      }
      const repaint = () => { if (last) paint(last); };
      function focus(event: FocusEvent) {
        const a = (event.target as HTMLElement).closest("a");
        if (!a) return;
        const i = entries.indexOf(a.closest(".ne-step")!);
        if (i < 0 || (i === current && last && last.exit >= .81 && last.studyEntry < .6)) return;
        const y = homePlanY(positions[i]);
        if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
      }
      scope.dataset.neReel = "";
      const stop = subscribeHomeReel(paint);
      const size = new ResizeObserver(repaint); size.observe(stage);
      const mode = new MutationObserver(repaint); mode.observe(scope, {attributes: true, attributeFilter: ["data-plan-world"]});
      photos.forEach(img => img.addEventListener("load", repaint));
      scope.addEventListener("focusin", focus);
      return () => {
        stop(); size.disconnect(); mode.disconnect();
        photos.forEach(img => img.removeEventListener("load", repaint));
        scope.removeEventListener("focusin", focus);
        delete scope.dataset.neReel; delete scope.dataset.neStep; delete scope.dataset.neFlat; delete scope.dataset.neMatch; delete scope.dataset.neReading;
        entries.forEach(el => el.removeAttribute("data-current"));
      };
    });
  }, []);
  return <section ref={root} id="essentiels" className="ne on-dark" data-section="essentiels"
    data-hour="nuit" data-chrome-ground="" data-ground="nuit" aria-labelledby="ne-title">
    <div className="reel-room">
      <div className="ne-stage-art" aria-hidden="true">
        <div className="ne-map"><svg className="ne-source" viewBox="0 0 703 489" focusable="false"/></div>
        {notes.map(note => <img className="ne-flat-photo" key={note.photo} alt="" width="600" height="400"
          src={path(atelierPlate[note.photo].window.webp)} decoding="async" fetchPriority="low"/>)}
        {notes.map(note => <canvas className="ne-sheet" key={note.photo} width="550" height="398"/>)}
        <picture className="ne-portique-match">
          <source media="(max-width: 767px)" srcSet={path("/images/v4/portique-p.webp")} />
          <img src={path("/images/v4/portique.webp")} width="2560" height="1920" alt="" loading="lazy" decoding="async" />
        </picture>
        <svg className="ne-construction" focusable="false">
          <path className="ne-print-register"/><path className="ne-return-trace"/><path className="ne-study-edge"/>
        </svg>
      </div>
      <div className="ne-spread">
        <header className="ne-letter">
          <p className="ne-kicker t-caption">Maison Mestier · Le carnet</p>
          <h2 id="ne-title" className="t-statement">Nos essentiels<span>.</span></h2>
        </header>
        <div className="ne-type-pass" aria-hidden="true">Nos essentiels<span>.</span></div>
        <div className="ne-index t-caption" aria-hidden="true"><span className="ne-index__count" /><i /></div>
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
