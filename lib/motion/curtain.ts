// Shared between the server layout (inline boot script) and components/global/PageTransition.
export const CURTAIN_FLAG = "mm:curtain";

/** Inline, render-blocking: keeps a hard-navigated document covered from first paint. */
export const curtainBoot = `(()=>{try{if(sessionStorage.getItem("${CURTAIN_FLAG}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.removeItem("${CURTAIN_FLAG}");var h=document.documentElement;h.setAttribute("data-curtain","");setTimeout(function(){h.removeAttribute("data-curtain")},4000)}}catch(e){}})();`;
