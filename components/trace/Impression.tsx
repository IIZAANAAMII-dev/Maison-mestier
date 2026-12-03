import { readFileSync } from "node:fs";
import { join } from "node:path";
import BootScript from "../global/BootScript";
import { LOGO_M_PATH, LOGO_M_VIEWBOX } from "../graphics/paths";
import "./impression.css";

// The mark lives over the hero’s own lacquer plate. Its inline director runs
// before hydration and never waits for an image, a font or the 3D scene.
const start = readFileSync(join(process.cwd(), "components/trace/impression-start.js"), "utf8");

export default function Impression() {
  return <>
    <div id="trait-intro" className="trait-intro" role="region" aria-label="Introduction Maison Mestier"
      data-chrome-skip="" hidden suppressHydrationWarning>
      <svg className="trait-marque" viewBox={LOGO_M_VIEWBOX} aria-hidden="true" focusable="false"
        suppressHydrationWarning>
        <path d={LOGO_M_PATH} fill="currentColor"/>
      </svg>
      <button type="button" className="trait-skip">Passer l’introduction</button>
    </div>
    <BootScript code={start}/>
  </>;
}
