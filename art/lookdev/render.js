// Maison Mestier · v4 plate renderer (art/lookdev). Served with transpile.mjs's root, driven by render.cjs.
// A progressive renderer made of three.js parts that also exist in real time (the laboratoire): every
// plate is the average of N frames, each with a sub-pixel jitter (anti-aliasing), a lens offset (true
// depth of field, focused on the counter) and a new position inside the key (the evening softbox, or by day the
// morning sun: stand-v4 Rig.keyAt), the warm card, the sky dome and the floor bounce (area shadows; the dome and
// the bounce are shadowed, so their average is the ambient occlusion and the contact shadow of every piece).
// 4 096 shadow maps. Output: the house grade (S.TONE_GLSL, AgX-style roll-off on a Neutral body), and on the room
// layers a very slight vignette and a chromatic softness growing to the corners; ±1 level of dither.
// Pass 2 (« photographié »): the plates are assembled by plates.py from more passes than the room and the stand:
// « refl » and « reflh » (the stand as the studio floor mirrors it, and the height of what it shows), « depth »
// (for the defocused plate). Grain, halation and the lens' softness are added there, on the assembled plates.
//
// window.LD.render(job) → PNG data URL. job = {
//   rig: "rouge" | "aube" | "jour" | Rig,  shot: "heroL" | "heroP" | Shot,  overscan, w, h, samples,
//   layer: "all" | "bg" | "bgshadow" | "stand" | "refl" | "reflh" | "depth" | "trait" | "mask" | "avant",
//   aperture?, focus?, exposure?, vignette?, hide?: [part names], line?: px }
// window.LD.project(points[], shot, w, h, overscan) → pixel coordinates.
import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as S from "../gen/stand-v4.js";
import { M_PATH } from "../gen/paths.js";

const $log = document.getElementById("log");
const say = (...a) => { console.log(...a); if ($log) $log.textContent = a.join(" "); };

const canvas = document.createElement("canvas");
document.body.appendChild(canvas);
const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.NoToneMapping;

const stand = S.buildStand(T, null, { mPath: M_PATH });
// 4 096 maps: contact shadows and occlusion at 2–4 mm (the reeds, the counter's toe, the wall's foot); ?shadow=N for
// look-development previews
const QS = new URLSearchParams(location.search);
const studio = S.createStudio(T, renderer, stand.materials, { shadowSize: +(QS.get("shadow") || 4096) });
const scene = studio.scene;
scene.add(stand.group);
const camera = new T.PerspectiveCamera(15, 1, 0.1, 200);

// The handrail of the « avant » plate (P+2): brushed champagne, Ø 40 mm, close to the lens.
const rail = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 9, 48, 1), stand.materials.champagne);
rail.visible = false;
scene.add(rail);

// ───────── accumulation + output ─────────
const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const addQuad = new FullScreenQuad(new T.ShaderMaterial({
  uniforms: { tSrc: { value: null }, tAcc: { value: null }, uWeight: { value: 1 } },
  vertexShader: VS,
  fragmentShader: "uniform sampler2D tSrc, tAcc; uniform float uWeight; varying vec2 vUv; void main(){ vec4 a = texture2D(tAcc, vUv), s = texture2D(tSrc, vUv); if (any(isnan(s)) || any(isinf(s))) s = a; if (any(isnan(a))) a = s; gl_FragColor = mix(a, s, uWeight); }",
  blending: T.NoBlending, depthTest: false, depthWrite: false,
}));
// Output: tone mapping, the lens finish, dither.
//  - uTone 3: the house grade (S.TONE_GLSL: AgX « Punchy », hue kept): highlights roll off gently, the red stays.
//    uWhite scales the display white (1 = none).
//  - lens (uLens > 0, the room layers only): a very slight lateral chromatic softness growing to the corners
//    (R and B sampled ±.35 px × r² at the useful frame's corner) and a vignette; no grain (dither only).
const outQuad = new FullScreenQuad(new T.ShaderMaterial({
  uniforms: { tSrc: { value: null }, toneMappingExposure: { value: 1 }, uTone: { value: 3 }, uVignette: { value: 0 }, uRes: { value: new T.Vector2(1, 1) },
    uCrop: { value: new T.Vector2(1, 1) }, uLens: { value: 0 }, uWhite: { value: 1 }, uRaw: { value: 0 } },
  vertexShader: VS,
  fragmentShader: /* glsl */`
    #include <tonemapping_pars_fragment>
    uniform sampler2D tSrc; uniform int uTone; uniform float uVignette, uLens, uWhite, uRaw; uniform vec2 uRes, uCrop; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    ${S.TONE_GLSL}
    void main(){
      vec4 s = texture2D(tSrc, vUv);
      if (uRaw > 0.) { gl_FragColor = s; return; }
      vec2 q = (vUv - .5) * uCrop * vec2(uRes.x / uRes.y, 1.);
      if (uLens > 0.) {
        // lateral colour: R a touch outward, B a touch inward, ∝ r² (useful-frame units), in pixels at the corner
        float r2 = dot(q, q) / dot(vec2(.5 * uRes.x / uRes.y, .5), vec2(.5 * uRes.x / uRes.y, .5));
        vec2 d = (vUv - .5) * r2 * uLens / max(length((vUv - .5) * uRes), 1.);
        // and a softness growing the same way (a 5-tap disc of r² × 1.2 × uLens px)
        vec2 b = r2 * uLens * 1.2 / uRes;
        vec4 soft = (s * 2. + texture2D(tSrc, vUv + vec2(b.x, 0.)) + texture2D(tSrc, vUv - vec2(b.x, 0.)) + texture2D(tSrc, vUv + vec2(0., b.y)) + texture2D(tSrc, vUv - vec2(0., b.y))) / 6.;
        s = soft;
        s.r = texture2D(tSrc, vUv + d).r * .5 + soft.r * .5; s.b = texture2D(tSrc, vUv - d).b * .5 + soft.b * .5;
      }
      float a = clamp(s.a, 0., 1.);
      vec3 c = a > 1e-5 ? s.rgb / a : vec3(0.);
      // vignette measured on the useful frame (the overscan is cropped away)
      c *= 1. - uVignette * smoothstep(.35, 1.25, length(q) * 1.15);
      if (uTone == 3) {
        c = maisonTone(c, toneMappingExposure) * uWhite;
      } else if (uTone == 2) c = NeutralToneMapping(c); else c *= toneMappingExposure;
      c = sRGBTransferOETF(vec4(clamp(c, 0., 1.), 1.)).rgb;
      c += (rnd(gl_FragCoord.xy) + rnd(gl_FragCoord.xy + 17.17) - 1.) / 255.;
      gl_FragColor = vec4(c * a, a);
    }`,
  depthTest: false, depthWrite: false, toneMapped: false,
}));

let rtSample = null, rtA = null, rtB = null, size = [0, 0];
function targets(w, h) {
  if (size[0] === w && size[1] === h) return;
  rtSample?.dispose(); rtA?.dispose(); rtB?.dispose();
  rtSample = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true });
  rtA = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false });
  rtB = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false });
  size = [w, h];
}
const nextFrame = () => new Promise(r => setTimeout(r, 0));

// ───────── hidden-line drawing (« trait ») ─────────
// Crease edges (> 30°), open boundaries and view-dependent silhouettes of every piece, as screen-space
// lines; faces write depth only. Hidden edges are drawn again, dashed, at 18 %.
const INK = new T.Color("#15181F");
let traitCache = null;
// Line weights: profiles (silhouettes, boundaries, creases of the big pieces) and details (routed flutes,
// the monograms' bevels), drawn lighter so the fluting reads as a hatch, not a grey block.
const DETAIL = /^(comptoir-corps|comptoir-monogramme|mur-monogramme)/;
function edgesFor(eye) {
  const vis = [], det = [];
  stand.group.updateMatrixWorld(true);
  stand.group.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    let p = o.parent, shown = true; while (p) { if (!p.visible) shown = false; p = p.parent; }
    if (!shown) return;
    const g0 = o.geometry.clone();
    for (const k of Object.keys(g0.attributes)) if (k !== "position") g0.deleteAttribute(k);
    const g = mergeVertices(g0, 1e-5);
    g.applyMatrix4(o.matrixWorld);
    const pos = g.attributes.position, idx = g.index.array;
    const faceN = [], faceC = [];
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let t = 0; t < idx.length; t += 3) {
      a.fromBufferAttribute(pos, idx[t]); b.fromBufferAttribute(pos, idx[t + 1]); c.fromBufferAttribute(pos, idx[t + 2]);
      const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a));
      faceN.push(n.lengthSq() > 0 ? n.normalize() : n); faceC.push(a.clone().add(b).add(c).multiplyScalar(1 / 3));
    }
    const edges = new Map();
    for (let t = 0; t < idx.length; t += 3) for (const [u, v] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) {
      const k = u < v ? u + "_" + v : v + "_" + u;
      const e = edges.get(k); if (e) e.push(t / 3); else edges.set(k, [t / 3]);
    }
    const crease = Math.cos(T.MathUtils.degToRad(30));
    const detail = DETAIL.test(o.name);
    for (const [k, fs] of edges) {
      let draw = false;
      if (fs.length === 1) draw = true;
      else if (fs.length === 2) {
        const n1 = faceN[fs[0]], n2 = faceN[fs[1]];
        if (n1.lengthSq() === 0 || n2.lengthSq() === 0) continue;
        if (n1.dot(n2) < crease) draw = true;
        else {
          const s1 = n1.dot(eye.clone().sub(faceC[fs[0]])), s2 = n2.dot(eye.clone().sub(faceC[fs[1]]));
          if (s1 * s2 < 0) draw = true;
        }
      }
      if (draw) { const [u, v] = k.split("_").map(Number); (detail ? det : vis).push(pos.getX(u), pos.getY(u), pos.getZ(u), pos.getX(v), pos.getY(v), pos.getZ(v)); }
    }
    g0.dispose(); g.dispose();
  });
  return { main: new Float32Array(vis), detail: new Float32Array(det) };
}
function traitObjects(eye, w, h, line) {
  const { main, detail } = edgesFor(eye);
  const geo = new LineSegmentsGeometry().setPositions(main);
  const dgeo = new LineSegmentsGeometry().setPositions(detail.length ? detail : new Float32Array(6));
  const solid = new LineMaterial({ color: INK, linewidth: line, worldUnits: false, transparent: false, depthTest: true, depthWrite: false });
  const fine = new LineMaterial({ color: INK, linewidth: line * 0.6, worldUnits: false, transparent: true, opacity: 0.34, depthTest: true, depthWrite: false });
  const ghost = new LineMaterial({ color: INK, linewidth: line * 0.85, worldUnits: false, transparent: true, opacity: 0.18, depthTest: true, depthWrite: false,
    dashed: true, dashSize: 0.02, gapSize: 0.013, dashScale: 1 });
  ghost.depthFunc = T.GreaterDepth;
  for (const m of [solid, fine, ghost]) m.resolution.set(w, h);
  const a = new LineSegments2(geo, solid), b = new LineSegments2(geo.clone(), ghost), c = new LineSegments2(dgeo, fine);
  b.computeLineDistances();
  a.renderOrder = 5; c.renderOrder = 5; b.renderOrder = 6;
  const group = new T.Group(); group.add(a, b, c);
  say("trait edges", main.length / 6, "detail", detail.length / 6);
  return { group, dispose: () => { geo.dispose(); dgeo.dispose(); b.geometry.dispose(); solid.dispose(); fine.dispose(); ghost.dispose(); } };
}

// ───────── render ─────────
const MASKS = { "portique-laque": "#ff0000", "portique-revers": "#ff0000", "portique-chant": "#ff0000", "portique-bout": "#ff0000", "portique-filet": "#ff8000",
  "portique-pied": "#ff8000", "socle-dalle": "#0000ff", "socle-creux": "#000040",
  "comptoir-corps": "#00ff00", "comptoir-plateau": "#00a000", "comptoir-panneau": "#00ff00", "comptoir-niche": "#00ff00", "mur-toile": "#ffff00" };
// depth (for the « flou » plate's defocus): view distance, 16 bits over [near, far] in R (high) and G (low)
const DEPTH = new T.ShaderMaterial({
  uniforms: { uNear: { value: 18 }, uFar: { value: 50 } }, side: T.DoubleSide,
  vertexShader: "varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }",
  fragmentShader: "varying float vD; uniform float uNear, uFar; void main(){ float t = clamp((vD - uNear) / (uFar - uNear), 0., 1.) * 255.; gl_FragColor = vec4(floor(t) / 255., fract(t), 0., 1.); }",
});

// the floor's mirror (« refl »): the height above the floor of what it shows, 16 bits over [0, 4 m] in R (high) and G (low)
const HEIGHT = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: "varying float vH; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vH = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }",
  fragmentShader: "varying float vH; void main(){ float t = clamp(vH / 4., 0., 1.) * 255.; gl_FragColor = vec4(floor(t) / 255., fract(t), 0., 1.); }",
});

// tuning: patch the shared light definitions (S.LIGHTS) and the light objects
function patchLights(p) {
  const L = S.LIGHTS;
  if (p.washes) p.washes.forEach((w, i) => {
    Object.assign(L.washes[i], w);
    const l = studio.washes[i]; if (!l) return;
    l.position.set(...L.washes[i].pos); l.target.position.set(...L.washes[i].target); l.angle = L.washes[i].angle; l.penumbra = L.washes[i].penumbra; l.target.updateMatrixWorld();
  });
  if (p.washColor) { L.washColor = p.washColor; studio.washes.forEach(l => l.color.set(p.washColor)); }
  if (p.key) { Object.assign(L.key, p.key); studio.key.angle = L.key.angle; studio.key.penumbra = L.key.penumbra; studio.key.color.set(L.key.color); studio.key.target.position.set(...L.key.target); }
  if (p.window) { Object.assign(L.window, p.window); studio.window.angle = L.window.angle; if (p.window.penumbra !== undefined) studio.window.penumbra = p.window.penumbra; studio.window.color.set(L.window.color); }
  if (p.dome) Object.assign(L.dome, p.dome);
  for (const name of ["rim", "fill"]) if (p[name]) {
    Object.assign(L[name], p[name]);
    const l = studio[name]; l.position.set(...L[name].pos); l.target.position.set(...L[name].target); l.angle = L[name].angle; l.penumbra = L[name].penumbra; l.color.set(L[name].color); l.target.updateMatrixWorld();
  }
  if (p.cyclo) stand.materials.cyclo.color.set(p.cyclo);
}

function shotOf(shot) { return typeof shot === "string" ? S.CAMERAS[shot] : shot; }

async function render(job) {
  const { rig = "jour", layer = "all", samples = 16, overscan = 1, hide = [], line = 1.5 } = job;
  let { w = 960, h = 600 } = job;
  let shot = { ...shotOf(job.shot || "heroL") };
  if (job.aperture !== undefined) shot.aperture = job.aperture;
  if (job.focus !== undefined) shot.focus = job.focus;
  shot = S.overscan(shot, overscan);
  // look development: render the sub-rectangle crop = [x, y, w, h] of a full frame [W, H] (pixels) at full density
  if (job.crop) {
    const [cx, cy, cw, ch] = job.crop, [FW, FH] = job.frame;
    const t = Math.tan((shot.fov * Math.PI) / 360) * (ch / FH);
    shot = { ...shot, fov: (2 * Math.atan(t) * 180) / Math.PI, sx: (shot.sx * FW) / cw + (FW - 2 * cx - cw) / cw, sy: (shot.sy * FH) / ch + (ch - FH + 2 * cy) / ch };
  }
  // « refl » / « reflh »: the stand as the studio floor mirrors it (the camera mirrored in the floor plane y = 0; the
  // driver keeps the rows bottom-up, which flips the picture back): plates.py blurs it with the height of what is
  // mirrored and lays it, faint, under the stand (a honed floor seen at 8° is a soft mirror)
  const mirror = layer === "refl" || layer === "reflh";
  if (mirror) shot = { ...shot, eye: [shot.eye[0], -shot.eye[1], shot.eye[2]], target: [shot.target[0], -shot.target[1], shot.target[2]], sy: -shot.sy, aperture: 0 };
  let rigObj = typeof rig === "string" ? { ...S.LIGHT_RIGS[rig] } : { ...rig };
  if (job.rigPatch) rigObj = { ...rigObj, ...job.rigPatch };
  if (job.lights) patchLights(job.lights);
  const R = studio.apply(rigObj);
  const exposure = job.exposure ?? R.exposure;
  const vignette = job.vignette ?? R.vignette;
  renderer.setSize(w, h, false);
  targets(w, h);
  // « Replier » turns the stand on its plinth (a turntable: the camera, the room and the lights stay)
  const turn = job.turn || 0, pivot = job.pivot || [0, 0, -0.5];
  stand.group.rotation.set(0, turn, 0);
  stand.group.position.set(pivot[0] - (pivot[0] * Math.cos(turn) + pivot[2] * Math.sin(turn)), 0, pivot[2] - (-pivot[0] * Math.sin(turn) + pivot[2] * Math.cos(turn)));
  stand.group.updateMatrixWorld(true);
  // the procedural detail and the red bounce live in the stand's frame: they turn with it
  stand.syncFrame();
  // visibility per layer
  const standVisible = layer === "all" || layer === "stand" || layer === "bgshadow" || layer === "trait" || layer === "mask" || layer === "depth" || mirror;
  stand.group.visible = standVisible;
  stand.group.traverse(o => { if (o.isMesh) o.visible = !hide.some(n => o.name.startsWith(n)); });
  for (const n of hide) { const p = stand.parts[n]; if (p) p.visible = false; }
  studio.cyclo.visible = layer === "all" || layer === "bg" || layer === "bgshadow" || layer === "depth";
  stand.group.traverse(o => { o.layers.set(layer === "bgshadow" ? 1 : 0); if (o.userData.bounceCaster) o.layers.enable(S.BOUNCE_LAYER); });
  studio.standPass(layer === "stand" || layer === "mask" || layer === "avant" || mirror ? true : layer === "all" ? "all" : false);
  // the bare room (fond) carries no trace of the stand: its contact occlusion on the floor lives in the sujet's shadow
  stand.ground.value = layer === "bg" ? 0 : (job.ground ?? 0.85);
  rail.visible = layer === "avant";
  if (layer === "avant") { stand.group.visible = false; studio.cyclo.visible = false; }
  // look development: mute some sources (key, dome, floor, bounce, fill, rim, window, washes, env) or scale them
  const mutes = job.mute || [], gains = job.gains || {};
  const light = n => n === "washes" ? studio.washes : [studio[n]];
  for (const n of mutes) if (n === "env") scene.environmentIntensity = 0; else light(n).forEach(l => { l.intensity = 0; });
  for (const [n, g] of Object.entries(gains)) if (n === "env") scene.environmentIntensity *= g; else light(n).forEach(l => { l.intensity *= g; });
  const transparent = !(layer === "all" || layer === "bg" || layer === "bgshadow" || layer === "depth");
  scene.background = null;

  // trait: swap materials for depth-only faces and add the lines
  let restore = null, trait = null;
  if (layer === "depth" || layer === "reflh") {
    const saved = new Map(), mat = layer === "depth" ? DEPTH : HEIGHT;
    for (const o of layer === "depth" ? [stand.group, studio.cyclo] : [stand.group]) o.traverse(m => { if (m.isMesh) { saved.set(m, m.material); m.material = mat; } });
    restore = () => { for (const [o, m] of saved) o.material = m; };
  }
  if (layer === "trait" || layer === "mask") {
    const saved = new Map();
    const depthOnly = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
    const flats = {};
    stand.group.traverse(o => {
      if (!o.isMesh) return;
      saved.set(o, o.material);
      if (layer === "trait") o.material = depthOnly;
      else { const key = Object.keys(MASKS).find(k => o.name.startsWith(k)); const c = key ? MASKS[key] : "#808080"; o.material = flats[c] ||= new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }); }
    });
    restore = () => { for (const [o, m] of saved) o.material = m; depthOnly.dispose(); Object.values(flats).forEach(m => m.dispose()); };
    if (layer === "trait") {
      // the draftsman's convention for repeated elements: the counter's outline and one reed in four
      const body = stand.group.getObjectByName("comptoir-corps");
      let bodyGeo = null;
      if (body && S.counterBodyGeometry) { bodyGeo = body.geometry; body.geometry = S.counterBodyGeometry(T, 4); }
      S.placeCamera(camera, { ...shot, aperture: 0 }, w, h);
      trait = traitObjects(camera.position.clone(), w, h, line);
      scene.add(trait.group);
      if (bodyGeo) { const g = body.geometry; body.geometry = bodyGeo; const prev = restore; restore = () => { prev(); g.dispose(); }; }
    }
  }
  if (layer === "avant") {
    // 1.6 m from the lens, level, across the lower frame
    S.placeCamera(camera, { ...shot, aperture: 0 }, w, h);
    const right = new T.Vector3(), up = new T.Vector3(), fwd = new T.Vector3();
    camera.matrixWorld.extractBasis(right, up, fwd);
    const d = job.railDistance ?? 1.6, ndcY = job.railY ?? -0.62;
    const half = d * Math.tan(T.MathUtils.degToRad(shot.fov / 2));
    rail.position.copy(camera.position).addScaledVector(fwd, -d).addScaledVector(up, (ndcY - shot.sy) * half);
    rail.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), right);
    rail.rotateOnWorldAxis(fwd, T.MathUtils.degToRad(job.railRoll ?? 0));
    rail.updateMatrixWorld();
  }
  const noLight = layer === "trait" || layer === "mask" || layer === "depth" || layer === "reflh";
  let acc = rtA, next = rtB;
  const t0 = performance.now();
  const n = layer === "mask" || layer === "depth" || layer === "reflh" ? 1 : samples;
  for (let s = 0; s < n; s++) {
    S.placeCamera(camera, shot, w, h, s, n, layer === "trait" ? 0.9 : 1);
    if (!noLight) studio.jitter(s, n);
    renderer.setRenderTarget(rtSample);
    renderer.setClearColor(0x000000, transparent ? 0 : 1);
    renderer.clear();
    renderer.render(scene, camera);
    addQuad.material.uniforms.tSrc.value = rtSample.texture;
    addQuad.material.uniforms.tAcc.value = acc.texture;
    addQuad.material.uniforms.uWeight.value = 1 / (s + 1);
    renderer.setRenderTarget(next);
    addQuad.render(renderer);
    [acc, next] = [next, acc];
    if (s % 4 === 3) { renderer.getContext().finish(); say(`${typeof rig === "string" ? rig : "rig"} ${layer} ${s + 1}/${n} ${((performance.now() - t0) / 1000).toFixed(1)}s`); await nextFrame(); }
  }
  if (trait) { scene.remove(trait.group); trait.dispose(); }
  restore?.();
  stand.group.rotation.set(0, 0, 0); stand.group.position.set(0, 0, 0); stand.group.updateMatrixWorld(true); stand.syncFrame();
  const u = outQuad.material.uniforms;
  u.tSrc.value = acc.texture;
  const room = layer === "all" || layer === "bg" || layer === "bgshadow";
  u.uTone.value = noLight ? 0 : job.tone === "neutral" ? 2 : 3;
  u.toneMappingExposure.value = noLight ? 1 : exposure;
  u.uVignette.value = room ? vignette : 0;
  u.uLens.value = room && !noLight ? (job.lens ?? 0.6) * Math.max(w, h) / 2880 : 0;
  u.uWhite.value = job.white ?? R.white ?? 1;
  u.uRaw.value = layer === "depth" || layer === "reflh" ? 1 : 0;
  u.uRes.value.set(w, h);
  u.uCrop.value.set(1 / overscan, 1 / overscan);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0, 0); renderer.clear();
  outQuad.render(renderer);
  renderer.getContext().finish();
  say(`done ${layer} ${w}x${h} ${n}spp ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  if (job.save) {
    // raw pixels to the driver (much faster than a PNG data URL for 8 MP plates)
    const gl = renderer.getContext(), px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const r = await fetch(job.save, { method: "PUT", body: px, headers: { "x-w": String(w), "x-h": String(h) } });
    return r.ok ? "saved" : "error " + r.status;
  }
  return canvas.toDataURL("image/png");
}

function project(points, shotIn, w, h, overscan = 1) {
  const shot = S.overscan(shotOf(shotIn), overscan);
  S.placeCamera(camera, shot, w, h);
  return points.map(p => { const v = new T.Vector3(...p).project(camera); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h, v.z]; });
}

const m = stand.measures;
const v = x => x.toArray();
window.LD = {
  render, project, S, T, stand, studio, scene, camera, renderer,
  measures: {
    labels: m.labels, plinthWidth: m.plinthWidth, portiqueHeight: m.portiqueHeight,
    anchors: { crown: v(m.anchors.crown), crownTop: v(m.anchors.crownTop), counterTop: v(m.anchors.counterTop), wallM: v(m.anchors.wallM), counter: v(m.anchors.counter), center: v(m.anchors.center) },
    cotes: m.anchors.cotes.map(c => ({ key: c.key, from: v(c.from), to: v(c.to), label: c.label })),
    hull: m.anchors.hull.map(v),
  },
};
window.LD_READY = true;
say("ready");
