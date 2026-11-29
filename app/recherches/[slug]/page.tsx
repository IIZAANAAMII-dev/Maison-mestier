import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { atelierPath, carnetAteliers, image, path, studies } from "../../../lib/maison";
import { atelierPlate, studyPath } from "../../../lib/pavillon";
import { pageMetadata } from "../../../lib/seo";
import StudyPrint, { StudyCalque } from "../../../components/pavillon/StudyPrint";
import "../../interieur.css";
import "./etude.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => studies.map(({ slug }) => ({ slug }));

// Same order and wording as the gallery on the home page.
const order = ["lempreinte", "le-portique", "lentracte"] as const;
const purposes: Record<string, string> = {
  lempreinte: "Identité imprimée",
  "le-portique": "Architecture de stand",
  lentracte: "Scénographie",
};
const pad = (n: number) => String(n).padStart(2, "0");
/** "Le portique" → ["Le ", "portique"], "L’empreinte" → ["L’", "empreinte"]: the accent is the noun. */
function splitName(name: string): [string, string] {
  const space = name.lastIndexOf(" ");
  if (space > 0) return [name.slice(0, space + 1), name.slice(space + 1)];
  if (name.startsWith("L’")) return ["L’", name.slice(2)];
  return ["", name];
}

async function readStudy(params: Props["params"]) {
  const { slug } = await params;
  return studies.find(item => item.slug === slug) ?? notFound();
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await readStudy(params);
  return pageMetadata({
    route: studyPath(item.slug),
    title: item.name + " — Étude de création · Maison Mestier",
    description: item.intro,
    image: { url: image(item.image), alt: item.alt },
  });
}

export default async function Study({ params }: Props) {
  const item = await readStudy(params);
  const index = order.indexOf(item.slug as typeof order[number]);
  const next = studies.find(s => s.slug === order[(index + 1) % order.length])!;
  const workshop = carnetAteliers.find(a => a.slug === item.workshop)!;
  const [lead, accent] = splitName(item.name);
  const [nextLead, nextAccent] = splitName(next.name);

  return <main className="inside etude-page" id="contenu" tabIndex={-1}>
    <header className="etude-hero shell">
      <nav className="crumb etude-crumb" aria-label="Fil d’Ariane">
        <a href={path("/")}>Maison Mestier</a><span aria-hidden="true">/</span><a href={path("/#etudes")}>Les études</a>
      </nav>
      <div className="etude-hero-grid">
        <p className="t-label etude-kicker" data-reveal="label">
          <span>Étude de création</span>
          <span className="etude-kicker-num"><i>{pad(index + 1)}</i> / 03</span>
        </p>
        <h1 className="etude-title" data-reveal="title">{lead}<i>{accent}.</i></h1>
        <dl className="etude-credits" data-reveal="stagger">
          <div><dt>Discipline</dt><dd>{purposes[item.slug]}</dd></div>
          <div><dt>Matières</dt><dd>{item.material}</dd></div>
          <div><dt>Atelier</dt><dd><a className="mm-link" href={atelierPath(workshop.slug)}>{workshop.name}</a></dd></div>
          <div><dt>Statut</dt><dd>Recherche d’atelier</dd></div>
        </dl>
      </div>
    </header>

    <StudyPrint src={image(item.image)} alt={item.alt} artwork={item.image}/>

    <section className="etude-reading shell" aria-labelledby="etude-notes">
      <p className="t-label etude-section-label" data-reveal="label" id="etude-notes">Notes d’atelier</p>
      <p className="etude-statement" data-reveal="copy">{item.intro}</p>
      <div className="etude-columns">
        <div data-reveal="copy">
          <h2 className="etude-col-title"><span className="t-index">i.</span> Le geste</h2>
          <p>{item.gesture}</p>
        </div>
        <div data-reveal="copy" data-reveal-delay="0.12">
          <h2 className="etude-col-title"><span className="t-index">ii.</span> L’usage</h2>
          <p>{item.use}</p>
        </div>
      </div>
    </section>

    <StudyCalque name={item.name} render={image(item.image)} drawing={path("/images/releves/" + item.image + ".webp")}/>

    <section className="etude-actions shell" aria-label="Poursuivre avec la Maison">
      <a className="mm-btn" href={path("/?atelier=" + workshop.slug + "#projet")} data-magnetic="0.3">
        <span data-magnetic-inner=""><span className="mm-roll" data-text="Discuter d’un projet"><span>Discuter d’un projet</span></span></span>
      </a>
      <a className="etude-atelier" href={atelierPath(workshop.slug)} data-cursor="Ouvrir">
        <span className="etude-atelier-img"><img src={path(atelierPlate[workshop.slug].mobile)} width="96" height="96" alt="" loading="lazy" decoding="async"/></span>
        <span><small>Voir les prestations</small><strong>Atelier {workshop.name}</strong></span>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>
      </a>
    </section>

    <nav className="etude-next" aria-label="Étude suivante">
      <a className="etude-next-link" href={studyPath(next.slug)} data-cursor="Voir">
        <span className="etude-next-top shell">
          <span className="t-label">Étude suivante</span>
          <span className="etude-next-num"><i>{pad(((index + 1) % order.length) + 1)}</i> / 03</span>
        </span>
        <span className="etude-next-body shell">
          <span className="etude-next-name">{nextLead}<i>{nextAccent}.</i></span>
          <span className="etude-next-img">
            <img data-folio-print="" src={image(next.image)} width="1200" height="900" alt="" loading="lazy" decoding="async"/>
          </span>
        </span>
      </a>
      <div className="etude-next-foot shell">
        <a className="mm-link" href={path("/#etudes")}>Toutes les études</a>
      </div>
    </nav>
  </main>;
}
