// The opening stage: the Maison stand (public/trace/stand.glb) lit like a studio set,
// travelled by a scroll-scrubbed camera. Loaded lazily by SequenceMotion after first paint.
//
// Story driven by one progress value p in [0, 1]:
//   0          the built stand, exactly the composition of the poster (LCP image)
//   .12 → .36  "Du premier trait." the lacquer dissolves top-down into a brass line drawing,
//              the camera rises to a plan view above a drafting grid
//   .50 → .72  "Au jour J." the stand is assembled again from the floor up, a brass section
//              line running through every piece, the camera comes down to eye level and holds
//   .80 → 1    the mannequins step out and the camera pushes into the "M" plaque on the
//              counter; a reflection sweeps the lacquer and the brass monogram catches a glint
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { path } from "../../../lib/maison";

export type Stage = {
  /** Scroll progress of the pinned sequence, 0..1. */
  setProgress: (p: number) => void;
  /** Normalised pointer, -1..1 on both axes (desktop only). */
  setPointer: (x: number, y: number) => void;
  /** Render loop on/off (off when the sequence is out of view or the tab is hidden). */
  setActive: (on: boolean) => void;
  /** Resolves after the first frame has been drawn on the canvas. */
  firstFrame: Promise<void>;
  dispose: () => void;
};

export type StageOptions = {
  portrait: boolean;
  /** Cheaper path: no shadow map, lower pixel ratio. */
  light: boolean;
  signal: AbortSignal;
  onLost: () => void;
};

type Key = { p: number; eye: [number, number, number]; target: [number, number, number]; fov: number };

// Landscape travel. The front of the stand faces +z, the visitor arrives from the right.
const LANDSCAPE: Key[] = [
  { p: 0,    eye: [6.7, 2.55, 11.4], target: [-1.95, 1.4, -.4],   fov: 27 },
  { p: .40,  eye: [2.6, 10.6, 5.6],  target: [-1.35, .1, -.55],   fov: 33 },
  { p: .64,  eye: [-4.6, 1.05, 5.3], target: [1.55, 1.5, -1.1],   fov: 36 },
  { p: .80,  eye: [-4.0, 1.0, 4.6],  target: [1.2, 1.45, -1.0],   fov: 35 },
  { p: 1,    eye: [-.72, .9, 1.66],   target: [-.72, .84, .56],    fov: 34 },
];
// Portrait: the stand sits in the upper half, the title owns the lower half.
const PORTRAIT: Key[] = [
  { p: 0,    eye: [6.3, 3.0, 12.6],  target: [-.35, .25, -.4],    fov: 38 },
  { p: .40,  eye: [1.6, 13.8, 6.4],  target: [.2, -2.1, -.6],     fov: 40 },
  // Chapter 02: the wall lettering sits high and right, clear of the "02" numeral.
  { p: .64,  eye: [-4.4, 1.05, 7.4], target: [.15, .55, -1.1],    fov: 46 },
  { p: .80,  eye: [-3.9, 1.0, 6.6],  target: [.0, .5, -1.0],      fov: 45 },
  { p: 1,    eye: [-.72, .92, 2.45],   target: [-.72, .64, .56],    fov: 42 },
];

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const ramp = (p: number, a: number, b: number) => smooth(clamp01((p - a) / (b - a)));
const BACKDROP = new T.Color("#1c130f");

/** Brass-seamed section cut, injected into every material of the model.
 *  The cut is a plane (top-down for the drawing, floor-up for the rebuild), with no noise, so it
 *  reads as a precise drafted section, not as melting material.
 *  Back faces seen through the cut are filled flat (a drafted section) and the cut edge carries a
 *  thin brass line of constant on-screen width (fwidth). */
const build = { value: 1 };
const seam = { value: new T.Color("#ffc98a") };
const cap = { value: new T.Color("#3b241a") };
function dissolve(material: T.Material) {
  material.side = T.DoubleSide;
  material.onBeforeCompile = shader => {
    shader.uniforms.uBuild = build;
    shader.uniforms.uSeam = seam;
    shader.uniforms.uCap = cap;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMmWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMmWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vMmWorld;
uniform float uBuild;
uniform vec3 uSeam;
uniform vec3 uCap;
// A section plane, slightly tilted so broad horizontal surfaces (the floor plate, the counter top)
// are swept by one straight line instead of popping or breaking into islands.
float mmField() { return (vMmWorld.y + .07 * (vMmWorld.x + 3.4) + .05 * (vMmWorld.z + 2.6)) / 4.14; }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
float mmF = mmField();
float mmEdge = uBuild * 1.04 - .02;
bool mmCut = uBuild < .999;
if (mmCut && mmF > mmEdge) discard;
float mmLine = mmCut ? 1.0 - smoothstep(.6, 1.8, (mmEdge - mmF) / max(fwidth(mmF), 1e-5)) : 0.0;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += uSeam * mmLine * 3.2;`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
if (mmCut && !gl_FrontFacing) gl_FragColor = vec4(mix(uCap, uSeam, mmLine), 1.0);`);
  };
  material.customProgramCacheKey = () => "mm-section";
}

/** Soft elliptical contact shadow, painted once. */
function contactTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(0,0,0,.8)");
  g.addColorStop(.5, "rgba(0,0,0,.55)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/** Warm light pool on the studio floor (cheap stand-in for a spotlight falloff). */
function poolTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "#6b4a3a");
  g.addColorStop(.35, "#46302a");
  g.addColorStop(.7, "#2a1c17");
  g.addColorStop(1, "#1c130f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export async function mountStage(host: HTMLElement, options: StageOptions): Promise<Stage> {
  const { signal } = options;
  const response = await fetch(path("/trace/stand.glb"), { signal });
  if (!response.ok) throw new Error("Maquette indisponible");
  const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
  signal.throwIfAborted();
  const model = gltf.scene;

  const disposables = new Set<{ dispose: () => void }>();
  const lines: T.LineBasicMaterial[] = [];
  const lineColor = new T.Color("#e9c995");
  // The mannequins (graphite) leave before the push into the plaque; the brass catches a glint.
  const figures: T.Object3D[] = [];
  const brass: T.MeshStandardMaterial[] = [];
  model.traverse(node => {
    if (!(node instanceof T.Mesh)) return;
    disposables.add(node.geometry);
    for (const material of ([] as T.Material[]).concat(node.material)) {
      disposables.add(material);
      dissolve(material);
      if (material instanceof T.MeshStandardMaterial) material.envMapIntensity = 1;
      if (/graphite/i.test(material.name)) figures.push(node);
      if (/laiton/i.test(material.name) && material instanceof T.MeshStandardMaterial) brass.push(material);
    }
    // The drawing: crisp edges of every piece, in brass ink.
    const edges = new T.EdgesGeometry(node.geometry, 28);
    const ink = new T.LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0, depthWrite: false });
    const drawing = new T.LineSegments(edges, ink);
    drawing.renderOrder = 2;
    drawing.visible = false;
    node.add(drawing);
    disposables.add(edges); disposables.add(ink);
    lines.push(ink);
  });

  const canvas = document.createElement("canvas");
  canvas.className = "seq-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  disposables.add(renderer);
  let ratioCap = options.light ? 1.25 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(BACKDROP, 1);
  // No realtime shadow map: the contact shadow and the light pool are painted textures.

  const scene = new T.Scene();
  scene.background = BACKDROP;
  scene.fog = new T.Fog(BACKDROP, 13, 30);

  // Studio reflections for the lacquer clearcoat.
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .04).texture;
  room.dispose(); pmrem.dispose();
  disposables.add(environment);
  scene.environment = environment;
  scene.environmentIntensity = .42;

  // Key: a warm spot from high front-left, soft penumbra.
  const key = new T.SpotLight("#ffe3c4", 520, 30, .52, .85, 2);
  key.position.set(-5.5, 9.5, 7.2);
  key.target.position.set(.2, .6, -.6);
  // Rim from behind-right, a brass edge on the ribbon.
  const rim = new T.SpotLight("#ffb77a", 260, 22, .6, 1, 2);
  rim.position.set(6.5, 5.5, -6.5);
  rim.target.position.set(0, 1.2, 0);
  const fill = new T.HemisphereLight("#ffe9d6", "#2b1a14", .55);
  scene.add(key, key.target, rim, rim.target, fill);

  // Floor, light pool and contact shadow.
  const floorTexture = poolTexture();
  const floor = new T.Mesh(
    new T.CircleGeometry(26, 64),
    new T.MeshStandardMaterial({ color: "#ffffff", map: floorTexture, roughness: .82, metalness: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.012;
  floorTexture.repeat.set(1, 1);
  disposables.add(floor.geometry); disposables.add(floor.material as T.Material); disposables.add(floorTexture);
  const contactMap = contactTexture();
  const contact = new T.Mesh(
    new T.PlaneGeometry(12, 8.6),
    new T.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false, opacity: 1 }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(.1, -.004, -.4);
  disposables.add(contact.geometry); disposables.add(contact.material as T.Material); disposables.add(contactMap);

  // The drafting grid, only during the drawing.
  const grid = new T.GridHelper(24, 48, "#d9b27c", "#8a6a4c");
  const gridMaterials = ([] as T.Material[]).concat(grid.material);
  for (const m of gridMaterials) { m.transparent = true; m.opacity = 0; m.depthWrite = false; disposables.add(m); }
  disposables.add(grid.geometry);
  grid.position.y = .002;
  grid.visible = false;
  // Cyclorama glow behind the set, so the silhouette never sinks into flat black.
  const glowMap = poolTexture();
  const glow = new T.Mesh(new T.PlaneGeometry(40, 22), new T.MeshBasicMaterial({ map: glowMap, fog: false, toneMapped: false, transparent: true, opacity: .75, depthWrite: false }));
  glow.position.set(-.5, 4, -9);
  disposables.add(glow.geometry); disposables.add(glow.material as T.Material); disposables.add(glowMap);
  scene.add(glow, floor, contact, grid, model);

  const camera = new T.PerspectiveCamera(30, 1, .05, 80);
  const keys = options.portrait ? PORTRAIT : LANDSCAPE;
  const eye = new T.Vector3(), target = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();

  let progress = 0, active = true, disposed = false, frame = 0, dirty = true, drawn = false;
  let width = 0, height = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const drift = options.portrait || !matchMedia("(hover: hover) and (pointer: fine)").matches;
  let resolveFirst!: () => void;
  const firstFrame = new Promise<void>(resolve => { resolveFirst = resolve; });
  const born = performance.now();
  // Frame-time governor: if the first frames are slow, step the cost down (pixel ratio, then glow).
  let lastDraw = 0, tier = 0;
  const samples: number[] = [];
  function govern(now: number) {
    const dt = now - lastDraw;
    lastDraw = now;
    if (tier >= 2 || dt <= 0 || dt > 250) return;
    samples.push(dt);
    if (samples.length < 30) return;
    const average = samples.reduce((sum, n) => sum + n, 0) / samples.length;
    samples.length = 0;
    if (average <= 20) { tier = 2; return; } // fast enough: stop measuring
    tier++;
    if (tier === 1) { ratioCap = 1; renderer.setPixelRatio(1); width = 0; resize(); }
    else { glow.visible = false; scene.environmentIntensity = .36; }
  }

  function pose(p: number) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1].p) i++;
    const k0 = keys[i], k1 = keys[i + 1];
    const t = smooth(clamp01((p - k0.p) / (k1.p - k0.p)));
    eye.copy(a.fromArray(k0.eye)).lerp(b.fromArray(k1.eye), t);
    target.copy(a.fromArray(k0.target)).lerp(b.fromArray(k1.target), t);
    // Arc the eye a little above the straight line so moves feel craned, not tracked.
    eye.y += Math.sin(t * Math.PI) * (options.portrait ? .5 : .8) * (i === 1 ? 1 : 0);
    camera.fov = k0.fov + (k1.fov - k0.fov) * t;
  }

  let override: { eye: number[]; target: number[]; fov: number; p?: number } | null = null;
  function render(now: number) {
    const p = override?.p ?? progress;
    pose(p);
    if (override) { eye.fromArray(override.eye); target.fromArray(override.target); camera.fov = override.fov; }
    // Pointer parallax (desktop) or a slow breathing drift (touch).
    pointer.x += (pointer.tx - pointer.x) * .06;
    pointer.y += (pointer.ty - pointer.y) * .06;
    const near = 1 - ramp(p, .84, 1);
    if (drift) {
      // Starts at rest so the first frame is exactly the poster.
      const s = (now - born) / 1000;
      eye.x += Math.sin(s * .21) * .16 * near;
      eye.y += Math.sin(s * .17) * .07 * near;
    } else {
      eye.x += pointer.x * .55 * near;
      eye.y += -pointer.y * .3 * near;
      target.x += pointer.x * .12 * near;
    }
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    // Conception → fabrication.
    const value = 1 - ramp(p, .09, .27) + ramp(p, .5, .72);
    build.value = clamp01(value);
    const drawing = ramp(p, .1, .24) * (1 - ramp(p, .6, .76));
    for (const ink of lines) ink.opacity = drawing * .95;
    for (const m of gridMaterials) m.opacity = drawing * .35;
    const showLines = drawing > .002;
    if (grid.visible !== showLines) {
      grid.visible = showLines;
      model.traverse(node => { if (node instanceof T.LineSegments) node.visible = showLines; });
    }
    (contact.material as T.MeshBasicMaterial).opacity = build.value;
    // Exit: the mannequins step out, the studio reflection sweeps across the lacquer plaque and
    // the brass monogram catches a glint as the camera arrives.
    const exit = ramp(p, .8, 1);
    const showFigures = p < .79;
    if (figures[0] && figures[0].visible !== showFigures) for (const f of figures) f.visible = showFigures;
    scene.environmentRotation.y = exit * 1.35;
    const glint = ramp(p, .88, .96) * (1 - ramp(p, .97, 1) * .55);
    for (const m of brass) m.emissive.setRGB(.42 * glint, .28 * glint, .12 * glint);
    renderer.toneMappingExposure = 1.08 - exit * .12;
    renderer.render(scene, camera);
    if (!drawn) { drawn = true; resolveFirst(); }
  }

  function loop(now: number) {
    frame = 0;
    if (disposed || !active) return;
    const moving = Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > .0005;
    if (dirty || moving || drift) { dirty = false; render(now); govern(now); } else lastDraw = 0;
    frame = requestAnimationFrame(loop);
  }
  function wake() { if (!frame && active && !disposed) frame = requestAnimationFrame(loop); }

  function resize() {
    const box = host.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    if (box.width === width && Math.abs(box.height - height) < 1) return;
    width = box.width; height = box.height;
    camera.aspect = width / height;
    renderer.setSize(width, height, false);
    dirty = true;
    wake();
  }

  const events = new AbortController();
  canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); options.onLost(); }, { signal: events.signal });
  const observer = new ResizeObserver(resize);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    events.abort();
    for (const item of disposables) item.dispose();
    renderer.forceContextLoss?.();
    canvas.remove();
  }
  signal.addEventListener("abort", dispose, { once: true });

  host.appendChild(canvas);
  observer.observe(host);
  resize();
  // Compile before the first visible frame so the crossfade from the poster is clean.
  renderer.compile(scene, camera);
  wake();

  if (process.env.NODE_ENV !== "production") {
    // Dev-only framing helper: __mmStage.look({ eye, target, fov, p }) from the console.
    (window as Window & { __mmStage?: unknown }).__mmStage = {
      look(value: typeof override) { override = value; dirty = true; wake(); },
      ratio(value: number) { renderer.setPixelRatio(value); width = 0; resize(); },
    };
  }

  return {
    setProgress(p) { if (p !== progress) { progress = p; dirty = true; wake(); } },
    setPointer(x, y) { pointer.tx = x; pointer.ty = y; wake(); },
    setActive(on) { active = on; if (on) { dirty = true; wake(); } },
    firstFrame,
    dispose,
  };
}
