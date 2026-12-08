import { path } from "../../lib/maison";
import { routeMetadata } from "../../lib/seo";
import { TextLink, pillClass } from "../../components/global/ui";
import { STORAGE } from "../../components/consent/storage";
import { COMPTAGE_INSTALLE, COMPTAGE_OUTIL, GA_ID, MESURE_INSTALLEE } from "../../components/consent/consent";
import { LegalPage } from "../../components/legal/LegalPage";
import LiveStorage from "../../components/legal/LiveStorage";
import type { LegalArticle } from "../../components/legal/cahier";

// « Cookies » (direction §4.17, §4.11, §8 G-1). Owner: cahier.
// The table is generated from components/consent/storage.ts (checked against a grep of the code and against
// what a browser really holds after a visit: scratchpad v4/build/build-cahier/check-storage.cjs).
const LEAD = "Ce que ce site garde dans votre navigateur.";

export const metadata = routeMetadata("/cookies/"); // noindex until identityComplete() (lib/seo)

const TYPE = { sessionStorage: "Stockage de session", localStorage: "Stockage local" } as const;

const articles: LegalArticle[] = [
  MESURE_INSTALLEE ? {
    id: "en-bref", title: "Une mesure d’audience, avec votre accord",
    body: <>
      <p>Ce site ne dépose aucun cookie de publicité ni de réseau social. Un seul outil peut en déposer&#8239;: Google Analytics,
        qui compte les visites, et seulement si vous l’acceptez.{COMPTAGE_INSTALLE
          ? <> Le même accord vaut pour un second compteur, {COMPTAGE_OUTIL}, qui ne dépose aucun cookie.</> : null}</p>
      <p>Votre navigateur garde aussi, dans son propre stockage, ce qui fait marcher la visite. Ces informations restent sur
        votre appareil&#8239;: le site ne les transmet à personne.</p>
    </>,
  } : {
    id: "en-bref", title: "Aucun cookie de suivi",
    body: <>
      <p>Ce site ne dépose aucun cookie&#8239;: ni publicité, ni mesure d’audience, ni bouton de réseau social.</p>
      <p>Votre navigateur garde seulement, dans son propre stockage, ce qui fait marcher la visite. Ces informations restent sur
        votre appareil&#8239;: le site ne les transmet à personne.</p>
    </>,
  },
  {
    id: "stockage", title: "Ce que garde votre navigateur", short: "Ce que garde votre navigateur",
    body: <>
      <div className="cahier-table-wrap">
        <table className="cahier-table">
          <caption>{STORAGE.length} informations, toutes nécessaires à une fonction que vous utilisez.</caption>
          <thead>
            <tr><th scope="col">Nom</th><th scope="col">À quoi il sert</th><th scope="col">Durée</th></tr>
          </thead>
          <tbody>
            {STORAGE.map(s => <tr key={s.name}>
              <td><span className="cahier-table__key">{s.name.split(":").map((part, i, all) => <span key={i}>{part}{i < all.length - 1 ? <>:<wbr/></> : null}</span>)}</span><span className="cahier-table__type">{TYPE[s.type]}</span></td>
              <td data-label="À quoi il sert">{s.purpose}</td>
              <td data-label="Durée">{s.duration}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p>Ces stockages servent uniquement des fonctions que vous demandez&#8239;: à ce titre, ils ne nécessitent pas votre
        consentement (article 82 de la loi Informatique et Libertés).</p>
    </>,
  },
  {
    id: "maintenant", title: "Dans votre navigateur, maintenant", short: "Dans votre navigateur",
    body: <>
      <p>Voici, lues à l’instant dans votre navigateur, les informations de ce site qu’il garde en ce moment. Vous pouvez les
        effacer une à une, ou toutes à la fois{MESURE_INSTALLEE
          ? <>. Les cookies de mesure d’audience, si vous les avez acceptés, se retirent avec «&#8239;Gérer les cookies&#8239;».</>
          : <>&#8239;: rien d’autre n’est conservé ailleurs.</>}</p>
      <LiveStorage/>
    </>,
  },
  MESURE_INSTALLEE ? {
    id: "mesure-audience", title: "Mesure d’audience",
    body: <>
      <p>Si vous l’acceptez, Google Analytics mesure la fréquentation du site&#8239;: pages vues, durée des visites, type d’appareil
        et de navigateur, ville approximative. La Maison s’en sert pour savoir ce qui est lu et améliorer le site, rien
        d’autre&#8239;: ni publicité, ni recoupement avec d’autres sites.</p>
      <div className="cahier-table-wrap">
        <table className="cahier-table">
          <caption>Les deux cookies de Google Analytics, déposés seulement après votre accord.</caption>
          <thead>
            <tr><th scope="col">Nom</th><th scope="col">À quoi il sert</th><th scope="col">Durée</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><span className="cahier-table__key">_ga</span><span className="cahier-table__type">Cookie</span></td>
              <td data-label="À quoi il sert">Distinguer deux visites, sans savoir qui vous êtes.</td>
              <td data-label="Durée">13 mois au plus</td>
            </tr>
            <tr>
              <td><span className="cahier-table__key">_ga_{GA_ID ? GA_ID.slice(2) : "…"}</span><span className="cahier-table__type">Cookie</span></td>
              <td data-label="À quoi il sert">Garder le fil d’une même visite.</td>
              <td data-label="Durée">13 mois au plus</td>
            </tr>
          </tbody>
        </table>
      </div>
      {/* (8 Dec. 2026: the host's counter, under the same accord; what it reads is Vercel's own published list) */}
      {COMPTAGE_INSTALLE
        ? <p>Le même accord vaut pour {COMPTAGE_OUTIL}, le compteur de visites de l’hébergeur du site. Il ne dépose aucun cookie
          et n’écrit rien dans votre navigateur&#8239;: il compte les pages lues et relève le site d’où vous venez, le pays, la région
          et la ville approximative, le type d’appareil et de navigateur.</p>
        : null}
      <p>Si vous refusez, rien n’est chargé&#8239;: ni script de {COMPTAGE_INSTALLE ? "mesure" : "Google"}, ni cookie. Vous pouvez retirer votre accord à tout moment
        avec «&#8239;Gérer les cookies&#8239;»&#8239;: la mesure s’arrête et ses cookies sont effacés. La page{" "}
        <a href={path("/confidentialite/")}>Confidentialité</a> détaille ce traitement.</p>
    </>,
  } : {
    id: "mesure-audience", title: "Mesure d’audience",
    body: <p>Aucun outil de mesure d’audience n’est installé. Si la Maison en ajoute un, il ne se chargera qu’après votre accord,
      et cette page sera mise à jour.</p>,
  },
  {
    id: "contenus-tiers", title: "Contenus d’autres sites", short: "Contenus d’autres sites",
    body: <p>Aucune vidéo, carte ou publication d’un autre site n’est intégrée aux pages. Les liens vers d’autres sites, depuis la
      page des repérages par exemple, s’ouvrent chez eux&#8239;: leurs propres règles s’appliquent alors.</p>,
  },
  {
    id: "vos-choix", title: "Vos choix",
    body: <>
      <p>Vous pouvez relire et modifier vos choix à tout moment. Vous pouvez aussi effacer ces informations depuis les réglages de
        votre navigateur (données des sites)&#8239;; celles du stockage de session s’effacent d’elles-mêmes à la fermeture de l’onglet.</p>
      <div className="cahier-action">
        <button type="button" className={pillClass("ink")} data-consent-open="" aria-haspopup="dialog">
          <span className="pill__label">Gérer les cookies</span>
        </button>
        <TextLink kind="go" href={path("/confidentialite/")}>Confidentialité</TextLink>
      </div>
    </>,
  },
];

export default function Page() {
  return <LegalPage slug="cookies" title="Cookies" lead={LEAD} articles={articles}/>;
}
