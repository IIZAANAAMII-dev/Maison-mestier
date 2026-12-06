/*
 * The two house drawings of « Sur le terrain » (Presentation.tsx), in the drawing ink (--encre) only: the red of the
 * sheet is the ribbon's. Only what the two stories say, nothing else: no figures, no times, no names.
 *  - Euronaval: a console delivered too long for its cote; the excess is taken off while a dial sweeps two hours.
 *  - The shop and the stock: « site marchand » and « logiciel de stock », two open ports and no connector; the link is
 *    drawn between them, the ports close, something passes.
 * Scrubbed by the scroll (PresentationMotion writes --k on the card, presentation.css draws); without script, in
 * reduced motion or in print, both are shown in their final state. Decorative (aria-hidden): the stories themselves
 * are the HTML paragraphs.
 */

/** Two hours on a dial: 60°, from twelve. */
const ARC = (() => {
  const r = 22, cx = 262, cy = 66, a = Math.PI / 3;
  return `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
})();

export function DessinConsole() {
  return <svg className="pr-dessin__svg" viewBox="0 0 320 150" aria-hidden="true" focusable="false">
    {/* the floor of the stand */}
    <path className="pr-d pr-d--sol" d="M14 126H304" pathLength={1}/>
    {/* the cote, from the plan: what the console had to measure */}
    <path className="pr-d pr-d--fin" d="M46 30V58M186 30V58M46 40H186M42 44L50 36M182 44L190 36" pathLength={1}/>
    {/* the console at its cote, and the part that arrived too long (taken off on site) */}
    <path className="pr-d" d="M40 66H186V76H40ZM48 76V126M178 76V126" pathLength={1}/>
    <path className="pr-d pr-d--trop" data-pr-trop="" d="M186 66H222V76H186"/>
    {/* the dial: two hours */}
    <path className="pr-d pr-d--fin" data-pr-t="cadran" d="M262 44A22 22 0 1 1 261.99 44M262 46V50M282 66H278M262 86V82M242 66H246" pathLength={1}/>
    <path className="pr-d" data-pr-arc="" d={ARC} pathLength={1}/>
    <path className="pr-d pr-aiguille" d="M262 66V52" pathLength={1}/>
  </svg>;
}

export function DessinStock() {
  return <svg className="pr-dessin__svg" viewBox="0 0 320 150" aria-hidden="true" focusable="false">
    {/* the shop: a window, its bar, its products */}
    <path className="pr-d" d="M20 24H116A6 6 0 0 1 122 30V106A6 6 0 0 1 116 112H20A6 6 0 0 1 14 106V30A6 6 0 0 1 20 24Z" pathLength={1}/>
    <path className="pr-d pr-d--fin" d="M14 38H122M24 48H58V72H24ZM68 48H102V72H68ZM24 80H58V104H24ZM68 80H102V104H68Z" pathLength={1}/>
    <text className="pr-d-label" x="14" y="134">site marchand</text>
    {/* the stock software the company wrote itself: a ledger */}
    <path className="pr-d" d="M204 24H300A6 6 0 0 1 306 30V106A6 6 0 0 1 300 112H204A6 6 0 0 1 198 106V30A6 6 0 0 1 204 24Z" pathLength={1}/>
    <path className="pr-d pr-d--fin" d="M198 40H306M198 58H306M198 76H306M198 94H306M236 24V112" pathLength={1}/>
    <text className="pr-d-label" x="198" y="134">logiciel de stock</text>
    {/* no connector existed: two open ports; the link is drawn, the ports close, something passes */}
    <circle className="pr-d pr-port" cx="122" cy="68" r="4" pathLength={1}/>
    <circle className="pr-d pr-port" cx="198" cy="68" r="4" pathLength={1}/>
    <path className="pr-d pr-d--lien" data-pr-lien="" d="M126 68H194" pathLength={1}/>
    <circle className="pr-d-flux" cx="126" cy="68" r="2.6"/>
  </svg>;
}
