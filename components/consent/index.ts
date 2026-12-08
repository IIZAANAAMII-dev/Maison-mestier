// The consent API (direction §4.11, §6.2). Owner: cahier. See ./consent.ts for the rules.
export {
  getConsent, hasConsent, setConsent, acknowledge, onConsentChange, openConsent,
  MESURE_INSTALLEE, MESURE_OUTIL, MESURE_OUTILS, COMPTAGE_INSTALLE, COMPTAGE_OUTIL, CONSENT_VERSION, CONSENT_KEY, CONSENT_EVENT, CONSENT_OPEN_EVENT,
  type Consent, type ConsentCategory,
} from "./consent";
export { STORAGE, type StorageEntry } from "./storage";
