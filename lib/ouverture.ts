/**
 * L'ouverture (the user, 6 Dec. 2026, evening: « le site caché derrière le décompte »). Until 7 Dec. 2026 at 8:30
 * (Paris), every page of the site hands the visitor over to the countdown that held maisonmestier.fr until then
 * (public/ouverture/, unchanged in its look); the countdown keeps the address that was asked for in the bar, and the
 * hour opens it, on every screen at once, with no switch to make anywhere. The site's own text is in the HTML all
 * along (the user's choice), and a visitor without JavaScript reads the site at once.
 * Keep OUVERTURE equal to the datetime of <time id="date"> in public/ouverture/index.html. Once the hour has passed,
 * the script below does nothing: it can be removed with public/ouverture/ in a later version.
 */
import { basePath } from "./maison";

export const OUVERTURE = "2026-12-07T08:30:00+01:00";
const AT = Date.parse(OUVERTURE);

/**
 * Runs first in <head> (app/layout.tsx), before any paint: before the hour the page is hidden at once, on the
 * countdown's red, and replaced by the countdown (location.replace: no step left in the history), which is told the
 * address asked for (?vers=). The same device clock decides here and in the countdown, so the two never disagree.
 */
export const ouvertureBoot = `(function(){try{if(!(Date.now()<${AT}))return;var b=${JSON.stringify(basePath)},l=location,p=l.pathname;if(p===b+"/ouverture"||p.indexOf(b+"/ouverture/")===0)return;var h=document.documentElement;h.style.visibility="hidden";h.style.background="#8E2A23";var v=p+l.search+l.hash;l.replace(b+"/ouverture/"+(v===b+"/"?"":"?vers="+encodeURIComponent(v)))}catch(e){}})();`;
