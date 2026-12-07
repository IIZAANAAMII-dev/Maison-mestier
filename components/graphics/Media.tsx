"use client";
// « Media »: every photograph and render of the site (direction §3.4, §2.8).
// <figure class="media sq"> (continuous corners from the radius scale; 0 = full bleed) holding a <picture>
// (AVIF, then WebP; a portrait source for phones). With `depth` the figure is a depth frame and the picture
// sits on a plane (data-depth) with ≥ 8 % overscan, so parallax never shows an edge. Below the first view a
// picture fades in only once it is decoded (never painted half-loaded); `priority` images are never hidden.
// Hover of the host link: the image settles 1 → 1.03 inside its fixed frame (1 s), fine pointers only.
// « Les points deviennent matière » (direction §9.17): a photograph that comes into view from under the fold is first
// its survey (points in its own colours), then the wave passes in the points and the matter develops, once. It is
// armed while the picture is still out of view, so nothing pops; never for a `priority` picture, a picture already in
// view when the page lands, one inside a declared reveal ([data-reveal], which plays its own) or inside
// [data-points="0"], and never with reduced motion.
import "./graphics.css";
import { useEffect, useRef } from "react";
import { armPoints, pointsEntry, type PointsReveal } from "../../lib/motion/points";
import { cx, type CSSVars, type GraphicBase } from "./types";

export type MediaProps = GraphicBase & {
  /** WebP (or JPEG/PNG) source. */
  src: string;
  /** Optional width descriptors for `src`, e.g. "a-800.webp 800w, a-1600.webp 1600w". */
  srcSet?: string;
  /** AVIF twin: true derives it from src/srcSet (same names, .avif), or give the URL / srcset. */
  avif?: boolean | string;
  /** Portrait source for phones (≤ 767 px). Re-framed, never a centre crop. */
  srcMobile?: string;
  /** AVIF twin of srcMobile (derived when avif is true). */
  avifMobile?: string;
  /** Accessible text; "" for a decorative image. */
  alt: string;
  /** Intrinsic size of src (no layout shift). */
  width: number;
  height: number;
  /** Intrinsic size of srcMobile, when its proportions differ. */
  mobileWidth?: number;
  mobileHeight?: number;
  sizes?: string;
  /** Radius from the scale: l (media cards, default), m, s, or 0 for full bleed. */
  radius?: "l" | "m" | "s" | 0;
  /** Frame proportions; default width / height. false: the parent sizes the frame (covers, stages). */
  ratio?: string | false;
  /** Depth plane of the picture inside its frame (e.g. −1). Makes the figure a data-depth-frame. */
  depth?: number;
  /** Extra height of the plane, in % of the frame (default 8). */
  overscan?: number;
  /** object-position (art direction of the crop). */
  position?: string;
  /** Above the fold / the LCP: eager, high priority, never faded. */
  priority?: boolean;
  /** Shared element of the route transitions: "tirage-<slug>" | "atelier-<slug>". */
  shared?: string;
  /** The cursor label pill text (« Voir l’étude »). */
  label?: string;
};

const AVIF = (s: string) => s.replace(/\.(webp|jpe?g|png)(?=(\?[^\s,]*)?(\s|,|$))/gi, ".avif");
const RADIUS = { l: "var(--r-l)", m: "var(--r-m)", s: "var(--r-s)" } as const;

export function Media({
  src, srcSet, avif, srcMobile, avifMobile, alt, width, height, mobileWidth, mobileHeight, sizes,
  radius = "l", ratio, depth, overscan = 8, position, priority, shared, label, className, style,
}: MediaProps) {
  const ref = useRef<HTMLImageElement>(null);

  // Decoded before shown: below the first view, hide until load + decode, then fade (.6 s, CSS).
  useEffect(() => {
    const img = ref.current;
    const fig = img?.closest("figure");
    if (!img || !fig) return;
    if (img.complete) { if (!img.naturalWidth) fig.dataset.media = "error"; return; }
    if (priority || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const fail = () => { fig.dataset.media = "error"; };
      img.addEventListener("error", fail, { once: true });
      return () => img.removeEventListener("error", fail);
    }
    fig.dataset.media = "wait";
    let live = true;
    const show = () => { if (live) fig.dataset.media = "ready"; };
    const fail = () => { if (live) fig.dataset.media = "error"; };
    const onLoad = () => { (img.decode ? img.decode() : Promise.resolve()).then(show, show); };
    img.addEventListener("load", onLoad, { once: true });
    img.addEventListener("error", fail, { once: true });
    return () => { live = false; img.removeEventListener("load", onLoad); img.removeEventListener("error", fail); };
  }, [priority]);

  // The §9.17 reveal: armed out of view (within 60 % of a viewport), played when 30 % of the frame is seen (on phones
  // as soon as it comes in: pointsEntry).
  useEffect(() => {
    const img = ref.current;
    const fig = img?.closest<HTMLElement>("figure");
    if (!img || !fig || priority || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (fig.closest('[data-reveal], [data-points="0"]')) return;
    let reveal: PointsReveal | null = null;
    let done = false;
    let live = true;
    const entry = pointsEntry();
    const out = () => { const r = fig.getBoundingClientRect(); return r.top >= window.innerHeight || r.bottom <= 0; };
    const arm = () => {
      if (!live || done || reveal || !out()) return;
      reveal = armPoints(fig, img, { duration: entry.duration, onDone: () => { done = true; } });
    };
    const near = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting || done || reveal) continue;
        if (!out()) { done = true; continue; } // already in view when first met: it is simply there
        if (img.complete && img.naturalWidth) (img.decode ? img.decode() : Promise.resolve()).then(arm, () => undefined);
        else img.addEventListener("load", () => { (img.decode ? img.decode() : Promise.resolve()).then(arm, () => undefined); }, { once: true });
      }
    }, { rootMargin: "60% 0px 60% 0px" });
    const seen = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (reveal) reveal.play();
        else if (e.intersectionRatio >= entry.share) done = true;
      }
    }, { threshold: [entry.share] });
    near.observe(fig);
    seen.observe(fig);
    return () => { live = false; near.disconnect(); seen.disconnect(); reveal?.cancel(); };
  }, [priority]);

  const avifSet = avif === true ? AVIF(srcSet || src) : typeof avif === "string" ? avif : undefined;
  const avifM = srcMobile ? (avifMobile ?? (avif === true ? AVIF(srcMobile) : undefined)) : undefined;
  const v: CSSVars = { ...style };
  if (radius !== 0) v["--r"] = RADIUS[radius];
  if (ratio !== false) v["--media-ar"] = ratio || `${width} / ${height}`;
  if (ratio !== false && mobileWidth && mobileHeight) v["--media-ar-m"] = `${mobileWidth} / ${mobileHeight}`;
  if (depth !== undefined) v["--overscan"] = `${overscan}%`;
  if (position) v["--media-pos"] = position;
  const mq = "(max-width: 767px)";

  return (
    <figure
      className={cx("media", radius !== 0 && "sq", "mmg-media", radius === 0 && "mmg-media--bleed", ratio === false && "mmg-media--free", className)}
      style={v}
      data-depth-frame={depth !== undefined ? "" : undefined}
      data-shared={shared}
      data-cursor-label={label}
    >
      <span className="mmg-media__plane" data-depth={depth}>
        <picture>
          {avifM && <source media={mq} type="image/avif" srcSet={avifM} width={mobileWidth} height={mobileHeight} />}
          {srcMobile && <source media={mq} srcSet={srcMobile} width={mobileWidth} height={mobileHeight} />}
          {avifSet && <source type="image/avif" srcSet={avifSet} sizes={sizes} />}
          <img
            ref={ref}
            className="mmg-media__img"
            src={src}
            srcSet={srcSet}
            sizes={sizes}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? "eager" : "lazy"}
            decoding={priority ? "sync" : "async"}
            fetchPriority={priority ? "high" : undefined}
          />
        </picture>
      </span>
    </figure>
  );
}
