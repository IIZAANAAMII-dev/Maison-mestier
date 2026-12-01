# `components/trace/monde/`: « Le monde », the home's one WebGL world

Direction §9.13, §9.15, §9.16, lead ruling §9.13.7. Owner: seuil (WebGL lead). The gallery of the ateliers adds a stage here.

One renderer, one canvas, one camera rig, one fog, one point shader for the whole home. The canvas moves between stages with `appendChild` (the context survives the move). It renders on demand only, and only while the stage holding the canvas is on screen.

| File | Weight | What |
|---|---|---|
| `gate.ts` | light (no three) | capability gates, `?monde=0/1`, `html[data-monde]`, the `mm:monde` event |
| `score.ts` | light (no three) | « Le relevé »'s score: beats in p, copy windows, fold, header ground |
| `monde.ts` | lazy chunk (three) | `getMonde()`, the renderer, stages, layers, the clock, the slow-frame degrade, the fallback, the shared point GLSL |
| `releve.ts` | lazy chunk | « Le relevé », the survey (stage `releve`, mounted by `SequenceMotion.tsx`) |

Import `gate.ts` and `score.ts` statically. Always reach `monde.ts` and the stages through one dynamic `import()`, so three never lands in the first-load bundle (§9.13.4).

## Lifecycle

```ts
import { mondeCapable, onMondeState } from "./monde/gate";       // static, cheap
if (mondeCapable().ok) {
  const { getMonde } = await import("./monde/monde");             // lazy: three + the world
  const monde = await getMonde();     // waits for mm:intro-done and an idle moment; null means plates
  if (monde) {
    const stage = monde.mountStage(boxEl, "galerie");            // boxEl: position relative/absolute; the canvas fills it
    const off = monde.addLayer("galerie", { object: group, update, resize, quality, dispose }, "galerie");
    monde.onFallback(() => showPlates());                        // final for the visit
    stage.activate();                                            // on your section's enter
    // … per scroll frame: write your uniforms, then monde.invalidate() (or monde.renderNow() inside your own rAF)
    stage.deactivate();                                          // on leave: the canvas goes back to the previous stage
  }
}
```

`html[data-monde]` is `off` (plates from the start), `loading`, `on` or `fallback`. Style your plates on it, for example `html:is([data-monde="off"],[data-monde="fallback"]) .your-plates { … }`.

**Leaving the home (QA, 30 Nov).** Every stage releases itself on unmount (`stage.release()`), and every hook into the world returns its own remove function (`onFallback`, `onQuality`, `onFrame`, `addLayer`): call them on teardown, or the world keeps your component alive. When the last stage is released (a client-side route away from the home), the world retires 1.5 s later: layers and textures disposed, the ticker removed, the WebGL context given back (`forceContextLoss`), `html[data-monde]` cleared. The next `getMonde()` creates a new world. A stage that remounts at once (a media-query change) keeps the same world. A fallback stays final for the visit.

**At rest.** Nothing renders at rest or off screen, with one exception the client asked for (§9.17 « never a dead frame »): the survey's shimmer, from the dissolve to the pass, which is drawn one tick in two once the scroll has rested for .4 s. A second exception, in the gallery only (spec « La galerie, un monde » §5.5): the dust in the window's beam drifts at rest, one frame in two (30 fps), from .8 s to 25 s after the last input; never off screen, with the tab hidden, at quality level 1 or with `saveData`. The cards' pixels at rest stay a still (the liquid's flow signal is exactly 0).

## API (`monde.ts`)

| Member | Meaning |
|---|---|
| `getMonde(): Promise<Monde \| null>` | The singleton. Created after `whenIntroDone()` and `requestIdleCallback`. Returns `null` when a gate failed or the context was refused. |
| `monde.renderer`, `monde.canvas`, `monde.scene` | The one renderer (alpha, premultiplied, `LinearSRGBColorSpace` output: no colour conversion, so plate pixels and world colours are the same sRGB numbers). |
| `monde.camera` | The one `PerspectiveCamera` rig. Place it with `monde.place(shot, rect?)`. |
| `monde.place(shot, rect?)` | A level camera with lens shift (stand-v4 `placeCamera` maths): `{ eye, target, fov, sx, sy, lv }`. `lv` 1 keeps verticals vertical; less looks down at the target. `rect` (stage px) maps the projection into a plate's frame on screen, so the world registers with the plates. |
| `monde.shot` | The last shot placed. The next stage starts from it: one continuous camera through the home (§9.16: « the relevé's camera flows into the ring »). |
| `monde.mountStage(el, name)` | Registers a stage box and returns `{ activate, deactivate, release, current }`. The canvas lives in the most recently activated stage that is still active. Off screen (IntersectionObserver, 10 % margin), nothing renders. |
| `monde.addLayer(name, layer, stage)` | `layer.object` goes under the stage's group (visible only while that stage holds the canvas). `update(frame)` runs before each render of that stage (return `true` to ask for another frame). `resize(W, H, dpr)`, `quality(q)` and `dispose()` are optional. It returns the remove function, which also calls `dispose`. |
| `monde.onFrame(fn)` | `fn` runs every tick while the active stage is on screen (return `true` to ask for a frame), for example an inertia or a shimmer. |
| `monde.invalidate()` / `monde.renderNow()` | Ask for one frame, or render now (synchronous, in the same frame as your DOM writes: use it when the world must register with DOM plates). |
| `monde.uniforms` | Shared uniform objects: `uMondeDpr`, `uMondeTime`, `uFogColor`, `uFogNear`, `uFogFar`, `uFogOn`. Spread them into your `ShaderMaterial` uniforms. |
| `MONDE_GLSL.pars` / `.vertex` / `.fragment` | The shared point shader: `mondeSize(px, dist, ref, lo, hi)` (CSS px at `ref`, shrinking with depth, device px out), `mondeDim(dist, ref)`, `mondeFog(dist)`, `mondeSprite(gl_PointCoord)` (round, soft rim) and `mondeOut(col, a, fog)` (premultiplied, to the fog colour or to transparency). Blending: `CustomBlending`, `One`, `OneMinusSrcAlpha`. |
| `monde.setFog({ color, near, far, on })` | Sets the fog (sRGB hex, world units). `on: 1` blends to the colour (the porcelain space of the gallery). `on: 0` fades to transparency (the night of the survey, where the DOM ground shows through). It also sets `scene.fog` for standard materials. Each stage sets its own fog when it draws. |
| `monde.color(hex)` | An sRGB colour as raw numbers (use it for `LineMaterial.color`, `MeshBasicMaterial.color` and so on). Never use `new Color(hex)`: colour management would convert it. |
| `monde.texture(url, maxW?)` / `releaseTexture(url)` | A ref-counted texture downscaled once to ≤ `maxW` (1 280 desktop, 960 phones), `NoColorSpace`, mipmapped. In development it warns above 4 resident (§9.13.4). `textureFromImage(img, maxW)` turns an already decoded `<img>` into one. |
| `monde.quality` / `onQuality(fn)` | `{ level, dpr, points }`. After 30 slow frames (> 20 ms, frames rendered back to back, after a warm-up) it becomes level 1: DPR 1 and `points: .6`. Show `points` × your count with `geometry.setDrawRange` (keep your clouds shuffled so any prefix is uniform). |
| `monde.onFallback(fn)` / `monde.isFallback` / `monde.fallback(why)` | The fallback is final for the visit. It fires on a lost context, on an error in a render, or after 30 more slow frames at level 1 (never under `?monde=1`). The world disposes itself; your stage shows its plates. |
| `monde.size`, `monde.stage` | `{ W, H, dpr }` of the current stage box, and the name of the stage holding the canvas. |

## Gates (`gate.ts`)

`mondeCapable()` checks, in order: `?monde=0` (plates), reduced motion (always plates: the designed stills), `WebGL2RenderingContext`, `navigator.deviceMemory > 2`, and no `saveData`. `?monde=1` skips the memory and `saveData` gates and the slow-frame fallback, never the reduced-motion one. The context itself is tested when `getMonde()` creates the renderer: a refusal resolves `null` with `data-monde="fallback"`.

## Budgets (§9.13.4) and how this code keeps them

- **JS.** three plus the world are one lazy chunk, imported after the intro. Nothing in the first load imports `monde.ts`.
- **Points.** At most 100 k desktop and 45 k phones drawn at once. The relevé: stand 62 k / 24 k, hall about 25 k / 14 k, condense 14 k / 6 k, never all at once (see `releve.ts`). Leave room for yours: the relevé has drawn nothing by p .80, before the gallery's stage takes the canvas.
- **Draw calls.** At most 8 for the scan and 12 for the gallery.
- **Pixels.** DPR ≤ 2, and the canvas is capped at 3.7 Mpx desktop and 2.6 Mpx phones (`sqrt(budget / (W × H))`). Level 1 sets DPR 1.
- **Frames.** 0 at rest and 0 off screen (render on demand, IntersectionObserver, `document.hidden`).

## « Le relevé » (`releve.ts`), for reference

`mountReleve(monde, { orientation, base: "/releve/", plate, phone, signal })` returns `{ ready, draw(input), still(kind, w, h), state(), dispose() }`. `draw` takes the film's frame (`p`, the plate frame `rect` on the stage, the pointer drift, the copy's right edge, the header's bottom, and the fold's ellipse). It places the camera, writes the uniforms, renders at once, and returns the two measured cotes on screen; the film writes them into its two `Annotation` cotes. Its data is baked by `art/releve/bake.mjs` from `stand-v4.ts` into `public/releve/`. Re-run it after any change to the stand: registration with the plates holds by construction.

Since the client's review of §9.17 (the cinematographer pass):

- **No scanning bar.** The scanner's mesh is gone. The pass of « Écouter » is a wave in the points themselves (a front about 3 m deep): they brighten (× 1.6), swell (× 1.3) and warm toward ivory and, for a few, Maison red, then settle; a soft glow trails behind (≤ 12 %). The point fragment shader adds a faint interlace (2 px in 4, ≤ 4 %) and a hint of chromatic offset at each sprite's rim, driven by `uHolo`.
- **« Faire vivre » develops from its points.** `releve.setBuildPlate(img)` gives the built photograph (the « bati » sujet plate); while the plate's edge rises (`buildAt`), the stand's points reappear just ahead of it in that photograph's colours (`uBuildE`, the DOM mask's own edge in plate fraction; `uBuildA`), the wave living in them. The plate fallback keeps its soft rising edge.
- **No dive, no round trip (client review, §9.21 A).** The camera keys are the hero's camera from p 0 to 1: the
  « pass through the portique » and its bokeh are gone, no sprite is larger than 6 css px, and the survey, the
  drawing and the plates register at every p. The film's one move is the frame's (`SequenceMotion.tsx` `frameMap`):
  three placements whose scales only step down, under a slow 3 % pull-back. « Écouter » → « Donner forme » happens
  in place (`cond`, `standOut`, `draw` in `score.ts`). The gallery still reads `monde.shot` to start its ring.
- **The hologram glows (finishing pass).** The survey's points are lit rather than shaded (a warm-white core), the
  portique's lacquer keeps the Maison's red until the points condense, and the bloom is made by construction: one
  point in five (one in ten on phones) is drawn once more as a wide, faint, additive halo (`#define HALO`, one more
  draw call, rgb only; off at quality level 1, where the remaining points are each a little larger: `uDense`). At rest
  the wave still lives in the points: a slow ring of light leaves the stand and crosses them, and a few sparkle
  (`uRip`). No post-process, no full-screen pass.
- **The letterbox.** `SequenceMotion.tsx` hands the header's ground to `components/trace/passages/cinema.ts` (`headerGround`), which reads the night while the bars are in.

## Handing the canvas to the gallery

1. Mount your stage on your section's own box (`position: relative`). Activate it when your section enters (for example from your ScrollTrigger's `onEnter` / `onEnterBack`), and deactivate it on leave.
2. The film's stage `releve` stays active while the stand film is on screen, but it draws nothing after p .80. Your later `activate()` wins, so the canvas moves to you as soon as you activate. When you deactivate, it goes back to `releve` (scrolling back up).
3. For one continuous camera, read `monde.shot` on your first frame and ease from it into your ring's shot.
4. Set your fog (porcelain, `on: 1`) in your `update`. The relevé sets its own (night, `on: 0`) in its own `update`.

## « La galerie, un monde » (`galerie.ts`, `galerie-shaders.ts`, `galerie-visqueux.ts`)

The gallery's stage (spec `/v4/galerie-monde/spec.md`). Draw calls: the floor (one full-screen analytic pass), the reflection (the cards mirrored, one instanced call), the 16 cards (one instanced call), their points (one cloud), the dust; plus the door slab (one full-screen pass) while the entry shows its reveal (e .004 → .40). Textures: the photo atlas as one `DataTexture` (RGB = photographs, A = their depth maps from `public/galerie/profondeur/`, flat until they land), the drawings atlas, ≤ 2 heroes. The flow signal L (`galerie-visqueux.ts`) is the only source of the liquid turn; every liquid term is a product of L and of the card's bend, so a flat card, the door and a resting ring are exact. Development probes: `window.__gxRing` (`rho`, `to`, `L`) and `window.__gxDebug.L` (forces L for the dose sheets).
