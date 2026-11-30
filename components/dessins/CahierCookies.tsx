// Cahier « Cookies »: « Ce que garde votre navigateur » (app/cookies, the page's own title). A quiet browser frame with
// one drawer pulled out of it, holding two small things: what the visit keeps, nothing more. The drawer is the accent.
import { Dessin } from "./Dessin";
import { ligne, Planche, poly, rect } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // 0 · the browser, its bar and address field
  // the frame goes round and stops where the drawer comes out in front of it
  p.t("M76 138H24A10 10 0 0 1 14 128V20A10 10 0 0 1 24 10H236A10 10 0 0 1 246 20V128A10 10 0 0 1 236 138H184" + ligne([14, 27], [246, 27]), "trait", 0);
  p.t(rect(70, 14.5, 120, 8, 4), "fin", 0);
  // 1 · the page inside, quiet
  p.t(ligne([34, 46], [150, 46]) + ligne([34, 56], [126, 56]) + ligne([34, 66], [138, 66]), "guide", 1);
  // 2 · the drawer, pulled out of the frame: its open box, then its front (accent) and its handle
  p.t(poly([[86, 112], [174, 112], [184, 124], [76, 124]], true), "lavis", 2);
  p.t(ligne([86, 112], [174, 112]) + ligne([86, 112], [76, 124]) + ligne([174, 112], [184, 124]), "fin", 2);
  p.t(rect(76, 124, 108, 30, 5), "accent", 3, true);
  p.t(ligne([118, 139], [142, 139]), "trait", 3);
  // 4 · two small things kept inside
  p.t(rect(96, 114.5, 22, 7, 2) + rect(124, 114.5, 16, 7, 2), "fin", 4);
  // 5 · the page's title
  p.l(130, 168, "Ce que garde votre navigateur", 5, "middle", "haut");
  return {
    id: "cahier-cookies", w: 260, h: 190, petit: 0.8,
    label: "Un navigateur et son tiroir : ce que garde votre navigateur.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_CAHIER_COOKIES = plan();

export function CahierCookies(props: DessinProps) {
  return <Dessin plan={PLAN_CAHIER_COOKIES} {...props} />;
}
