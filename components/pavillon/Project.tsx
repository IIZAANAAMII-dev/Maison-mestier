"use client";

/* ════════════════════════════════════════════════════════════════════
   « Votre projet » (direction §4.6) and the brief dialog « Un projet avec Maison Mestier » (§4.10).
   Owner: correspondance.

   The red room: a lacquer sheet that rises over the numérique (« monter », recede .95 / .42), asks one question
   in three Apple-style steps, writes a paper summary card live (P+1.5, ≤ 4 px drift), opens the visitor’s own
   mail client with the message ready (nothing is sent by this site), then lifts off the colophon (« lever »).
   Phones: one column, the summary becomes a bar in the thumb zone (it waits for the title) and a bottom sheet.
   The room is a bath of deep lacquer with light (§9.17): over the static field, one pool of light crosses it with
   the scroll and breathes while the page rests (.projet-lumiere). Its spacing follows §9.19 (correspondance.css).

   The dialog (every page but the home’s red room: data-brief-open, data-brief-atelier="<slug>"): a native modal
   <dialog>. Desktop: the paper card grows out of its button (clip, .8 s mm-sheet), the page recedes .965 and
   dims .45; two steps (compose → « Relecture »), crossfade + 12 px, never sideways; it closes ×1.45 faster.
   Phones: a bottom sheet with a grabber, drag down to dismiss, the action sticky above the safe area.

   The brief is the house’s three gestures (§9.14): « Écouter : votre projet » (the project, in the visitor’s
   words), « Donner forme : vos choix » (the ateliers), « Faire vivre : le brouillon » (how to reply, the message read
   back, the mail client). The red room shows the three on one page, each under its gesture, and keeps one drawing
   at most: the stand lit on its opening day once the message is prepared (placement C2). The dialog walks them
   one at a time (« Étape 1 sur 3 »), each named and drawn by its small gesture drawing, which draws itself when
   its step arrives; the three sit on one line and count as one drawing (placement R1).

   Engineering kept from v3: KeepAtelier, the session draft (sessionStorage), the atelier pre-selection,
   the mailto composition, copy address, markModal, focus return.
   ════════════════════════════════════════════════════════════════════ */

import {
  useCallback, useEffect, useId, useRef, useState,
  type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { carnetAteliers, path } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import {
  DUR, EASE, MQ, STAGGER, ScrollTrigger, depthScene, gsap, isMobile, lineDelays, lockScroll, markModal,
  prefersReducedMotion, recede, scrollToTarget, sheetClose, sheetFrom, splitText, unlockScroll, useMotion,
} from "../../lib/motion";
import { offres } from "../../lib/offres";
import { draftKey, selectionKey, briefChange, selectionChange, stored, save } from "./brief-storage";
import { Chip, ChipGroup, CopyButton, UiIcon, pillClass } from "../global/ui";
import type { Pilote } from "../dessins/anime";
import { GesteEcouter } from "../dessins/GesteEcouter";
import { GesteDonnerForme } from "../dessins/GesteDonnerForme";
import { GesteFaireVivre } from "../dessins/GesteFaireVivre";
import { LOGO_M_BOX, LOGO_M_PATH } from "../graphics/paths";
import { Monogram } from "../graphics/Monogram";
import { dernierTrait } from "../trace/passages/dernier-trait";
import "./correspondance.css";

/* ── Storage (the keys are listed on the « Cookies » page: keep them) ─────────────────────────────── */
const NNBSP = " ";
const SUBJECT = "Un projet avec Maison Mestier";

// The four ateliers of the Trello only (the brand and the coordination come with every project: they are not chosen)
const PRIMARY: { slug: string; name: string }[] = offres.map(({ slug, label }) => ({ slug, name: label }));
const ATELIERS = [...PRIMARY];
const VALID = new Set(ATELIERS.map(a => a.slug));
// The offers' slugs before 6 Dec 2026 (vercel.json redirects their pages): a selection saved in this tab or an old
// « ?atelier= » link keeps its atelier.
const ALIAS: Record<string, string> = { "stands-salons": "salons", evenement: "lancements", ephemere: "lieux" };
const canon = <T extends string | null>(slug: T): T => (slug && ALIAS[slug] ? ALIAS[slug] : slug) as T;
const nameOf = (slug: string) => ATELIERS.find(a => a.slug === slug)?.name ?? slug;
/** French high punctuation takes a narrow no-break space (U+202F), whatever the source typed. */
const typo = (t: string) => t.replace(/[ \u00A0]([?!:;])/g, NNBSP + "$1");
/** Each atelier’s own invitation (ateliers.json `cta`, §9.3 P1): the project prompt when exactly one is ticked. */
const CTA = new Map(carnetAteliers.map(a => [a.slug, typo(a.cta)]));
const PROMPT = `Dites-nous ce que vous préparez, même si ce n’est encore qu’une idée.`;
const promptFor = (b: Brief) => (!b.unsure && b.slugs.length === 1 && CTA.get(b.slugs[0])) || PROMPT;

/** The three gestures of the house, as the brief’s three steps (§9.14). */
const GESTES = [
  { name: "Écouter", what: "votre projet", Dessin: GesteEcouter },
  { name: "Donner forme", what: "vos choix", Dessin: GesteDonnerForme },
  { name: "Faire vivre", what: "le brouillon", Dessin: GesteFaireVivre },
] as const;
type Pas = 0 | 1 | 2;
const gesteLabel = (i: number) => `${GESTES[i].name}${NNBSP}: ${GESTES[i].what}`;

type Draft = { message: string; name: string; email: string; unsure: boolean };
type Brief = Draft & { slugs: string[] };
type Field = "message" | "name" | "email";
type Errors = Partial<Record<Field, string | null>>;
const EMPTY: Brief = { message: "", name: "", email: "", unsure: false, slugs: [] };

function selected(): string[] {
  const value = stored<unknown>(selectionKey, []);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}
function readBrief(): Brief {
  const d = stored<Partial<Draft> & { slugs?: unknown }>(draftKey, {});
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const slugs = [...new Set(selected().map(canon))].filter(s => VALID.has(s));
  return { message: text(d.message), name: text(d.name), email: text(d.email), unsure: d.unsure === true && !slugs.length, slugs };
}
function writeBrief(b: Brief, source: string, slugsChanged: boolean) {
  save(draftKey, { message: b.message, name: b.name, email: b.email, unsure: b.unsure, slugs: b.slugs });
  if (slugsChanged) save(selectionKey, b.slugs);
  window.dispatchEvent(new CustomEvent(briefChange, { detail: { source } }));
  if (slugsChanged) window.dispatchEvent(new Event(selectionChange));
}

/** A site address as typed (« monsite.fr », « https://… »): trimmed, ≤ 200 characters, given a scheme when it has a domain. */
export function siteAddress(raw: string | null | undefined) {
  const v = (raw ?? "").trim().replace(/\s+/g, "").slice(0, 200);
  if (!v || /^https?:\/\//i.test(v)) return v;
  return /^[^/@]+\.[a-z]{2,}(\/|$)/i.test(v) ? "https://" + v : v;
}

/**
 * A line added to the brief from elsewhere (the Digital cover’s « premier regard »: the visitor’s site), with its
 * atelier ticked. The same line is never written twice; the dialog and the red room read the draft on mestier:brief.
 */
export function addToBrief(line: string, atelier?: string) {
  const b = readBrief();
  const text = line.trim();
  const message = !text || b.message.includes(text) ? b.message : (b.message.trim() ? b.message.trimEnd() + "\n" : "") + text;
  const tick = !!atelier && VALID.has(atelier) && !b.slugs.includes(atelier);
  writeBrief({ ...b, message, slugs: tick ? [...b.slugs, atelier!] : b.slugs, unsure: tick ? false : b.unsure }, "regard", tick);
}
export const siteLine = (address: string) => `Notre site actuel${NNBSP}: ${address}`;

/** One draft shared by the red room, the dialog and KeepAtelier (same tab), kept for the session. */
function useBrief() {
  const source = useId();
  const [brief, setBrief] = useState<Brief>(EMPTY);
  const ref = useRef<Brief>(EMPTY);
  useEffect(() => {
    const sync = (event?: Event) => {
      if (event instanceof CustomEvent && (event.detail as { source?: string } | null)?.source === source) return;
      const next = readBrief();
      ref.current = next;
      setBrief(next);
    };
    sync();
    window.addEventListener(briefChange, sync);
    window.addEventListener(selectionChange, sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener(briefChange, sync);
      window.removeEventListener(selectionChange, sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [source]);
  const update = useCallback((patch: Partial<Brief>) => {
    const prev = ref.current;
    const next = { ...prev, ...patch };
    ref.current = next;
    setBrief(next);
    writeBrief(next, source, patch.slugs !== undefined && patch.slugs.join() !== prev.slugs.join());
  }, [source]);
  const read = useCallback(() => ref.current, []);
  return { brief, update, read };
}

/* ── Validation (one sentence that says what to fix; on leaving a field, never while typing) ───────── */
function check(field: Field, value: string): string | null {
  const v = value.trim();
  if (field === "message") return v ? null : "Écrivez quelques mots, même une simple idée.";
  if (field === "email") {
    if (!v) return null; // the reply can go to the address the message is sent from
    if (!v.includes("@")) return `Ajoutez le «${NNBSP}@${NNBSP}» de votre adresse.`;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : "Vérifiez la fin de votre adresse.";
  }
  return null;
}
const FIELDS: Field[] = ["message", "name", "email"];
const allErrors = (b: Brief): Errors => ({ message: check("message", b.message), name: check("name", b.name), email: check("email", b.email) });

/* ── The message ───────────────────────────────────────────────────────────────────────────────────── */
function compose(b: Brief) {
  const lines = ["Bonjour Maison Mestier,", "", b.message.trim()];
  if (b.unsure) lines.push("", `Ateliers${NNBSP}: je ne sais pas encore.`);
  else if (b.slugs.length) lines.push("", `Ateliers${NNBSP}: ${b.slugs.map(nameOf).join(", ")}.`);
  const sign = [b.name.trim(), b.email.trim()].filter(Boolean);
  if (sign.length) lines.push("", ...sign);
  return lines.join("\n");
}
const mailto = (body: string) =>
  "mailto:" + studioEmail + "?subject=" + encodeURIComponent(SUBJECT) + "&body=" + encodeURIComponent(body.replace(/\n/g, "\r\n"));
const snippet = (text: string, n: number) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > n ? t.slice(0, n - 1).replace(/[\s,;.:]+\S*$/, "") + "…" : t;
};
const toast = (message: string) => window.dispatchEvent(new CustomEvent("mm:toast", { detail: { message, tone: "info" } }));
const CONTACT_ENDPOINT = (process.env.NEXT_PUBLIC_CONTACT_ENDPOINT || "").trim();
const openMail = (href: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.rel = "noopener";
  a.setAttribute("data-transition", "none");
  a.style.display = "none";
  (document.querySelector("dialog[open]") ?? document.body).append(a);
  a.click();
  a.remove();
};
async function deliverBrief(b: Brief, body: string) {
  if (!CONTACT_ENDPOINT) {
    openMail(mailto(body));
    // (nothing tells the page whether a mail client opened: the toast never claims it did)
    toast("Message préparé. Si votre messagerie ne s’ouvre pas, copiez-le.");
    return;
  }
  try {
    const res = await fetch(CONTACT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        subject: SUBJECT,
        name: b.name.trim(),
        email: b.email.trim(),
        ateliers: b.unsure ? ["À définir"] : b.slugs.map(nameOf),
        message: b.message.trim(),
        body,
      }),
    });
    if (res.ok) {
      toast("Message envoyé à la Maison.");
      return;
    }
  } catch { /* fallback to mailto below */ }
  openMail(mailto(body));
  toast("Message préparé. Votre messagerie s’ouvre.");
}

/* ════════════════════════════════════════════════════════════════════
   The three steps (shared by the red room and the dialog)
   ════════════════════════════════════════════════════════════════════ */
type StepsProps = {
  id: string;
  brief: Brief;
  update: (patch: Partial<Brief>) => void;
  errors: Errors;
  setErrors: (fn: (e: Errors) => Errors) => void;
  dirty: React.MutableRefObject<Partial<Record<Field, boolean>>>;
  onEdit?: () => void;
  reveal?: boolean;
};

function BriefField({ id, label, labelledBy, helpId, error, ok, multiline, value, onValue, onLeave, ...input }: {
  id: string; label?: string; labelledBy?: string; helpId?: string; error?: string | null; ok?: boolean; multiline?: boolean;
  value: string; onValue: (v: string) => void; onLeave: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "id">) {
  const area = useRef<HTMLTextAreaElement>(null);
  // field-sizing: content where supported; otherwise grow by script (up to 8 lines, CSS max-height).
  const grow = useCallback(() => {
    const el = area.current;
    if (!el || (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content"))) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, []);
  useEffect(grow, [grow, value]);
  const described = [helpId, error && id + "-error"].filter(Boolean).join(" ") || undefined;
  const common = {
    id, "aria-invalid": error ? true : undefined, "aria-describedby": described, "aria-labelledby": labelledBy,
    // (the project text is the form's one required field: announced as such, the form keeps its own messages)
    "aria-required": multiline ? true : undefined,
    className: "brief-input" + (multiline ? " brief-input--area" : ""),
  };
  return <div className="brief-field" data-error={error ? "" : undefined}>
    {label && <label className="brief-label t-caption" htmlFor={id}>{label}</label>}
    <div className="brief-control">
      {multiline
        ? <textarea ref={area} {...common} rows={2} maxLength={4000} value={value} placeholder={input.placeholder}
          enterKeyHint="next" onChange={e => onValue(e.currentTarget.value)} onBlur={e => onLeave(e.currentTarget.value)}/>
        : <input {...input} {...common} value={value} onChange={e => onValue(e.currentTarget.value)} onBlur={e => onLeave(e.currentTarget.value)}/>}
      <span className="brief-ok" data-on={ok ? "" : undefined} aria-hidden="true"><UiIcon name="valider"/></span>
    </div>
    <p className="brief-error t-caption" id={id + "-error"} aria-live="polite">
      {error ? <><UiIcon name="alerte"/><span>{error}</span></> : null}
    </p>
  </div>;
}

/**
 * The brief’s steps, in the order of the gestures: 0 « Écouter » the project, 1 « Donner forme » the ateliers,
 * 2 « Faire vivre » the contact. `only` shows one of them (the dialog); `gestes` writes each gesture above its
 * question (the red room).
 */
function BriefSteps({ id, brief, update, errors, setErrors, dirty, onEdit, reveal, plain, only, gestes }: StepsProps & { plain?: boolean; only?: Pas; gestes?: boolean }) {
  // The dialog repeats the red room's three steps: there they are headings for assistive tech only (role), so the
  // page's HTML carries one set of step titles (SEO §9.6).
  const H = ({ n, children }: { n: number; children: ReactNode }) => plain
    ? <p className="brief-step__title t-title" id={id + "-s" + n} role="heading" aria-level={3}>{children}</p>
    : <h3 className="brief-step__title t-title" id={id + "-s" + n}>{children}</h3>;
  const edit = (patch: Partial<Brief>) => { update(patch); onEdit?.(); };
  const toggle = (slug: string) => {
    const has = brief.slugs.includes(slug);
    edit({ slugs: has ? brief.slugs.filter(s => s !== slug) : [...brief.slugs, slug], unsure: false });
  };
  // « Je ne sais pas encore » and a choice of ateliers exclude each other.
  const unsure = () => edit({ unsure: !brief.unsure, slugs: brief.unsure ? brief.slugs : [] });
  const type = (field: Field) => (v: string) => {
    dirty.current[field] = true;
    edit({ [field]: v } as Partial<Brief>);
    // While typing an error may only clear, never appear.
    if (errors[field] && !check(field, v)) setErrors(e => ({ ...e, [field]: null }));
  };
  const leave = (field: Field) => (v: string) => {
    if (field === "message" && !dirty.current.message) return; // tabbing through an untouched field is not an error
    setErrors(e => ({ ...e, [field]: check(field, v) }));
  };
  const r = reveal ? { "data-reveal": "rise" } : {};
  const emailOk = Boolean(brief.email.trim()) && !check("email", brief.email);
  const show = (n: Pas) => only === undefined || only === n;
  // the gesture, one caption line above its question (the thread lines’ place, §9.9)
  const geste = (n: Pas) => gestes ? <p className="t-caption brief-step__geste">{gesteLabel(n)}</p> : null;
  const chip = (a: { slug: string; name: string }) => (
    <Chip key={a.slug} name={id + "-ateliers"} value={a.slug} checked={brief.slugs.includes(a.slug)} onChange={() => toggle(a.slug)}>{a.name}</Chip>
  );
  return <>
    {show(0) && <div className="brief-step" {...r}>
      {geste(0)}
      <H n={2}>Projet. <span className="t-2">Où et quand{NNBSP}?</span></H>
      {plain && <p id={id + "-message-help"} className="t-body brief-message-help">{promptFor(brief)}</p>}
      <BriefField id={id + "-message"} labelledBy={id + "-s2"} helpId={plain ? id + "-message-help" : undefined}
        multiline value={brief.message} error={errors.message} placeholder={plain ? "Votre projet…" : promptFor(brief)} onValue={type("message")} onLeave={leave("message")}/>
    </div>}
    {show(1) && <div className="brief-step" {...r}>
      {geste(1)}
      <H n={1}>Ateliers. <span className="t-2">Lesquels vous concernent{NNBSP}?</span></H>
      <ChipGroup label={`Ateliers. Lesquels vous concernent${NNBSP}?`} className="brief-chips">
        {PRIMARY.map(chip)}
        <Chip name={id + "-ateliers"} value="a-definir" checked={brief.unsure} onChange={unsure}>Je ne sais pas encore</Chip>
      </ChipGroup>
    </div>}
    {show(2) && <div className="brief-step" {...r}>
      {geste(2)}
      <H n={3}>Contact. <span className="t-2">Comment vous répondre{NNBSP}?</span></H>
      <div className="brief-pair">
        <BriefField id={id + "-name"} label="Votre nom" placeholder="Prénom Nom" value={brief.name} error={errors.name} autoComplete="name" autoCapitalize="words"
          enterKeyHint="next" maxLength={120} onValue={type("name")} onLeave={leave("name")}/>
        <BriefField id={id + "-email"} label="Votre e-mail" placeholder="vous@entreprise.fr" type="email" inputMode="email" value={brief.email} error={errors.email} ok={emailOk}
          autoComplete="email" autoCapitalize="off" spellCheck={false} enterKeyHint="done" maxLength={254}
          onValue={type("email")} onLeave={leave("email")}/>
      </div>
    </div>}
  </>;
}

/** Shared submit: validate, focus the first field to fix. Returns true when the brief can be sent. */
function useSubmit(id: string, read: () => Brief, setErrors: (fn: (e: Errors) => Errors) => void, dirty: StepsProps["dirty"]) {
  return useCallback((fields: Field[] = FIELDS) => {
    const b = read();
    const all = allErrors(b);
    const next: Errors = {};
    fields.forEach(f => { dirty.current[f] = true; next[f] = all[f]; });
    setErrors(e => ({ ...e, ...next }));
    const first = fields.find(f => next[f]);
    if (!first) return true;
    const el = document.getElementById(id + "-" + first);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return false;
  }, [id, read, setErrors, dirty]);
}

/* ════════════════════════════════════════════════════════════════════
   The paper summary card (red room)
   ════════════════════════════════════════════════════════════════════ */
function Summary({ brief, prepared, message }: { brief: Brief; prepared: boolean; message: string }) {
  if (prepared) {
    return <div className="projet-card__body" key="prepared" role="status">
      {/* « Faire vivre : le brouillon »: the stand lights up once the message is prepared (C2, the room’s one drawing) */}
      <GesteFaireVivre size={96} tone="ink" decorative animate="toujours" className="projet-card__geste"/>
      <p className="projet-card__title">Message préparé.</p>
      <p className="projet-card__text">Pour envoyer votre e-mail, validez-le dans votre messagerie. Si elle ne s’ouvre pas, copiez le message et l’adresse.</p>
      <div className="projet-card__actions">
        <CopyButton text={message} toast="Message copié." size="sm">Copier le message</CopyButton>
        <CopyButton text={studioEmail} toast="Adresse copiée." size="sm">Copier l’adresse</CopyButton>
      </div>
    </div>;
  }
  const project = snippet(brief.message, 120);
  const hasDraft = brief.message.trim().length > 0 || brief.slugs.length > 0 || brief.unsure;
  return <div className="projet-card__body" key="compose">
    {/* the card's head: its title and the house's own M (paths.ts), blind-embossed in a paper seal */}
    <div className="projet-card__head">
      <p className="projet-card__title">Votre message</p>
      <span className="gaufrage-sceau projet-card__sceau" aria-hidden="true"><Monogram state="trait"/></span>
    </div>
    <dl className="projet-card__list">
      <div>
        <dt>Ateliers</dt>
        <dd aria-live="polite">
          {brief.unsure ? <span className="projet-card__token" key="unsure">Je ne sais pas encore</span>
            : brief.slugs.length ? brief.slugs.map((s, i) => <span className="projet-card__token" key={s}>{nameOf(s)}{i < brief.slugs.length - 1 ? ", " : ""}</span>)
              : <span className="projet-card__empty">Aucun pour l’instant</span>}
        </dd>
      </div>
      <div>
        <dt>Projet</dt>
        <dd>{project || <span className="projet-card__empty">Ce que vous préparez.</span>}</dd>
      </div>
    </dl>
    <hr className="gaufrage-trait"/>
    <p className="projet-card__to">À{NNBSP}: <span className="nh">{studioEmail}</span></p>
    <div className="projet-card__actions">
      <CopyButton text={studioEmail} toast="Adresse copiée." size="sm" className="projet-card__copy">Copier l’adresse</CopyButton>
      {hasDraft && <CopyButton text={message} toast="Message copié." size="sm">Copier le message</CopyButton>}
    </div>
  </div>;
}

/* ════════════════════════════════════════════════════════════════════
   Sheets: the page behind recedes (one rounded card, like the menu), a night veil dims it
   ════════════════════════════════════════════════════════════════════ */
type Recede = { paint: (p: number) => void; measure: () => void };
function pageRecede(): Recede {
  let els: { el: HTMLElement; r: DOMRect }[] = [];
  let mobile = false;
  return {
    measure() {
      mobile = window.matchMedia(MQ.mobile).matches;
      els = Array.from(document.querySelectorAll<HTMLElement>("body > main, body > footer, body > .mm-flight")).map(el => ({ el, r: el.getBoundingClientRect() }));
    },
    paint(p: number) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const reduce = prefersReducedMotion();
      const scale = reduce ? 1 : 1 + ((mobile ? 0.94 : 0.965) - 1) * p;
      const lift = reduce ? 0 : mobile ? 8 * p : 0;
      const R = (reduce ? 0 : (mobile ? 32 : 28) * p) / scale;
      for (const { el, r } of els) {
        if (p <= 0 || reduce) {
          ["transform", "clip-path", "transform-origin", "will-change"].forEach(k => el.style.removeProperty(k));
          continue;
        }
        const t = Math.max(0, -r.top), b = Math.max(0, r.bottom - vh), l = Math.max(0, -r.left), rr = Math.max(0, r.right - vw);
        const top = r.top <= 0.5 ? R : 0, bottom = r.bottom >= vh - 0.5 ? R : 0;
        el.style.transformOrigin = `${(vw / 2 - r.left).toFixed(1)}px ${(vh / 2 - r.top).toFixed(1)}px`;
        el.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
        el.style.clipPath = `inset(${t.toFixed(1)}px ${rr.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round ${top.toFixed(1)}px ${top.toFixed(1)}px ${bottom.toFixed(1)}px ${bottom.toFixed(1)}px)`;
        el.style.willChange = "transform";
      }
    },
  };
}

type SheetMode = "grow" | "bottom";
type OpenOptions = { origin?: DOMRect | null; opener?: HTMLElement | null; focus?: () => HTMLElement | null | undefined };

/**
 * A native modal <dialog> shown as a sheet. "grow" (desktop): the card grows out of the button that opened it
 * (sheetFrom, .8 s mm-sheet); "bottom" (phones): an iOS sheet from the bottom (.7 s mm-sheet), drag to dismiss.
 * The page recedes and dims under a night veil; closing is ×1.45 faster; focus returns to the opener.
 */
function useSheet(onClosed?: () => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const s = useRef({
    mode: "grow" as SheetMode, origin: null as DOMRect | null, opener: null as HTMLElement | null,
    tl: null as gsap.core.Animation | null, closing: false, page: null as Recede | null, p: { v: 0 }, y: 0, h: 0,
    drag: null as null | { y0: number; t0: number; y: number; v: number; h: number },
  });
  const closedRef = useRef(onClosed);
  closedRef.current = onClosed;

  const paint = () => {
    const st = s.current;
    st.page?.paint(st.p.v);
    if (veil.current) veil.current.style.opacity = (0.45 * st.p.v).toFixed(3);
  };
  const originEl = (r: DOMRect) => ({ getBoundingClientRect: () => r }) as unknown as HTMLElement;

  /** Desktop card: centred on its first state, then its top stays put; the e3 layer takes the card’s height. */
  const place = () => {
    const c = card.current, sh = shade.current;
    if (!c || window.matchMedia(MQ.mobile).matches) {
      c?.style.removeProperty("top"); c?.style.removeProperty("bottom"); c?.style.removeProperty("margin"); c?.style.removeProperty("max-height");
      sh?.style.removeProperty("top"); sh?.style.removeProperty("bottom"); sh?.style.removeProperty("margin");
      return;
    }
    // centred for the tallest step it will take (the gestures’ third holds the reply and the letter), so a later
    // step grows downwards inside the screen; past that, its body scrolls
    const vh = window.innerHeight;
    const top = Math.max(32, Math.round((vh - Math.max(c.offsetHeight, Math.min(640, vh - 64))) / 2));
    c.style.maxHeight = Math.min(780, vh - top - 32) + "px";
    const h = c.offsetHeight;
    for (const el of [c, sh]) {
      if (!el) continue;
      el.style.top = top + "px"; el.style.bottom = "auto"; el.style.margin = "0 auto";
    }
    sh?.style.setProperty("--card-h", h + "px");
  };

  /**
   * A step change (compose ↔ « Relecture »): the card’s height follows its content, its bottom edge glides
   * (.45 s mm-out, by clip-path; the e3 layer by scaleY from the top). `swap` renders the next step.
   */
  const glide = (swap: () => void) => {
    const c = card.current, sh = shade.current;
    if (!c || prefersReducedMotion() || window.matchMedia(MQ.mobile).matches) { swap(); requestAnimationFrame(place); return; }
    const h0 = c.offsetHeight;
    swap();
    requestAnimationFrame(() => {
      const h1 = c.offsetHeight;
      if (Math.abs(h1 - h0) < 2) return;
      const R = 34;
      gsap.killTweensOf([c, sh]);
      if (h1 < h0) {
        c.style.height = h0 + "px";
        gsap.fromTo(c, { clipPath: `inset(0px 0px 0px 0px round ${R}px)` }, {
          clipPath: `inset(0px 0px ${h0 - h1}px 0px round ${R}px)`, duration: 0.45, ease: EASE.out,
          onComplete: () => { c.style.removeProperty("height"); gsap.set(c, { clearProps: "clipPath" }); },
        });
      } else {
        gsap.fromTo(c, { clipPath: `inset(0px 0px ${h1 - h0}px 0px round ${R}px)` }, {
          clipPath: `inset(0px 0px 0px 0px round ${R}px)`, duration: 0.45, ease: EASE.out, clearProps: "clipPath",
        });
      }
      if (sh) {
        sh.style.setProperty("--card-h", h0 + "px");
        gsap.fromTo(sh, { scaleY: 1, transformOrigin: "50% 0%" }, {
          scaleY: h1 / h0, duration: 0.45, ease: EASE.out,
          onComplete: () => { sh.style.setProperty("--card-h", h1 + "px"); gsap.set(sh, { clearProps: "transform" }); },
        });
      }
    });
  };

  /* Phones: the keyboard. While the visual viewport is short, the sheet follows it, its action scrolls with the
     form, and the focused field is brought to the middle of the sheet. */
  useEffect(() => {
    const vv = window.visualViewport;
    const d = dialog.current;
    if (!vv || !d) return;
    const sync = () => {
      if (!d.open || s.current.mode !== "bottom") return;
      // against the frame the sheet opened in: an in-app browser (Android WebView) shrinks the layout viewport
      // itself for the keyboard, so today's innerHeight shrinks with it and the keys would cover the field
      const on = vv.height < Math.max(window.innerHeight, s.current.h) * 0.78;
      d.toggleAttribute("data-keyboard", on);
      d.style.setProperty("--vv-h", vv.height.toFixed(0) + "px");
      d.style.setProperty("--vv-top", vv.offsetTop.toFixed(0) + "px");
      const f = document.activeElement as HTMLElement | null;
      if (on && f && d.contains(f) && f.matches("input, textarea")) {
        requestAnimationFrame(() => f.scrollIntoView({ block: "center", behavior: "auto" }));
      }
    };
    const onFocus = () => { if (d.hasAttribute("data-keyboard")) sync(); };
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    d.addEventListener("focusin", onFocus);
    return () => { vv.removeEventListener("resize", sync); vv.removeEventListener("scroll", sync); d.removeEventListener("focusin", onFocus); };
  }, []);

  const open = useCallback((mode: SheetMode, o: OpenOptions = {}) => {
    const d = dialog.current, c = card.current;
    if (!d || !c || d.open || typeof d.showModal !== "function") return false;
    const st = s.current;
    const html = document.documentElement;
    const menuWasOpen = html.hasAttribute("data-menu-open");
    st.mode = mode;
    st.origin = o.origin && o.origin.width > 0 ? o.origin : null;
    st.opener = o.opener ?? null;
    st.closing = false;
    st.y = window.scrollY;
    st.h = window.innerHeight;
    st.tl?.kill();
    d.dataset.mode = mode;
    // A pre-selected chip is simply there: no check animation inside a card that is still moving.
    d.setAttribute("data-opening", "");
    window.setTimeout(() => d.removeAttribute("data-opening"), 240);
    // The card turns visible BEFORE the dialog is shown, never after a style read (8 Dec, night). It used to follow the
    // page's measure below: that read drew the dialog once under a hidden card and started the step's entrance there
    // (« brief-in », no end keyframe: it ends on the element's own style). When only `visibility` or `color` changes
    // on an ancestor, WebKit (every browser on an iPhone) copies each descendant's style as drawn, animation included,
    // and takes that copy for the element's own style: the entrance then ended on its first frame, opacity 0. The
    // sheet opened with its head and its action and nothing between them. Nothing above the step may change
    // `visibility` or `color` while it enters.
    gsap.set(c, { clearProps: "transform,opacity,visibility,clipPath" });
    c.style.visibility = "visible";
    d.showModal();
    markModal(true); // the menu (if open) closes on this frame and hands the page back
    html.setAttribute("data-brief-open", "");
    lockScroll();
    st.page = pageRecede();
    st.page.measure();
    st.p.v = menuWasOpen ? 1 : 0;
    paint();
    place();
    (o.focus?.() ?? c)?.focus({ preventScroll: true });
    const reduce = prefersReducedMotion();
    const tl = gsap.timeline();
    st.tl = tl;
    if (reduce) {
      // Changing visibility after focus makes Chromium drop the heading.
      // Reduced motion gets the complete dialog in the same frame.
      st.p.v = 1;
      paint();
      if (shade.current) gsap.set(shade.current, { opacity: 1 });
      return true;
    }
    if (mode === "bottom") {
      tl.fromTo(c, { yPercent: 100, autoAlpha: 1 }, { yPercent: 0, duration: 0.7, ease: EASE.sheet }, 0);
    } else if (st.origin) {
      const r = st.origin;
      tl.add(sheetFrom(originEl(r), c, { ease: EASE.sheet, radius: [Math.min(r.height / 2, 24), 34], duration: 0.8 }).play(), 0);
    } else {
      tl.fromTo(c, { y: 28, scale: 0.98, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.8, ease: EASE.sheet, clearProps: "transform,opacity" }, 0);
    }
    // The card’s elevation (e3) arrives as a layer of its own once the card has grown (a clipped card cannot cast it).
    if (mode === "grow" && shade.current) tl.fromTo(shade.current, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: EASE.ui }, 0.38);
    tl.to(st.p, { v: 1, duration: 0.8, ease: EASE.recede, onUpdate: paint }, 0);
    return true;
  }, []);

  const close = useCallback(() => {
    const d = dialog.current, c = card.current;
    const st = s.current;
    if (!d?.open || !c || st.closing) return;
    st.closing = true;
    st.tl?.kill();
    const done = () => d.close();
    const tl = gsap.timeline({ onComplete: done });
    st.tl = tl;
    if (prefersReducedMotion()) {
      tl.to(c, { autoAlpha: 0, duration: 0.15, ease: EASE.in }, 0).to(st.p, { v: 0, duration: 0.15, onUpdate: paint }, 0);
      return;
    }
    const D = 0.55; // .8 / 1.45
    if (shade.current) tl.to(shade.current, { opacity: 0, duration: 0.14, ease: EASE.in }, 0);
    if (st.mode === "bottom") {
      tl.to(c, { yPercent: 100, y: 0, duration: 0.48, ease: EASE.in }, 0);
    } else if (st.origin) {
      tl.add(sheetClose(originEl(st.origin), c, { radius: [Math.min(st.origin.height / 2, 24), 34] }).timeScale(1.3), 0);
    } else {
      tl.to(c, { y: 16, autoAlpha: 0, duration: 0.35, ease: EASE.in }, 0);
    }
    tl.to(st.p, { v: 0, duration: D, ease: EASE.recede, onUpdate: paint }, 0);
  }, []);

  /** The native close (end of the animation, or a forced close): hand everything back. */
  const onClose = useCallback(() => {
    const st = s.current;
    st.tl?.kill();
    st.tl = null;
    st.p.v = 0;
    paint();
    st.page = null;
    st.closing = false;
    if (card.current) gsap.set(card.current, { clearProps: "transform,opacity,visibility,clipPath,height" });
    dialog.current?.removeAttribute("data-keyboard");
    if (shade.current) gsap.set(shade.current, { clearProps: "opacity" });
    document.documentElement.removeAttribute("data-brief-open");
    // iOS pans the page under the sheet to bring a focused field above the keyboard (overflow: hidden does not stop
    // it): the page comes back to where the sheet found it, before the scroll is handed back
    if (Math.abs(window.scrollY - st.y) > 1) window.scrollTo({ top: st.y, behavior: "instant" });
    unlockScroll();
    markModal(false);
    const target = st.opener;
    st.opener = null;
    if (target?.isConnected && target.getClientRects().length) target.focus({ preventScroll: true });
    closedRef.current?.();
  }, []);

  /* Drag to dismiss (bottom sheets): from the grabber and the head. */
  const dragStart = (event: ReactPointerEvent<HTMLElement>) => {
    const st = s.current;
    if (st.mode !== "bottom" || st.closing || event.button !== 0 || !card.current) return;
    if ((event.target as HTMLElement).closest("button, a, input, textarea, label")) return;
    st.tl?.progress(1);
    st.drag = { y0: event.clientY, t0: performance.now(), y: 0, v: 0, h: card.current.offsetHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragMove = (event: ReactPointerEvent<HTMLElement>) => {
    const st = s.current, g = st.drag;
    if (!g || !card.current) return;
    const now = performance.now();
    const raw = event.clientY - g.y0;
    const y = raw > 0 ? raw : raw * 0.18; // a little give upward, no more
    g.v = ((y - g.y) / Math.max(1, now - g.t0)) * 1000;
    g.y = y; g.t0 = now;
    card.current.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    st.p.v = Math.max(0, 1 - Math.max(0, y) / g.h);
    paint();
  };
  const dragEnd = () => {
    const st = s.current, g = st.drag;
    st.drag = null;
    if (!g || !card.current) return;
    if (g.y > g.h * 0.3 || g.v > 600) { close(); return; }
    gsap.to(card.current, { y: 0, duration: 0.45, ease: EASE.sheet, clearProps: "transform" });
    gsap.to(st.p, { v: 1, duration: 0.45, ease: EASE.sheet, onUpdate: paint });
  };
  const drag = { onPointerDown: dragStart, onPointerMove: dragMove, onPointerUp: dragEnd, onPointerCancel: dragEnd };
  // Escape always plays the way back (the native cancel can be skipped by the browser without a user gesture).
  const onKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    close();
  };

  return { dialog, card, veil, shade, open, close, onClose, drag, onKeyDown, glide };
}

/* ════════════════════════════════════════════════════════════════════
   « Votre projet »: the red room (home)
   ════════════════════════════════════════════════════════════════════ */
export default function Project({ home = false }: { home?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const id = "projet";
  const { brief, update, read } = useBrief();
  const [errors, setErrorsState] = useState<Errors>({});
  const setErrors = useCallback((fn: Errors | ((e: Errors) => Errors)) => setErrorsState(fn), []);
  const dirty = useRef<Partial<Record<Field, boolean>>>({});
  const [prepared, setPrepared] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const review = useRef<HTMLElement>(null);
  const submit = useSubmit(id, read, setErrors, dirty);
  const message = compose(brief);
  // ?atelier=<slug>#projet (an atelier page, a link from elsewhere): that atelier is ticked. &site=<address> (the
  // Digital cover’s « premier regard » without script): the address opens the message.
  useEffect(() => {
    const params = new URL(location.href).searchParams;
    const address = siteAddress(params.get("site"));
    if (address) addToBrief(siteLine(address));
    const atelier = canon(params.get("atelier"));
    if (!atelier || !VALID.has(atelier)) return;
    const b = readBrief();
    if (!b.slugs.includes(atelier)) update({ slugs: [...b.slugs, atelier], unsure: false });
  }, [update]);

  // The keyboard can also resize the layout viewport. When the home reel above
  // the form changes height, keep the current editor inside the *visible* page.
  useEffect(() => {
    const room = root.current;
    if (!home || !room) return;
    const viewport = window.visualViewport;
    let editor: HTMLElement | null = null;
    const align = () => {
      if (!editor || editor !== document.activeElement) return;
      const bounds = editor.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const height = viewport?.height ?? innerHeight;
      const safe = 76;
      if (bounds.top >= top + safe && bounds.bottom <= top + height - 12) return;
      const available = Math.max(0, height - safe - 12 - bounds.height);
      const target = top + safe + available * .44;
      window.scrollBy({ top: bounds.top - target, behavior: "instant" });
    };
    let roomTop = 0;
    const geometry = new ResizeObserver(() => {
      const next = room.getBoundingClientRect().top + window.scrollY;
      if (Math.abs(next - roomTop) < .5) return;
      roomTop = next;
      // ResizeObserver already runs before paint. A second animation-frame
      // callback would leave the editor offscreen during this frame.
      align();
    });
    const cancel = () => {
      editor = null; geometry.disconnect();
      ScrollTrigger.removeEventListener("refresh", align);
    };
    const resized = () => {
      const el = document.activeElement;
      if (!(el instanceof HTMLElement) || !room.contains(el) || !el.matches("textarea,input") ||
          !matchMedia("(max-width: 767px)").matches) return;
      if (editor !== el) {
        cancel();
        editor = el;
        // When the short-screen layout replaces its pins, ScrollTrigger restores
        // its saved scroll position at the end of refresh. Recheck it immediately.
        ScrollTrigger.addEventListener("refresh", align);
        // A cold scene can finish sizing seconds after the keyboard settles.
        // Observe only the layout above the room, never the field being typed in.
        roomTop = room.getBoundingClientRect().top + window.scrollY;
        // The short-screen reel uses display: contents, so it has no box of its own.
        if (room.parentElement) geometry.observe(room.parentElement, { box: "border-box" });
        for (let section = room.previousElementSibling; section; section = section.previousElementSibling) {
          geometry.observe(section, { box: "border-box" });
        }
      }
      align();
    };
    room.addEventListener("focusout", cancel);
    window.addEventListener("resize", resized);
    viewport?.addEventListener("resize", resized);
    window.addEventListener("pointerdown", cancel, { passive: true });
    window.addEventListener("wheel", cancel, { passive: true });
    return () => {
      cancel();
      room.removeEventListener("focusout", cancel);
      window.removeEventListener("resize", resized);
      viewport?.removeEventListener("resize", resized);
      window.removeEventListener("pointerdown", cancel);
      window.removeEventListener("wheel", cancel);
    };
  }, [home]);

  function prepare(event?: FormEvent) {
    event?.preventDefault();
    if (!submit()) { setPrepared(false); setReviewing(false); return; }
    setPrepared(false);
    setReviewing(true);
  }
  useEffect(() => {
    if (!reviewing || !review.current) return;
    scrollToTarget(review.current, { focus: true, cut: false });
  }, [reviewing]);

  async function sendReviewed() {
    if (!reviewing || delivering || !submit()) return;
    const current = read();
    setDelivering(true);
    setPrepared(true);
    try { await deliverBrief(current, compose(current)); }
    finally { setDelivering(false); }
  }

  useMotion(root, ({ mm, reduce, scope }) => {
    if (home) {
      mm.add("(prefers-reduced-motion: no-preference) and (min-height: 501px)", () => {
        const table = scope.previousElementSibling;
        if (!(table instanceof HTMLElement) || !table.matches('[data-section="numerique"]')
          || !CSS.supports("clip-path", 'url("#mm-trait")')) return;
        scope.setAttribute("data-trait", "");
        table.setAttribute("data-trait-suite", "");
        const t = dernierTrait(scope, table, { phone: () => matchMedia(MQ.mobile).matches, onArrive: () => {} });
        const frame = requestAnimationFrame(() => ScrollTrigger.refresh());
        return () => {
          cancelAnimationFrame(frame);
          t.kill();
          scope.removeAttribute("data-trait");
          table.removeAttribute("data-trait-suite");
        };
      });
    }
    if (reduce) {
      if (home) return; // The invitation and the editing controls are already readable at rest.
      // Reduced motion (direction §9.23): no pen, no sheet; the room's question crossfades in once as it arrives
      // (.6 s, Web Animations: the global reduced-motion rule cannot flatten it)
      const head = scope.querySelector<HTMLElement>(".projet-head");
      if (!head || head.getBoundingClientRect().top < window.innerHeight) return;
      head.style.opacity = "0";
      const io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io.disconnect();
        head.style.removeProperty("opacity");
        head.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "cubic-bezier(.2,.7,.2,1)" });
      }, { rootMargin: "0px 0px -15% 0px" });
      io.observe(head);
      return () => { io.disconnect(); head.style.removeProperty("opacity"); };
    }
    const cleanups: (() => void)[] = [];
    // « Le dernier trait » (direction §9.23): on the home, the room lies under the numérique's last pinned screen and
    // the Maison's brush M writes it into being across the white table (passages/dernier-trait.ts). Elsewhere (or
    // without the numérique): « Monter », the red sheet rises over the section before it, which recedes.
    const prev = (document.querySelector<HTMLElement>('[data-section="numerique"]') ?? scope.previousElementSibling) as HTMLElement | null;
    const trait = !!prev && prev !== scope && prev.matches('[data-section="numerique"]') && prev.nextElementSibling === scope;
    let arrive: ((on: boolean) => void) | null = null;
    if (!home && trait && !isMobile()) {
      scope.setAttribute("data-trait", "");
      prev!.setAttribute("data-trait-suite", "");
      const t = dernierTrait(scope, prev!, { phone: () => window.matchMedia(MQ.mobile).matches, onArrive: on => arrive?.(on) });
      cleanups.push(() => { t.kill(); scope.removeAttribute("data-trait"); prev!.removeAttribute("data-trait-suite"); });
      requestAnimationFrame(() => ScrollTrigger.refresh());
    } else if (!home && !isMobile() && prev && prev !== scope) cleanups.push(recede(prev, scope));
    // The question resolves as the sheet arrives (time-based, once): the thread line, then the title in masked
    // lines 60 ms later, then the paper card .16 s after the title. It starts when the sheet’s top edge has risen
    // 12 % into the screen, a breath before the words enter it, so the red sheet never climbs empty, a paused
    // frame never holds an empty band where the title belongs, and nothing waits once it is read.
    // An IntersectionObserver rather than a scroll position: it cannot be left waiting by a stale measure.
    const title = scope.querySelector<HTMLElement>(".projet-title");
    const thread = scope.querySelector<HTMLElement>(".projet-thread");
    const card = scope.querySelector<HTMLElement>(".projet-card");
    if (!home && title && !isMobile() && (trait || title.getBoundingClientRect().top > window.innerHeight * 0.92)) {
      const split = splitText(title);
      const threadSplit = thread ? splitText(thread) : null;
      const delays = lineDelays(split, isMobile() ? 0.07 : STAGGER.lines);
      // 150 %: Newsreader’s ascenders overhang a line-height of 1; at 105 % their tops would show in the mask.
      gsap.set(split.inners, { yPercent: 150 });
      if (threadSplit) gsap.set(threadSplit.inners, { yPercent: 150 });
      // the paper card is never faded over the lacquer (paper at 40 % reads pink): it unrolls, opaque, from its
      // top edge (a clip whose bottom edge passes its shadow), rising 16 px
      const shut = "inset(0px -64px 100% -64px)", open = "inset(0px -64px -96px -64px)";
      if (card) gsap.set(card, { clipPath: shut, y: 16 });
      const play = () => {
        const d = isMobile() ? 1 : DUR.lines;
        if (threadSplit) gsap.to(threadSplit.inners, { yPercent: 0, duration: d, ease: EASE.out, delay: 0.04, overwrite: true });
        gsap.to(split.inners, { yPercent: 0, duration: d, ease: EASE.out, stagger: (i: number) => delays(i), delay: 0.1, overwrite: true });
        if (card) gsap.to(card, { clipPath: open, y: 0, duration: 0.9, ease: EASE.out, delay: 0.26, overwrite: true });
      };
      const io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io.disconnect();
        play();
      }, { rootMargin: "0px 0px -12% 0px" });
      // the sheet’s own top edge: once it has risen 12 %, the words start, a breath before they come into view.
      // With « Le dernier trait », the question arrives once the ink has nearly filled the room, and leaves again if
      // the visitor scrolls back before the pen's line.
      if (trait) arrive = on => {
        if (on) play();
        else {
          if (threadSplit) gsap.to(threadSplit.inners, { yPercent: 150, duration: 0.3, ease: EASE.in, overwrite: true });
          gsap.to(split.inners, { yPercent: 150, duration: 0.3, ease: EASE.in, overwrite: true });
          if (card) gsap.to(card, { clipPath: shut, y: 16, duration: 0.3, ease: EASE.in, overwrite: true });
        }
      };
      else io.observe(scope);
      cleanups.push(() => {
        io.disconnect(); split.revert(); threadSplit?.revert();
        if (card) gsap.set(card, { clearProps: "transform,clipPath" });
      });
    }
    // The summary card on P+1.5: it arrives a little ahead of the sheet, then rests (pointer drift ≤ 4 px).
    // It leaves with the form (its sticky travel ends at the send row): translation only, never a fade over the
    // lacquer (paper at 40 % reads pink).
    mm.add(MQ.desktop, () => {
      const scene = scope.querySelector<HTMLElement>(".projet-aside");
      if (!scene) return;
      const d = depthScene(scene, { mode: "pin", pointer: true });
      const st = ScrollTrigger.create({
        trigger: scope, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true,
        onUpdate: self => d.setProgress(self.progress - 1),
      });
      d.setProgress(st.progress - 1);
      return () => { st.kill(); d.destroy(); };
    });
    return () => cleanups.forEach(fn => fn());
  }, []);

  const steps = <BriefSteps id={id} brief={brief} update={update} errors={errors} setErrors={setErrors} dirty={dirty}
    onEdit={() => { setPrepared(false); setReviewing(false); }} reveal gestes/>;

  return <section ref={root} id="projet" className={"projet sheet-rise lacquer sq" + (home ? " projet--home" : "")} data-section="projet" data-hour="laque"
    aria-labelledby="projet-title">
    <span id="contact" className="projet-anchor" aria-hidden="true"/>
    {/* the lacquer’s light (§9.17, §9.9): one pool that crosses the room with the scroll and breathes at rest */}
    <span className="projet-lumiere" aria-hidden="true"><span className="projet-lumiere__vue"><b><i/></b></span></span>
    {home && <div className="projet-matrice" aria-hidden="true">
      <svg viewBox={`${LOGO_M_BOX.x} ${LOGO_M_BOX.y} ${LOGO_M_BOX.w} ${LOGO_M_BOX.h}`}>
        <path className="projet-matrice__ombre" d={LOGO_M_PATH}/>
        <path className="projet-matrice__relief" d={LOGO_M_PATH}/>
      </svg>
    </div>}
    <div className="wrap grid projet-grid">
      <div className="projet-head">
        {/* the thread of the home’s story (§9.9, line 9), small, always just above the title */}
        <p className="t-caption projet-thread">{home ? "Correspondance · Maison Mestier" : "La suite commence par une idée."}</p>
        <h2 id="projet-title" className="t-statement projet-title">
          {/* (home: the Accueil card's closing words, 1 Dec 2026, without its call booking, which is not built yet) */}
          {home ? <span className="projet-invitation">Dites-nous ce que vous préparez.</span> : <>Quel est votre projet{NNBSP}?</>}
        </h2>
        <p className="t-body projet-lead">{home
          ? <>Même si ce n’est encore qu’une idée. On vous répond sous 24 à 48 heures.</>
          : "Dites-nous ce que vous préparez, même si ce n’est encore qu’une idée. Trois questions pour écrire à la Maison."}</p>
        {/* « L’invitation signée »: the M the pen has just written across the table, now small, in the cachet of
            the one invitation of the room. It writes itself again on hover and keyboard focus. */}
        {/* Touch (reprise iPhone, 4–5 Dec): one tap, one clear sequence, no hover and no jump. The seal sinks under
            the finger (:active) and, a finger having no hover, the tap writes its M again (data-plume); 180 ms later,
            while the pen still writes, the page glides natively to the note (no hash, so Back
            leaves the page as before), the same cachet stamps the note's heading and the note takes the focus without
            scrolling again. A tap while the pen writes or the page glides changes nothing. Mouse and keyboard: their
            hover or focus has already written the M, nothing waits. Reduced motion: no pen, no glide, no stamp, the
            focus at once. */}
        {home && <a className="projet-lettre-ouvrir" href="#projet-lettre" data-transition="none" data-magnetic=".2" onClick={event => {
          const letter = document.getElementById("projet-lettre");
          if (!letter || event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          const pill = event.currentTarget;
          if (pill.hasAttribute("data-plume")) return;
          const reduce = prefersReducedMotion();
          const go = () => {
            if (!letter.isConnected) return;
            // measured when the page moves, not at the tap: a finger may have scrolled while the pen wrote
            // (where it lands: the page's scroll-padding, the header's safe area, plus the note's own breath)
            const margin = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
              + (parseFloat(getComputedStyle(letter).scrollMarginTop) || 0);
            const top = letter.getBoundingClientRect().top;
            if (top < margin - 4 || top > innerHeight * .45) letter.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "start" });
            if (!reduce) {
              letter.removeAttribute("data-scelle");
              void letter.offsetWidth;
              letter.setAttribute("data-scelle", "");
              window.setTimeout(() => letter.removeAttribute("data-scelle"), 1200);
            }
            letter.focus({ preventScroll: true });
          };
          // the hover rewrite's own condition (graphics.css): a mouse on a fine, hovering screen has already written it
          const pointer = (event.nativeEvent as PointerEvent).pointerType;
          const hovered = (!pointer || pointer === "mouse") && matchMedia("(hover: hover) and (pointer: fine)").matches;
          if (reduce || event.detail === 0 || hovered) { go(); return; }
          pill.setAttribute("data-plume", "");
          // 6 Dec. 2026 (owner, phone: « le truc de contact bug »): 620 ms of a still page after the tap read as a
          // missed tap. The page now starts its glide as soon as the press has shown; the pen finishes on the way.
          window.setTimeout(go, 180);
          // kept past the hover's .9 s pen, so a sticky hover (hybrid screens) never restarts it mid-glide
          window.setTimeout(() => pill.removeAttribute("data-plume"), 1000);
        }}>
          <span className="projet-lettre-ouvrir__sceau" aria-hidden="true"><Monogram state="trait" drawOnHover/></span>
          <span className="projet-lettre-ouvrir__label">Écrire à la Maison</span>
          <span className="projet-lettre-ouvrir__fleche" aria-hidden="true"><UiIcon name="fleche"/></span>
        </a>}
        {home && <noscript>
          <style>{".trace-home .projet .projet-lettre-ouvrir,.trace-home .projet .projet-form,.trace-home .projet .projet-aside{display:none!important}"}</style>
          <p className="t-body projet-courriel-sec">Écrivez-nous directement&#8239;: <a className="link" href={"mailto:" + studioEmail}>{studioEmail}</a></p>
        </noscript>}
      </div>
      {/* « La lettre » : une feuille de papier sur la laque. Les trois questions tiennent sur la feuille ; l’action
          reste sous le pouce (barre collante) tant que la feuille est à l’écran. Rien n’est envoyé d’ici. */}
      <form id="projet-lettre" tabIndex={-1} className="projet-form projet-lettre on-light sq" onSubmit={prepare} noValidate aria-labelledby="projet-title">
        {home && <div className="projet-lettre__en-tete" aria-hidden="true">
          <span className="projet-lettre__signe"><span className="projet-lettre__cachet"><Monogram state="trait"/></span>Maison Mestier</span>
          <span>Note de projet</span>
        </div>}
        {steps}
        <details className="projet-recap">
          <summary>Voir le récapitulatif</summary>
          <div className="projet-card on-light">
            <Summary brief={brief} prepared={prepared} message={message}/>
          </div>
        </details>
        <p className="t-caption projet-send__note">La relecture s’ouvre ici. Rien ne part à cette étape.</p>
        <div className="projet-send">
          {/* one red action at a time: while the letter is read back, « Ouvrir ma messagerie » is the red one */}
          <button type="submit" className={pillClass(reviewing ? "tint" : "red", "md", "projet-send__pill")}>
            <span className="pill__label">Relire mon message</span>
            <span className="pill__icon pill__icon--go" aria-hidden="true"><UiIcon name="fleche"/></span>
          </button>
          <span className="t-caption projet-send__aide" aria-hidden="true">Trois questions · rien n’est envoyé d’ici</span>
        </div>
        {/* « Relecture »: the note folded back for a last reading (the envelope, then the letter as written). The
            cachet waits in its place and is pressed in once the message is prepared: prepared, never « sent ». */}
        {reviewing && <section className="projet-relecture" ref={review} tabIndex={-1} aria-labelledby="projet-relecture-title"
          data-cachete={prepared ? "" : undefined}>
          <div className="projet-relecture__tete">
            <h3 id="projet-relecture-title" className="t-title">Votre message, avant envoi.</h3>
            <span className="projet-relecture__cachet" aria-hidden="true"><Monogram state="trait"/></span>
          </div>
          <p className="t-caption projet-relecture__meta">À : {studioEmail}<br/>Objet : {SUBJECT}</p>
          <pre className="projet-relecture__message">{message}</pre>
          <div className="projet-relecture__actions">
            {CONTACT_ENDPOINT
              ? <button className={pillClass("red", "md")} type="button" onClick={sendReviewed} disabled={delivering}>
                  {delivering ? "Envoi…" : "Envoyer à la Maison"}
                </button>
              : <a className={pillClass("red", "md")} href={mailto(message)} onClick={() => setPrepared(true)}>Ouvrir ma messagerie</a>}
            <CopyButton text={message} toast="Message copié." size="sm">Copier le message</CopyButton>
            {!CONTACT_ENDPOINT && <CopyButton text={studioEmail} toast="Adresse copiée." size="sm">Copier l’adresse</CopyButton>}
          </div>
          {/* (phones too: after the click, the page says what happened, never a silent button) */}
          {prepared && !CONTACT_ENDPOINT && <p className="t-caption projet-relecture__etat" role="status">Message préparé. Pour envoyer votre e-mail, validez-le dans votre messagerie. Si elle ne s’ouvre pas, copiez le message et l’adresse.</p>}
          <p className="t-caption">{CONTACT_ENDPOINT
            ? "Le bouton d’envoi transmet le message."
            : "Vous pourrez encore le modifier dans votre messagerie avant de l’envoyer."}</p>
        </section>}
      </form>
      <aside className="projet-aside" aria-label="Votre message" data-depth-scene="pin">
        <div className="projet-aside__sticky">
          <div className="projet-float" data-depth="1.5">
            <div className="projet-card gaufrage-papier card card--on-red on-light sq">
              <Summary brief={brief} prepared={prepared} message={message}/>
            </div>
          </div>
        </div>
      </aside>
    </div>

  </section>;
}

/* ════════════════════════════════════════════════════════════════════
   « Un projet avec Maison Mestier »: the brief dialog (every page)
   ════════════════════════════════════════════════════════════════════ */
type Entry = { name: string; slug: string };
const homePath = () => new URL(path("/"), location.origin).pathname;

export function ProjectDesk({ entries }: { entries: Entry[] }) {
  const id = "brief";
  const { brief, update, read } = useBrief();
  const [errors, setErrorsState] = useState<Errors>({});
  const setErrors = useCallback((fn: Errors | ((e: Errors) => Errors)) => setErrorsState(fn), []);
  const dirty = useRef<Partial<Record<Field, boolean>>>({});
  const [step, setStep] = useState<Pas>(0);
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const drawWait = useRef(0);
  const p0 = useRef<Pilote | null>(null), p1 = useRef<Pilote | null>(null), p2 = useRef<Pilote | null>(null);
  const pilotes = [p0, p1, p2];
  const sheet = useSheet(() => { window.clearTimeout(drawWait.current); setStep(0); setSent(false); });
  const submit = useSubmit(id, read, setErrors, dirty);
  const message = compose(brief);
  const href = mailto(message);
  void entries; // the names come from the house index (destinations), the slugs from ateliers.json

  // Openers: [data-brief-open] anywhere (data-brief-atelier pre-selects), « /#projet » links that declare a
  // dialog off the home, and the window event mm:brief-open { atelier }.
  useEffect(() => {
    const open = (asked: string | null, trigger: HTMLElement | null) => {
      const atelier = canon(asked);
      if (atelier && VALID.has(atelier)) {
        const b = readBrief();
        if (!b.slugs.includes(atelier)) update({ slugs: [...b.slugs, atelier], unsure: false });
      }
      setErrors({});
      dirty.current = {};
      setStep(0);
      setSent(false);
      const inMenu = trigger?.closest(".mm-sommaire, [data-menu]");
      const opener = inMenu ? document.querySelector<HTMLElement>("[data-menu-toggle]") : trigger;
      const origin = trigger && trigger.getClientRects().length ? trigger.getBoundingClientRect() : null;
      const mode: SheetMode = window.matchMedia(MQ.mobile).matches ? "bottom" : "grow";
      if (sheet.open(mode, { origin, opener, focus: () => heading.current })) {
        // the first gesture draws itself once the sheet has grown
        window.clearTimeout(drawWait.current);
        drawWait.current = window.setTimeout(() => pilotes[0].current?.rejouer(), mode === "grow" ? 520 : 460);
      }
      body.current?.scrollTo(0, 0);
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const el = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-brief-open]:not(html), a[aria-haspopup='dialog'][href*='#projet']") : null;
      if (!el || el.closest("dialog")) return;
      let atelier = el.getAttribute("data-brief-atelier");
      if (!el.hasAttribute("data-brief-open")) {
        // A plain « /#projet » dialog link on the home goes to the red room instead.
        const url = new URL((el as HTMLAnchorElement).href, location.href);
        if (url.pathname === homePath() && location.pathname === homePath()) return;
        atelier = atelier ?? url.searchParams.get("atelier");
      } else if (!atelier && el instanceof HTMLAnchorElement) {
        atelier = new URL(el.href, location.href).searchParams.get("atelier");
      }
      event.preventDefault();
      atelier = canon(atelier);
      // On the home the red room is the brief: go there, with the atelier ticked.
      const room = location.pathname === homePath() ? document.getElementById("projet") : null;
      if (room) {
        if (atelier && VALID.has(atelier)) {
          const b = readBrief();
          if (!b.slugs.includes(atelier)) update({ slugs: [...b.slugs, atelier], unsure: false });
        }
        scrollToTarget(room, { cut: "auto" });
        return;
      }
      open(atelier, el);
    };
    const onEvent = (event: Event) => open((event as CustomEvent<{ atelier?: string }>).detail?.atelier ?? null, null);
    const onLeave = () => { const d = sheet.dialog.current; if (d?.open) d.close(); };
    document.addEventListener("click", onClick);
    window.addEventListener("mm:brief-open", onEvent);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("mm:route-start", onLeave);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("mm:brief-open", onEvent);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("mm:route-start", onLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Steps change by a crossfade plus 12 px, never sideways; the gesture of the step reached draws itself. */
  const goTo = (next: Pas) => {
    const el = body.current;
    const swap = () => sheet.glide(() => {
      flushSync(() => setStep(next));
      body.current?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
      window.clearTimeout(drawWait.current);
      drawWait.current = window.setTimeout(() => pilotes[next].current?.rejouer(), 140);
    });
    if (!el || prefersReducedMotion()) { swap(); return; }
    gsap.to(el.querySelectorAll(".brief-swap"), { opacity: 0, y: -8, duration: 0.18, ease: EASE.in, onComplete: swap });
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 0) { if (submit(["message"])) goTo(1); return; }
    goTo(2);
  };
  /** « Ouvrir ma messagerie »: the reply fields first; then the stand lights up (C2) and the mail client opens. */
  const onSend = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!submit(["name", "email"])) { event.preventDefault(); return; }
    setSent(true);
    // (nothing tells the page whether a mail client opened: the toast never claims it did)
    toast("Message préparé. Si votre messagerie ne s’ouvre pas, copiez-le.");
    pilotes[2].current?.rejouer();
  };
  const n = brief.unsure ? 0 : brief.slugs.length;
  const line = [brief.unsure ? "Je ne sais pas encore" : n ? `${n} atelier${n > 1 ? "s" : ""}` : "", snippet(brief.message, 34)].filter(Boolean).join(" · ");
  const back = step > 0
    ? <button type="button" className="link brief-bar__back t-ui" onClick={() => goTo((step - 1) as Pas)}>Retour</button>
    : null;

  return <dialog ref={sheet.dialog} id="bureau-correspondance" className="brief" aria-labelledby="brief-title"
    onKeyDown={sheet.onKeyDown} onCancel={e => { e.preventDefault(); sheet.close(); }} onClose={sheet.onClose}>
    <div className="brief-veil" ref={sheet.veil} onClick={sheet.close}/>
    <div className="brief-shade" ref={sheet.shade} aria-hidden="true"/>
    <div className="brief-card on-light" ref={sheet.card}>
      <div className="brief-head" data-sheet-content="" {...sheet.drag}>
        <span className="brief-grab" aria-hidden="true"/>
        <div className="brief-head__row">
          <div className="brief-head__text">
            <p className="t-caption t-2" aria-live="polite">Étape {step + 1} sur 3<span className="sr-only"> · {gesteLabel(step)}</span></p>
            <h2 className="t-title brief-head__title" id="brief-title" ref={heading} tabIndex={-1}>Un projet avec Maison Mestier</h2>
          </div>
          <button type="button" className={pillClass("tint", "sm", "brief-close")} onClick={sheet.close}>
            <span className="pill__icon" aria-hidden="true"><UiIcon name="fermer"/></span><span className="pill__label">Fermer</span>
          </button>
        </div>
        {/* the three gestures, named and drawn (§9.14); a step already done can be reopened */}
        <ol className="brief-gestes" aria-label="Étapes du projet" data-dessin-set="">
          {GESTES.map((g, k) => {
            const state = k < step ? "done" : k === step ? "current" : "next";
            const inner = <>
              <span className="brief-geste__icon"><g.Dessin size="100%" tone="ink" decorative animate={false} pilote={pilotes[k]}/></span>
              <span className="brief-geste__label">
                <span className="brief-geste__name">{g.name}</span><span className="brief-geste__what">{NNBSP}: {g.what}</span>
              </span>
            </>;
            return <li key={g.name} className="brief-geste" data-state={state} aria-current={k === step ? "step" : undefined}>
              {k < step
                ? <button type="button" className="brief-geste__in" onClick={() => goTo(k as Pas)}>{inner}</button>
                : <span className="brief-geste__in">{inner}</span>}
            </li>;
          })}
        </ol>
        <span className="brief-fil" aria-hidden="true"><span className="brief-fil__ink" style={{ transform: `scaleX(${(step + 1) / 3})` }}/></span>
      </div>
      {step < 2
        ? <form className="brief-form" onSubmit={onSubmit} noValidate aria-labelledby="brief-title">
          <div className="brief-body" ref={body} data-scroll-native="" data-sheet-content="">
            <div className="brief-swap" key={step}>
              <BriefSteps id={id} brief={brief} update={update} errors={errors} setErrors={setErrors} dirty={dirty} plain only={step}/>
              {step === 0 && <p className="t-caption t-2 brief-honest">Votre messagerie s’ouvre avec le message prêt. Rien n’est envoyé avant votre relecture.</p>}
            </div>
          </div>
          <div className="brief-bar" data-sheet-content="">
            {back}
            <p className="brief-bar__line t-caption" aria-live="polite">{line || "Rien n’est envoyé avant votre relecture."}</p>
            <button type="submit" className={pillClass("red", "md", "brief-bar__go")}>
              <span className="pill__label">{step === 0 ? "Continuer" : "Préparer le message"}</span>
              <span className="pill__icon pill__icon--go" aria-hidden="true"><UiIcon name="fleche"/></span>
            </button>
          </div>
        </form>
        : <div className="brief-form">
          <div className="brief-body" ref={body} data-scroll-native="">
            <div className="brief-swap brief-review" key="review">
              <BriefSteps id={id} brief={brief} update={update} errors={errors} setErrors={setErrors} dirty={dirty} plain only={2}/>
              <div className="brief-review__read">
                <h3 className="brief-review__title">Relecture</h3>
                <div className="brief-letter sq">
                  <p className="brief-letter__meta t-caption"><span className="t-2">À{NNBSP}:</span> <span className="nh">{studioEmail}</span></p>
                  <p className="brief-letter__meta t-caption"><span className="t-2">Objet{NNBSP}:</span> {SUBJECT}</p>
                  <p className="brief-letter__text">{message}</p>
                </div>
                <div className="brief-review__actions">
                  <CopyButton text={message} toast="Message copié." size="sm">Copier le message</CopyButton>
                  <CopyButton text={studioEmail} toast="Adresse copiée." size="sm">Copier l’adresse</CopyButton>
                </div>
                <p className="brief-review__status t-caption t-2" role="status">
                  {sent ? "Message préparé. Pour envoyer votre e-mail, validez-le dans votre messagerie. Si elle ne s’ouvre pas, copiez le message et l’adresse." : ""}
                </p>
              </div>
            </div>
          </div>
          <div className="brief-bar brief-bar--review">
            {back}
            <a className={pillClass("red", "md", "brief-bar__go")} href={href} data-transition="none" onClick={onSend}>
              <span className="pill__label">Ouvrir ma messagerie</span>
              <span className="pill__icon pill__icon--out" aria-hidden="true"><UiIcon name="oblique"/></span>
            </a>
          </div>
        </div>}
    </div>
  </dialog>;
}

/* ════════════════════════════════════════════════════════════════════
   KeepAtelier (atelier pages): keep or remove an atelier from the brief. Kept engineering contract.
   ════════════════════════════════════════════════════════════════════ */
export function KeepAtelier({ slug }: { slug: string }): ReactNode {
  const [kept, setKept] = useState<boolean | null>(null);
  useEffect(() => {
    const sync = () => setKept(selected().includes(slug));
    sync();
    window.addEventListener("pageshow", sync);
    window.addEventListener(selectionChange, sync);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener(selectionChange, sync);
    };
  }, [slug]);
  if (kept === null) return <a href={path("/?atelier=" + slug + "#projet")} className="link">Préparer un projet</a>;
  return <button className="link keep-atelier" type="button" aria-pressed={kept} onClick={() => {
    const b = readBrief();
    const slugs = kept ? b.slugs.filter(s => s !== slug) : [...new Set([...b.slugs, slug])];
    writeBrief({ ...b, slugs, unsure: false }, "keep", true);
  }}>{kept ? "Retirer de mon projet" : "Garder pour mon projet"}</button>;
}
