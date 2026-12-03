"use client";

/* « Dans votre navigateur, maintenant » (direction §9.3 P1, ideas/pages §8.3). Owner: cahier.
   The keys of this site that this browser holds right now, read live from sessionStorage and localStorage, each
   with what it is for and « Effacer »; then « Tout effacer ». It proves the note’s sentence instead of asking to be
   believed. Only this site’s own prefixes are read (mestier:, mm:); a key the code writes but components/consent/
   storage.ts does not document shows as « Clé non documentée » (a QA signal: add it to the table).
   States: empty (« Rien pour l’instant… »), erased (toast « Données effacées. », and the honest line about the
   introduction when its keys were among them). Nothing is sent anywhere: a page can only read its own origin. */
import { useCallback, useEffect, useState } from "react";
import { forgetBriefEntries } from "../pavillon/brief-storage";
import { STORAGE } from "../consent/storage";
import { pillClass } from "../global/ui";

type Kind = "sessionStorage" | "localStorage";
type Row = { name: string; type: Kind; purpose: string; known: boolean };

const PREFIXES = ["mestier:", "mm:"];
const TYPE: Record<Kind, string> = { sessionStorage: "Stockage de session", localStorage: "Stockage local" };
const INTRO = ["mestier:trait:vu", "mestier:trait:revu"];
const order = (name: string) => { const i = STORAGE.findIndex(s => s.name === name); return i < 0 ? 99 : i; };

function store(type: Kind): Storage | null {
  try { return window[type]; } catch { return null; }
}

function read(): Row[] {
  const rows: Row[] = [];
  for (const type of ["sessionStorage", "localStorage"] as const) {
    const s = store(type);
    if (!s) continue;
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (!key || !PREFIXES.some(p => key.startsWith(p))) continue;
      const doc = STORAGE.find(e => e.name === key && e.type === type);
      rows.push({ name: key, type, purpose: doc ? doc.purpose : "Clé non documentée.", known: Boolean(doc) });
    }
  }
  return rows.sort((a, b) => order(a.name) - order(b.name));
}

const toast = (message: string) => window.dispatchEvent(new CustomEvent("mm:toast", { detail: { message, tone: "info" } }));

export default function LiveStorage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [introErased, setIntroErased] = useState(false);

  const refresh = useCallback(() => setRows(read()), []);
  useEffect(() => {
    refresh();
    // Another tab, or this page writing (the note, a route flag): read again.
    const onStorage = () => refresh();
    // The contact dialog can create a draft while this very page stays mounted.
    const closed = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.id === "bureau-correspondance") refresh();
    };
    document.addEventListener("close", closed, true);
    window.addEventListener("storage", onStorage);
    window.addEventListener("mm:consent", onStorage);
    window.addEventListener("focus", onStorage);
    return () => {
      document.removeEventListener("close", closed, true);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("mm:consent", onStorage);
      window.removeEventListener("focus", onStorage);
    };
  }, [refresh]);

  const erase = (list: Row[]) => {
    const erased: string[] = [];
    for (const r of list) {
      try {
        const s = store(r.type);
        if (!s) continue;
        s.removeItem(r.name);
        if (r.type === "sessionStorage") erased.push(r.name);
      } catch { /* A browser can disable storage during the visit. */ }
    }
    forgetBriefEntries(erased);
    if (list.some(r => INTRO.includes(r.name))) setIntroErased(true);
    refresh();
    toast("Données effacées.");
  };

  const n = rows?.length ?? 0;
  return <div className="cahier-live" data-pill-guard="" aria-busy={rows === null || undefined}>
    {rows !== null && n > 0
      ? <ul className="cahier-live__list" aria-label="Données de ce site dans votre navigateur">
        {rows.map(r => <li key={r.type + r.name} className="cahier-live__row">
          <div className="cahier-live__id">
            <span className="cahier-live__key">{r.name.split(":").map((part, i, all) => <span key={i}>{part}{i < all.length - 1 ? <>:<wbr/></> : null}</span>)}</span>
            <span className="cahier-live__type">{TYPE[r.type]}{r.known ? "" : " · à documenter"}</span>
          </div>
          <p className="cahier-live__purpose">{r.purpose}</p>
          <button type="button" className="cahier-live__erase" onClick={() => erase([r])}
            aria-label={`Effacer ${r.name}`}>Effacer</button>
        </li>)}
      </ul>
      : <p className="cahier-live__empty" style={rows === null ? { visibility: "hidden" } : undefined}>
        Rien pour l’instant&#8239;: votre navigateur ne garde aucune donnée de ce site.
      </p>}
    {introErased && <p className="cahier-live__note" role="status">L’introduction se rejouera à votre prochaine visite de l’accueil.</p>}
    <div className="cahier-action">
      <button type="button" className={pillClass("tint")} onClick={() => rows && erase(rows)} disabled={n === 0}
        aria-disabled={n === 0 || undefined}>
        <span className="pill__label">Tout effacer</span>
      </button>
    </div>
  </div>;
}
