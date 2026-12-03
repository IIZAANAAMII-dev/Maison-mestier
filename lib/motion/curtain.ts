// Shared between the server layout (inline boot script in <head>) and components/global/PageTransition.
// Owner: chrome.
export const CURTAIN_FLAG = "mm:curtain";

/**
 * Inline, render-blocking, in <head>. Two cases (direction §5.3):
 *  - A document loaded on purpose by the régisseur (data-transition="hard", a soft route that never committed,
 *    a broken link that became a 404) carries the session flag: it stays covered from its first paint by the
 *    V03 panel (html[data-curtain="boot"], painted by transitions.css as html::before), and the régisseur lifts
 *    it once the page is ready. Not with ?intro=revoir (the intro is the cover). Safety: never outlives 5 s.
 *  - Any other hard load (R10, an external link, a reload): html[data-arrive] fades the page in from its ground
 *    in .5 s (CSS only, html::after; under the intro it is invisible). Removed after 1.2 s.
 * Reduced motion: neither.
 */
export const curtainBoot = `(()=>{try{var h=document.documentElement,f=null;try{f=sessionStorage.getItem("${CURTAIN_FLAG}");if(f)sessionStorage.removeItem("${CURTAIN_FLAG}")}catch(e){}if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(h.hasAttribute("data-photo"))return;if(f&&!/[?&]intro=revoir/.test(location.search)){h.setAttribute("data-curtain","boot");setTimeout(function(){if(h.getAttribute("data-curtain")==="boot")h.removeAttribute("data-curtain")},5000);return}h.setAttribute("data-arrive","");setTimeout(function(){h.removeAttribute("data-arrive")},1200)}catch(e){}})();`;
