/* ════════════════════════════════════════════════════════════════════
   « Le cahier »: the reading page of the four legal documents (direction §4.17). Owner: cahier.
   « Lisible, trouvable, fiable. » A document, not a brand page: the craft is in the type and the navigation.
   · Porcelain. The title (.t-statement), one sentence (.t-lead), the four documents as a segmented row, the
     date of the last update (an « À compléter »). Between the four documents the route is a .3 s crossfade with
     the header and the switch held still; the paper thumb glides to the new document (app/legal.css, VT).
   · Desktop: a sticky table of contents on columns 1–3 (scroll-spy: the active article in ink with a 2 px
     Maison red bar; a hairline that fills with the reading); article numbers hanging in column 4; the text on
     columns 5–10, 17 / 1.65, about 68 characters, hyphenated.
   · Below 1024: the index becomes a « Sommaire » glass pill in the thumb zone (it fills as you read) that
     opens a sheet. Motion: none in the text; the title arrives by lines after a panel route (CahierTitle);
     anchors glide.
   · Print: ink on white, no chrome, the numbers inline, URLs after links (app/legal.css).
   · Desktop: one small drawing of what the page says sits beside the lead, in the right columns, and draws itself
     once on arrival (CahierDessin, placement K1, audit #16). The reading column never gets one.
   Every missing fact is an <ACompleter/>. The draft notice says a lawyer must review the text.
   ════════════════════════════════════════════════════════════════════ */
import { Fragment, cloneElement, isValidElement, type ReactNode } from "react";
import { path } from "../../lib/maison";
import { ACompleter } from "../graphics";
import { CAHIER, type CahierSlug, type LegalArticle } from "./cahier";
import CahierTitle from "./CahierTitle";
import CahierDessin from "./CahierDessin";
import LegalToc from "./LegalToc";
import type { PlanDessin } from "../dessins/types";
import { PLAN_CONSTRUCTION_M } from "../dessins/ConstructionDuM";
import { PLAN_CAHIER_CONFIDENTIALITE } from "../dessins/CahierConfidentialite";
import { PLAN_CAHIER_CGV } from "../dessins/CahierCgv";
import { PLAN_CAHIER_COOKIES } from "../dessins/CahierCookies";
import "../../app/legal.css";

/* Names never break across lines nor hyphenate (direction §2.6 rule 6: the brand name in .nh): the reading
   text is hyphenated, and « Mai-son Mestier », « Newsrea-der » or « Informa-tique » would read as typos. */
const NAMES = /(Maison Mestier|Informatique et Libertés|Production Type|Newsreader|\bInter\b)/;
function keepNames(node: ReactNode): ReactNode {
  if (typeof node === "string") {
    if (!NAMES.test(node)) return node;
    return node.split(NAMES).map((part, i) => i % 2 ? <span key={i} className="nh">{part}</span> : part);
  }
  if (Array.isArray(node)) return node.map((n, i) => <Fragment key={i}>{keepNames(n)}</Fragment>);
  if (isValidElement<{ children?: ReactNode; className?: string }>(node) && (typeof node.type === "string" || node.type === Fragment)
    && node.props.children !== undefined && !String(node.props.className ?? "").includes("nh")) {
    return cloneElement(node, undefined, keepNames(node.props.children));
  }
  return node;
}

const NNBSP = " ";

/* The header's drawing per document (the same choice as DESSINS_CAHIER in components/dessins). Its plan is built
   here, on the server, and handed to the client renderer: the page's script carries no drawing code. `informative`:
   the drawing says what the header does not (the path of a brief, the steps of a project), so it has a name; the
   M and the browser's drawer repeat the page's title and lead, so they are hidden from assistive technologies. */
const DESSIN: Record<CahierSlug, { plan: PlanDessin; informative: boolean }> = {
  "mentions-legales": { plan: PLAN_CONSTRUCTION_M, informative: false },
  confidentialite: { plan: PLAN_CAHIER_CONFIDENTIALITE, informative: true },
  cgv: { plan: PLAN_CAHIER_CGV, informative: true },
  cookies: { plan: PLAN_CAHIER_COOKIES, informative: false },
};

export function LegalPage({ slug, title, lead, articles, draft }: {
  slug: CahierSlug;
  title: string;
  lead: string;
  articles: LegalArticle[];
  /** The notice above article 1 (default: the lawyer review notice). */
  draft?: ReactNode;
}) {
  const index = articles.map(a => ({ id: a.id, title: a.short ?? a.title }));
  const dessin = DESSIN[slug];
  return <main id="contenu" tabIndex={-1} className="cahier" data-section="cahier" data-hour="jour">
    <header className={"wrap cahier-head" + (dessin ? " cahier-head--dessin" : "")}>
      <CahierTitle>{title}</CahierTitle>
      <p className="t-lead cahier-lead">{lead}</p>
      {dessin && <CahierDessin plan={dessin.plan} informative={dessin.informative}/>}
      <div className="cahier-meta">
        <nav className="cahier-docs" aria-label="Le cahier" data-print="none">
          <ul className="cahier-docs__list">
            {CAHIER.map(d => <li key={d.slug}>
              <a className="cahier-docs__item" href={path(d.href)} aria-current={d.slug === slug ? "page" : undefined}
                aria-label={d.short !== d.title ? d.title : undefined} data-transition="fade">
                <span className="cahier-docs__label" data-doc={d.slug}>{d.short}</span>
              </a>
            </li>)}
          </ul>
        </nav>
        <p className="cahier-updated t-caption">
          <span className="cahier-updated__label">Dernière mise à jour{NNBSP}:</span>{" "}
          <ACompleter field="Date de la dernière mise à jour" label="À compléter" hint="La date à laquelle la Maison valide ce texte."/>
        </p>
      </div>
    </header>

    <div className="wrap cahier-body">
      <LegalToc articles={index} current={slug}/>
      <div className="cahier-text" id="cahier-texte">
        <aside className="cahier-draft" aria-label="Projet de texte">
          {draft ? keepNames(draft) : <p><strong>Projet de texte.</strong> Il décrit le site tel qu’il est et doit être relu par un avocat,
            puis complété par Maison Mestier, avant la mise en ligne. Chaque information manquante est signalée{" "}
            <span className="nh">«{NNBSP}À compléter{NNBSP}»</span>.</p>}
        </aside>
        {articles.map((a, i) => <section key={a.id} className="cahier-article" id={a.id} aria-labelledby={a.id + "-t"}>
          <p className="cahier-article__n t-caption" aria-hidden="true">Article {i + 1}</p>
          <h2 className="t-title cahier-article__title" id={a.id + "-t"}>
            <span className="sr-only">Article {i + 1}{NNBSP}: </span>{a.title}
          </h2>
          <div className="cahier-article__body">{keepNames(a.body)}</div>
        </section>)}
      </div>
    </div>
  </main>;
}

/** A list of facts (identity of the publisher, the host…): a paper card with e0 rows. */
export function Facts({ rows, label }: { rows: [string, ReactNode][]; label?: string }) {
  return <dl className="facts sq cahier-facts" aria-label={label}>
    {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
  </dl>;
}

/** « À compléter » inside a facts card: the row names the field, the pill says it is missing. */
export function Missing({ field, hint }: { field: string; hint?: string }) {
  return <ACompleter field={field} label="À compléter" hint={hint ?? `${field}\u202F: à fournir par Maison Mestier avant la mise en ligne.`}/>;
}
