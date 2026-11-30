// « Les dessins de la Maison » (direction §9.11): fine architectural drawings that draw themselves.
// See README.md for each drawing, its props and where §9.11 places it.
import type { ComponentType } from "react";
import type { DessinProps } from "./types";
import { StandEnPlan } from "./StandEnPlan";
import { StandEnElevation } from "./StandEnElevation";
import { StandEnAxonometrie } from "./StandEnAxonometrie";
import { ComptoirCannelures } from "./ComptoirCannelures";
import { ConstructionDuM } from "./ConstructionDuM";
import { AtelierStands } from "./AtelierStands";
import { AtelierEvenement } from "./AtelierEvenement";
import { AtelierEphemere } from "./AtelierEphemere";
import { AtelierIntendance } from "./AtelierIntendance";
import { AtelierIdentite } from "./AtelierIdentite";
import { AtelierContenu } from "./AtelierContenu";
import { AtelierDigital } from "./AtelierDigital";
import { AtelierVisibilite } from "./AtelierVisibilite";
import { GesteEcouter } from "./GesteEcouter";
import { GesteDonnerForme } from "./GesteDonnerForme";
import { GesteFaireVivre } from "./GesteFaireVivre";
import { EssentielInterlocuteur } from "./EssentielInterlocuteur";
import { EssentielDirection } from "./EssentielDirection";
import { EssentielDetail } from "./EssentielDetail";
import { Quadrillage } from "./Quadrillage";
import { EtudePortique } from "./EtudePortique";
import { EtudeEntracte } from "./EtudeEntracte";
import { EtudeEmpreinte } from "./EtudeEmpreinte";
import { HuitAteliersUnInterlocuteur } from "./HuitAteliersUnInterlocuteur";
import { CahierConfidentialite } from "./CahierConfidentialite";
import { CahierCgv } from "./CahierCgv";
import { CahierCookies } from "./CahierCookies";

export { Dessin } from "./Dessin";
export { animerDessin, type Pilote, type OptionsDessin, type ModeDessin } from "./anime";
export type { DessinProps, Ton, Nature, Trait, Legende, PlanDessin } from "./types";
export { STAND_MESURES, STAND_COMPTOIR } from "./geometrie-stand";
export { planTrait } from "./outils";
export { RELEVE } from "./releve";
export {
  StandEnPlan, StandEnElevation, StandEnAxonometrie, ComptoirCannelures, ConstructionDuM,
  AtelierStands, AtelierEvenement, AtelierEphemere, AtelierIntendance, AtelierIdentite, AtelierContenu, AtelierDigital, AtelierVisibilite,
  GesteEcouter, GesteDonnerForme, GesteFaireVivre,
  EssentielInterlocuteur, EssentielDirection, EssentielDetail,
  Quadrillage,
  EtudePortique, EtudeEntracte, EtudeEmpreinte, HuitAteliersUnInterlocuteur,
  CahierConfidentialite, CahierCgv, CahierCookies,
};
export { PLAN_STAND_PLAN } from "./StandEnPlan";
export { PLAN_STAND_ELEVATION } from "./StandEnElevation";
export { PLAN_STAND_AXONOMETRIE } from "./StandEnAxonometrie";
export { PLAN_COMPTOIR_CANNELURES } from "./ComptoirCannelures";
export { PLAN_CONSTRUCTION_M } from "./ConstructionDuM";
export { PLAN_ATELIER_STANDS } from "./AtelierStands";
export { PLAN_ATELIER_EVENEMENT } from "./AtelierEvenement";
export { PLAN_ATELIER_EPHEMERE } from "./AtelierEphemere";
export { PLAN_ATELIER_INTENDANCE } from "./AtelierIntendance";
export { PLAN_ATELIER_IDENTITE } from "./AtelierIdentite";
export { PLAN_ATELIER_CONTENU } from "./AtelierContenu";
export { PLAN_ATELIER_DIGITAL } from "./AtelierDigital";
export { PLAN_ATELIER_VISIBILITE } from "./AtelierVisibilite";
export { PLAN_GESTE_ECOUTER } from "./GesteEcouter";
export { PLAN_GESTE_DONNER_FORME } from "./GesteDonnerForme";
export { PLAN_GESTE_FAIRE_VIVRE } from "./GesteFaireVivre";
export { PLAN_ESSENTIEL_INTERLOCUTEUR } from "./EssentielInterlocuteur";
export { PLAN_ESSENTIEL_DIRECTION } from "./EssentielDirection";
export { PLAN_ESSENTIEL_DETAIL } from "./EssentielDetail";
export { PLAN_QUADRILLAGE } from "./Quadrillage";
export { PLAN_ETUDE_PORTIQUE } from "./EtudePortique";
export { PLAN_ETUDE_ENTRACTE } from "./EtudeEntracte";
export { PLAN_ETUDE_EMPREINTE } from "./EtudeEmpreinte";
export { PLAN_HUIT_ATELIERS } from "./HuitAteliersUnInterlocuteur";
export { PLAN_CAHIER_CONFIDENTIALITE } from "./CahierConfidentialite";
export { PLAN_CAHIER_CGV } from "./CahierCgv";
export { PLAN_CAHIER_COOKIES } from "./CahierCookies";

type D = ComponentType<DessinProps>;

/** One drawing per atelier, by the slug of lib/ateliers.json. */
export const DESSINS_ATELIERS: Readonly<Record<string, D>> = {
  "stands-salons": AtelierStands,
  evenement: AtelierEvenement,
  ephemere: AtelierEphemere,
  intendance: AtelierIntendance,
  identite: AtelierIdentite,
  contenu: AtelierContenu,
  digital: AtelierDigital,
  visibilite: AtelierVisibilite,
};

/** « Un projet, trois gestes. », in order: Écouter, Donner forme, Faire vivre. */
export const DESSINS_GESTES: readonly D[] = [GesteEcouter, GesteDonnerForme, GesteFaireVivre];

/** « Nos essentiels », in order: one interlocutor, one direction, the last detail. */
export const DESSINS_ESSENTIELS: readonly D[] = [EssentielInterlocuteur, EssentielDirection, EssentielDetail];

/** The three études' sketches, by the slugs of ETUDE_ORDER (app/recherches/[slug]/data.ts), traced on their photographs. */
export const DESSINS_ETUDES: Readonly<Record<string, D>> = {
  "le-portique": EtudePortique,
  lentracte: EtudeEntracte,
  lempreinte: EtudeEmpreinte,
};

/** The legal pages' header drawings (the cahier), by the page's slug. */
export const DESSINS_CAHIER: Readonly<Record<string, D>> = {
  "mentions-legales": ConstructionDuM,
  confidentialite: CahierConfidentialite,
  cgv: CahierCgv,
  cookies: CahierCookies,
};
