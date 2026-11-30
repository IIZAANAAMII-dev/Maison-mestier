# Les dessins de la Maison

Direction §9.11, « No empty screen: drawings that come alive ». Twenty-seven fine architectural line drawings in one hand, as typed React components. Each one draws itself when it enters the viewport, or follows a `progress` you tie to the scroll. Owners place them (`v4/dessins/placement.md`).

They are information, not ornament: plans, elevations, measured dimension lines, the steps of each atelier, and the études surveyed on their photographs. Every value comes from the 3D model (`components/trace/hero/stand-v4.ts`) or from `public/seuil/v4/annotations-*.json`. Every part name comes from that json, from the atelier texts (`lib/ateliers.json`, `lib/pavillon.ts`), from the études (`lib/maison.ts`) or from the legal pages' own titles. Where no measured value exists, a part is named without a number. There are no crop marks, seals, stamps, fleurons, swallowtails or envelopes (§3.3).

## Use

```tsx
import { AtelierStands, StandEnElevation, DESSINS_ATELIERS, Quadrillage } from "../dessins";

<AtelierStands />                                    // draws once when it enters (1.2 to 2.4 s, mm-out)
<StandEnElevation progress={p} tone="red-accent" />  // scrubbed: p from your ScrollTrigger, 0 → 1
<div style={{ position: "relative" }}><Quadrillage /> …content… </div>  // faint grid behind an empty area

// scrubbed without React re-renders (placement §0.3): the pilot is filled once the drawing is armed
const pilote = useRef<Pilote | null>(null);
<HuitAteliersUnInterlocuteur progress={0} pilote={pilote} />
ScrollTrigger.create({ …, onUpdate: s => pilote.current?.progression(s.progress) });
<CahierCgv animate={false} pilote={pilote} />           // arrival: pilote.current?.rejouer() on mm:curtain-lift
<Dessin plan={planTrait({ d, w, h })} decorative />    // an owner's own one-stroke line, in the house ink
```

## Props (every drawing)

| Prop | Default | What it does |
|---|---|---|
| `size` | 100 % of the container | Width, as px (number) or any CSS length. The height follows the drawing. |
| `tone` | `"ink"` | `ink`: the drawing ink (#1A1714 at 70 to 85 %) on porcelain or paper, with no red. `red-accent`: the same, plus the one accent line in Maison red. Mind the rule of one red thing per viewport. `ivory`: on lacquer and graphite, with the accent in full ivory. |
| `progress` | none | 0 → 1 scrubs the drawing. When it is set, `animate` is ignored. |
| `animate` | `true` | `true`: draws once on entering the viewport. A drawing already in view at mount stays finished, so nothing is erased after hydration. `"toujours"`: draws even then (use it inside an element that is hidden until it reveals). `false`: finished and still. |
| `labels` | `true` | Shows the labels, dimension values and leaders. They hide by themselves when the drawing is shown at less than half its nominal width. |
| `hover` | `false` | The dimension lines and the accent redraw once (0.9 s) on hover or keyboard focus of the closest `a`, `button` or `[data-dessin-survol]`. Fine pointers only. |
| `depth` | none | Sets `data-depth` for the depth engine (light parallax). It must sit inside a `data-depth-scene`. |
| `decorative` | `false` | `aria-hidden` when a text beside it says the same. Otherwise the drawing is `role="img"` with a French `aria-label`. |
| `label` | per drawing | Overrides the French accessible name. |
| `duration` | 1.2 to 2.4 s | The total drawing time (by default, from the number of strokes). |
| `pilote` | none | A `MutableRefObject<Pilote \| null>`, filled once the drawing is armed (every mode) and emptied on unmount: `progression(p)`, `rejouer()`. Scrub or replay through it, never through `progress` in React state on every frame. |
| `className`, `style` | | Set `--d-fond` to the ground behind the drawing: it is the label halo. The default is porcelain for ink and night for ivory. On lacquer, use `var(--maison)`. |

- **Reduced motion:** the finished drawing, always.
- **Without JavaScript:** the finished drawing.
- **Lines:** non-scaling hairlines (1.25 px for profiles and the accent, 1 px for details, dimensions and guides) at any size.
- **Labels:** Inter at 12 px on screen whatever the drawing's size, with tabular figures. They hide under half the nominal width (or under `PlanDessin.petit` × the width: `HuitAteliersUnInterlocuteur` hides its names under 480 px). At every size, a label that would cross the viewBox slides back inside, and a label that would then touch another one stays out (`placerLegendes` in `anime.ts`, on every resize and once the font is in).
- **Accent:** its stroke colour fades in .45 s (`--ease-ui`), so an owner can hand the page's one red from a drawing to a pill by switching `tone` from `red-accent` to `ink` without redrawing.
- **Forced colours:** strokes and labels in `CanvasText`, no wash, no halo.
- **Fills:** only very light washes.
- **Motion:** `anime.ts` is framework-free (`animerDessin(svg, { mode, progression, survol, duree, toujours })`). It registers DrawSVGPlugin on the `lib/motion` GSAP instance and uses the eases `mm-out` and `mm-ui`.

## The drawings and where §9.11 places them

| Component | What it shows (values) | Where (owner) |
|---|---|---|
| `StandEnElevation` | The stand from the front, with hidden lines removed. Socle 6,60 m; portique 3,14 m; portique laqué, mur d’image, comptoir d’accueil. The portique is the accent. | Home film « Donner forme »: the dimensions draw onto the line drawing, scrubbed (seuil). Stands de salon page (intérieurs). |
| `StandEnPlan` | A horizontal section at 0,90 m above the stand floor. The cut parts have a light wash; the portique overhead is dashed. 6,60 m × 4,00 m. | Stands de salon page, step 02 (intérieurs). « Votre projet » (correspondance). |
| `StandEnAxonometrie` | Axonometry, azimuth 34° and elevation 27°: 6,60 m, 3,14 m. | La Maison (pages). The 404, the stand still to build (correspondance). Night gallery, in ivory (études). |
| `ComptoirCannelures` | The counter in elevation, 1,60 m × 1,05 m, with every reed, the niche and its relief M. A plan detail of the reeds: half-rounds of 14 mm radius at a 32 mm pitch. The lacquer top is the accent. | Stands de salon page (intérieurs). « Nos essentiels », the last detail (ateliers). |
| `ConstructionDuM` | The M (`M_PATH`), its pen stroke (`M_TRAIT`, the accent, drawn first), the head and base lines, the four strokes' chords numbered 1 to 4 and the circle of its widest ink (`M_WIDE`). | The colophon's M signature (correspondance). Identité page (intérieurs). Menu window floors (chrome). |
| `AtelierStands` | A hall plan: plots, two aisles, the real stand plan at the corner (6,60 m × 4,00 m), and the visitor's path from the aisle to the reception counter (accent). | « Huit ateliers » window or row (ateliers). Atelier page (intérieurs). |
| `AtelierEvenement` | A dinner plan: the door, the reception desk, a long table of 16 places, two round tables of 6, the caterer, and one guest's path from the reception to a place (accent). | Same, for Événements. |
| `AtelierEphemere` | A pop-up shop in elevation: the sign band with the M (accent), the display window and its furniture, the door, the projecting sign. | Same, for Éphémère. |
| `AtelierIntendance` | The route of a stand (accent): Fabrication, Transport, Montage, Ouverture, and « Un chef de projet sur place » from the set-up onwards. | Same, for L’Intendance. |
| `AtelierIdentite` | The monogram on its construction grid on a business card (the pen stroke is the accent), and the letterhead. | Same, for Identité. Legal page headers (cahier). |
| `AtelierContenu` | A storyboard of three numbered frames: the stand in the hall that is still empty, the counter closer, the M in detail. The timeline is the accent. | Same, for Contenu (photo et film). |
| `AtelierDigital` | A site in a quiet browser frame (no traffic lights) and an app on a phone. The call to action is the accent. | Same, for Digital. « Du papier à l’écran » (ateliers). |
| `AtelierVisibilite` | Search results with the first one marked (accent), and a social grid of nine posts drawn from the house drawings. | Same, for Visibilité. |
| `GesteEcouter` | Two voices meet and leave as one line (accent). | « Un projet, trois gestes. », 01 (seuil). |
| `GesteDonnerForme` | A pencil line straightens and closes into the stand's plan (accent). | Gesture 02 (seuil). |
| `GesteFaireVivre` | The stand lit on the opening day: a projector, its rays and a light wash. The portique is the accent. | Gesture 03 (seuil). |
| `EssentielInterlocuteur` | One centre (accent) linked to the eight ateliers. | « Nos essentiels »: they draw as « Le fil » hairline passes (ateliers). |
| `EssentielDirection` | A card, a phone and a stand carrying the same mark on one line (accent). | « Nos essentiels » (ateliers). |
| `EssentielDetail` | The counter's corner, and the lacquer top's true 8 mm edge and 12 mm overhang enlarged in a detail circle (accent). | « Nos essentiels » (ateliers). |
| `Quadrillage` | A faint blueprint grid (5 % and 9 %) with the stand's plan and its axes. It fills its positioned parent and is decorative. | Held back (placement §0.2). |
| `EtudePortique` | Traced on `public/images/v4/portique.webp`: the folded paper roof (its profile is the accent, its near slope a light wash), the two brass rods, the walls and floor of paper, the travertine panel and console, the central counter with its samples, the stone plinth. No figures. Labels « Papier », « Laiton », « Pierre ». | Night gallery, ivory (E1). Study page, fact card (E4). `/recherches/` row (P6). |
| `EtudeEntracte` | Traced on `entracte.webp`: the curtain drawn aside (its edge is the accent, three folds), the paper walls, the curved brass portique with its two posts and four spots, the arch, the pedestal and vase, the embossed leaf, the light as two washes (the cone, the arch). No seat, no figures. Labels « Papier », « Tenture », « Lumière ». | Night gallery, ivory (E2). Study page (E4). `/recherches/` (P6). |
| `EtudeEmpreinte` | Traced on `empreinte.webp`: the deckled card and the sheet under it, the brass matrix and its thickness, the house M on both, laid by an affine fit of its five pen turns (`M_TOURS`) on the photograph; the imprint's pen stroke is the accent, two faint guides join tool and imprint. Labels « Papier », « Laiton ». | Study page (E4). `/recherches/` (P6). |
| `HuitAteliersUnInterlocuteur` | One centre (accent), « Un interlocuteur unique », and the eight ateliers around it, each with its small mark (its drawing in miniature) and its name from `atelierPlate[slug].name`, in the home order: « Les lieux » above, « L’image » and « Le numérique » below. The lines leave the centre up or down and arrive along the radius. Names hide under 480 px. | `/ateliers/` invitation (P1). La Maison « Quel est votre projet ? » (P3). |
| `CahierConfidentialite` | A quiet browser frame with the form, one line (accent) to a mail window, nothing between: « Le formulaire ne transmet rien à un serveur ». Labels « Votre navigateur », « Votre messagerie ». No envelope. | Confidentialité header (K1). |
| `CahierCgv` | Four points on one line (accent), titled with the page's own articles « Devis et commande », « Conception et validations », « Stands, événements et montage », « Délais », each with two faint unwritten lines. No legal content. | CGV header (K1). |
| `CahierCookies` | A browser frame with one drawer pulled out in front of it (accent), two small things inside. Label « Ce que garde votre navigateur » (the page's title). | Cookies header (K1). |

- **Maps:** `DESSINS_ATELIERS[slug]` gives the drawing of each atelier, keyed by the slugs in `lib/ateliers.json`. `DESSINS_GESTES` and `DESSINS_ESSENTIELS` give the three gestures and the three essentials in order. `DESSINS_ETUDES[slug]` gives the three études by the slugs of `ETUDE_ORDER` (`le-portique`, `lentracte`, `lempreinte`). `DESSINS_CAHIER[slug]` gives the legal pages' headers (`mentions-legales`: `ConstructionDuM`, `confidentialite`, `cgv`, `cookies`).
- **Home imports:** import a drawing by its file (`components/dessins/AtelierStands`), not through `index.ts`, which builds every plan at import.

## The études: the photograph over its sketch

The three études are traced on their photographs in the photographs' own frame (`RELEVE`: 480 × 360 units for 2560 × 1920 px, one unit = 5,33 px). Put the drawing and the photograph in the same 4:3 box (the drawing with `size="100%"`, absolutely over or under the `img`, `object-fit: cover` on a 4:3 box) and every line meets the edge it was traced from, so the photograph can wipe over its sketch (« the photo revealed over its sketch », §9.11) and the sketch continues it. In a box of another ratio the drawing letterboxes (`xMidYMid meet`) and the photograph crops, so they no longer meet: keep the box 4:3 where they overlap. The specimen's « Le relevé » section shows the three at .45 opacity on their sketches.
- **Raw plans:** every drawing is also exported as `PLAN_*`, its strokes and labels.

## Files

| File | Contents |
|---|---|
| `Dessin.tsx` | The renderer. |
| `anime.ts` | The motion. |
| `dessins.css` | Inks, weights and labels. |
| `outils.ts` | The draftsman's tools: lines, rounded rectangles, arcs, ellipses, curves, dashes, `mesure` (the dimension lines), `repere` (part names), `affine` and `ajuster` (lay a path by a least-squares affine fit on measured points), `planTrait` (an owner's one-stroke plan). |
| `releve.ts` | The études' frame (`RELEVE`) and the deckled paper edge (`barbes`). |
| `stand.ts` | The three views and the scaled stand used inside the small drawings. |
| `comptoir.ts` | The counter's face. |
| `monogramme.ts` | The M placed by its centre and height, and its five pen turns (`M_TOURS`). |
| `geometrie-stand.ts` | Generated. Do not edit it. |

To regenerate `geometrie-stand.ts` after the stand changes, run from the repository:

```sh
node art/lookdev/transpile.mjs /tmp/serve
node components/dessins/outils/geometrie.mjs /tmp/serve components/dessins/geometrie-stand.ts
```

The generator finds the hidden lines in software. It keeps creases above 25°, open boundaries and view-dependent silhouettes, tested against an orthographic depth buffer at 420 px per metre. Lines another line already covers are removed. The counter keeps one reed in four, as in the « trait » plate. The plan is cut at 0,90 m, with the cut solids filled into the depth buffer.

`public/dessins/*.svg` holds the finished drawings (ink with the red accent) as static files, for OG cards or print.

**Ink:** `--d-encre` in `dessins.css` reads the global `--encre` when foundations define it, else #1A1714.
