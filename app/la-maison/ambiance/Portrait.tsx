/*
 * La Maison · « Les personnes » (owner: pages intérieures, 5 Dec. 2026). A typographic portrait for each of the
 * Maison's three people, while their real photographs do not exist (the card asks for them; none is invented, none
 * is generated). Decorative (aria-hidden, no text in the document: the initials are drawn by CSS from data-*): the
 * person's initials cut large on a sheet of paper, the first in ink, the second in outline; the house M dry-embossed
 * in its corner, the mark of a member of the Maison (the partners never carry it). The web developer, whose name
 * the card does not give, has the screen of points of a portrait still to come. Moved by ambiance/personnes.ts.
 */
import { Monogram } from "../../../components/graphics/Monogram";

export function Portrait({ initiales }: { initiales?: readonly [string, string] }) {
  return <span className="lm-portrait" aria-hidden="true" data-portrait={initiales ? "lettres" : "points"}>
    <span className="lm-portrait__feuille sq">
      {initiales
        ? <span className="lm-portrait__lettres" data-l1={initiales[0]} data-l2={initiales[1]} />
        : <span className="lm-portrait__points" />}
      <span className="lm-portrait__m"><Monogram state="gaufrage" size="100%" /></span>
    </span>
  </span>;
}
