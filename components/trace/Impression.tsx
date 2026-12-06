import { readFileSync } from "node:fs";
import { join } from "node:path";
import BootScript from "../global/BootScript";
import { CARD, INTRO_GEOM, RELAIS, SCENE } from "./seuil/generique";
import "./impression.css";

// « La signature »: the original lockup written in ink on a sheet of vergé, which lifts onto the red studio.
// The dialog is server-rendered closed. impression-start.js, inline and synchronous, opens it (non-modal: nothing
// traps focus) before the first paint when the intro plays, builds the pen, starts every movement as a Web Animation
// (no GSAP: it must not wait for hydration) and hands over through html[data-intro] = playing → aperture → done and
// the events mm:intro-aperture / mm:intro-done. The stage, the card and the relay are opaque markup
// (dangerouslySetInnerHTML): React never hydrates inside them, so the script may write them freely. Only attributes
// of the dialog itself change otherwise (it suppresses hydration warnings); the skip button is styled through them.
// The relay (the signature in ivory, under the sheet) sits beside the dialog: the sheet's edge uncovers it.
// Inlined twice by the App Router (markup + flight data), so it ships without comments or indentation.
const start = readFileSync(join(process.cwd(), "components/trace/impression-start.js"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/\s+\/\/ .*$/gm, "")
  .replace(/^\s+/gm, "")
  .replace(/\n{2,}/g, "\n")
  .replace("__GEOM__", INTRO_GEOM);

export default function Impression() {
  return <>
    <dialog id="trait-intro" className="trait-intro" aria-labelledby="trait-intro-titre" data-chrome-skip="" data-cursor-tone="clair" suppressHydrationWarning>
      <p id="trait-intro-titre" className="sr-only">Introduction</p>
      {/* polite: the house name is announced once the signature is written (by the script) */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }}/>
      <div className="trait-stage" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCENE }}/>
      <div className="trait-card" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: CARD }}/>
      <button type="button" className="trait-skip">Passer l’introduction</button>
    </dialog>
    <div className="trait-relais" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: RELAIS }}/>
    <BootScript code={start}/>
  </>;
}
