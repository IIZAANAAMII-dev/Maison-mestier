"use client";

import { useId, useRef } from "react";
import { path } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import { DUR, EASE, MQ, onScroll, useMotion } from "../../lib/motion";
import "./correspondance.css";

const signatureRatio = { w: 1925, h: 1013 };
/** Signature trace: a grey map of how far along the pen each pixel lies (0 = first stroke). */
const traceSlope = 14;
const traceMatrix = (t: number) => `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${-traceSlope} 0 0 0 ${traceSlope * t}`;

function Arrow({ up = false }: { up?: boolean }) {
  return <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" style={up ? { rotate: "-90deg" } : undefined}>
    <path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function Roll({ children }: { children: string }) {
  return <span className="mm-roll" data-text={children}><span>{children}</span></span>;
}

export default function Footer() {
  const root = useRef<HTMLElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = "sig-mask-" + uid;
  const filterId = "sig-trace-" + uid;

  useMotion(root, ({ gsap, mm, reduce, scope, ScrollTrigger }) => {
    if (reduce) return;
    const q = gsap.utils.selector(scope);
    mm.add(MQ.desktop + " and " + MQ.motion, () => {
      // Revealed from under the page (desktop: on a phone the footer is taller than the screen).: the content starts higher and settles as the footer arrives.
      gsap.fromTo(q(".foot-reveal"), { y: () => -Math.min(scope.offsetHeight * .2, window.innerHeight * .2) }, {
        y: 0, ease: EASE.scrub,
        scrollTrigger: { trigger: scope, start: "top bottom", end: "top 25%", scrub: true, invalidateOnRefresh: true },
      });
    });
    mm.add(MQ.motion, () => {

      // Marquee: endless, sped up and reversed by the scroll velocity, paused off screen.
      const track = q(".foot-marquee-track")[0];
      let loop: gsap.core.Tween | null = null;
      let off = () => {};
      if (track) {
        loop = gsap.to(track, { xPercent: -50, ease: "none", duration: 26, repeat: -1, paused: true });
        let dir = 1;
        off = onScroll(({ velocity }) => {
          if (!loop || loop.paused()) return;
          if (velocity) dir = velocity > 0 ? 1 : -1;
          const boost = 1 + Math.min(Math.abs(velocity) / 500, 5);
          gsap.to(loop, { timeScale: boost * dir, duration: .25, overwrite: true, onComplete: () => {
            gsap.to(loop, { timeScale: dir, duration: 1.2, ease: EASE.soft, overwrite: true });
          } });
        });
        ScrollTrigger.create({ trigger: q(".foot-marquee")[0], start: "top bottom", end: "bottom top", onToggle: self => { if (self.isActive) loop?.play(); else loop?.pause(); } });
      }

      const rest = q(".foot-col, .foot-line");
      gsap.fromTo(rest, { y: 28, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out, stagger: .07, clearProps: "transform,opacity,visibility",
        scrollTrigger: { trigger: q(".foot-grid")[0], start: "top 90%", once: true },
      });

      // The signature draws itself along the pen path (a luminance mask thresholded over time).
      const art = scope.querySelector<SVGImageElement>(".foot-sign-art");
      const matrix = scope.querySelector<SVGFEColorMatrixElement>(".foot-sign-matrix");
      if (art && matrix) {
        const state = { t: 0 };
        matrix.setAttribute("values", traceMatrix(0));
        art.setAttribute("mask", `url(#${maskId})`);
        const draw = gsap.to(state, {
          t: 1.08, duration: 2.4, ease: "power1.inOut", paused: true,
          onUpdate: () => matrix.setAttribute("values", traceMatrix(state.t)),
          onComplete: () => art.removeAttribute("mask"),
        });
        ScrollTrigger.create({ trigger: q(".foot-sign")[0], start: "top 85%", once: true, onEnter: () => { draw.play(); } });
        return () => { off(); loop?.kill(); draw.kill(); art.removeAttribute("mask"); };
      }
      return () => { off(); loop?.kill(); };
    });
  }, []);

  const marqueeItem = <span className="foot-marquee-item">Écrire à la <i>Maison</i><img alt="" src={path("/charte/monogramme-ivoire.svg")} width="646" height="504"/><em>un lieu, une date, une idée</em></span>;
  const group = <span className="foot-marquee-group">{marqueeItem}{marqueeItem}</span>;

  return <footer className="trace-footer mm-foot" data-header="dark" ref={root}>
    <div className="foot-reveal">
      {/* The marquee is pure motion; the disc (desktop, in its own column) or the pill (mobile) is the one action. */}
      <div className="foot-marquee">
        <span className="foot-marquee-window" aria-hidden="true"><span className="foot-marquee-track">{group}{group}</span></span>
        <a className="foot-marquee-cta" href={path("/#projet")} aria-haspopup="dialog" aria-label="Écrire à la Maison" data-magnetic="0.35"
          data-cursor="Écrire" data-cursor-tone="paper"><span data-magnetic-inner><Arrow/>Écrire</span></a>
      </div>
      <div className="foot-body mm-container">
        <div className="foot-grid">
          <a className="foot-sign" href={path("/")} aria-label="Maison Mestier, accueil">
            <svg viewBox={`0 0 ${signatureRatio.w} ${signatureRatio.h}`} width={signatureRatio.w} height={signatureRatio.h} aria-hidden="true" focusable="false">
              <defs>
                <filter id={filterId} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
                  <feColorMatrix className="foot-sign-matrix" type="matrix" values={traceMatrix(1.08)}/>
                </filter>
                <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={signatureRatio.w} height={signatureRatio.h}>
                  <image href={path("/correspondance/signature-trace.png")} x="0" y="0" width={signatureRatio.w} height={signatureRatio.h} preserveAspectRatio="none" filter={`url(#${filterId})`}/>
                </mask>
              </defs>
              <image className="foot-sign-art" href={path("/charte/signature-ivoire.svg")} x="0" y="0" width={signatureRatio.w} height={signatureRatio.h}/>
            </svg>
          </a>
          <nav className="foot-col foot-col--visit" aria-label="Visiter la Maison">
            <p className="t-label">Visiter</p>
            <a href={path("/#ateliers")}><Roll>Les ateliers</Roll></a>
            <a href={path("/laboratoire/")}><Roll>Le laboratoire</Roll></a>
            <a href={path("/reperages/")}><Roll>Les repérages</Roll></a>
            <a href={path("/?intro=revoir")}><Roll>Revoir l’introduction</Roll></a>
          </nav>
          <div className="foot-col foot-col--write">
            <p className="t-label">Écrire</p>
            <a href={path("/#projet")} aria-haspopup="dialog"><Roll>Écrire à la Maison</Roll></a>
            <a className="foot-mail mm-link" href={"mailto:" + studioEmail}>{studioEmail}</a>
          </div>
        </div>
      </div>
      <div className="foot-line mm-container">
        <span suppressHydrationWarning>© Maison Mestier {new Date().getFullYear()}</span>
        <a className="foot-top" href="#haut"><span>Retour en haut</span><span className="foot-top-disc" aria-hidden="true"><Arrow up/></span></a>
      </div>
    </div>
  </footer>;
}
