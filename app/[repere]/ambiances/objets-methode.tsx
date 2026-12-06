/*
 * Comment nous travaillons · « Le fil »: a fold of paper, decorative (aria-hidden), beside each formula. A leporello
 * of `volets` panels, each panel hung on the right edge of the one before (nested), so the chain always holds while
 * it opens: closed, the panels lie back to back behind the first; open, they stand in a zigzag under a light from
 * the left (ambiances/methode.css, opened by ambiances/methode.ts). `marque`: the panel that carries the one red dot.
 */
import type { CSSProperties, ReactNode } from "react";

export function Pli({ volets, marque }: { volets: number; marque?: number }) {
  let chaine: ReactNode = null;
  for (let k = volets - 1; k >= 0; k--) {
    chaine = <span className="pli-volet" data-pair={k % 2 ? undefined : ""} data-marque={marque === k ? "" : undefined}
      style={{ "--pk": k } as CSSProperties}>{chaine}</span>;
  }
  return <span className="pli" aria-hidden="true" style={{ "--n": volets } as CSSProperties}>
    <span className="pli-ombre" />
    <span className="pli-scene">{chaine}</span>
  </span>;
}
