// « Le raccord photo » : la photographie cliquée grandit plein cadre dans la page quittée, puis se cale dans le
// cadre de la page d’arrivée. Les pages sont des documents exportés (navigation native) : le raccord passe donc
// d’un document à l’autre par sessionStorage, et la page d’arrivée peint la photo dès sa première image.
// Partagé entre le <head> du layout (script en ligne) et components/global/PageTransition. Owner: chrome.
export const PHOTO_FLAG = "mm:photo";

/** Ce que la page quittée confie à la page d’arrivée. */
export type PhotoRecord = {
  /** Chemin d’arrivée (basePath compris, sans barre finale). */
  p: string;
  /** Nom data-shared du cadre d’arrivée. */
  n: string;
  /** Fichier de la photo en vol. */
  s: string;
  /** object-position de la source, 0–1. */
  o: [number, number];
  /** Date.now() au départ : un raccord périmé n’est jamais rejoué. */
  t: number;
};

export type Box = { w: number; h: number; left: number; top: number };

/** Le rectangle d’une image qui couvre un cadre (object-fit: cover), dans le repère du cadre. */
export function coverIn(nw: number, nh: number, w: number, h: number, pos: [number, number] = [0.5, 0.5]): Box {
  const k = Math.max(w / nw, h / nh), dw = nw * k, dh = nh * k;
  return { w: dw, h: dh, left: (w - dw) * pos[0], top: (h - dh) * pos[1] };
}

/** object-position calculée d’une image, 0–1. */
export function positionOf(el: Element): [number, number] {
  const p = getComputedStyle(el).objectPosition.split(/\s+/);
  const f = (v: string | undefined) => (v && v.endsWith("%") ? parseFloat(v) / 100 : 0.5);
  return [f(p[0]), f(p[1])];
}

/** Deux fichiers de la même photographie (formats et tailles différents) partagent cette clé. */
export function photoKey(src: string) {
  try {
    return new URL(src, "https://m.invalid").pathname.replace(/\.(webp|avif|jpe?g|png)$/i, "").replace(/-(768|m|l|thumb)$/i, "");
  } catch { return src; }
}

/**
 * En ligne dans le <head>, avant le premier rendu, et avant curtainBoot (qui s’efface devant data-photo) :
 *  - un raccord en attente pour ce chemin : html[data-photo="hold"] peint la photo plein cadre (html::before,
 *    transitions.css), html[data-curtain="photo"] retient les arrivées de la page jusqu’à mm:curtain-lift ;
 *    le régisseur prend la suite après l’hydratation. Sécurité : jamais plus de 4,5 s ;
 *  - sinon la transition de document du navigateur (ouverte pour ce seul raccord) est passée : rien ne change.
 * Mouvement réduit : rien.
 */
export const photoBoot = `(()=>{try{var h=document.documentElement,r=null;try{r=sessionStorage.getItem("${PHOTO_FLAG}");if(r)sessionStorage.removeItem("${PHOTO_FLAG}")}catch(e){}addEventListener("pagereveal",function(e){if(e.viewTransition&&!h.hasAttribute("data-photo"))e.viewTransition.skipTransition()});if(!r)return;r=JSON.parse(r);if(!r||!r.s||!r.n||Date.now()-r.t>8000||matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(r.p!==(location.pathname.replace(/\\/+$/,"")||"/"))return;h.style.setProperty("--photo-src",'url("'+String(r.s).replace(/["\\\\\\n\\r]/g,"")+'")');h.style.setProperty("--photo-pos",(r.o[0]*100).toFixed(1)+"% "+(r.o[1]*100).toFixed(1)+"%");h.setAttribute("data-photo","hold");h.setAttribute("data-curtain","photo");h.setAttribute("data-route","shared");window.__mmPhoto=r;setTimeout(function(){if(h.getAttribute("data-photo")==="hold"){h.removeAttribute("data-photo");if(h.getAttribute("data-curtain")==="photo")h.removeAttribute("data-curtain");if(h.getAttribute("data-route")==="shared")h.removeAttribute("data-route")}},4500)}catch(e){}})();`;
