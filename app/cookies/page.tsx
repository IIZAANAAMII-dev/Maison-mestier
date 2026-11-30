import { path } from "../../lib/maison";
import { routeMetadata } from "../../lib/seo";
import { TextLink, pillClass } from "../../components/global/ui";
import { STORAGE } from "../../components/consent/storage";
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
  {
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
        effacer une à une, ou toutes à la fois&#8239;: rien d’autre n’est conservé ailleurs.</p>
      <LiveStorage/>
    </>,
  },
  {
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
