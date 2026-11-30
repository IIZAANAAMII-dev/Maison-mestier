// « Quadrillage »: a very faint blueprint grid with a few plan lines (the stand's plan, its axes), to fill empty
// porcelain or graphite areas (direction §9.11). It fills its positioned parent (absolute, inset 0, slice),
// sits behind content, and is decorative (aria-hidden) by default. Minor lines at 5 %, major and plan lines at 9 %.
import { Dessin } from "./Dessin";
import { Planche, pointilles } from "./outils";
import { planDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const W = 1600, H = 1000, pas = 40;
  let v = "", h = "", V = "", Hh = "";
  for (let x = pas; x < W; x += pas) (x % 200 ? (v += `M${x} 0V${H}`) : (V += `M${x} 0V${H}`));
  for (let y = pas; y < H; y += pas) (y % 200 ? (h += `M0 ${y}H${W}`) : (Hh += `M0 ${y}H${W}`));
  p.t(v, "grille", 0).t(h, "grille", 0).t(V, "grille-forte", 1).t(Hh, "grille-forte", 1);
  const s = planDans(960, 280, 520, ["socle", "coupe", "comptoir", "surplomb"]);
  p.t((s.d.socle ?? "") + (s.d.coupe ?? "") + (s.d.comptoir ?? ""), "grille-forte", 2);
  p.t(s.d.surplomb ?? "", "grille", 3);
  p.t(pointilles([[1220, 220], [1220, 640]], 18, 6) + pointilles([[900, 437], [1540, 437]], 18, 6), "grille-forte", 3);
  return { id: "quadrillage", w: W, h: H, label: "", traits: p.traits, legendes: [], cadrage: "xMidYMid slice" };
}

export const PLAN_QUADRILLAGE = plan();

/** Defaults: decorative, faint, drawn once in 2.4 s when it enters. Place it in a positioned parent. */
export function Quadrillage({ decorative = true, duration = 2.4, className, ...props }: DessinProps) {
  return <Dessin plan={PLAN_QUADRILLAGE} decorative={decorative} duration={duration} labels={false} className={["dessin--fond", className].filter(Boolean).join(" ")} {...props} />;
}
