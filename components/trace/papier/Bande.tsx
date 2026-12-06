"use client";

// « L'épreuve » (Papier & Projet, 6 Dec 2026): the bench of « Du papier à l'écran ».
//
// One strip of laid paper (vergé) carries the three prototypes printed one under the other, like a printer's proof,
// and runs under the page's own scroll (native, 1:1, no script). A screen frame stays over it (sticky). Outside the
// frame the strip reads as paper: a backdrop filter over it turns the pages to ink on vergé. Inside the frame there
// is no filter: the same pages, in colour, lit. The paper and the screen are one layer, so they can never slip
// apart, and each page's own bar (and the application's sidebar) sticks to the top of the screen while the page
// passes under it, as on a real screen (position: sticky, papier.css). On a fine pointer, pointeur.ts writes
// --hx/--hy on the optics ([data-holo]): a reflet crosses the glass and a small circle of the paper lights into
// screen under the pointer.
//
// Phones: the same bench, narrower (the phone layouts, under a phone frame), and the prototype bar in the thumb zone.
// Decorative: the pages are aria-hidden; the section's copy carries the text (Offre.tsx).
import { Fragment, memo, type ReactNode } from "react";
import { ApplicationScreen, MODES, StoreScreen, WebsiteScreen, examples, type Mode } from "../../pavillon/DigitalShowcase";
import "../../pavillon/digital-showcase.css";
import "./papier.css";

const pages: Record<Mode, (compact: boolean) => ReactNode> = {
  // the boutique's product picture receives L'empreinte's flight ([data-dock-target="ecran-produit"], Gallery.tsx)
  store: compact => <StoreScreen compact={compact} on dock/>,
  site: compact => <WebsiteScreen compact={compact} on/>,
  app: compact => <ApplicationScreen compact={compact} on/>,
};

/** A printer's register mark: a circle and its cross (the proof's margin). */
function Repere() {
  return <svg className="pp-repere" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="1"/>
    <path d="M8 0v16M0 8h16" stroke="currentColor" strokeWidth="1"/>
  </svg>;
}

/** The register mark and the name of the page that follows (no number: the house writes no 01 / 02 / 03). */
function Cartouche({ m }: { m: Mode }) {
  return <span className="pp-cartouche"><Repere/><span>{examples[m].label}</span></span>;
}

/** The strip itself (memoised: the prototype shown changes on scroll, the strip never does). */
const Bande = memo(function Bande({ compact }: { compact: boolean }) {
  return <div className="pp-bande" aria-hidden="true">
    <div className="pp-amorce"><Cartouche m="store"/></div>
    {MODES.map((m, i) => <Fragment key={m}>
      {i > 0 && <div className="pp-entre"><Cartouche m={m}/></div>}
      <div className="pp-feuille" data-feuille={m}>{pages[m](compact)}</div>
    </Fragment>)}
    <div className="pp-queue"/>
  </div>;
});

export function Banc({ mode, compact, seg }: { mode: Mode; compact: boolean; seg: ReactNode }) {
  return <div className="pp-banc" data-compact={compact ? "" : undefined}>
    <Bande compact={compact}/>
    <div className="pp-optique" data-holo="">
      <div className="pp-voile" aria-hidden="true"/>
      <div className="pp-reflet" aria-hidden="true"/>
      <div className="pp-cadre" aria-hidden="true">
        {!compact && <span key={mode} className="ds-browser__label pp-cadre__label">{examples[mode].label}</span>}
      </div>
      <div className="pp-seg">{seg}</div>
    </div>
  </div>;
}
