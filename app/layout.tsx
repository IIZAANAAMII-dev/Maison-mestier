import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { carnetAteliers, path } from "../lib/maison";
import { layoutMetadata } from "../lib/seo";
import JsonLd from "../components/seo/JsonLd";
import Header from "../components/pavillon/Header";
import ProjectDesk from "../components/pavillon/ProjectDesk";
import Footer from "../components/pavillon/Footer";
import ScrollReveals from "../components/pavillon/ScrollReveals";
import SmoothScroll from "../components/global/SmoothScroll";
import PointerFX from "../components/global/PointerFX";
import PageTransition from "../components/global/PageTransition";
import Toaster from "../components/global/Toaster";
import CookieNote from "../components/consent/CookieNote";
import Mesure from "../components/consent/Mesure";
import Comptage from "../components/consent/Comptage";
import { curtainBoot } from "../lib/motion/curtain";
import { photoBoot } from "../lib/motion/photo";
import { ouvertureBoot } from "../lib/ouverture";
import "./globals.css";
import "./trace.css";
import "./reveals.css";

// « Maison » pairing (direction §2.6, type.md §8.2): Inter 4.1 (« MM Sans », opsz 14–32, wght 300–700) and
// Newsreader (« MM Serif », opsz 20–72, wght 300–500). SIL OFL 1.1, subset by v4/type/tools/subset.py with a
// real U+202F in each latin file; licences beside the files and in public/licences/.
// Only the two roman latin files preload (97 + 89 KB). Italic and latin-ext load on demand.
// next/font only accepts literal values in these calls, hence the repetition.
const sans = localFont({
  src: [{ path: "./fonts/maison/inter-roman-latin.woff2", weight: "300 700", style: "normal" }],
  declarations: [
    { prop: "font-family", value: "MM Sans" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD, U+00D7, U+2116, U+2190-2199, U+25CB, U+25CF" },
  ],
  variable: "--sans", display: "swap", adjustFontFallback: "Arial",
  fallback: ["system-ui", "-apple-system", "Helvetica Neue", "Arial", "sans-serif"],
});

const sansItalic = localFont({
  src: [{ path: "./fonts/maison/inter-italic-latin.woff2", weight: "300 700", style: "italic" }],
  declarations: [
    { prop: "font-family", value: "MM Sans" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD, U+00D7, U+2116, U+2190-2199, U+25CB, U+25CF" },
  ],
  variable: "--sans-italic", preload: false, display: "swap", adjustFontFallback: false,
});

const sansExt = localFont({
  src: [
    { path: "./fonts/maison/inter-roman-latin-ext.woff2", weight: "300 700", style: "normal" },
    { path: "./fonts/maison/inter-italic-latin-ext.woff2", weight: "300 700", style: "italic" },
  ],
  declarations: [
    { prop: "font-family", value: "MM Sans" },
    { prop: "unicode-range", value: "U+0100-0130, U+0132-0151, U+0154-024F, U+0259, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E80-1E85, U+1E9E, U+1EF2-1EF3, U+20A0-20AB, U+20AD-20C0, U+2113" },
  ],
  variable: "--sans-ext", preload: false, display: "swap", adjustFontFallback: false,
});

const serif = localFont({
  src: [{ path: "./fonts/maison/newsreader-roman-latin.woff2", weight: "300 500", style: "normal" }],
  declarations: [
    { prop: "font-family", value: "MM Serif" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD, U+00D7, U+2116, U+2190-2199, U+25CB, U+25CF" },
  ],
  variable: "--serif", display: "swap", adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const serifItalic = localFont({
  src: [{ path: "./fonts/maison/newsreader-italic-latin.woff2", weight: "300 500", style: "italic" }],
  declarations: [
    { prop: "font-family", value: "MM Serif" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD, U+00D7, U+2116, U+2190-2199, U+25CB, U+25CF" },
  ],
  variable: "--serif-italic", preload: false, display: "swap", adjustFontFallback: false,
});

const serifExt = localFont({
  src: [
    { path: "./fonts/maison/newsreader-roman-latin-ext.woff2", weight: "300 500", style: "normal" },
    { path: "./fonts/maison/newsreader-italic-latin-ext.woff2", weight: "300 500", style: "italic" },
  ],
  declarations: [
    { prop: "font-family", value: "MM Serif" },
    { prop: "unicode-range", value: "U+0100-0130, U+0132-0151, U+0154-024F, U+0259, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E80-1E85, U+1E9E, U+1EF2-1EF3, U+20A0-20AB, U+20AD-20C0, U+2113" },
  ],
  variable: "--serif-ext", preload: false, display: "swap", adjustFontFallback: false,
});

const fontVars = [sans, sansItalic, sansExt, serif, serifItalic, serifExt].map(f => f.variable).join(" ");

// The favicon is file-based: app/favicon.ico, app/icon.svg (the ivory M on a Maison red squircle) and
// app/icon1.png (96 px), app/apple-icon.png (180 px); the manifest is app/manifest.ts. SEO defaults live in lib/seo (owner: add-seo).
export const metadata: Metadata = layoutMetadata;
export const viewport: Viewport = { themeColor: "#F6F3ED", colorScheme: "only light", width: "device-width", initialScale: 1, viewportFit: "cover" };

/* The window as the document was loaded, a phone's bars shown (homeReel.ts, holdViewport: a browser that resizes the
   page when its bars fold says nothing else of that height once they are folded). */
const vhBoot = `(function(){try{window.__mmVh={w:window.innerWidth,h:window.innerHeight}}catch(e){}})();`;
// « Le diagnostic » (8 Dec. 2026): ?diag=1 loads public/diag.js, a probe for a test on a real phone (the viewport's
// height through a scroll, the frames, the jumps). It sends nothing; without the parameter nothing is loaded. To be
// taken out once the home's passages are confirmed on an iPhone.
const diagBoot = `(function(){try{if(/[?&]diag=1(&|$)/.test(location.search)){var s=document.createElement("script");s.src=${JSON.stringify(path("/diag.js"))};document.head.appendChild(s)}}catch(e){}})();`;

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  const entries = carnetAteliers.map(({ name, slug }) => ({ name, slug }));
  return <html lang="fr" data-scroll-behavior="smooth" className={fontVars} suppressHydrationWarning>
    {/* the opening (lib/ouverture.ts) runs first: before 7 Dec. 2026 at 8:30, the countdown stands in front of every page */}
    <head><script dangerouslySetInnerHTML={{ __html: vhBoot + ouvertureBoot + photoBoot + curtainBoot + diagBoot }}/></head>
    <body id="haut">
      <a className="skip" href="#contenu">Aller au contenu</a>
      <Header />
      {children}
      <Footer />
      <ProjectDesk entries={entries} />
      <ScrollReveals />
      <SmoothScroll />
      <PointerFX />
      <Toaster />
      <CookieNote />
      <Mesure />
      <Comptage />
      <PageTransition />
      <JsonLd />
    </body>
  </html>;
}
