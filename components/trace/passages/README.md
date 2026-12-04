# Les passages : le film de l’accueil

Owner: the cinematographer pass (direction §9.15, §9.16 « Cinematic transitions », §9.17, §9.18).
The home plays as one film in six acts. This folder holds what belongs to no single section: the acts, the
letterbox. Every scene keeps its own code; it only tells this folder where it is.

## Files

| File | What it is |
| --- | --- |
| `empreinte.ts` | « L'empreinte devient écran »: the print → pixels flight (WebGL) of L'empreinte into the boutique screen. |
| `dernier-trait.ts` | « Le dernier trait »: the brush M writes the red room into being (an SVG clipPath on the room). |
| `actes.ts` | The six acts (numeral and title). Pure data: server components read it too. |
| `cinema.ts` | The letterbox's state. `cinema(id, { on, act, progress, link })` asks for the bars (amount 0 → 1, scrubbed by the scroll at a sequence's two boundaries); `cinema(id, null)` withdraws. Several sequences may ask at once: the strongest wins. Sends `mm:cinema { id, on, act, progress, link, level }`. `headerGround(id, ground)` is the arbiter of the header's ground on the home: while the bars are in, the header reads the night. |
| `CinemaBars.tsx`, `cinema.css` | The two bars, mounted once from `app/page.tsx`. The bottom bar is the credit line: the act on the left, its hairline progress and (during the stand film) the link « Aller aux ateliers » on the right. The bars are `aria-hidden`; that link is a pointer's duplicate (no focus): the real link keeps its place in the stand film and shows itself above the bar when the keyboard reaches it (`html[data-cine]`). It also wires the home's four sequences from the page's own geometry. |

## The acts and where they are announced

| Act | Where |
| --- | --- |
| Acte I · Le seuil | with the hero's copy (desktop: above the lead; phones: in the copy's place as it leaves) |
| II · Un projet, trois gestes | credit line of the letterbox, from the dissolve's end to the turning stand |
| III · Les ateliers | credit line, from the moment the stand starts to fold away until the ring has formed (the bars do not move between II and III: the credit and its hairline are exchanged in a blink) |
| IV · Ce que nous promettons | written on the lacquer while it rises over the ring (`Essentiels.tsx`) |
| V · Les études | credit line, then the title card above the slit (« L'horizon ») |
| VI · Votre projet | credit line, while the brush M writes the red room |

Small Newsreader italic for the numeral (and for the two in-scene intertitles); Inter for the credit's title.
The acts are never a blocking screen, and each one also exists as a real heading in the content.

## The letterbox

- About 2.2 : 1 on desktop (each bar 9 to 11 % of the height), 5 % on phones held upright, none on a phone on
  its side. Deep ink `#0B0B0C`, matte, a 1 px ivory hairline (6 %) on the inner edge.
- In and out are scrubbed by the scroll (never a pop), eased `mm-in-out`; a jump is caught up in about .8 s.
- One take from the dissolve to the ring (finishing pass, 30 Nov): the bars come in once (svh 64 → 100 of the stand
  film) and leave once (the ring's entry .78 → 1). The letterbox is the scripted film; it leaves when the ring is the
  visitor's to turn. It no longer leaves and returns around « Le stand tourne ».
- Above every section of the home, under the header capsules, the flights, the menu and the dialogs.
- No copy rests under a bar: the scenes keep their copy inside the image area.
- Reduced motion: the home has no pinned scene then, so a bar would always lie over copy scrolling under it; the
  letterbox stays out (QA, 30 Nov). A scene that still asks for it gets bars that appear without movement.

To letterbox another sequence: `cinema("my-id", { on, act: ACTES.x, progress })` on every frame of its two
boundaries, `cinema("my-id", null)` on teardown. For the page-to-page flash (§9.18), the régisseur can call the
same function for the duration of a flight once this folder moves to `components/global/` (Request).

## The fold

One family of curves for every ground that changes (§9.15): a wide pen-stroke arc whose left side leads (the
side the light comes from in the whole film).

- The stand film: the daylight's fold (an ellipse mask, `SequenceMotion.tsx` `foldAt`).
- « Nos essentiels »: the sage's rising top edge without the world (`Essentiels.tsx` `leveAt`). Its exit no longer
  folds: since §9.23 the last three passages each have their own device (the slit, the print flight, the pen).

## The shot list

The full list (passage, technique, scroll length, eases, reduced motion) is kept with the build's captures:
`v4/build/integ-cinema/shots.md`. In short:

1. Intro → hero: unchanged (the M's pen opens the door).
2. Hero → « Le relevé »: the scan front lifts the photograph into its points; lights down; the bars come in.
3. « Écouter » → « Donner forme » → « Faire vivre »: the camera never makes a round trip (client review, §9.21 A):
   the world's camera is the hero's, still, and the one move is the frame's slow pull-back and slide to the stand's
   place beside the copy (its apparent size only goes down, on into the first card of the ateliers). There is no dive
   into the stand: the survey condenses in place onto the edges and becomes the drawing; the wave lives in the points
   (no bar); the fold raises the day; the stand develops from its points.
4. « Replier » → the ring: the film's window folds into the first card, which bends onto the ring. Beside the
   leaving stand its measured plan (the house drawing `StandEnPlan`, ink) draws itself on the porcelain page the
   window uncovers, then leaves with the page as « Huit ateliers. » arrives: the frame always has a subject.
5. The ring → « Nos essentiels », « Le cadre » (candidate of 3 Dec. 2026, `Essentiels.tsx`, `monde/plan-cadrage.ts`,
   `monde/essentiels.ts`; not yet checked in a browser): the last photograph of the ring keeps its four corners and
   settles into one frame of the contact sheet. Its red hem is the frame's foot, the sides are drawn from that hem,
   the one heading composes around it. A line of light then develops the second and third prints in that same frame
   (plateaus of the reel's `plan` progress hold the three reading marks; nothing is locked).
6. « Nos essentiels » → the night, « Le relais »: the last pass of the line develops Le portique's own photograph
   in the frame (`.etudes-relais`, a child of `#etudes` that may sit above its section), which then holds on screen
   while the carnet leaves and the night sheet rises, and lands on the exact box of the study's card (`Gallery.tsx`
   markup, `gallery.css`). The former slit of the bars (« L'horizon ») is not part of this passage.
   « La lettrine » (4 Dec. 2026, `.etudes-lettrine` in `Gallery.tsx` / `gallery.css`; its passage has not been seen
   in a browser, only its resting state): the outlined initial « É » of the next chapter rises above the night
   sheet before the sheet itself, then sinks back and is gone when the sheet's top reaches the top of the screen.
   CSS only (`animation-timeline: view()`), absent without that support, with reduced motion or forced colours.
7. The night → « Du papier à l’écran », « L'empreinte devient écran »: the print flies into the screen, halftone →
   subpixels → picture, while a daylight comes up over the night.
8. « Du papier à l’écran » → the red room, « Le dernier trait »: the brush M writes the room into being and soaks
   the frame.
9. The red room → the colophon: the page lifts off it (correspondance).
