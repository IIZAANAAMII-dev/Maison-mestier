import type { Metadata } from "next";
import { notFoundTitle } from "../lib/seo";
import { path } from "../lib/maison";
import { Pill, TextLink } from "../components/global/ui";
import { PerduPoints } from "../components/pavillon/Footer";

/* ════════════════════════════════════════════════════════════════════
   404 « Rien n’est monté à cette adresse. » (direction §4.18, §9.3 P1). Owner: correspondance.
   The day studio of the home (P−2) and the stand only as its hidden-line drawing (P−1), in the hero camera:
   the same object, not yet built. Over the drawing, the stand as points that cannot settle into form (§9.14:
   points = Écouter): a wave passes in the points themselves (§9.17: never a scan line), the survey gathers almost
   into the stand, then loosens; on the way home it settles onto the lines (PerduPoints, Footer.tsx). The pointer
   drifts the two planes a few pixels (fond 2 px, drawing 3 px); nothing scrolls inside. The page lifts off the
   colophon like every other page.
   Space (§9.19): the words keep the gaps of the one scale, and the drawing a quiet zone of 48 px or more from
   them (32 on phones), see correspondance.css « 404 ».
   The static file is the same for every address, so the colophon’s script (Footer.tsx) fills what needs the
   browser: the address asked for, one suggestion when a route matches well, and « le stand se monte en
   partant » (the jour stand built over the drawing from the floor up as the visitor leaves).
   Phones: the portrait drawing in the top half, then the words and one action in the thumb zone.
   Styles: components/pavillon/correspondance.css (« 404 »), global through the colophon.
   ════════════════════════════════════════════════════════════════════ */

export const metadata: Metadata = { title: notFoundTitle, robots: { index: false, follow: true } };

const PHONE = "(max-width: 767px)";

function Plate({ name, alt, width, height, pWidth, pHeight, eager }: {
  name: string; alt: string; width: number; height: number; pWidth: number; pHeight: number; eager?: boolean;
}) {
  const src = (orient: "l" | "p", ext: "avif" | "webp") => path(`/seuil/vues/${name}-${orient}.${ext}`);
  return <picture>
    <source media={PHONE} type="image/avif" srcSet={src("p", "avif")} width={pWidth} height={pHeight}/>
    <source media={PHONE} type="image/webp" srcSet={src("p", "webp")} width={pWidth} height={pHeight}/>
    <source type="image/avif" srcSet={src("l", "avif")}/>
    <img src={src("l", "webp")} alt={alt} width={width} height={height} decoding="async"
      loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} draggable={false}/>
  </picture>;
}

export default function NotFound() {
  return <main id="contenu" tabIndex={-1} className="perdu" data-section="perdu" data-hour="jour"
    data-depth-scene="pointer" data-depth-anchor="top">
    <div className="perdu-stage" aria-hidden="true">
      <div className="perdu-fond-frame" data-depth-frame="">
        <div className="perdu-fond" data-depth="-2">
          <Plate name="plan-jour-fond" alt="" width={3168} height={1980} pWidth={1264} pHeight={2734} eager/>
        </div>
      </div>
      <div className="perdu-trait" data-depth="-1">
        <div className="perdu-trait__in" data-reveal="image">
          <Plate name="plan-trait" alt="" width={3600} height={2250} pWidth={1460} pHeight={3160} eager/>
          {/* the stand as points that cannot settle into form (§9.14), surveyed on the plate above */}
          <PerduPoints/>
          {/* the jour stand, same camera: built over the drawing as the visitor leaves (filled on intent) */}
          <div className="perdu-bati"/>
        </div>
      </div>
    </div>
    <div className="wrap grid perdu-grid">
      <div className="perdu-copy">
        <h1 className="t-statement perdu-title" data-reveal="lines">Rien n’est monté à{" "}cette adresse.</h1>
        <p className="t-lead perdu-lead" data-reveal="rise">La page demandée n’existe pas ou a changé d’adresse. Les ateliers, eux, sont ouverts.</p>
        <p className="t-caption perdu-asked" hidden>Adresse demandée{" "}: <span className="perdu-asked__path"/></p>
        <p className="perdu-suggest" hidden>
          <TextLink kind="go" href={path("/")}>Vous cherchiez peut-être</TextLink>
        </p>
        <div className="perdu-actions" data-reveal="rise">
          <Pill variant="ink" href={path("/")} className="perdu-home perdu-leave">Revenir à l’accueil</Pill>
          <Pill variant="tint" href={path("/ateliers/")} className="perdu-ateliers perdu-leave">Voir les ateliers</Pill>
          <TextLink kind="go" href={path("/ateliers/")} className="perdu-ateliers-m perdu-leave">Voir les ateliers</TextLink>
        </div>
      </div>
    </div>
  </main>;
}
