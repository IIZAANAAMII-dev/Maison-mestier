// One GSAP instance for the whole site. Import gsap / ScrollTrigger from here,
// never register plugins again in a component.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import { EASE_CURVES, EASE_PATHS } from "./tokens";

let ready = false;
export function registerMotion() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  gsap.registerPlugin(ScrollTrigger, CustomEase);
  for (const [name, curve] of Object.entries(EASE_CURVES)) CustomEase.create(name, curve);
  for (const [name, data] of Object.entries(EASE_PATHS)) CustomEase.create(name, data);
  gsap.config({ nullTargetWarn: false });
  gsap.defaults({ ease: "mm-out", duration: 0.8 });
  // Mobile URL-bar show/hide must not re-layout every scene.
  ScrollTrigger.config({ ignoreMobileResize: true });
  // QA handle in development only (Playwright slows or freezes the house timelines with it).
  if (process.env.NODE_ENV !== "production") (window as unknown as { __mmGsap?: typeof gsap }).__mmGsap = gsap;
}
registerMotion();

export { gsap, ScrollTrigger, CustomEase };
