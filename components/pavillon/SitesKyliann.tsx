"use client";

/*
 * « Sites de Kyliann » (Digital, 6 Dec. 2026, at the user's request): sites that Kyliann, the Maison's developer,
 * designed and built, shown as they live: a short muted film of each in the prototypes' quiet frames (BrowserFrame,
 * PhoneFrame, no tilt, no notch). A film plays only while it is seen, never under reduced motion or Save-Data (its
 * still stays), and each site leads to the live address. The words describe only what the site itself shows and
 * says: no client relationship, no figure of ours, no result is claimed.
 * The films are H.264 only (public/images/sites): on these star fields an MP4 kept more detail than a VP9 WebM of
 * the same weight, and it plays everywhere. Desktop 1280 × 800, phone 390 × 844 (the size it is shown at).
 */
import { useEffect, useRef } from "react";
import { BrowserFrame, PhoneFrame } from "./DigitalShowcase";
import { TextLink } from "../global/ui";
import { path } from "../../lib/maison";
import "./sites-kyliann.css";

type Film = { base: string; w: number; h: number };
/** fond: the site's own ground, shown under its film before the first frame (dark by default). */
type Site = { id: string; nom: string; adresse: string; url: string; ligne: string; bureau: Film; telephone?: Film; fond?: string };

const DIR = path("/images/sites/");
const SITES: Site[] = [
  {
    id: "feeder-cyber", nom: "Feeder Cyber", adresse: "cyber.feeder.fr", url: "https://cyber.feeder.fr/",
    ligne: "Un distributeur pour les entreprises, dix‑sept marques de sécurité et de sauvegarde. Son site se parcourt comme un voyage en 3D : une constellation, des planètes, une galaxie, puis un trou noir pour parler de sauvegarde.",
    bureau: { base: DIR + "feeder-cyber-bureau", w: 1280, h: 800 },
    telephone: { base: DIR + "feeder-cyber-telephone", w: 390, h: 844 },
  },
  {
    id: "clarten-medical", nom: "Clarten Medical", adresse: "clarten-medical.com", url: "https://clarten-medical.com/",
    ligne: "Écrans médicaux et bras d’écran pour les cabinets dentaires, les cliniques et les hôpitaux. Le site s’ouvre sur un film, présente chaque lieu de soin, et l’on y compose son poste en 3D.",
    bureau: { base: DIR + "clarten-medical-bureau", w: 1280, h: 800 },
    telephone: { base: DIR + "clarten-medical-telephone", w: 390, h: 844 },
    fond: "#FFFFFF",
  },
];

function Video({ film }: { film: Film }) {
  return <video className="sk-film" muted playsInline loop preload="none" disablePictureInPicture
    poster={film.base + ".webp"} width={film.w} height={film.h} aria-hidden="true" tabIndex={-1} data-sk-film="">
    <source src={film.base + ".mp4"} type="video/mp4" />
  </video>;
}

export default function SitesKyliann() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const films = Array.from(el.querySelectorAll<HTMLVideoElement>("video[data-sk-film]"));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (saveData || !films.length) return;
    const seen = new Set<HTMLVideoElement>();
    const sync = () => films.forEach(v => {
      if (seen.has(v) && !reduce.matches && !document.hidden) v.play().catch(() => { /* a refused autoplay keeps the still */ });
      else v.pause();
    });
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) seen.add(v); else seen.delete(v);
      }
      sync();
    }, { threshold: 0.3 });
    films.forEach(v => io.observe(v));
    reduce.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      reduce.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      films.forEach(v => v.pause());
    };
  }, []);

  return <section ref={root} className="ws-grid sk" aria-labelledby="sk-titre">
    <h2 className="ws-lab__index t-caption sk-index"><span aria-hidden="true">⌑</span> <span id="sk-titre">Sites de Kyliann</span> <span>Conçus et développés par notre développeur</span></h2>
    <ul className="sk-liste" role="list">
      {SITES.map(s => <li key={s.id} className="sk-site" style={s.fond ? { ["--sk-fond" as string]: s.fond } : undefined}>
        <div className="sk-scene" aria-hidden="true">
          <BrowserFrame label={s.adresse}><Video film={s.bureau} /></BrowserFrame>
          {s.telephone && <div className="sk-phone"><PhoneFrame><Video film={s.telephone} /></PhoneFrame></div>}
        </div>
        <div className="sk-texte">
          <h3 className="t-index sk-nom">{s.nom}</h3>
          <p className="t-body sk-ligne">{s.ligne}</p>
          <p className="sk-lien"><TextLink kind="out" href={s.url}>Voir {s.adresse}</TextLink></p>
        </div>
      </li>)}
    </ul>
  </section>;
}
