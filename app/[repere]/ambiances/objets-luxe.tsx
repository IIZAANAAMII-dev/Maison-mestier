/*
 * Luxe, mode et art de vivre · « La matière »: three hang tags (« les étiquettes et les coffrets » of the card's first
 * paragraph), decorative (aria-hidden), each on its brass thread from the stitched seam under the title: laid paper
 * with a blind-pressed frame, ink with a brass-foil frame, linen with a stitched edge. No mark on them: the M stays
 * the house's own. They sway with the scroll, each at the pace of its own thread (ambiances/luxe.ts); still under
 * reduced motion.
 */
import type { CSSProperties } from "react";

const MATIERES = ["verge", "encre", "lin"] as const;

export function Etiquettes() {
  return <div className="luxe-etiquettes" aria-hidden="true">
    {MATIERES.map((matiere, i) => <span key={matiere} className="luxe-etiquette" data-matiere={matiere} style={{ "--i": i } as CSSProperties}>
      <span className="luxe-pendule">
        <span className="luxe-fil" />
        <span className="luxe-carte">
          <span className="luxe-filet" />
          <span className="luxe-oeillet" />
        </span>
      </span>
    </span>)}
  </div>;
}
