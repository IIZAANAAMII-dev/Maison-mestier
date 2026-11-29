import type { Metadata } from "next";
import { path } from "../lib/maison";
import "./perdu.css";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false } };

function Roll({ children }: { children: string }) {
  return <span className="mm-roll" data-text={children}><span>{children}</span></span>;
}

export default function NotFound() {
  return <main id="contenu" tabIndex={-1} className="lost-page" data-header="light">
    <div className="lost-stage" aria-hidden="true">
      <div className="lost-code">
        <span className="lost-digit"><span>4</span></span>
        <span className="lost-seal">
          <span className="lost-seal-wax"><img src={path("/charte/monogramme-ivoire.svg")} width="646" height="504" alt=""/></span>
          <span className="lost-seal-ring"/>
        </span>
        <span className="lost-digit"><span>4</span></span>
      </div>
      <svg className="lost-postmark" viewBox="0 0 200 200">
        <defs><path id="lost-arc" d="M100 100 m-74 0 a74 74 0 1 1 148 0 a74 74 0 1 1 -148 0"/></defs>
        <circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="60"/>
        <text><textPath href="#lost-arc" startOffset="0">N’habite pas à l’adresse indiquée · Retour ·</textPath></text>
        <text className="lost-postmark-mid" x="100" y="96" textAnchor="middle">Retour à</text>
        <text className="lost-postmark-mid" x="100" y="118" textAnchor="middle">l’expéditeur</text>
      </svg>
    </div>
    <div className="lost-copy">
      <p className="t-label lost-label"><span className="lost-dot" aria-hidden="true"/>Page introuvable · 404</p>
      <h1 className="lost-title">Retrouver <i>la Maison.</i></h1>
      <p className="lost-text">Cette adresse ne mène à aucune page. Le carnet des ateliers reste ouvert.</p>
      <nav className="lost-actions" aria-label="Reprendre la visite">
        <a className="mm-btn" href={path("/#ateliers")} data-magnetic="0.3"><span data-magnetic-inner><Roll>Ouvrir le carnet des ateliers</Roll></span></a>
        <a className="mm-link lost-home" href={path("/")}>Retour à l’accueil</a>
      </nav>
    </div>
  </main>;
}
