// Le laboratoire's live renderer (direction §2.9.6, §4.15): the v4 stand (stand-v4.ts) in the `jour`
// studio, the same pieces, materials, rig and camera maths as the plates of the home.
//
//  - Loaded by dynamic import after first paint; renders only while visible and while something moves.
//  - Drag to orbit (user-initiated, damped .08, with inertia), polar 66–88°, no auto-spin unless asked
//    (one turn per 40 s). The camera stays level with lens shift: verticals stay vertical, as in the plates.
//  - When idle for 150 ms it accumulates 24 jittered frames (soft area shadows, sky occlusion,
//    anti-aliasing): a still in the laboratoire reaches plate quality.
//  - Fine pointers drift the lens by a few pixels (never an orbit, never a tilt).
//
// The home never mounts it: the stand film there is made of pre-rendered plates (public/seuil/v4).
import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { M_PATH } from "../../graphics/paths";
import { buildStand, createStudio, placeCamera, CAMERAS, LIGHTS, LIGHT_RIGS, TONE_GLSL, type Rig, type Shot, type Vec3 } from "./stand-v4";

/** The plates' grade (stand-v4 TONE_GLSL) as three's CustomToneMapping: the moving frames and the accumulated still
 *  are graded exactly as the home's plates. Only renderers that ask for CustomToneMapping use it. */
function houseGrade() {
  const chunk = T.ShaderChunk as unknown as Record<string, string>;
  const stub = "vec3 CustomToneMapping( vec3 color ) { return color; }";
  if (chunk.tonemapping_pars_fragment.includes("maisonTone")) return;
  chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(stub,
    TONE_GLSL + "\nvec3 CustomToneMapping( vec3 color ) { return maisonTone( color, toneMappingExposure ); }");
}

export type LaboView = "ensemble" | "matieres" | "accueil";

/** The three presets of the segmented control « Ensemble · Matières · Accueil », with what each one shows. */
export const LABO_VIEWS: { id: LaboView; label: string; caption: string }[] = [
  { id: "ensemble", label: "Ensemble", caption: "Portique laqué, comptoir d’accueil et mur d’image" },
  { id: "matieres", label: "Matières", caption: "Portique laqué" },
  { id: "accueil", label: "Accueil", caption: "Comptoir d’accueil" },
];

/** Orbit state of a preset (azimuth from +z towards +x, polar from +y, radians). */
type Orbit = { target: Vec3; azimuth: number; polar: number; distance: number; fov: number };
const POLAR: [number, number] = [1.15, 1.536];

/** The level, lens-shifted camera of an orbit state (the target stays centred on screen). */
export function orbitShot(o: Orbit, portrait = false): Shot {
  const sp = Math.sin(o.polar), d = o.distance * (portrait ? 1.55 : 1);
  return {
    eye: [o.target[0] + d * sp * Math.sin(o.azimuth), o.target[1] + d * Math.cos(o.polar), o.target[2] + d * sp * Math.cos(o.azimuth)],
    target: o.target, fov: o.fov * (portrait ? 1.35 : 1), sx: 0, sy: 0, aperture: 0.012,
  };
}

/** Camera of a preset still (public/laboratoire/labo-*.webp are rendered from these). */
export function presetShot(view: LaboView, portrait = false): Shot {
  return orbitShot(CAMERAS.labo[view] as Orbit, portrait);
}

/** What the device can afford: "full" live 3D, "lite" live 3D without idle refinement, "none" stills. */
export function laboratoireTier(): "full" | "lite" | "none" {
  if (typeof window === "undefined") return "none";
  try {
    const c = document.createElement("canvas");
    if (!c.getContext("webgl2")) return "none";
  } catch { return "none"; }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = matchMedia("(pointer: coarse)").matches;
  if ((nav.deviceMemory ?? 4) <= 2 || (nav.hardwareConcurrency ?? 4) <= 2) return coarse ? "none" : "lite";
  return coarse ? "lite" : "full";
}

export type Laboratoire = {
  canvas: HTMLCanvasElement;
  /** Glide to a preset (or jump with animate = false). */
  setView: (view: LaboView, animate?: boolean) => void;
  /** Keyboard or button nudge, in radians. */
  nudge: (dAzimuth: number, dPolar?: number) => void;
  /** Slow turn, one revolution per 40 s. Off by default. */
  setAutoTurn: (on: boolean) => void;
  /** Render loop on/off (off when out of view or the tab is hidden; handled internally too). */
  setActive: (on: boolean) => void;
  /** « La lumière à la main » (§9.2.4): 0 = rouge (soir), ⅓ = aube, ⅔ = matin, 1 = jour; values between blend the
   *  two neighbouring rigs (lights, exposure, the void behind the sweep). */
  setLight: (t: number) => void;
  /** Resolves after the first frame has been drawn. */
  firstFrame: Promise<void>;
  dispose: () => void;
};

export type LaboratoireOptions = {
  signal: AbortSignal;
  /** Portrait framing (phones). */
  portrait?: boolean;
  /** Cheaper path: lower pixel ratio, smaller shadow maps, no idle refinement. */
  light?: boolean;
  /** Initial preset. */
  view?: LaboView;
  /** WebGL context lost: the caller shows the stills. */
  onLost?: () => void;
  /** The user dragged (e.g. to stop the auto-turn or hide a hint). */
  onInteract?: () => void;
  /** Called at the start of every render with the scene and the camera of that frame (lens shift included):
   * the page projects its part names with it. */
  onFrame?: (scene: T.Scene, camera: T.Camera) => void;
};

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

type Core = {
  canvas: HTMLCanvasElement;
  renderer: T.WebGLRenderer;
  /** Draws one frame; returns true while the idle refinement still has samples to add. */
  render: (shot: Shot, moving: boolean) => boolean;
  dirty: () => void;
  relight: (t: number) => void;
  size: () => { w: number; h: number };
  dispose: () => void;
};

/** Renderer, stand, studio, accumulation. One per mount. */
async function core(host: HTMLElement, o: {
  signal: AbortSignal; light: boolean; rig: "jour" | "rouge"; onLost?: () => void;
  onFrame?: (scene: T.Scene, camera: T.Camera) => void;
}): Promise<Core> {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "display:block;width:100%;height:100%;";
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  const phone = matchMedia("(pointer: coarse)").matches;
  const cap = o.light ? 1.25 : phone ? 2 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  houseGrade();
  renderer.toneMapping = T.CustomToneMapping;
  const rig = LIGHT_RIGS[o.rig];
  renderer.toneMappingExposure = rig.exposure;
  // the red bounce of the portique (stand-v4 StandOptions.bleed) is left to the plates and the stills on phones and on
  // the cheaper path: 96 uniform vectors less in four materials
  const stand = buildStand(T, null, { mPath: M_PATH, bleed: !(o.light || matchMedia("(pointer: coarse)").matches) });
  const studio = createStudio(T, renderer, stand.materials, { shadowSize: o.light ? 1024 : 2048 });
  studio.apply(o.rig);
  studio.scene.add(stand.group);
  // where an orbit looks past the studio sweep, the void takes the studio's own far ivory (never black)
  if (o.rig === "jour") studio.scene.background = new T.Color("#F5EFE5");
  if (o.onFrame) studio.scene.onBeforeRender = (_r, scene, cam) => o.onFrame!(scene as T.Scene, cam);
  for (const l of [studio.key, studio.dome]) l.shadow.radius = 4;
  const camera = new T.PerspectiveCamera(18, 1, 0.1, 200);
  host.appendChild(canvas);

  // accumulation (idle refinement)
  const add = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { tSrc: { value: null }, tAcc: { value: null }, uWeight: { value: 1 } }, vertexShader: VS,
    fragmentShader: "uniform sampler2D tSrc, tAcc; uniform float uWeight; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tAcc, vUv), texture2D(tSrc, vUv), uWeight); }",
    blending: T.NoBlending, depthTest: false, depthWrite: false,
  }));
  const out = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { tSrc: { value: null }, toneMappingExposure: { value: rig.exposure } }, vertexShader: VS,
    fragmentShader: `#include <tonemapping_pars_fragment>
      uniform sampler2D tSrc; varying vec2 vUv;
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c = maisonTone(texture2D(tSrc, vUv).rgb, toneMappingExposure);
        c = sRGBTransferOETF(vec4(clamp(c, 0., 1.), 1.)).rgb + (rnd(gl_FragCoord.xy) - .5) / 255.;
        gl_FragColor = vec4(c, 1.); }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  }));
  const out_ = out;
  let rtS: T.WebGLRenderTarget | null = null, rtA: T.WebGLRenderTarget | null = null, rtB: T.WebGLRenderTarget | null = null;
  let acc = 0;
  const N = o.light ? 0 : 24;
  const size = () => ({ w: canvas.width, h: canvas.height });
  const targets = () => {
    const { w, h } = size();
    if (rtS && rtS.width === w && rtS.height === h) return;
    rtS?.dispose(); rtA?.dispose(); rtB?.dispose();
    rtS = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 0 });
    rtA = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false });
    rtB = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false });
  };
  let lastShot = "", lightsMoved = true;
  const render = (shot: Shot, moving: boolean) => {
    const { w, h } = size();
    const key = JSON.stringify(shot) + w + "x" + h;
    if (moving || key !== lastShot) { acc = 0; lastShot = key; }
    if (moving || N === 0 || acc === 0) {
      // one clean frame: fixed lights, multisampled, tone mapped by the renderer
      // lights at rest: the shadow maps are only redrawn after the refinement moved them
      if (lightsMoved) { studio.jitter(0, 1); renderer.shadowMap.needsUpdate = true; lightsMoved = false; }
      placeCamera(camera, { ...shot, aperture: 0 }, w, h);
      renderer.setRenderTarget(null);
      renderer.render(studio.scene, camera);
      acc = moving ? 0 : 1;
      return !moving && N > 0;
    }
    if (acc > N) return false;
    targets();
    const a = add.material as T.ShaderMaterial;
    if (acc === 1) {
      // seed the average with the clean frame (lights at rest), so the refinement fades in, never pops
      placeCamera(camera, { ...shot, aperture: 0 }, w, h);
      renderer.setRenderTarget(rtS);
      renderer.clear();
      renderer.render(studio.scene, camera);
      a.uniforms.tSrc.value = rtS!.texture; a.uniforms.tAcc.value = rtB!.texture; a.uniforms.uWeight.value = 1;
      renderer.setRenderTarget(rtA);
      add.render(renderer);
    }
    // refinement: sample `acc` of N, jittered lights, lens and pixel
    studio.jitter(acc, N + 1);
    renderer.shadowMap.needsUpdate = true;
    lightsMoved = true;
    placeCamera(camera, shot, w, h, acc, N + 1);
    renderer.setRenderTarget(rtS);
    renderer.clear();
    renderer.render(studio.scene, camera);
    a.uniforms.tSrc.value = rtS!.texture;
    a.uniforms.tAcc.value = rtA!.texture;
    a.uniforms.uWeight.value = 1 / (acc + 1);
    renderer.setRenderTarget(rtB);
    add.render(renderer);
    [rtA, rtB] = [rtB, rtA];
    (out.material as T.ShaderMaterial).uniforms.tSrc.value = rtA!.texture;
    renderer.setRenderTarget(null);
    out.render(renderer);
    acc++;
    return acc <= N;
  };
  /* « Soir · Jour »: blend the two neighbouring keys. Numbers and colours mix; the IBL environment (a PMREM bake)
     follows the nearest key only, so a drag never rebuilds it more than three times. */
  const KEYS = ["rouge", "aube", "matin", "jour"] as const;
  const VOID = ["#2A0D08", "#321510", "#D9CEC2", "#F5EFE5"];
  const ca = new T.Color(), cb = new T.Color(), voidColor = new T.Color("#F5EFE5");
  const relight = (t: number) => {
    const x = Math.min(1, Math.max(0, t)) * 3, i = Math.min(2, Math.floor(x)), f = x - i;
    const a = LIGHT_RIGS[KEYS[i]] as Record<string, unknown>, b = LIGHT_RIGS[KEYS[i + 1]] as Record<string, unknown>;
    const out: Record<string, unknown> = { ...(f < 0.5 ? a : b) };
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const va = a[k], vb = b[k];
      if (typeof va === "number" || typeof vb === "number") {
        const d = k === "lacquer" ? 1 : 0;
        out[k] = (typeof va === "number" ? va : d) + ((typeof vb === "number" ? vb : d) - (typeof va === "number" ? va : d)) * f;
      }
    }
    const lerpHex = (ka: string, kb: string) => "#" + ca.set(ka).lerp(cb.set(kb), f).getHexString();
    out.domeColor = lerpHex((a.domeColor as string) ?? LIGHTS.dome.color, (b.domeColor as string) ?? LIGHTS.dome.color);
    out.windowColor = lerpHex((a.windowColor as string) ?? LIGHTS.window.color, (b.windowColor as string) ?? LIGHTS.window.color);
    // one live pass (the plates light the stand and the sweep in two): the key, framed on the stand, keeps at least
    // .8 of its stand weight, so the evening stand reads lit in its red room instead of a silhouette
    out.keyFloor = Math.max(out.keyFloor as number, (out.key as number) * 0.8);
    const rig = studio.apply(out as unknown as Rig);
    renderer.toneMappingExposure = rig.exposure;
    (out_.material as T.ShaderMaterial).uniforms.toneMappingExposure.value = rig.exposure;
    voidColor.set(VOID[i]).lerp(ca.set(VOID[i + 1]), f);
    studio.scene.background = voidColor;
    lightsMoved = true;
    acc = 0; lastShot = "";
  };
  const onLost = (e: Event) => { e.preventDefault(); o.onLost?.(); };
  canvas.addEventListener("webglcontextlost", onLost);
  /* First light without a freeze (6 Dec. 2026, night): the first frame, then the first refinement, each held the page
     5–6 s on a desktop GPU (ANGLE D3D11) while every material of the stand linked, and twice, because three builds a
     second program per material for a render target (no tone mapping there). Both sets now link off the main thread
     first (KHR_parallel_shader_compile); ModelViewer keeps the still until the first frame, so nothing waits on screen. */
  try {
    await renderer.compileAsync(studio.scene, camera);
    if (N > 0 && !o.signal.aborted) {
      const warm = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
      renderer.setRenderTarget(warm);
      const linked = renderer.compileAsync(studio.scene, camera); // (the programs are chosen now, for this target)
      renderer.setRenderTarget(null);
      await linked;
      warm.dispose();
    }
  } catch { /* a program that fails to link reports at the first frame, as before */ }
  const dispose = () => {
    canvas.removeEventListener("webglcontextlost", onLost);
    rtS?.dispose(); rtA?.dispose(); rtB?.dispose();
    add.dispose(); out.dispose();
    (add.material as T.Material).dispose(); (out.material as T.Material).dispose();
    stand.dispose(); studio.dispose();
    renderer.dispose();
    canvas.remove();
  };
  return { canvas, renderer, render, dirty: () => { acc = 0; lastShot = ""; }, relight, size, dispose };
}

/** Mounts the live stand in `host` (which it fills). */
export async function mountLaboratoire(host: HTMLElement, options: LaboratoireOptions): Promise<Laboratoire> {
  const { signal } = options;
  signal.throwIfAborted();
  const c = await core(host, { signal, light: !!options.light, rig: "jour", onLost: options.onLost, onFrame: options.onFrame });
  if (signal.aborted) { c.dispose(); signal.throwIfAborted(); } // left while it compiled: its canvas goes too
  const { canvas, renderer } = c;
  canvas.style.touchAction = "pan-y";
  canvas.style.cursor = "grab";
  const portrait = !!options.portrait;
  const L = CAMERAS.labo;
  const start = L[options.view ?? "ensemble"] as Orbit;
  // current (rendered) and goal orbit states
  const cur: Orbit = { ...start, target: [...start.target] as Vec3 };
  const goal: Orbit = { ...start, target: [...start.target] as Vec3 };
  let velocity = 0, dragging = false, auto = false, active = true, visible = true, disposed = false, frame = 0;
  let lastX = 0, lastY = 0, lastT = 0, idleSince = performance.now();
  const drift = { x: 0, y: 0, tx: 0, ty: 0 };
  let resolveFirst!: () => void;
  const firstFrame = new Promise<void>(r => { resolveFirst = r; });
  let drawn = false;

  const resize = () => {
    const r = host.getBoundingClientRect();
    renderer.setSize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)), false);
    c.dirty(); wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  const clampPolar = (p: number) => Math.min(POLAR[1], Math.max(POLAR[0], p));
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  function step(now: number) {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now;
    if (auto && !dragging) goal.azimuth += (dt * Math.PI * 2) / 40;
    if (!dragging && Math.abs(velocity) > 1e-5) { goal.azimuth += velocity * dt; velocity *= Math.pow(0.04, dt); }
    const k = 1 - Math.pow(1 - 0.08, dt * 60);
    let moving = false;
    const move = (a: number, b: number) => { if (Math.abs(a - b) > 1e-4) moving = true; return lerp(a, b, k); };
    cur.azimuth = move(cur.azimuth, goal.azimuth);
    cur.polar = move(cur.polar, goal.polar);
    cur.distance = move(cur.distance, goal.distance);
    cur.fov = move(cur.fov, goal.fov);
    for (let i = 0; i < 3; i++) cur.target[i] = move(cur.target[i], goal.target[i]);
    drift.x = lerp(drift.x, drift.tx, 0.06); drift.y = lerp(drift.y, drift.ty, 0.06);
    if (Math.abs(drift.x - drift.tx) + Math.abs(drift.y - drift.ty) > 1e-4) moving = true;
    return moving || dragging || auto;
  }
  function loop(now: number) {
    frame = 0;
    if (disposed || !active || !visible) return;
    const moving = step(now);
    if (moving) idleSince = now;
    const shot = orbitShot(cur, portrait);
    // lens-shift drift (fine pointers): a few pixels, never an orbit
    shot.sx = drift.x * 0.004 * 60; shot.sy = drift.y * 0.003 * 60;
    const idle = now - idleSince > 150;
    const more = c.render(shot, !idle);
    if (!drawn) { drawn = true; resolveFirst(); }
    if (moving || !idle || more) frame = requestAnimationFrame(loop);
  }
  function wake() { if (!frame && active && visible && !disposed) { lastT = 0; frame = requestAnimationFrame(loop); } }

  // drag to orbit
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    dragging = true; velocity = 0; lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing";
    auto = false; options.onInteract?.(); wake();
  };
  let lastMove = 0;
  const onMove = (e: PointerEvent) => {
    if (!dragging) {
      if (e.pointerType === "mouse") { const r = canvas.getBoundingClientRect(); drift.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; drift.ty = -((e.clientY - r.top) / r.height - 0.5) * 2; wake(); }
      return;
    }
    const w = canvas.clientWidth || 1, now = performance.now();
    const da = -((e.clientX - lastX) / w) * Math.PI * 1.1;
    goal.azimuth += da;
    if (e.pointerType !== "touch") goal.polar = clampPolar(goal.polar - ((e.clientY - lastY) / (canvas.clientHeight || 1)) * 0.9);
    velocity = da / Math.max(0.008, (now - lastMove) / 1000);
    lastMove = now; lastX = e.clientX; lastY = e.clientY;
    wake();
  };
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false; canvas.style.cursor = "grab";
    if (performance.now() - lastMove > 80) velocity = 0;
    velocity = Math.max(-3, Math.min(3, velocity));
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* released */ }
    wake();
  };
  const onLeave = () => { drift.tx = 0; drift.ty = 0; wake(); };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); });
  io.observe(host);
  const onVis = () => { active = !document.hidden; if (active) wake(); };
  document.addEventListener("visibilitychange", onVis);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    ro.disconnect(); io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    signal.removeEventListener("abort", dispose);
    c.dispose();
  }
  signal.addEventListener("abort", dispose, { once: true });
  wake();

  return {
    canvas,
    setView(view, animate = true) {
      const p = L[view] as Orbit;
      // keep turning the short way round
      let az = p.azimuth;
      while (az - cur.azimuth > Math.PI) az -= Math.PI * 2;
      while (az - cur.azimuth < -Math.PI) az += Math.PI * 2;
      Object.assign(goal, { azimuth: az, polar: p.polar, distance: p.distance, fov: p.fov, target: [...p.target] as Vec3 });
      velocity = 0;
      if (!animate) Object.assign(cur, { ...goal, target: [...goal.target] as Vec3 });
      wake();
    },
    nudge(dA, dP = 0) { goal.azimuth += dA; goal.polar = clampPolar(goal.polar + dP); velocity = 0; wake(); },
    setAutoTurn(on) { auto = on; wake(); },
    setActive(on) { active = on; if (on) wake(); },
    setLight(t) { c.relight(t); wake(); },
    firstFrame,
    dispose,
  };
}
