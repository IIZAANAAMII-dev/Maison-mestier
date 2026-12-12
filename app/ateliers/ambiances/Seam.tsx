import type { ReactNode } from "react";
import type { Ambiance } from "./index";

/*
 * Les coutures entre les sections et les petits dessins des récits. Tout est décoratif (aria-hidden) : le titre
 * qui suit reste le seul repère lu par un lecteur d’écran. Sans script, sans mouvement ou sans timeline de
 * défilement, chaque couture est posée dans son état final (ambiances.css).
 *   salons      une ligne de coupe A–A : deux repères de coupe et le trait mixte qui les relie (tracé au défilement)
 *   digital     la grille : les colonnes de la mise en page et un curseur qui les parcourt (une fois, à l’entrée)
 *   lieux       le seuil : une arche qui s’ouvre, la ligne du sol et la lumière qui passe la porte (au défilement)
 *   lancements  le top : une lampe de régie, le filet de laiton et la poursuite qui se pose sur le titre (à l’entrée)
 */
export function Seam({ ambiance, index }: { ambiance?: Ambiance; index: number }) {
  if (!ambiance) return null;
  const coupe = "ABCDEF"[index] ?? "A";
  if (ambiance === "salons") return <div className="ws-seam" data-seam="salons" aria-hidden="true">
    <span className="ws-seam__mark"><b>{coupe}</b></span>
    <i className="ws-seam__line" />
    <span className="ws-seam__mark ws-seam__mark--b"><b>{coupe}</b></span>
  </div>;
  if (ambiance === "digital") return <div className="ws-seam" data-seam="digital" aria-hidden="true">
    <i className="ws-seam__cols" />
    <i className="ws-seam__line" />
    <i className="ws-seam__caret" />
  </div>;
  if (ambiance === "lieux") return <div className="ws-seam" data-seam="lieux" aria-hidden="true">
    <i className="ws-seam__light" />
    <i className="ws-seam__sill" />
    <i className="ws-seam__arch"><i /></i>
  </div>;
  return <div className="ws-seam" data-seam="lancements" aria-hidden="true">
    <i className="ws-seam__glow" />
    <i className="ws-seam__lamp" />
    <b className="ws-seam__k">TOP</b>
    <i className="ws-seam__line" />
  </div>;
}

/*
 * Le voile de la fenêtre de couverture, joué par entrees.ts, toujours posé sur une photo visible (6 déc. 2026 : la
 * feuille de route ne se lève jamais sur un cadre vide) : quatre panneaux de calque (Salons), une ligne de balayage
 * et l’écran pas encore rendu sous elle (Digital), une lumière qui traverse (Lieux), la salle dans le noir avec la
 * poursuite, puis un flash (Lancements). Caché hors de l’entrée.
 * Digital (12 déc. 2026) : sous la ligne de balayage, l’écran pas encore rendu porte son fil de fer (`wire`, la
 * fenêtre au repos dessinée en traits) : le prototype se dessine, puis la ligne le rend.
 */
export function Veil({ ambiance, wire }: { ambiance?: Ambiance; wire?: ReactNode }) {
  if (!ambiance) return null;
  if (ambiance === "lancements") return <div className="ws-veil" data-veil="lancements" aria-hidden="true"><i data-part="nuit" /><i data-part="flash" /></div>;
  if (ambiance === "digital") return <div className="ws-veil" data-veil="digital" aria-hidden="true">
    <div className="ws-veil__scan">{wire && <div className="ws-veil__wire">{wire}</div>}</div>
  </div>;
  const n = ambiance === "salons" ? 4 : 1;
  return <div className="ws-veil" data-veil={ambiance} aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} style={{ ["--k" as string]: k }} />)}</div>;
}

/* La grille de la page (Digital, ≥ 768 px) : douze colonnes posées sur l’encre à l’entrée, puis effacées. */
export function Grille({ ambiance }: { ambiance?: Ambiance }) {
  if (ambiance !== "digital") return null;
  return <div className="ws-grille" aria-hidden="true">{Array.from({ length: 12 }, (_, k) => <i key={k} style={{ ["--k" as string]: k }} />)}</div>;
}

/*
 * « Le passage » : entre la salle et l’étude de l’atelier, la couture en grand, sur toute la largeur de l’étude.
 *   salons   la grande coupe : ses deux moitiés partent des repères et s’assemblent au milieu (le repère de montage) ;
 *            on passe du texte à la lecture du stand en plan, en volume et en lumière (au défilement).
 *   digital  la grande règle : les douze colonnes de la page, parcourues une fois par le curseur.
 *   lieux    le grand seuil : la porte s’ouvre sur la ligne du sol et la lumière s’étend vers le parcours (au défilement).
 * Lancements passe par son rideau (l’étude s’ouvre du milieu vers les côtés, ambiances.css).
 */
export function Passage({ ambiance, index }: { ambiance?: Ambiance; index: number }) {
  if (ambiance === "salons") {
    const coupe = "ABCDEF"[index] ?? "A";
    return <div className="ws-seam ws-seam--grande" data-seam="salons" aria-hidden="true">
      <span className="ws-seam__mark"><b>{coupe}</b></span>
      <i className="ws-seam__line ws-seam__line--a" />
      <b className="ws-seam__joint" />
      <i className="ws-seam__line ws-seam__line--b" />
      <span className="ws-seam__mark ws-seam__mark--b"><b>{coupe}</b></span>
    </div>;
  }
  if (ambiance === "digital") return <div className="ws-seam ws-seam--grande" data-seam="digital" aria-hidden="true">
    <i className="ws-seam__cols" />
    <i className="ws-seam__line" />
    <i className="ws-seam__caret" />
  </div>;
  if (ambiance === "lieux") return <div className="ws-seam ws-seam--grande" data-seam="lieux" aria-hidden="true">
    <i className="ws-seam__light" />
    <i className="ws-seam__sill" />
    <i className="ws-seam__arch"><i /></i>
  </div>;
  return null;
}

/*
 * Les dessins des récits « Sur le terrain » : le fait raconté, en quelques traits, joué une fois quand le récit
 * arrive (data-amb, install.ts). Sans mouvement : le dessin fini.
 *   salons   la console arrivée trop large (en tirets), la cote qui se reprend, la console à la bonne taille
 *   digital  le site et le logiciel de stock, puis le connecteur construit entre les deux, et les données qui passent
 */
export function Vignette({ ambiance }: { ambiance?: Ambiance }) {
  if (ambiance === "salons") return <div className="ws-vignette" data-vignette="salons" aria-hidden="true">
    <svg viewBox="0 0 240 96" focusable="false">
      <path className="v-sol" d="M8 86H232" pathLength={1} />
      <path className="v-faux" d="M40 86V44H200V86" pathLength={1} />
      <g className="v-cote">
        <path className="v-cote__ext" d="M40 38V22" />
        <path className="v-cote__ext v-cote__ext--b" d="M200 38V22" />
        <path className="v-cote__ligne" d="M40 28H200" />
      </g>
      <path className="v-juste" d="M40 86V44H164V86M46 50H158M52 56V82M64 56V82M76 56V82M88 56V82M100 56V82M112 56V82M124 56V82M136 56V82M148 56V82" pathLength={1} />
    </svg>
  </div>;
  if (ambiance === "digital") return <div className="ws-vignette" data-vignette="digital" aria-hidden="true">
    <svg viewBox="0 0 248 88" focusable="false">
      <g className="v-site"><path d="M6 18H82V70H6ZM6 28H82" pathLength={1} /><circle cx="13" cy="23" r="1.6" /><circle cx="19" cy="23" r="1.6" /><circle cx="25" cy="23" r="1.6" /></g>
      <g className="v-stock"><path d="M166 18H242V70H166ZM166 35H242M166 52H242" pathLength={1} /><path className="v-stock__vrai" d="M174 27H206M174 44H222M174 61H196" pathLength={1} /></g>
      <path className="v-lien" d="M84 44H104Q112 44 112 36V30Q112 22 120 22H128Q136 22 136 30V36Q136 44 144 44H164" pathLength={1} />
      <path className="v-paquet" d="M84 44H104Q112 44 112 36V30Q112 22 120 22H128Q136 22 136 30V36Q136 44 144 44H164" pathLength={1} />
    </svg>
  </div>;
  return null;
}
