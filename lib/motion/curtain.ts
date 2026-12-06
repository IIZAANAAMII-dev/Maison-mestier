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
 *  - Before both (6 Dec, jury P0-1): back or reload onto the home carrying its own bookmark (history.state
 *    .mmHomeReturn, set by PageTransition for this exact URL): html[data-home-return] veils the page from its first
 *    paint while HomeReel restores the reading place by hand (the browser's own restoration is turned off).
 *    Safety: removed after 4.5 s if HomeReel never took it over.
 * Reduced motion: none.
 */
export const curtainBoot = `(()=>{try{var h=document.documentElement,f=null;try{f=sessionStorage.getItem("${CURTAIN_FLAG}");if(f)sessionStorage.removeItem("${CURTAIN_FLAG}")}catch(e){}try{var R=history.state&&history.state.mmHomeReturn,N=performance.getEntriesByType("navigation")[0];if(R&&R.manual&&R.href===location.href&&N&&(N.type==="back_forward"||N.type==="reload")&&matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 501px)").matches){history.scrollRestoration="manual";h.setAttribute("data-home-return",R.ground==="nuit"||R.ground==="laque"?R.ground:"jour");setTimeout(function(){if(!window.__mmHomeReturn&&h.hasAttribute("data-home-return"))h.removeAttribute("data-home-return")},4500);return}}catch(e){}if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(h.hasAttribute("data-photo"))return;if(f&&!/[?&]intro=revoir/.test(location.search)){h.setAttribute("data-curtain","boot");setTimeout(function(){if(h.getAttribute("data-curtain")==="boot")h.removeAttribute("data-curtain")},5000);return}h.setAttribute("data-arrive","");setTimeout(function(){h.removeAttribute("data-arrive")},1200)}catch(e){}})();`;
