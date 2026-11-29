// One GSAP instance for the whole site. Import gsap / ScrollTrigger from here,
// never register plugins again in a component.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import { EASE_CURVES } from "./tokens";

let ready = false;
export function registerMotion() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  gsap.registerPlugin(ScrollTrigger, CustomEase);
  for (const [name, curve] of Object.entries(EASE_CURVES)) CustomEase.create(name, curve);
  gsap.config({ nullTargetWarn: false });
  gsap.defaults({ ease: "mm-out", duration: 0.9 });
  // Mobile URL-bar show/hide must not re-layout every pinned section.
  ScrollTrigger.config({ ignoreMobileResize: true });
}
registerMotion();

export { gsap, ScrollTrigger, CustomEase };
