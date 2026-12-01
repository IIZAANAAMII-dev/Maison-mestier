import { readFileSync } from "node:fs";
import { join } from "node:path";
import BootScript from "../global/BootScript";
import { CARD, GEOM, SCENE } from "./seuil/generique";
import "./impression.css";

// « Le générique » (owner: the loader team · direction §9.21 B « Decision », replaces §4.1 / §5.5 « Loading »).
// Minimal (1 Dec): in the cinema bars, on the graphite night, the logo's brush M gathers as a survey of points of
// light, a red pen writes it at the pace of the real loading (the fonts, the first hero plates) while the rule and
// « aison / estier » of the logo appear beside it; the line swells into a lacquer M that becomes a true window onto
// the live red room (the hero under it, not a picture of it) and opens like a door. No other words.
//
// The dialog is server-rendered closed. impression-start.js, inline and synchronous, opens it (non-modal: nothing
// traps focus) before the first paint when the intro plays, owns the clock (no GSAP: it must not wait for
// hydration) and hands over through html[data-intro] = playing → aperture → done and the events
// mm:intro-aperture / mm:intro-done. The stage and the card are opaque markup (dangerouslySetInnerHTML): React
// never hydrates inside them, so the script may write their attributes freely. Only attributes of the dialog itself
// change otherwise (it suppresses hydration warnings); the skip button is styled through the dialog's variables.
// Inlined twice by the App Router (markup + flight data), so it ships without comments or indentation.
const start = readFileSync(join(process.cwd(), "components/trace/impression-start.js"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/\s+\/\/ .*$/gm, "")
  .replace(/^\s+/gm, "")
  .replace(/\n{2,}/g, "\n")
  .replace("__GEOM__", GEOM);

export default function Impression() {
  return <>
    <dialog id="trait-intro" className="trait-intro" aria-labelledby="trait-intro-titre" data-chrome-skip="" suppressHydrationWarning>
      <p id="trait-intro-titre" className="sr-only">Introduction</p>
      {/* polite: the house name is announced once the title card is on screen (written by the script) */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }}/>
      <div className="trait-stage" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCENE }}/>
      <div className="trait-card" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: CARD }}/>
      <button type="button" className="trait-skip">Passer l’introduction</button>
    </dialog>
    <BootScript code={start}/>
  </>;
}
