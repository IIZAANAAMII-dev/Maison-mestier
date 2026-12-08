"use client";

// « Le comptage » · Vercel Web Analytics, the host's own visit counter, only with the visitor’s accord. Owner: cahier.
// The second audience tool, outside Google (8 Dec. 2026). It rides on the same accord as Google Analytics
// (components/consent/consent.ts, COMPTAGE_INSTALLE): nothing of it is requested before « Accepter », and nothing
// leaves the page once the accord is withdrawn (« Refuser », the toggle in « Gérer les cookies », or an answer that has
// run out): every data point passes through beforeSend, which reads the accord at that very moment.
// What it is: one script, served by the site's own host at /_vercel/insights/script.js (the route exists only once Web
// Analytics is switched on in the Vercel project), which posts a page view to /_vercel/insights/view on arrival and on
// each change of page (it follows history.pushState and popstate by itself). No cookie, and nothing written in the
// browser: identify, group and enableCookie are never called here, and must not be. Vercel tells one visit from
// another by a hash of the request, dropped after 24 hours; it reads the country, the system and the browser from the
// request itself. The page sends only its address, cut down to the path (no query, no fragment), and the site the
// visitor came from. The script stays silent in an automated browser (navigator.webdriver, « Headless »).
import { useEffect } from "react";
import { COMPTAGE_INSTALLE, getConsent, onConsentChange } from "./consent";

type DataPoint = { type: string; url: string } & Record<string, unknown>;
type Va = (command: string, value?: unknown) => void;
type ComptageWindow = Window & { va?: Va; vaq?: unknown[] };
let loaded = false;

/** The page's address without its query nor its fragment: nothing a visitor typed or followed rides along. */
function bare(url: string) {
  try {
    const u = new URL(url, location.href);
    u.search = "";
    u.hash = "";
    return u.href;
  } catch {
    return location.origin + location.pathname;
  }
}

function load() {
  if (loaded) return;
  loaded = true;
  const w = window as ComptageWindow;
  // the script's own queue, read when it starts: the filter is in place before the first page view
  w.va = w.va || function va(...args: unknown[]) {
    (w.vaq = w.vaq || []).push(args);
  };
  w.va("beforeSend", (point: DataPoint) => (getConsent().mesure ? { ...point, url: bare(point.url) } : null));
  const s = document.createElement("script");
  s.defer = true;
  s.src = "/_vercel/insights/script.js";
  document.head.append(s);
}

export default function Comptage() {
  useEffect(() => {
    if (!COMPTAGE_INSTALLE) return;
    if (getConsent().mesure) load();
    // a withdrawal needs no unloading: beforeSend lets nothing through, and there is no cookie to erase
    return onConsentChange(c => { if (c.mesure) load(); });
  }, []);
  return null;
}
