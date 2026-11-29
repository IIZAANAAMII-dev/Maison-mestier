import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { atelierPath, carnetAteliers, path } from "../../../lib/maison";
import { atelierPlate } from "../../../lib/pavillon";
import { KeepAtelier } from "../../../components/pavillon/Project";
import WorkshopChapters, { WorkshopFloat, WorkshopMotion } from "../../../components/pavillon/WorkshopChapters";
import DigitalShowcase from "../../../components/pavillon/DigitalShowcase";
import { pageMetadata } from "../../../lib/seo";
import "../../interieur.css";
import "./atelier.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => carnetAteliers.map(({ slug }) => ({ slug }));
async function readAtelier(params: Props["params"]) {
  const { slug } = await params;
  return carnetAteliers.find(item => item.slug === slug) ?? notFound();
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await readAtelier(params);
  const plate = atelierPlate[item.slug];
  return pageMetadata({
    route: "/ateliers/" + item.slug + "/",
    title: item.title,
    description: item.description,
    image: { url: plate.file, alt: plate.alt },
  });
}

const pad = (n: number) => String(n).padStart(2, "0");

function Arrow() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>;
}

function Button({ href, label, variant = "" }: { href: string; label: string; variant?: string }) {
  return <a className={"mm-btn " + variant} href={href} data-magnetic="0.25">
    <span data-magnetic-inner=""><span className="mm-roll" data-text={label}><span>{label}</span></span></span>
  </a>;
}

export default async function Atelier({ params }: Props) {
  const item = await readAtelier(params);
  const plate = atelierPlate[item.slug];
  const index = carnetAteliers.indexOf(item);
  const next = carnetAteliers[(index + 1) % carnetAteliers.length];
  const nextPlate = atelierPlate[next.slug];
  const related = carnetAteliers.filter(a => item.related.includes(a.name));
  const projectUrl = path("/?atelier=" + item.slug + "#projet");
  const example = item.slug === "digital"
    ? { href: "#demonstrations", label: "Voir les démonstrations" }
    : item.slug === "stands-salons"
      ? { href: path("/#montage"), label: "Voir le stand en mouvement" }
      : { href: "#prestations", label: "Découvrir les prestations" };

  return <main id="contenu" tabIndex={-1} className="inside workshop" data-service={item.slug}>
    <WorkshopMotion/>
    <header className="ws-hero">
      <div className="mm-container">
        <nav className="crumb ws-crumb" aria-label="Fil d’Ariane">
          <a href={path("/")}>La Maison</a><span aria-hidden="true">/</span><a href={path("/#ateliers")}>Les ateliers</a>
        </nav>
        <div className="ws-hero-meta">
          <p className="t-label">{plate.family}</p>
          <p className="ws-hero-index" aria-label={"Atelier " + (index + 1) + " sur " + carnetAteliers.length}>
            <i>{pad(index + 1)}</i><span>/{pad(carnetAteliers.length)}</span>
          </p>
        </div>
        <h1 className="ws-title">{plate.title[0]} <i>{plate.title[1]}</i></h1>
      </div>
      <figure className="ws-cover">
        <div className="ws-cover-frame">
          <picture>
            <source media="(max-width: 760px)" srcSet={path(plate.mobile)}/>
            <img src={path(plate.file)} width="1280" height="853" alt={plate.alt} fetchPriority="high" decoding="async"/>
          </picture>
        </div>
        <figcaption className="mm-container"><span className="ws-cover-rule" aria-hidden="true"/>{plate.caption}</figcaption>
      </figure>
      <div className="mm-container ws-deck">
        <p className="ws-headline">{item.headline}</p>
        <div className="ws-actions">
          <Button href={projectUrl} label={plate.action}/>
          <a className="mm-link ws-example" href={example.href}>{example.label}</a>
        </div>
      </div>
    </header>

    {item.slug === "digital" && <div className="mm-container"><DigitalShowcase/></div>}

    <div className="ws-body">
      <section className="mm-container ws-reading" id="prestations" aria-labelledby="workshop-service-title">
        <div className="ws-prologue">
          <p className="t-label ws-prologue-label" data-reveal="label">Le savoir-faire</p>
          <h2 id="workshop-service-title" className="ws-prologue-title" data-reveal="title">Dans <i>l’atelier.</i></h2>
          <p className="ws-intro" data-reveal="copy">{item.intro}</p>
          <div className="ws-save" data-reveal="copy"><KeepAtelier slug={item.slug}/></div>
        </div>
        <WorkshopChapters chapters={item.chapters}/>
      </section>

      {related.length > 0 && <nav className="mm-container ws-related" aria-label="Ateliers associés">
        <p className="t-label" data-reveal="label">Ateliers associés</p>
        <ul role="list">
          {related.map(a => <li key={a.slug}>
            <a href={atelierPath(a.slug)} data-cursor="Ouvrir">
              <span className="ws-related-thumb"><img src={path(atelierPlate[a.slug].mobile)} alt="" width="720" height="850" loading="lazy" decoding="async"/></span>
              <span className="ws-related-name">{atelierPlate[a.slug].title.join(" ")}</span>
              <Arrow/>
            </a>
          </li>)}
        </ul>
      </nav>}

      <WorkshopFloat>
        <a className="ws-float-pill" href={projectUrl}>
          <span className="ws-float-dot" aria-hidden="true"/>
          <span>Parlons projet</span>
          <Arrow/>
        </a>
      </WorkshopFloat>
    </div>

    <section className="ws-invite on-dark" data-header="dark" aria-labelledby="ws-invite-title">
      <div className="mm-container ws-invite-inner">
        <p className="t-label" data-reveal="label">Parlons projet</p>
        <h2 id="ws-invite-title" className="ws-invite-title" data-reveal="title">{item.cta}</h2>
        <div className="ws-invite-actions" data-reveal="copy">
          <Button href={projectUrl} label={plate.action} variant="mm-btn--paper"/>
          <a className="mm-link" href={path("/#ateliers")}>Tous les ateliers</a>
        </div>
        <img className="ws-invite-seal" src={path("/charte/monogramme-ivoire.svg")} alt="" width="120" height="104" aria-hidden="true"/>
      </div>
    </section>

    <nav className="ws-next" aria-label="Poursuivre la visite" data-header="dark">
      <a className="ws-next-link" href={atelierPath(next.slug)} data-cursor="Ouvrir" data-cursor-tone="paper">
        <span className="ws-next-media" aria-hidden="true">
          <picture>
            <source media="(max-width: 760px)" srcSet={path(nextPlate.mobile)}/>
            <img src={path(nextPlate.file)} width="1280" height="853" alt="" loading="lazy" decoding="async"/>
          </picture>
        </span>
        <span className="mm-container ws-next-text">
          <span className="ws-next-label t-label"><i>{pad(((index + 1) % carnetAteliers.length) + 1)}</i> Atelier suivant</span>
          <span className="ws-next-name">{nextPlate.title[0]} <i>{nextPlate.title[1]}</i></span>
          <span className="ws-next-cta"><span>{nextPlate.family}</span><span className="ws-next-arrow"><Arrow/></span></span>
        </span>
      </a>
    </nav>
  </main>;
}
