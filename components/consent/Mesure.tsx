"use client";

// « La mesure » · Google Analytics, only with the visitor’s accord (CNIL). Owner: cahier.
// Nothing of Google is requested before « Accepter »: no script, no cookie, no ping. With no GA_ID at build this
// renders nothing and does nothing (components/consent/consent.ts). When the accord is withdrawn (« Refuser » or the
// toggle in « Gérer les cookies »), the measure is switched off at once (ga-disable) and its cookies are erased.
// Page changes inside the site are counted by Google Analytics itself (enhanced measurement: browser history events,
// on by default in a web data stream). Advertising features and Google signals stay off; cookies last 13 months at most.
import { useEffect } from "react";
import { GA_ID, MESURE_INSTALLEE, getConsent, onConsentChange } from "./consent";

const COOKIE_EXPIRES_S = 390 * 24 * 3600; // 13 months, the CNIL ceiling
let loaded = false;

type Gtag = (...args: unknown[]) => void;
type MesureWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag } & Record<string, unknown>;

function load() {
  const w = window as unknown as MesureWindow;
  w[`ga-disable-${GA_ID}`] = false;
  if (loaded) return;
  loaded = true;
  w.dataLayer = w.dataLayer || [];
  // the standard queue: gtag.js reads `arguments` objects, not arrays
  w.gtag = function gtag() {
    w.dataLayer!.push(arguments);
  };
  w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  w.gtag("js", new Date());
  w.gtag("config", GA_ID, {
    cookie_expires: COOKIE_EXPIRES_S,
    cookie_flags: "SameSite=Lax;Secure",
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.append(s);
}

function unload() {
  const w = window as unknown as MesureWindow;
  w[`ga-disable-${GA_ID}`] = true;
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
