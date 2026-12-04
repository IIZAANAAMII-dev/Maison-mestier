// « Le raccord photo » : la photographie cliquée grandit plein cadre dans la page quittée, puis se cale dans le
// cadre de la page d’arrivée. Les pages sont des documents exportés (navigation native) : le raccord passe donc
// d’un document à l’autre par sessionStorage, et la page d’arrivée peint la photo dès sa première image.
// Partagé entre le <head> du layout (script en ligne) et components/global/PageTransition. Owner: chrome.
export const PHOTO_FLAG = "mm:photo";

/**
 * Le changement de document du navigateur (`@view-transition`) n'est ouvert QUE pendant ce raccord. Avant, la règle
 * était globale : chaque navigation (menu, fiche, retour arrière) créait une transition de document, le navigateur
 * photographiait la page quittée, puis photoBoot l'annulait à l'arrivée (« AbortError: Transition was skipped »,
 * promesse rejetée sans preneur). La page quittée pose maintenant la règle au départ de la photo, la page d'arrivée
 * la pose dans son <head> seulement si le raccord est valide, et les deux la retirent ensuite.
 */
export const PHOTO_VT = "mm-photo-vt";
const PHOTO_VT_RULE = "@view-transition{navigation:auto}";

/** Page quittée : ouvre la transition de document pour ce seul départ (mouvement réduit : jamais appelé). */
export function openPhotoTransition() {
  if (document.getElementById(PHOTO_VT)) return;
  const s = document.createElement("style");
  s.id = PHOTO_VT;
  s.textContent = PHOTO_VT_RULE;
  document.head.appendChild(s);
}

/** Raccord fini, annulé ou page rendue par le bfcache : les navigations suivantes redeviennent simples. */
export function closePhotoTransition() {
  document.getElementById(PHOTO_VT)?.remove();
}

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
 *    le régisseur prend la suite après l’hydratation. Sécurité : jamais plus de 4,5 s. La règle PHOTO_VT est posée
 *    ici (opt-in de la page d’arrivée) puis retirée à la fin de la transition de document ;
 *  - sinon aucune règle n’est posée : la navigation reste un chargement simple, sans transition à annuler. Le cas
 *    résiduel (une page quittée encore ouverte, un raccord périmé) est passé volontairement et sa promesse consommée.
 * Mouvement réduit : rien.
 */
export const photoBoot = `(()=>{try{var h=document.documentElement,r=null;try{r=sessionStorage.getItem("${PHOTO_FLAG}");if(r)sessionStorage.removeItem("${PHOTO_FLAG}")}catch(e){}addEventListener("pagereveal",function(e){var v=e.viewTransition,o=function(){var s=document.getElementById("${PHOTO_VT}");if(s)s.remove()};if(v&&h.hasAttribute("data-photo")){v.finished.then(o,o);return}if(v){v.ready.catch(o);v.skipTransition()}o()});if(!r)return;r=JSON.parse(r);if(!r||!r.s||!r.n||Date.now()-r.t>8000||matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(r.p!==(location.pathname.replace(/\\/+$/,"")||"/"))return;h.style.setProperty("--photo-src",'url("'+String(r.s).replace(/["\\\\\\n\\r]/g,"")+'")');h.style.setProperty("--photo-pos",(r.o[0]*100).toFixed(1)+"% "+(r.o[1]*100).toFixed(1)+"%");h.setAttribute("data-photo","hold");h.setAttribute("data-curtain","photo");h.setAttribute("data-route","shared");var t=document.createElement("style");t.id="${PHOTO_VT}";t.textContent="${PHOTO_VT_RULE}";(document.head||h).appendChild(t);window.__mmPhoto=r;setTimeout(function(){if(h.getAttribute("data-photo")==="hold"){h.removeAttribute("data-photo");if(h.getAttribute("data-curtain")==="photo")h.removeAttribute("data-curtain");if(h.getAttribute("data-route")==="shared")h.removeAttribute("data-route")}},4500)}catch(e){}})();`;
