// Atelier « Sites et applications »: wireframes of a site in a quiet browser frame (no traffic lights, §4.5) and
// of an application on a phone. The site's call to action is the accent line. No product, no figures.
import { Dessin } from "./Dessin";
import { mDans } from "./monogramme";
import { cercle, ligne, Planche, poly, rect } from "./outils";
import { elevationDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // the browser
  p.t(rect(24, 40, 380, 300, 16), "trait", 0);
  p.t(ligne([24, 72], [404, 72]) + rect(144, 49, 140, 15, 7.5), "fin", 1);
  p.t(mDans(52, 92, 11).contour, "fin", 2);
  p.t(ligne([300, 92], [318, 92]) + ligne([328, 92], [348, 92]) + ligne([358, 92], [380, 92]), "fin", 2);
  p.t(ligne([48, 126], [214, 126]) + ligne([48, 142], [186, 142]), "trait", 2);
  p.t(ligne([48, 162], [208, 162]) + ligne([48, 172], [194, 172]), "guide", 3);
  p.t(rect(48, 190, 92, 22, 11), "accent", 3, true);
  p.t(rect(236, 106, 148, 108, 10), "fin", 2);
  const st = elevationDans(250, 132, 120);
  p.t((st.d.socle ?? "") + (st.d.mur ?? "") + (st.d.comptoir ?? "") + (st.d.portique ?? ""), "fin", 4);
  let cartes = "", textes = "";
  for (let i = 0; i < 3; i++) {
    const x = 48 + i * 114, y = 236;
    cartes += rect(x, y, 102, 80, 8);
    textes += rect(x + 10, y + 10, 82, 36, 5) + ligne([x + 10, y + 58], [x + 74, y + 58]) + ligne([x + 10, y + 68], [x + 56, y + 68]);
  }
  p.t(cartes, "fin", 3);
  p.t(textes, "guide", 4);
  // the phone
  p.t(rect(436, 68, 136, 284, 28), "trait", 0);
  p.t(rect(442, 74, 124, 272, 22) + rect(486, 82, 36, 10, 5), "fin", 1);
  p.t(mDans(462, 112, 11).contour, "fin", 2);
  p.t(ligne([454, 134], [540, 134]), "trait", 2);
  let rangs = "", fines = "";
  for (let i = 0; i < 4; i++) {
    const y = 156 + i * 36;
    rangs += ligne([454, y + 8], [522, y + 8]) + poly([[548, y + 6], [553, y + 11], [548, y + 16]]);
    fines += ligne([454, y + 18], [500, y + 18]) + ligne([454, y + 30], [554, y + 30]);
  }
  p.t(rangs, "fin", 3);
  p.t(fines + ligne([442, 316], [566, 316]) + cercle(476, 330, 2.5) + cercle(504, 330, 2.5) + cercle(532, 330, 2.5), "guide", 4);
  p.l(214, 358, "Site", 5, "middle", "haut");
  p.l(504, 368, "Application", 5, "middle", "haut");
  return {
    id: "atelier-digital", w: 600, h: 400,
    label: "Sites et applications : la page d’accueil d’un site dans un navigateur, et les écrans d’une application sur téléphone.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_DIGITAL = plan();

export function AtelierDigital(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_DIGITAL} {...props} />;
}
