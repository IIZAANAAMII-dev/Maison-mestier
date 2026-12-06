/*
 * La Maison · « Les personnes » (owner: pages intérieures, 5 Dec. 2026). A portrait for each of the Maison's people.
 * Where a real photograph exists, it is printed on the sheet (the founder's, sent on 6 Dec. 2026, against her
 * light wall); otherwise a typographic portrait, never an invented or generated face: the person's
 * initials cut large on a sheet of paper, the first in ink, the second in outline, or the screen of points of a
 * portrait still to come. The house M dry-embossed in the corner is the mark of a member of the Maison (the partners
 * never carry it). Decorative (aria-hidden, alt="": the heading beside it names the person). Moved by
 * ambiance/personnes.ts.
 */
import { Monogram } from "../../../components/graphics/Monogram";

/** The sheet's width (personnes.css): up to 272 px over its name on a phone, 104–168 px beside it up to 1023 px,
 *  176–232 px, then up to 296 px from 1600 px. */
const SIZES = "(max-width: 767px) min(64vw, 272px), (max-width: 1023px) 168px, (min-width: 1600px) 296px, 232px";

/** `photo`: the path of the picture without its suffix; the files are <photo>-360 and <photo>-600, AVIF and WebP, 3:4.
 *  `clair`: a photograph taken against a light wall (personnes.css). */
export function Portrait({ initiales, photo, clair }: { initiales?: readonly [string, string]; photo?: string; clair?: boolean }) {
  const kind = photo ? "photo" : initiales ? "lettres" : "points";
  return <span className="lm-portrait" aria-hidden="true" data-portrait={kind} data-fond={photo && clair ? "clair" : undefined}>
    <span className="lm-portrait__feuille sq">
      {photo
        ? <picture className="lm-portrait__photo">
            <source type="image/avif" srcSet={`${photo}-360.avif 360w, ${photo}-600.avif 600w`} sizes={SIZES} />
            <img src={`${photo}-600.webp`} srcSet={`${photo}-360.webp 360w, ${photo}-600.webp 600w`} sizes={SIZES}
              alt="" width={600} height={800} loading="lazy" decoding="async" draggable={false} />
          </picture>
        : initiales
          ? <span className="lm-portrait__lettres" data-l1={initiales[0]} data-l2={initiales[1]} />
          : <span className="lm-portrait__points" />}
      <span className="lm-portrait__m"><Monogram state="gaufrage" size="100%" /></span>
    </span>
  </span>;
}
