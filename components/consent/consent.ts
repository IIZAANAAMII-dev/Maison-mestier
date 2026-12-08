// « Une note, pas un mur » · the small consent API (direction §4.11, §6.2). Owner: cahier.
//
// The truth: without a Google Analytics ID at build the site sets no cookie and loads no audience tool. It keeps, in
// the visitor’s browser, only what makes the visit work (components/consent/storage.ts lists every key, checked
// against a grep). Two categories:
//   essentiels  always on (the brief draft, the intro and transition flags, this note’s own memory);
//   mesure      audience measurement: OFF by default; installed only with an ID (MESURE_INSTALLEE, see GA_ID).
//
//   import { getConsent, onConsentChange, setConsent, openConsent } from "components/consent";
//   if (getConsent().mesure) loadTool();                     // never true unless the visitor said yes
//   const off = onConsentChange(c => c.mesure ? loadTool() : unloadTool());
//   openConsent(button)                                       // opens « Gérer les cookies » (or: data-consent-open)
//
// The day an audience tool is added (CNIL):
//   1. set MESURE_INSTALLEE = true and name the tool in MESURE_OUTIL (the dialog and the card say it);
//   2. bump CONSENT_VERSION: every earlier answer is void, everyone is asked again with the tool named;
//   3. load the tool only from onConsentChange / getConsent().mesure === true;
//   4. update the « Cookies » and « Confidentialité » pages (app/cookies, app/confidentialite).
// The card then offers « Refuser », « Accepter » and « Personnaliser » at equal weight.

// 7 Dec. 2026: the tool is Google Analytics. It comes through the Maison's Tag Manager container, or directly by a GA4
// ID at build (NEXT_PUBLIC_GA_ID, « G-… », used only when no container is set). Both IDs are public: they show in the page.
// The container is GTM-MLDC5SM5 (« maisonmestier.fr », created with the GA4 property « maisonmestier.fr », measurement
// ID G-ZR7V8N8TX7, 7 Dec. evening; the first one, GTM-KBR92NK5, could not be reached from that Google account). Its one
// tag is that property's, on « Initialization – All Pages »; its settings: Google signals and ad personalisation off,
// user-provided data off, Analytics cookies 13 months counted from the first visit. Edited in Tag Manager, no deploy.
// NEXT_PUBLIC_GTM_ID="" at build switches the measure off (tests, previews): no tool, the note says so, version 1.
// components/consent/Mesure.tsx loads it only after « Accepter », and the Cookies and Confidentialité pages name it.
const GTM_RAW = (process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-MLDC5SM5").trim();
const GA_RAW = (process.env.NEXT_PUBLIC_GA_ID || "").trim();
/** The Tag Manager container, or "". */
export const GTM_ID = /^GTM-[A-Z0-9]{4,12}$/.test(GTM_RAW) ? GTM_RAW : "";
/** A Google Analytics measurement ID loaded directly (only without a container), or "". */
export const GA_ID = !GTM_ID && /^G-[A-Z0-9]{4,20}$/.test(GA_RAW) ? GA_RAW : "";
/** Where each container sends its measure (its GA4 destinations, public). This container's runtime does not list them
 *  in window.google_tag_manager, so a withdrawal could not find them there to set ga-disable (seen 7 Dec. evening). */
const DESTINATIONS: Record<string, readonly string[]> = { "GTM-MLDC5SM5": ["G-ZR7V8N8TX7"] };
/** Every GA4 measurement ID this build may run: switched off at once (ga-disable) when the accord is withdrawn. */
export const GA_MESURES: readonly string[] = GTM_ID ? (DESTINATIONS[GTM_ID] ?? []) : GA_ID ? [GA_ID] : [];
/** True only once an audience-measurement tool is really installed (a container or a GA4 ID). */
export const MESURE_INSTALLEE = GTM_ID !== "" || GA_ID !== "";
// 8 Dec. 2026: a second tool, outside Google: Vercel Web Analytics, the host's own visit counter. No cookie, nothing
// written in the browser: Vercel tells one visit from another by a hash of the request, dropped after 24 hours. It runs
// under the SAME accord as Google Analytics (components/consent/Comptage.tsx): nothing of it is requested before
// « Accepter », nothing leaves after « Refuser ». It rides with Google's measure only (NEXT_PUBLIC_GTM_ID="" switches
// both off). It must first be switched on in the Vercel project (Analytics → Enable), which adds the
// /_vercel/insights/* routes at the next deployment: until then leave it off, or its script answers 404 and the pages
// name a tool that does not run. NEXT_PUBLIC_COMPTAGE="1" at build installs it.
/** True once the host's counter is installed too. */
export const COMPTAGE_INSTALLE = MESURE_INSTALLEE && /^(1|true|yes)$/i.test((process.env.NEXT_PUBLIC_COMPTAGE ?? "").trim());
/** The counter's name, as the pages write it. */
export const COMPTAGE_OUTIL = "Vercel Web Analytics";
/** Every installed tool, by its product name. */
export const MESURE_OUTILS: readonly string[] = MESURE_INSTALLEE ? ["Google Analytics", ...(COMPTAGE_INSTALLE ? [COMPTAGE_OUTIL] : [])] : [];
/** The tools’ names in one phrase, shown in the note and the dialog once installed (« A », or « A et B »). */
export const MESURE_OUTIL: string | null = MESURE_OUTILS.length ? MESURE_OUTILS.join(" et ") : null;
/** Bump when the categories or the tools change: earlier answers no longer count (2: Google Analytics installed;
 *  3: the host's counter beside it, everyone is asked again with both tools named). */
export const CONSENT_VERSION = !MESURE_INSTALLEE ? 1 : COMPTAGE_INSTALLE ? 3 : 2;
/** Once a tool is installed, an answer is kept six months, then asked again (CNIL recommendation). */
const ANSWER_LIFE_MS = 182 * 24 * 3600 * 1000;
/** localStorage key (direction §4.11). Listed on the « Cookies » page. */
export const CONSENT_KEY = "mm:note-cookies:v1";
/** Window events: a change of choice, and the request to open the preferences. */
export const CONSENT_EVENT = "mm:consent";
export const CONSENT_OPEN_EVENT = "mm:consent-open";

export type ConsentCategory = "essentiels" | "mesure";
export type Consent = {
  /** Always true: what makes the site work. */
  essentiels: true;
  /** Audience measurement. False unless the visitor turned it on. */
  mesure: boolean;
  /** The visitor has answered (« Compris », a toggle, « Tout refuser » / « Tout accepter »). */
  decided: boolean;
  /** ISO date of the last answer, or null. */
  at: string | null;
};

type Stored = { v: number; mesure: boolean; at: string };

const DEFAULT: Consent = { essentiels: true, mesure: false, decided: false, at: null };
// Storage can be off (private mode, a policy): the answer then lives for this page only.
let memory: Stored | null = null;

function read(): Stored | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw) {
      const data = JSON.parse(raw) as Partial<Stored> | null;
      if (data && data.v === CONSENT_VERSION && typeof data.at === "string") {
        if (MESURE_INSTALLEE && !(Date.now() - Date.parse(data.at) < ANSWER_LIFE_MS)) return null; // six months on: asked again
        return { v: CONSENT_VERSION, mesure: data.mesure === true && MESURE_INSTALLEE, at: data.at };
      }
      return null; // an older version: asked again
    }
  } catch { /* storage off */ }
  return memory;
}

function write(value: Stored) {
  memory = value;
  try { window.localStorage.setItem(CONSENT_KEY, JSON.stringify(value)); } catch { /* storage off: memory only */ }
  window.dispatchEvent(new CustomEvent<Consent>(CONSENT_EVENT, { detail: toConsent(value) }));
}

const toConsent = (s: Stored | null): Consent =>
  s ? { essentiels: true, mesure: s.mesure, decided: true, at: s.at } : { ...DEFAULT };

/** The current answer (server render: the default, undecided, nothing on). */
export function getConsent(): Consent {
  return toConsent(read());
}

/** True when a category may run. « essentiels » is always true. */
export function hasConsent(category: ConsentCategory): boolean {
  return category === "essentiels" ? true : getConsent().mesure;
}

/** Record an answer. `mesure` is ignored (stays false) while no tool is installed. */
export function setConsent(choice: { mesure: boolean }): Consent {
  const value: Stored = { v: CONSENT_VERSION, mesure: MESURE_INSTALLEE && choice.mesure === true, at: new Date().toISOString() };
  write(value);
  return toConsent(value);
}

/** « Compris » on the note: an answer that keeps the current choice (everything optional stays off). */
export function acknowledge(): Consent {
  return setConsent({ mesure: getConsent().mesure });
}

/** Subscribe to changes (this tab, and other tabs through the storage event). Returns the unsubscribe. */
export function onConsentChange(fn: (consent: Consent) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const local = (event: Event) => fn((event as CustomEvent<Consent>).detail ?? getConsent());
  const other = (event: StorageEvent) => { if (event.key === CONSENT_KEY || event.key === null) fn(getConsent()); };
  window.addEventListener(CONSENT_EVENT, local);
  window.addEventListener("storage", other);
  return () => {
    window.removeEventListener(CONSENT_EVENT, local);
    window.removeEventListener("storage", other);
  };
}

/** Open « Gérer les cookies ». The dialog grows out of `origin` when given (desktop). */
export function openConsent(origin?: HTMLElement | null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT, { detail: { origin: origin ?? null } }));
}
