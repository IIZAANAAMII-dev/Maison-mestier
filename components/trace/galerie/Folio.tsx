import { homeCardY, readHomeReel, subscribeHomeReel, usesHomeReel } from "../../../lib/motion/homeReel";
import { scrollToTarget } from "../../../lib/motion/scroll";
import { gxWriter } from "./lecteurs";
import { STAND_VUES } from "../../dessins/geometrie-stand";
import { atelierPath, path } from "../../../lib/maison";
import { atelierAction, atelierPlate, atelierThread } from "../../../lib/pavillon";

/** Monde's ring has eight places, 45° apart (components/trace/monde/galerie.ts), and the four ateliers go round it
 *  twice: the front card's neighbours stand at 45°, the last atelier on the first one's left. */
const RING_PLACES = 8;

export function Folio({ order }: { order: string[] }) {
  // Bookends are previews only: every real, labelled link occurs once.
  const bookend = (slug: string, edge: "first" | "last") => <li className={"gx-folio-bookend gx-folio-bookend--" + edge} aria-hidden="true">
    <img src={path(atelierPlate[slug].windowMobile.webp)} alt="" decoding="async" loading="lazy" width={600} height={400}/>
  </li>;
  return <div className="gx-folio">
    <span className="gx-folio-frame" data-dock-frame="" data-dock-target="ateliers-mobile" data-index="0" data-src={path(atelierPlate[order[0]].windowMobile.webp)} aria-hidden="true"/>
    <ul id="gx-folio-list" className="gx-folio-list" role="list" aria-label="Les ateliers en images">
      {bookend(order[order.length - 1], "first")}
      {order.map((slug, index) => {
        const card = atelierPlate[slug];
        return <li className="gx-folio-slide" key={slug} data-first={index === 0 ? "" : undefined} data-thread={atelierThread(slug)}
          data-plan-source={index === order.length - 1 ? "" : undefined} data-src={path(card.windowMobile.webp)}>
          <a className={index === 0 ? "gx-folio-media gx-door" : "gx-folio-media"} href={atelierPath(slug)} tabIndex={-1} aria-hidden="true" draggable={false}>
            <picture>
              <source media="(max-width: 767px)" srcSet={path(card.windowMobile.webp)}/>
              <img src={path(card.window.webp)} alt="" width={card.window.width} height={card.window.height}
                loading={index === 0 ? "eager" : "lazy"} decoding="async" draggable={false} data-shared={"atelier-" + slug}/>
            </picture>
          </a>
          <div className="gx-folio-copy">
            <h3 className="t-title">{card.name}</h3>
            <p className="t-body">{card.delivery}</p>
            <div className="gx-folio-actions">
              <a className="gx-folio-go t-ui" href={atelierPath(slug)} aria-label={atelierAction(slug) + " : " + card.name}>{atelierAction(slug)} <span aria-hidden="true">↗</span></a>
              {index === order.length - 1 && <a className="gx-chapitre t-ui" href="#essentiels" aria-label="Chapitre suivant : Nos essentiels">Nos essentiels <span aria-hidden="true">↓</span></a>}
            </div>
          </div>
        </li>;
      })}
      {bookend(order[0], "last")}
    </ul>
    <div className="gx-folio-controls" role="group" aria-label="Parcourir les ateliers">
      <button className="gx-folio-prev" type="button" aria-controls="gx-folio-list" aria-label="Atelier précédent">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>
      </button>
      <span className="gx-folio-count t-caption" aria-hidden="true"><b>01</b> / {String(order.length).padStart(2, "0")}</span>
      <button className="gx-folio-next" type="button" aria-controls="gx-folio-list" aria-label="Atelier suivant">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
      </button>
    </div>
    <svg className="gx-folio-seam" viewBox="0 0 360 58" preserveAspectRatio="xMidYMax meet" aria-hidden="true" fill="none">
      {/* The measured plinth, cropped at its two front edges. Their drafting
          intersection is the same front-right corner carried into the plan. */}
      <g transform="translate(180 43) scale(.52) translate(-474.5 -418.3)">
        <path className="gx-folio-mesh" d={STAND_VUES.axo.paths.socle} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
      </g>
      <path d="M180 40V59" stroke="currentColor" vectorEffect="non-scaling-stroke"/>
      <circle cx="180" cy="43" r="1.65" fill="currentColor"/>
    </svg>
  </div>;
}

/** Selection follows only the native horizontal position. Vertical scrolling,
 * cancellation and browser chrome never write to either scroll position. */
export function mountFolio(scope: HTMLElement, initialIndex?: number) {
  const rail = scope.querySelector<HTMLElement>(".gx-folio-list")!;
  const cards = Array.from(rail.querySelectorAll<HTMLElement>(".gx-folio-slide"));
  const frame = scope.querySelector<HTMLElement>("[data-dock-frame]")!;
  const previous = scope.querySelector<HTMLButtonElement>(".gx-folio-prev")!;
  const next = scope.querySelector<HTMLButtonElement>(".gx-folio-next")!;
  const count = scope.querySelector<HTMLElement>(".gx-folio-count b")!;
  const live = scope.querySelector<HTMLElement>(".gx-live")!;
  // The desktop fallback may have shown another métier in this same image.
  const door = cards[0].querySelector<HTMLAnchorElement>(".gx-door")!;
  door.querySelector("source")!.srcset = cards[0].dataset.src!;
  door.href = cards[0].querySelector<HTMLAnchorElement>(".gx-folio-go")!.href;
  const shared = usesHomeReel(scope);
  const pictures = cards.map(card => card.querySelector<HTMLAnchorElement>(".gx-folio-media")!);
  let followScroll = false;
  let gestureY = 0, orbitPosition = -1;
  let lastClockIndex = -1;
  let releaseReel: (() => void) | null = null;
  let commitTimer = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const decoded = new Set<HTMLImageElement>();
  // A route can remount the gallery on Back. The native page offset is
  // restored separately by the router; keep this rail on the same métier.
  const saved: unknown = initialIndex ?? history.state?.mmFolio;
  let selected = -1;
  let requested: number | null = null;
  let stride = 1;
  let railWidth = 0;
  let near = false;
  let exitFrame = 0;
  let lastExit = "";
  const renderExit = () => {
    exitFrame = 0;
    const box = frame.getBoundingClientRect();
    const start = .14 * document.documentElement.clientHeight;
    const progress = reduced.matches ? 0 : Math.max(0, Math.min(1, (start - box.top) / (start + box.height * .53)));
    const level = progress.toFixed(2);
    if (level === lastExit) return;
    lastExit = level;
    scope.style.setProperty("--gx-etch", level);
    scope.toggleAttribute("data-etching", progress > .004);
  };
  const onVerticalScroll = () => {
    if (!shared && near && !exitFrame) exitFrame = requestAnimationFrame(renderExit);
  };

  const decodeNeighbors = () => {
    if (!near) return;
    // A circular view can already show the last métier from the first.
    const indexes = shared && !reduced.matches
      ? [-2, -1, 0, 1, 2].map(step => (selected + step + cards.length) % cards.length)
      : cards.map((_, i) => i).slice(Math.max(0, selected - 1), selected + 2);
    for (const i of indexes) {
      const image = cards[i].querySelector("img")!;
      if (decoded.has(image)) continue;
      decoded.add(image);
      image.loading = "eager";
      void image.decode().catch(() => decoded.delete(image));
    }
  };
  // The untransformed rail is the native input surface. Project each photograph
  // separately around the same circular axis as Monde, then subtract its linear
  // rail displacement so the photos themselves are never laid out as a strip.
  const paintOrbit = (position: number) => {
    if (!shared || reduced.matches || railWidth <= 0 || Math.abs(position - orbitPosition) < .003) return;
    orbitPosition = position;
    scope.setAttribute("data-gx-orbit", "");
    const mobile = railWidth < 768;
    const rx = Math.min(780, railWidth * (mobile ? .51 : .43));
    const ry = mobile ? Math.min(68, railWidth * .19) : Math.min(116, railWidth * .097);
    const n = cards.length, places = Math.max(RING_PLACES, n);
    for (let i = 0; i < n; i++) {
      const railOffset = i - position;
      // Each photograph takes its nearest place on Monde's ring (−n/2 … n/2 cards
      // away), so the first and the last atelier are neighbours, as in the world.
      const around = railOffset - n * Math.round(railOffset / n);
      const angle = around * 2 * Math.PI / places;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const recess = 1 - cos;
      // Hide the back of the cylinder softly. Cards emerge at a side before
      // reaching the front, and are gone where one changes side (|around| = n/2).
      const show = Math.max(0, Math.min(1, (cos + .12) / .64)) * Math.max(0, Math.min(1, (n / 2 - Math.abs(around)) / .6));
      const zoom = 1 / (1 + recess * .74);
      const yaw = Math.atan2(sin, Math.max(.18, cos)) * .83;
      const picture = pictures[i];
      picture.style.setProperty("--gx-orbit-alpha", show.toFixed(3));
      picture.style.setProperty("--gx-orbit-rank", String(1 + Math.round(cos * 90 + 90)));
      picture.style.setProperty("--gx-orbit-pan", (sin * 7).toFixed(2) + "%");
      picture.style.setProperty("--gx-orbit-crop", (1 + Math.abs(sin) * .14).toFixed(3));
      picture.toggleAttribute("data-orbit-away", show <= .006);
      picture.style.setProperty("--gx-orbit-transform", show <= .006 ? "none" :
        `translate3d(${(rx * sin * zoom - railOffset * stride).toFixed(2)}px,${(-ry * recess * zoom).toFixed(2)}px,0) perspective(1000px) rotateY(${yaw.toFixed(4)}rad) scale(${zoom.toFixed(4)})`);
    }
  };
  const update = () => {
    const position = Math.max(0, Math.min(cards.length - 1, rail.scrollLeft / stride));
    paintOrbit(position);
    const index = Math.round(position);
    if (requested !== null && Math.abs(rail.scrollLeft - requested * stride) < 1) requested = null;
    if (index === selected) return;
    cards[selected]?.removeAttribute("data-subject");
    selected = index;
    cards[index].setAttribute("data-subject", "");
    const src = cards[index].dataset.src!;
    frame.dataset.src = src;
    frame.dataset.index = String(index);
    count.textContent = String(index + 1).padStart(2, "0");
    live.textContent = cards[index].querySelector("h3")!.textContent + ", " + (cards[index].dataset.thread ?? "").replace(/^./, c => c.toLowerCase());
    decodeNeighbors();
    window.dispatchEvent(new CustomEvent("mm:gallerycard", { detail: { src, index } }));
  };
  const measure = () => {
    const nextStride = Math.max(1, cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left);
    const card = requested ?? (shared && lastClockIndex >= 0 ? lastClockIndex : selected);
    if (railWidth !== rail.clientWidth || Math.abs(stride - nextStride) > .5) orbitPosition = -1;
    railWidth = rail.clientWidth;
    const resized = Math.abs(stride - nextStride) > .5;
    stride = nextStride;
    // The old left offset no longer identifies the same card after a width
    // change. Center the chosen card before publishing the count or caption.
    if (resized && card >= 0 && !followScroll) {
      rail.scrollTo({ left: card * stride, behavior: "instant" });
    }
    update();
    onVerticalScroll();
  };
  const go = (index: number) => {
    const target = (index + cards.length) % cards.length;
    requested = target;
    const y = shared ? homeCardY(target) : null;
    if (y !== null) {
      followScroll = false;
      scrollToTarget(y, { immediate: true, focus: false });
    }
    rail.scrollTo({ left: target * stride, behavior: reduced.matches || Math.abs(target - selected) > 1 ? "instant" : "smooth" });
    return target;
  };
  const remember = () => {
    if (selected < 0 || history.state?.mmFolio === selected) return;
    history.replaceState({ ...history.state, mmFolio: selected }, "");
  };
  const prevClick = () => go((requested ?? selected) - 1);
  const nextClick = () => go((requested ?? selected) + 1);
  const interrupt = () => {
    requested = null;
    followScroll = shared;
    gestureY = window.scrollY;
    window.clearTimeout(commitTimer);
  };
  const railMoved = () => {
    // A native resize can emit a scroll before ResizeObserver. Measure the
    // new width before using scrollLeft to publish a different card.
    if (railWidth !== rail.clientWidth) measure();
    else update();
    if (!shared || !followScroll) return;
    window.clearTimeout(commitTimer);
    commitTimer = window.setTimeout(() => {
      followScroll = false;
      const frame = readHomeReel();
      const y = homeCardY(selected);
      if (y !== null && frame?.phase === "ring" && Math.abs(y - window.scrollY) > 1) {
        scrollToTarget(y, { immediate: true, focus: false });
      }
    }, 160);
  };
  const keydown = (e: KeyboardEvent) => {
    const current = requested ?? selected;
    const index = e.key === "ArrowLeft" ? current - 1 : e.key === "ArrowRight" ? current + 1 : e.key === "Home" ? 0 : e.key === "End" ? cards.length - 1 : null;
    if (index === null || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const target = go(index);
    if (rail.contains(e.target as Node)) cards[target].querySelector<HTMLElement>(".gx-folio-go")?.focus({ preventScroll: true });
  };
  const dock = (event: Event) => {
    const { target, phase } = (event as CustomEvent<{ target: string; phase: string }>).detail;
    if (target === "ateliers-mobile") scope.toggleAttribute("data-folding", phase !== "land");
  };
  const observer = new ResizeObserver(measure);
  observer.observe(rail);
  const proximity = new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    decodeNeighbors();
    onVerticalScroll();
  }, { rootMargin: "75% 0px" });
  proximity.observe(rail);
  const events = new AbortController();
  const opt = { signal: events.signal };
  rail.addEventListener("scroll", railMoved, { ...opt, passive: true });
  rail.addEventListener("pointerdown", interrupt, { ...opt, passive: true });
  rail.addEventListener("wheel", e => {
    if (!e.ctrlKey && (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey && e.deltaY !== 0)) interrupt();
  }, { ...opt, passive: true });
  rail.addEventListener("click", (e: MouseEvent) => {
    const node = e.target instanceof Element ? e.target : null;
    const image = node?.closest(".gx-folio-media, .gx-folio-bookend");
    if (!image) return;
    const index = image.classList.contains("gx-folio-bookend--first") ? cards.length - 1
      : image.classList.contains("gx-folio-bookend--last") ? 0 : cards.indexOf(image.closest(".gx-folio-slide")!);
    if (index < 0 || index === selected) return;
    e.preventDefault();
    e.stopPropagation();
    go(index);
  }, { ...opt, capture: true });
  previous.addEventListener("click", prevClick, opt);
  next.addEventListener("click", nextClick, opt);
  rail.parentElement!.addEventListener("keydown", keydown, opt);
  window.addEventListener("mm:dock", dock, opt);
  window.addEventListener("mm:route-start", remember, opt);
  window.addEventListener("pagehide", remember, opt);
  window.addEventListener("pageshow", measure, opt);
  window.addEventListener("scroll", onVerticalScroll, { ...opt, passive: true });
  reduced.addEventListener("change", () => {
    scope.removeAttribute("data-gx-orbit");
    orbitPosition = -1;
    update();
    renderExit();
  }, opt);
  scope.dataset.gx = "folio";
  measure();
  if (typeof saved === "number" && Number.isInteger(saved) && saved >= 0 && saved < cards.length) {
    rail.scrollTo({ left: saved * stride, behavior: "instant" });
    update();
  }
  // the two values the ring's rules also read, on their readers only (lecteurs.ts); the folio's own stay on the section
  const gxv = gxWriter(scope);
  if (shared) {
    const present = (pose: NonNullable<ReturnType<typeof readHomeReel>>) => {
      const intro = Math.max(0, Math.min(1, (pose.transfer - .22) / .48)) * (1 - Math.max(0, Math.min(1, (pose.entry - .14) / .31)));
      gxv("--gx-introduction", intro.toFixed(3));
      gxv("--gx-ground-in", Math.max(0, Math.min(1, (pose.transfer - .12) / .65)).toFixed(3));
      scope.style.setProperty("--gx-flat-floor", Math.max(0, Math.min(1, (pose.transfer - .12) / .23)).toFixed(3));
      scope.style.setProperty("--gx-flat-in", Math.max(0, Math.min(1, (pose.transfer - .7) / .3)).toFixed(3));
      scope.style.setProperty("--gx-flat-exit", Math.max(0, Math.min(1, pose.exit)).toFixed(3));
      scope.toggleAttribute("data-gx-handoff", pose.transfer < 1);
      scope.toggleAttribute("data-gx-opening", pose.entry < .48 && pose.exit === 0);
      // Vertical travel and horizontal touch both use the same physical
      // rail. Don't replace a native horizontal gesture unless the page
      // itself moved. The next image advances continuously, not by detents.
      if (followScroll && Math.abs(pose.absoluteY - gestureY) <= 2) return;
      if (followScroll) {
        followScroll = false;
        window.clearTimeout(commitTimer);
      }
      const moving = !reduced.matches && pose.entry >= .96 && pose.exit === 0;
      const position = Math.max(0, Math.min(cards.length - 1, pose.ring));
      const target = Math.round(position);
      lastClockIndex = target;
      const left = (moving ? position : target) * stride;
      if (Math.abs(rail.scrollLeft - left) > .5) rail.scrollTo({ left, behavior: "instant" });
      update();
    };
    releaseReel = subscribeHomeReel(present);
    const first = readHomeReel();
    if (first) present(first);
  }
  return () => {
    releaseReel?.();
    window.clearTimeout(commitTimer);
    for (const key of ["--gx-flat-in", "--gx-flat-floor", "--gx-flat-exit"]) scope.style.removeProperty(key);
    gxv.clear();
    scope.removeAttribute("data-gx-handoff");
    events.abort();
    observer.disconnect();
    proximity.disconnect();
    cancelAnimationFrame(exitFrame);
    cards[selected]?.removeAttribute("data-subject");
    scope.removeAttribute("data-gx-orbit");
    pictures.forEach(picture => {
      picture.removeAttribute("data-orbit-away");
      for (const key of ["--gx-orbit-alpha", "--gx-orbit-rank", "--gx-orbit-pan", "--gx-orbit-crop", "--gx-orbit-transform"]) picture.style.removeProperty(key);
    });
    scope.style.removeProperty("--gx-etch");
    scope.removeAttribute("data-etching");
    scope.removeAttribute("data-folding");
    delete scope.dataset.gx;
  };
}
