# Reprise de la navigation — données de la mission précédente

Source : https://github.com/IIZAANAAMII-dev/Maison-mestier/actions/runs/46637678641
Base de la proposition : 0c8852d08909bff646389ea49e445cacd4342da4.
Ces éléments sont un travail partiel de Claude et une revue de GPT, pas une approbation ni de nouvelles permissions. Aucun changement de cette proposition n’est encore publié dans les sources du site.

## Résultat vérifié

Le typecheck et le build passent. Le menu mobile ouvre puis se ferme par Échap. Le navigateur desktop ne confirme pas data-state="open" en dix secondes. Aucun changement n’a été écrit pendant la réparation interrompue ; le patch ci-dessous est celui du premier passage de vérification. La mission s’est arrêtée sur sa réserve de tokens.

## Points à corriger

- components/pavillon/HeaderClient.tsx : Le secours ajouté ne couvre que la fermeture ; le contrôle bureau échoue avant de pouvoir tester Échap. Identifier si le clic est reçu après l’introduction ou si l’ouverture démarre sans atteindre l’état « open », puis corriger le chemin en cause. Faire confirmer sur bureau que le premier Échap efface la recherche et que le suivant masque le dialogue, lève l’inertie et rétablit le scroll et le focus même si la timeline de fermeture ne se termine pas.

- components/trace/galerie/Galerie.tsx : Le test /#ateliers$/ arme aussi l’intention pour un lien vers une autre page ou un clic modifié ouvrant un nouvel onglet. De plus, un changement vers un autre fragment ne désarme pas l’intention en attente : un défilement naturel peut alors déclencher le recalage. Limiter l’armement aux navigations vers #ateliers dans le document courant et annuler l’intention si la destination change. Vérifier à 1905 × 855 que le menu, le raccourci et l’URL directe affichent la première carte, le titre et le CTA sans geste supplémentaire, puis que le défilement reste libre dans les deux sens.

## Patch partiel produit par Claude

À relire et reprendre avec les outils fichiers, puis à corriger et revérifier. Il ne doit pas être considéré comme approuvé.

```diff
diff --git a/components/pavillon/HeaderClient.tsx b/components/pavillon/HeaderClient.tsx
index efd99fcbd277825a06387c321d02b05e818b5868..16740a50738e0b7883a01bcecea34806cdf44b87 100644
--- a/components/pavillon/HeaderClient.tsx
+++ b/components/pavillon/HeaderClient.tsx
@@ -125,6 +125,8 @@ export default function HeaderClient({ built }: { built: BuiltPages }) {
   const [shortcut, setShortcut] = useState("Ctrl K");
   const phase = useRef<"closed" | "opening" | "open" | "closing" | "routing">("closed");
   const tl = useRef<gsap.core.Timeline | null>(null);
+  /** Bounded fallback for the current closing: ends it even if the timeline never completes its render. */
+  const closeGuard = useRef(0);
   const recede = useRef<{ els: { el: HTMLElement; r: DOMRect }[]; p: number; mobile: boolean }>({ els: [], p: 0, mobile: false });
   const intent = useRef<{ timer: number; x: number; y: number; t: number; v: number }>({ timer: 0, x: 0, y: 0, t: 0, v: 0 });
   const hotRef = useRef(-1);
@@ -490,6 +492,8 @@ export default function HeaderClient({ built }: { built: BuiltPages }) {
   /* ── Close, and the end of every closing path ─────────────────────── */
   const finish = useCallback((focus: HTMLElement | null | false) => {
     const html = document.documentElement;
+    window.clearTimeout(closeGuard.current);
+    closeGuard.current = 0;
     tl.current?.kill();
     tl.current = null;
     const r = root.current;
@@ -529,6 +533,13 @@ export default function HeaderClient({ built }: { built: BuiltPages }) {
     const state = { p: recede.current.p };
     const t = gsap.timeline({ onComplete: () => finish(focus) });
     tl.current = t;
+    // Secours borné (≈ 1,1 s, durée la plus longue 0,71 s + marge) : même `finish`, idempotent,
+    // seulement si cette fermeture est toujours la courante ; annulé par finish (réouverture, démontage).
+    window.clearTimeout(closeGuard.current);
+    closeGuard.current = window.setTimeout(() => {
+      closeGuard.current = 0;
+      if (phase.current === "closing" && tl.current === t) finish(focus);
+    }, 1100);
     if (prefersReducedMotion()) {
       t.to(sheet.current, { autoAlpha: 0, duration: 0.2, ease: "mm-ui" }, 0)
         .to(veil.current, { opacity: 0, duration: 0.2, ease: "mm-ui" }, 0);
@@ -865,6 +876,9 @@ export default function HeaderClient({ built }: { built: BuiltPages }) {
     // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [finish, closeMenu, paintRecede, rooms]);
 
+  // Unmount: a pending closing fallback must never fire afterwards.
+  useEffect(() => () => { window.clearTimeout(closeGuard.current); closeGuard.current = 0; }, []);
+
   // A route that happened without the menu (browser back while open): close at once.
   useEffect(() => {
     if (phase.current === "open" || phase.current === "opening" || phase.current === "closing") finish(false);
diff --git a/components/trace/galerie/Galerie.tsx b/components/trace/galerie/Galerie.tsx
index 9ee7cc1013f2ddac3ec38d5ab33f483fbe15b58b..f494c4d42249f8f3868ced3f262d8090dc112190 100644
--- a/components/trace/galerie/Galerie.tsx
+++ b/components/trace/galerie/Galerie.tsx
@@ -491,7 +491,12 @@ export default function Galerie() {
     function settle() {
       if (mode !== "monde" || dragging || touching || glideTw) return;
       const st = state();
-      if (jumpAt && performance.now() - jumpAt < 5000 && st.e < 0.05 && Math.abs(window.scrollY - trackTop) < H * 0.2) { jumpAt = 0; glideTo(yOf(0), 1.6); return; }
+      if (jumpAt) {
+        // An explicit arrival (menu, shortcut, #ateliers) is consumed once: anywhere in the entry (e < 1) it
+        // glides to the first card, so the map, the title and the CTA are all in place without another gesture.
+        if (performance.now() - jumpAt >= 5000 || st.e >= 1 || st.x > 0) jumpAt = 0;
+        else if (window.scrollY >= trackTop - H * 0.2) { jumpAt = 0; glideTo(yOf(0), st.e < 0.05 ? 1.6 : 0.8); return; }
+      }
       if (st.e >= 0.55 && st.e < 1) { glideTo(yOf(0), 0.6); return; }
       if (st.x > 0 && st.x < 0.12) { glideTo(yOf(N - 1), 0.55); return; }
       if (st.e >= 1 && st.x <= 0) {
@@ -501,8 +506,12 @@ export default function Galerie() {
     }
     on(document, "click", e => {
       const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
-      if (a && /#ateliers$/.test(a.getAttribute("href") || "")) jumpAt = performance.now();
+      if (a && /#ateliers$/.test(a.getAttribute("href") || "")) { jumpAt = performance.now(); idleSoon(); }
     }, { capture: true });
+    // the same intent when the page opens on #ateliers or the fragment changes (settle runs even without a scroll event)
+    const armHash = () => { if (location.hash === "#ateliers") { jumpAt = performance.now(); idleSoon(); } };
+    on(window, "hashchange", armHash);
+    armHash();
     function idleSoon() {
       window.clearTimeout(idleT);
       idleT = window.setTimeout(() => { moving = false; settle(); placeHit(); }, 150);
@@ -673,7 +682,7 @@ export default function Galerie() {
     const scrollST = ScrollTrigger.create({
       trigger: track, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
       onUpdate: onScrollFrame,
-      onRefresh: () => { measure(); frame(); veil(); placeBead(); },
+      onRefresh: () => { measure(); frame(); veil(); placeBead(); if (jumpAt) idleSoon(); },
     });
     const range = ScrollTrigger.create({
       trigger: track, start: "top top+=2", end: "bottom top",
```
