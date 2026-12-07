"use client";

// « La mesure » · Google Analytics, only with the visitor’s accord (CNIL). Owner: cahier.
// Nothing of Google is requested before « Accepter »: no script, no cookie, no ping. Without a tool at build this
// renders nothing and does nothing (components/consent/consent.ts). It loads the Maison's Tag Manager container (whose
// Google tag holds the GA4 ID), or GA4 directly when only a « G-… » ID is set. When the accord is withdrawn
// (« Refuser » or the toggle in « Gérer les cookies »), the measure is switched off at once (ga-disable for every GA4 ID
// on the page) and its cookies are erased.
// The accord covers AUDIENCE MEASUREMENT ONLY: the container may hold the Google Analytics tag and nothing else. An
// advertising pixel or any other purpose needs its own category in the note first (consent.ts), never just a tag.
// Page changes inside the site are counted by Google Analytics itself (enhanced measurement: browser history events,
// on by default in a web data stream). Advertising features and Google signals stay off; cookies last 13 months at most.
import { useEffect } from "react";
import { GA_ID, GA_MESURES, GTM_ID, MESURE_INSTALLEE, getConsent, onConsentChange } from "./consent";

const COOKIE_EXPIRES_S = 390 * 24 * 3600; // 13 months, the CNIL ceiling
const SETTINGS = {
  cookie_expires: COOKIE_EXPIRES_S,
  cookie_flags: "SameSite=Lax;Secure",
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
};
let loaded = false;

type Gtag = (...args: unknown[]) => void;
type MesureWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag; google_tag_manager?: Record<string, unknown> } & Record<string, unknown>;

/** Every GA4 ID that may run on the page: the build's own (the direct one, or the container's destinations), and any
 *  other the container loaded. */
function measureIds(w: MesureWindow) {
  const ids = new Set<string>(GA_MESURES);
  for (const key of Object.keys(w.google_tag_manager ?? {})) if (/^G-[A-Z0-9]+$/.test(key)) ids.add(key);
  return ids;
}

function load() {
  const w = window as unknown as MesureWindow;
  for (const id of measureIds(w)) w[`ga-disable-${id}`] = false;
  if (loaded) return;
  loaded = true;
  w.dataLayer = w.dataLayer || [];
  // the standard queue: gtag.js reads `arguments` objects, not arrays
  w.gtag = function gtag() {
    w.dataLayer!.push(arguments);
  };
  w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  // the same limits for the Google tag inside the container (it reads the page's « set » commands)
  w.gtag("set", SETTINGS);
  const s = document.createElement("script");
  s.async = true;
  if (GTM_ID) {
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`;
  } else {
    w.gtag("js", new Date());
    w.gtag("config", GA_ID, SETTINGS);
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  }
  document.head.append(s);
}

function unload() {
  const w = window as unknown as MesureWindow;
  for (const id of measureIds(w)) w[`ga-disable-${id}`] = true;
  if (typeof w.gtag === "function") w.gtag("consent", "update", { analytics_storage: "denied" });
  // _ga and _ga_<id>, set on the registrable domain (e.g. .maisonmestier.fr) or on the host itself
  const host = location.hostname, parts = host.split(".");
  const domains = ["", host, "." + host, ...(parts.length > 2 ? ["." + parts.slice(-2).join(".")] : [])];
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
  }
}

export default function Mesure() {
  useEffect(() => {
    if (!MESURE_INSTALLEE) return;
    if (getConsent().mesure) load();
    return onConsentChange(c => (c.mesure ? load() : unload()));
  }, []);
  return null;
}
