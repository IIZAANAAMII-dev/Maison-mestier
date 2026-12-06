// « Le relevé » (direction §9.13.1 with the judges' fixes, §9.14, §9.15): the stand of the hero becomes its own
// survey, then its drawing, then it is built. A stage of « Le monde » (./monde.ts), mounted by SequenceMotion inside
// the stand film's window. Ported from v4/immersif/scan/scan.js, with:
//   · a scan FRONT, not noise: one soft line crosses the photograph (the DOM plate is masked by the same line, at
//     full resolution); behind it the pixels lift into points of their own colour, 2–8 cm along their normal;
//   · round sprites that shrink and dim with depth (the world's point shader);
//   · the title beat in ivory with the portique in --maison-signal (alpha ≥ .5), then the plot outline drawn in it;
//   · « Écouter » low (dolly ≤ ×1.4), the stand a ghost ≥ .5, one scanner pass, nothing streaking into the header.
//     The pass is a WAVE IN THE POINTS (§9.17): there is no scanning bar and no white band anywhere; as the wave
//     passes, the points brighten (× 1.6), swell (× 1.3) and warm toward ivory and Maison red, then settle, a soft
//     glow trailing behind (≤ 12 %); a faint holographic finish sits on the points only (interlace 2 px ≤ 4 %, a
//     hint of chromatic offset at each sprite's rim);
//   · the hologram glows on the night (lead review, 30 Nov): a warm-white core lit rather than shaded, the lacquer
//     of the portique in the Maison's red, and a bloom BY CONSTRUCTION: one point in five (one in ten on phones)
//     also draws a wide, faint, additive halo (one more draw call, no post-process, off at quality level 1). At
//     rest the wave still lives in the points: a slow ring of light leaves the stand and crosses them, a few sparkle;
//   · NO pass through the portique any more (client review, §9.21 A): the camera is the hero's and never moves (no
//     dive, no round trip, the points and the drawing register with the plates at every p); « Écouter » → « Donner
//     forme » happens in place, the survey's points travelling onto the edges; no sprite is larger than 6 css px;
//   · the drawing: one 1.25 px line per silhouette with round caps, hidden lines dashed 6/4 at 18 %, detail ≤ 30 %,
//     and the lines turn ink exactly where the house fold has brought the day (per pixel);
//   · « Faire vivre »: the built stand develops from its points (the same reveal, §9.17): ahead of the plate's rising
//     edge the stand is found again as points in the built photograph's own colours; the wave lives in them, and
//     behind it the matter has developed.
//
//   const releve = await mountReleve(monde, { orientation, base, plate, phone, signal });
//   await releve.ready;                    // data, plate colours and hero visibility in place
//   const out = releve.draw(input);        // every film frame: renders now, returns the cotes on screen
//   releve.dispose();
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { CAMERAS, overscan, type Shot } from "../hero/stand-v4";
import { MONDE_GLSL, textureFromBitmap, type Monde, type MondeRect, type MondeShot, type Quality } from "./monde";
import { FRONT_DIR, PLATE_GEO, SCORE, frontS, sv, surveyAt, span, type Survey } from "./score";
export { FRONT_DEG, frontS, frontT } from "./score";

export type ReleveOrientation = "l" | "p";
type V3 = [number, number, number];

/** What the film gives the survey each frame (stage CSS px). */
export type ReleveInput = {
  p: number;
  /** the plate frame on the stage after the film's affine: the projection is registered with the plates in it */
  rect: MondeRect;
  /** pointer drift, CSS px at the reference depth (0 on touch) */
  drift: [number, number];
  /** the pointer's lens on the survey: x, y in stage css px and its presence 0 → 1 (absent on touch) */
  ptr?: [number, number, number];
  /** the scroll's speed, 0 → 1: the points stir with it and settle */
  stir?: number;
  /** right edge of the copy column (desktop) in px: big sprites dim to ≤ .2 on its left; 0 on phones */
  copyRight: number;
  /** px from the top under which nothing of the survey may streak (the header and its air) */
  topFade: number;
  /** the house fold: an ellipse in stage px (y from the top) inside which the day has risen: lines turn ink there */
  fold: { cx: number; cy: number; rx: number; ry: number; feather: number } | null;
};
export type ReleveOutput = {
  /** the two measured cotes on screen (px), when they are drawn */
  cotes: { a: [number, number]; b: [number, number]; key: string; label: string }[];
  /** something of the survey is on screen */
  drawn: boolean;
};
export type Releve = {
  ready: Promise<void>;
  readonly isReady: boolean;
  draw(input: ReleveInput): ReleveOutput;
  /** The built photograph (the « bati » sujet plate, decoded): the points of « Faire vivre » take its colours. */
  setBuildPlate(img: HTMLImageElement): void;
  /** A designed still (reduced motion), rendered once: « points » (the survey of the hall) or « traits » (the drawing). */
  still(kind: "points" | "traits", w: number, h: number): Promise<HTMLCanvasElement>;
  state(): Record<string, unknown>;
  dispose(): void;
};
export type ReleveOptions = {
  orientation: ReleveOrientation;
  /** URL of the folder with releve.json and the bins (ends with « / ») */
  base: string;
  /** the rouge sujet <img> of the hero (decoded): the points take their colours from it */
  plate: HTMLImageElement | null;
  /** phones: the core data only, fewer hall points */
  phone: boolean;
  signal?: AbortSignal;
};

/* ── The plate geometry (the frame of the plates, with its overscan) ─────────────────────────────────────────── */
export const PLATE = {
  l: { ...PLATE_GEO.l, shot: overscan(CAMERAS.heroL, 1.1) },
  p: { ...PLATE_GEO.p, shot: overscan(CAMERAS.heroP, 1.08) },
};

/* ── Camera keys (svh of desktop travel), the hero shot moved on a sphere about its target, or explicit for the pass ── */
type PKey = { at: number; d: number; az: number; el: number; fov: number; sx: number; sy: number; lv: number; hold?: boolean };
type WKey = { at: number; eye: V3; target: V3; fov: number; sx: number; sy: number; lv: number; hold?: boolean };
type Key = PKey | WKey;
const H0 = { d: 1, az: 0, el: 0, fov: 1, sx: 0, sy: 0, lv: 1 };
// §9.21 A (client review): the camera never makes a round trip. The world's camera is the hero's own, from the first
// frame to the last: the survey, the drawing and the built photograph are one view of one stand, registered with the
// plates at every p. The film's one move is the frame's slow pull-back and slide (SequenceMotion `frameMap`); depth
// comes from the planes' parallax and the pointer's drift, never from a dive. (The key machinery stays: a future
// move must be one-way and end on the hero's camera before the day rises, or the plates no longer register.)
const KEYS: Record<ReleveOrientation, Key[]> = {
  l: [{ at: 0, ...H0, hold: true }, { at: 600, ...H0, hold: true }],
  p: [{ at: 0, ...H0, hold: true }, { at: 600, ...H0, hold: true }],
};
type Resolved = { at: number; v: number[]; hold: boolean }; // eye xyz, target xyz, fov, sx, sy, lv
function resolveKeys(o: ReleveOrientation): Resolved[] {
  const base = PLATE[o].shot;
  const T0 = new THREE.Vector3(...base.target), E0 = new THREE.Vector3(...base.eye);
  const rel = E0.clone().sub(T0), d0 = rel.length(), az0 = Math.atan2(rel.x, rel.z), el0 = Math.asin(rel.y / d0);
  return KEYS[o].map(k => {
    if ("eye" in k) return { at: sv(k.at), v: [...k.eye, ...k.target, k.fov, k.sx, k.sy, k.lv], hold: !!k.hold };
    const d = d0 * k.d, az = az0 + THREE.MathUtils.degToRad(k.az), el = el0 + THREE.MathUtils.degToRad(k.el);
    const eye = [T0.x + d * Math.cos(el) * Math.sin(az), T0.y + d * Math.sin(el), T0.z + d * Math.cos(el) * Math.cos(az)];
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base.fov) / 2) * k.fov));
    return { at: sv(k.at), v: [...eye, ...base.target, fov, base.sx + k.sx, base.sy + k.sy, k.lv], hold: !!k.hold };
  });
}
/** Cubic Hermite through the keys (finite-difference tangents, flat at holds): the camera never stops dead. */
function sampleKeys(keys: Resolved[], p: number): MondeShot {
  const n = keys.length;
  let v: number[];
  if (p <= keys[0].at) v = keys[0].v;
  else if (p >= keys[n - 1].at) v = keys[n - 1].v;
  else {
    let i = 0;
    while (p > keys[i + 1].at) i++;
    const k0 = keys[i], k1 = keys[i + 1], dt = k1.at - k0.at, t = (p - k0.at) / dt;
    const tan = (j: number, c: number) => {
      if (keys[j].hold || j <= 0 || j >= n - 1) return 0;
      return (keys[j + 1].v[c] - keys[j - 1].v[c]) / (keys[j + 1].at - keys[j - 1].at);
    };
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
    v = k0.v.map((a, c) => h00 * a + h10 * dt * tan(i, c) + h01 * k1.v[c] + h11 * dt * tan(i + 1, c));
  }
  return { eye: [v[0], v[1], v[2]], target: [v[3], v[4], v[5]], fov: v[6], sx: v[7], sy: v[8], lv: v[9] };
}

/* ── Shaders ──────────────────────────────────────────────────────────────────────────────────────────────── */
const POINT_VS = /* glsl */`
${MONDE_GLSL.pars}
uniform mat4 uHeroVP;
uniform sampler2D uPlate, uHeroDepth;
uniform float uHasPlate, uHasDepth;
uniform vec2 uPlateSize, uDir;
uniform float uFront, uScanCol, uRed, uStandA, uGhost, uXray;
uniform float uScanD, uBand, uHall, uPlot;
uniform vec3 uScanN, uScanC;
uniform float uCond, uCondA, uPenY;
uniform sampler2D uPlate2;
uniform float uHasPlate2, uBuildE, uBuildA;
uniform float uPx, uRef, uHi, uSeed, uShimmer, uBokeh;
uniform float uHalo, uRip, uDense, uLift, uCap;
uniform vec2 uDrift, uRes;
uniform vec3 uPtr;
uniform float uStir;
uniform float uCopyX, uTopY;
in float aPart;
#ifdef STAND
in vec3 aNor;
#endif
#ifdef COND
in vec3 aEnd;
#endif
#ifdef HALL
in float aT;
#endif
out vec3 vCol;
out float vA;
out float vFog;
out float vWave;
${MONDE_GLSL.vertex}
float h1(float n) { return fract(sin(n * 91.3458 + uSeed) * 47453.5453); }
${MONDE_GLSL.palette}
float lin(float d) { float n = .1, f = 260.; float z = d * 2. - 1.; return 2. * n * f / (f + n - z * (f - n)); }
void main() {
  float id = float(gl_VertexID);
  float r1 = h1(id), r2 = h1(id + 17.31), r3 = h1(id + 41.97);
  vec3 p = position;
  float a = 0.; vec3 col = IVORY; float size = uPx; float wv = 0.;
  float scan = dot(p - uScanC, uScanN);
  float rev = smoothstep(uScanD + .3, uScanD - 1.2, scan);            // the wave of the survey has passed this point
  // the wave lives in the points (§9.17): a soft front about 3 m deep, never a line; a glow trails behind it
  float band = exp(-pow((scan - uScanD) / 1.5, 2.)) * uBand;
  float trail = smoothstep(uScanD - 7., uScanD, scan) * rev * uBand;
  float warmTo = step(.84, r2);                                        // a few points warm toward Maison red
#ifdef STAND
  vec3 n = normalize(aNor);
  vec4 hc = uHeroVP * vec4(p, 1.);
  vec2 huv = hc.xy / hc.w * .5 + .5;
  vec4 pc = uHasPlate > .5 ? textureLod(uPlate, huv, 0.) : vec4(IVORY, 1.);
  float seen = 1.;
  if (uHasDepth > .5) {
    float dz = lin(hc.z / hc.w * .5 + .5), sd = lin(textureLod(uHeroDepth, huv, 0.).r);
    seen = 1. - smoothstep(sd + .05, sd + .14, dz);
  }
  // smooth uniform dissolve from photograph into points (no diagonal scan cut)
  float appear = smoothstep(0.0, 0.72, uFront - r1 * 0.28);
  float lifted = smoothstep(0.0, 1.0, uFront);
  // (desktop, client review 5 Dec: « des particules fines et nettes qui épousent le stand »: the lift stays within
  // a few millimetres, uLift .2; phones keep their airier shell)
  p += n * (.015 + .045 * r3) * lifted * uLift;                         // gentle lift along the normal
  float glow = 0.;
  float shade = .42 + .58 * max(dot(n, normalize(vec3(-.26, .74, .62))), 0.);
  bool lacquer = (aPart > 8.5 && aPart < 10.5) || (aPart > 2.5 && aPart < 3.5);
  // a hologram on the night: a warm-white core, lit rather than shaded; the lacquer keeps the Maison's red
  vec3 base = mix(IVORY, WARM, .55) * (.64 + .36 * shade);
  if (lacquer) base = mix(base, LAQUE * (.9 + .28 * shade), uRed);
  col = mix(pc.rgb, base, uScanCol);
  col = mix(col, WARM, min(glow * .85, 1.));
  float heroVis = seen * smoothstep(.25, .6, pc.a);
  float vis = mix(heroVis, seen + (1. - seen) * uXray, uScanCol);
  float ghost = mix(1., .86, uGhost * rev);                             // where the wave has passed the stand settles, still lit
  a = appear * vis * uStandA * ghost * (1. + .6 * glow);
  if (lacquer) a = max(a, .55 * appear * vis * uStandA * uRed);         // the one red stays legible (≥ .5)
  a *= 1. + .6 * band * uGhost;
  a += (band * .3 + trail * .12) * uGhost * (.4 + .6 * seen) * uStandA;
  col = mix(col, mix(WARM, SIGNAL, warmTo * .7), min(band * .75, 1.) * uGhost);
  size = uPx * (1. + .3 * (1. - uScanCol) + .12 * uScanCol + .6 * glow + .3 * band * uGhost);
  wv = max(glow, band * uGhost);
  p += n * .006 * uShimmer * sin(uMondeTime * .9 + r3 * 6.2831);
  // at rest the wave still lives in the points: a slow ring of light leaves the stand and crosses them, and a few
  // points sparkle (never a bar: a soft ring three metres deep, in the points only)
  float ring = exp(-pow((length((p.xz - uScanC.xz) * vec2(1., 1.15)) - mod(uMondeTime * 2.3, 21.)) / 1.5, 2.)) * uRip;
  float tw = pow(.5 + .5 * sin(uMondeTime * (.6 + 1.5 * r2) + r3 * 6.2831), 8.) * uRip;
  a *= 1. + .5 * ring + .6 * tw;
  col = mix(col, lacquer ? mix(LAQUE, SIGNAL, .5) * 1.12 : WARM, min(.6 * ring + .5 * tw, 1.) * uScanCol);
  size *= 1. + .22 * ring + .28 * tw;
  wv = max(wv, ring);
  // « Faire vivre »: ahead of the built plate's rising edge the stand is found again as points, in the built
  // photograph's own colours; the wave lives in them (they swell, deepen and warm), the matter develops behind
  if (uBuildA > 0.) {
    float py = 1. - huv.y;                                              // plate fraction from the top
    float ahead = uBuildE - py + (r1 - .5) * .012;                      // > 0: not built yet
    float there = smoothstep(.34, .1, ahead) * smoothstep(-.035, .004, ahead);
    float bw = exp(-pow((ahead - .035) / .05, 2.));
    vec3 bc = uHasPlate2 > .5 ? textureLod(uPlate2, huv, 0.).rgb : base;
    float ba = uHasPlate2 > .5 ? smoothstep(.2, .6, textureLod(uPlate2, huv, 0.).a) : 1.;
    col = mix(bc * (1. - .22 * bw), mix(VIF, SIGNAL, warmTo * .6), bw * .42);
    a = uBuildA * seen * ba * there * (.5 + .5 * bw);
    size = uPx * (1.1 + .3 * bw);
    p = position + n * (.012 + .03 * r3) * smoothstep(0., .2, ahead);  // lifted off the surface, landing as they develop
    wv = bw;
  }
#ifdef HALO
  // the bloom, by construction: this point's wide, faint, additive halo (see the fragment shader)
  size *= 7.5; a *= (lacquer ? .06 : .085) * uHalo; col = mix(col, WARM, lacquer ? .1 : .25);
#endif
#endif
#ifdef HALL
  // floor .5, aisles .85, the plot (drawn in the one red), columns
  bool plot = aPart > 1.5 && aPart < 2.5;
  // (seen from the hero's own camera the floor is grazed: its plots and aisles are drawn a little stronger, so the
  // hall still reads as a place around the stand)
  float base = aPart < .5 ? .7 : aPart < 1.5 ? 1. : plot ? 1. : .8;
  float rad = length((p.xz - uScanC.xz) * vec2(1., 1.15));
  float fade = 1. - smoothstep(14., 26., rad);
  // found by the wave: each point appears as the front reaches it, brighter (× 1.6) and larger (× 1.3) while it
  // passes, then settles; the trail keeps a soft glow behind the front (≤ 12 %)
  float found = max(rev, band * .9);
  a = uHall * fade * base * found * (1. + .6 * band + .12 * trail);
  col = mix(IVORY * (aPart < .5 ? .9 : 1.), mix(WARM, SIGNAL, warmTo * .75), min(band * .8 + trail * .12, 1.));
  float ring = exp(-pow((rad - mod(uMondeTime * 2.3, 21.)) / 1.5, 2.)) * uRip * rev;
  a *= 1. + .7 * ring;
  col = mix(col, mix(WARM, SIGNAL, warmTo * .5), min(.5 * ring, 1.));
  if (plot) { float drawn = step(aT, uPlot); a = uHall * drawn * .9; col = SIGNAL; }
  size = uPx * (aPart < .5 ? 1.2 : aPart < 1.5 ? 1.5 : plot ? 1.6 : 1.1) * (1. + .3 * band + .2 * ring);
  wv = plot ? 0. : max(band, ring);
#endif
#ifdef COND
  float k = smoothstep(r1 * .45, r1 * .45 + .55, uCond);
  p = mix(p, aEnd, k);
  a = uCondA * (.3 + .7 * k) * smoothstep(uPenY - .3, uPenY + .02, aEnd.y);   // the pen passes: the points give way
  col = mix(IVORY * .92, vec3(1.), k * .5);
  size = uPx * (1.25 - .2 * k);
#endif
  a *= 1. - uShimmer * .22 * (.5 + .5 * sin(uMondeTime * (1.2 + r2 * 1.8) + r3 * 6.2831));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float dist = -mv.z;
  vec4 clip = projectionMatrix * mv;
  clip.xy += uDrift * clamp(uRef / dist, .5, 1.6) * clip.w;
  gl_Position = clip;
  // round sprites, smaller and dimmer with depth, never larger than 6 css px (§9.21 A: no bokeh, nothing streams
  // past the lens); only the hologram's halo is wider, and it is a faint glow, not a sprite one reads
  float css = size * uDense * clamp(uRef / max(dist, 1e-3), .5, uHi) * (.82 + .36 * r2);
#ifdef HALO
  css = min(css, 18.);
#else
  css = min(css, uCap);
#endif
  gl_PointSize = max(css * uMondeDpr, 1.);
  float big = smoothstep(5., 18., css);
  a *= mix(mondeDim(dist, uRef), 1., big);
  a = min(a, mix(1., .35 * clamp(sqrt(14. / css), .45, 1.), big));
  vec2 ndc = clip.xy / clip.w;
  float sx = (ndc.x * .5 + .5) * uRes.x, sy = (.5 - ndc.y * .5) * uRes.y;
  // (6 Dec, « jouer avec les hologrammes ») the pointer is a lens of light on the survey: within ~2 σ (σ 120 css px)
  // the points part a little away from it (≤ 9 px, the near ones more) and warm up; the scroll's speed stirs them
  // (≤ 5 px, each along its own direction) and they settle with it. Nothing on touch, nothing in a still page.
  float lens = 0.;
  if (uPtr.z > .001) {
    vec2 dp = vec2(sx, sy) - uPtr.xy;
    float rr = dot(dp, dp);
    lens = uPtr.z * exp(-rr / 28800.);
    vec2 push = dp * inversesqrt(max(rr, 1.)) * lens * 9. * clamp(uRef / dist, .6, 1.4);
    clip.xy += vec2(push.x, -push.y) * 2. / uRes * clip.w;
  }
  if (uStir > .001) clip.xy += (vec2(r1, r3) * 2. - 1.) * uStir * 10. / uRes * clip.w;
  gl_Position = clip;
  a *= 1. + .9 * lens;
  col = mix(col, WARM, .5 * lens);
  // never loud behind the copy: a soft edge (no vertical step in the bokeh), and already as the lens comes close
  float inCopy = 1. - smoothstep(uCopyX - 48., uCopyX + 72., sx);
  a = min(a, mix(1., mix(1., .2, big), inCopy));
  a *= mix(1., .42, inCopy * smoothstep(2.6, 7., css));
#ifdef HALL
  // the hall's floor thins out under the copy column: the text is read on the night, not on a field of dots
  a *= 1. - .82 * inCopy;
#endif
#ifdef STAND
  // the wall's frame is surveyed densely: seen from inside the stand it must stay a dotted edge, never a white bar
  if (aPart > 6.5 && aPart < 7.5) a *= mix(1., .4, smoothstep(3.2, 9., css));
#endif
  a *= smoothstep(uTopY - 28., uTopY + 36., sy);                       // nothing streaks into the header
  vFog = mondeFog(dist);
  vCol = col;
  vWave = wv;
  vA = clamp(a, 0., 1.);
  if (vA < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;
const POINT_FS = /* glsl */`
precision highp float;
${MONDE_GLSL.pars}
in vec3 vCol; in float vA; in float vFog; in float vWave;
uniform float uHolo, uCrisp;
out vec4 outColor;
${MONDE_GLSL.fragment}
${MONDE_GLSL.holo}
// the same finish as mondeHoloPoint with a sharper rim: full ink to .37 of the radius, gone at .5 (round, never a square)
vec4 holoCrisp(vec2 pc, vec3 c, float va, float fog, float holo, float wave) {
  float a = smoothstep(.5, .37, length(pc - .5)) * va;
  if (a < .003) return vec4(0.);
  float line = step(.5, fract(gl_FragCoord.y / (4. * uMondeDpr)));
  a *= 1. - .04 * holo * line;
  float rim = (pc.x - .5) * 2.;
  vec3 col = c * vec3(1. + .16 * rim * holo * (.5 + wave), 1., 1. - .16 * rim * holo * (.5 + wave));
  return mondeOut(col, a, fog);
}
void main() {
#ifdef HALO
  // a gaussian of light, added to what is there (rgb only: the night under it is the page's own ground)
  float ha = mondeHalo(gl_PointCoord, vA, vFog);
  if (ha < .002) discard;
  outColor = vec4(vCol * ha, 0.);
  return;
#endif
  // the hologram's finish, on the points only (monde.ts MONDE_GLSL.holo, shared with the gallery)
  // desktop: a crisper rim (the soft band .3 → .5 of the radius becomes .37 → .5), the same finish otherwise
  vec4 o = uCrisp > .5 ? holoCrisp(gl_PointCoord, vCol, vA, vFog, uHolo, vWave) : mondeHoloPoint(gl_PointCoord, vCol, vA, vFog, uHolo, vWave);
  if (o.a <= 0.) discard;
  outColor = o;
}`;
const SPLAT_VS = /* glsl */`
uniform mat4 uHeroVP; uniform float uHero, uPx, uPush;
void main() {
  if (uHero > .5) { gl_Position = uHeroVP * vec4(position, 1.); gl_PointSize = uPx; return; }
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  mv.xyz += normalize(mv.xyz) * uPush;
  gl_Position = projectionMatrix * mv; gl_PointSize = uPx;
}`;
const SPLAT_FS = /* glsl */`
precision highp float; out vec4 outColor;
void main() { if (length(gl_PointCoord - .5) > .5) discard; outColor = vec4(0.); }`;
/** The hall around the plot: its floor, the plots and their aisles, a few columns (a survey, not a real venue).
 *  aT: the plot outline's place along its perimeter (it draws itself), random elsewhere. */
function buildHall(spacing: number, step: number) {
  const pos: number[] = [], part: number[] = [], t: number[] = [];
  const C = [0, -0.5];
  let s = 97;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let x = -27; x <= 27; x += spacing) for (let z = -24; z <= 22; z += spacing) {
    const jx = x + (r() - 0.5) * spacing * 0.9, jz = z + (r() - 0.5) * spacing * 0.9;
    if ((jx / 27) ** 2 + ((jz - C[1]) / 23) ** 2 > 1) continue;
    pos.push(jx, 0.004, jz); part.push(0); t.push(r());
  }
  const rect = (x0: number, z0: number, x1: number, z1: number, st: number, kind: number) => {
    const sides = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
    const per = 2 * (Math.abs(x1 - x0) + Math.abs(z1 - z0));
    let acc = 0;
    for (const [a, b, c, d] of sides) {
      const L = Math.hypot(c - a, d - b), n = Math.ceil(L / st);
      for (let i = 0; i < n; i++) { const u = i / n; pos.push(a + (c - a) * u, 0.008, b + (d - b) * u); part.push(kind); t.push(kind === 2 ? (acc + L * u) / per : r()); }
      acc += L;
    }
  };
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const cx = i * 10.1, cz = C[1] + j * 7.5;
    if ((cx / 26) ** 2 + ((cz - C[1]) / 21) ** 2 > 1.1) continue;
    if (i === 0 && j === 0) { rect(-4.2, cz - 2.8, 4.2, cz + 2.8, step * 0.4, 2); continue; }
    if (((i + 5) * 7 + (j + 5) * 3) % 3 === 0) { rect(cx - 3.3, cz - 2, cx, cz + 2, step, 1); rect(cx, cz - 2, cx + 3.3, cz + 2, step, 1); }
    else rect(cx - 3.3, cz - 2, cx + 3.3, cz + 2, step, 1);
  }
  // six columns, 4.6 m: they read as the hall's structure, never as streaks into the header
  for (const [x, z] of [[-15.15, C[1] - 3.75], [15.15, C[1] - 3.75], [-15.15, C[1] - 11.25], [15.15, C[1] - 11.25], [-5.05, C[1] - 11.25], [5.05, C[1] - 11.25]]) {
    for (let y = 0; y < 4.6; y += step * 0.9) for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [0.22, 0.22], [-0.22, 0.22]]) { pos.push(x + dx, y, z + dz); part.push(3); t.push(r()); }
  }
  return { pos: new Float32Array(pos), part: new Float32Array(part), t: new Float32Array(t) };
}

/** The line material, patched so it turns ink exactly where the house fold has brought the day (per pixel). */
function inkLine(monde: Monde, o: { width: number; opacity: number; dashed?: boolean }) {
  const m = new LineMaterial({ linewidth: o.width, worldUnits: false, transparent: true, opacity: o.opacity, depthTest: true, depthWrite: false, dashed: !!o.dashed });
  m.color.copy(monde.color(0xF3EEE6));
  const u = { uInk: { value: new THREE.Vector3(21 / 255, 24 / 255, 31 / 255) }, uFoldC: { value: new THREE.Vector2() }, uFoldR: { value: new THREE.Vector2(1, 1) }, uFoldF: { value: 0.1 }, uFoldOn: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace("uniform float linewidth;", "uniform float linewidth;\nuniform vec3 uInk; uniform vec2 uFoldC, uFoldR; uniform float uFoldF, uFoldOn;")
      .replace("gl_FragColor = vec4( diffuseColor.rgb, alpha );", `
        float inDay = (1. - smoothstep(1. - uFoldF, 1., length((gl_FragCoord.xy - uFoldC) / uFoldR))) * uFoldOn;
        gl_FragColor = vec4( mix(diffuseColor.rgb, uInk, inDay), alpha );`);
  };
  m.customProgramCacheKey = () => `releve-ink-${o.dashed ? 1 : 0}`;
  return { m, u };
}

/* ── The stage ──────────────────────────────────────────────────────────────────────────────────────────────── */

async function loadSurvey(base: string, phone: boolean, signal?: AbortSignal) {
  const get = (f: string) => fetch(base + f, { signal });
  const meta = await (await get("releve.json")).json() as {
    box: { min: V3; max: V3 }; count: Record<string, number>;
    core: Record<string, [number, number, string]>; plus: Record<string, [number, number, string]>;
    cotes: { from: V3; to: V3; label: string; key: string }[];
  };
  const [core, plus] = await Promise.all([get("releve-core.bin").then(r => r.arrayBuffer()), phone ? Promise.resolve(null) : get("releve-plus.bin").then(r => r.arrayBuffer())]);
  const TYPES = { Int16Array, Int8Array, Uint8Array } as const;
  const view = (buf: ArrayBuffer, off: Record<string, [number, number, string]>, name: string) => {
    const [o, len, type] = off[name];
    return new TYPES[type as keyof typeof TYPES](buf, o, len);
  };
  const { min, max } = meta.box;
  const deq = (q: ArrayLike<number>, out = new Float32Array(q.length), at = 0) => {
    for (let i = 0; i < q.length; i++) { const k = i % 3; out[at + i] = ((q[i] + 32767) / 65534) * (max[k] - min[k]) + min[k]; }
    return out;
  };
  const join = (name: string, dequant: boolean) => {
    const a = view(core, meta.core, name), b = plus && meta.plus[name] ? view(plus, meta.plus, name) : null;
    if (dequant) { const out = new Float32Array(a.length + (b?.length ?? 0)); deq(a, out, 0); if (b) deq(b, out, a.length); return out; }
    const Ctor = a.constructor as Int8ArrayConstructor | Uint8ArrayConstructor;
    const out = new Ctor(a.length + (b?.length ?? 0)); out.set(a as never); if (b) out.set(b as never, a.length); return out;
  };
  return {
    meta,
    cloudPos: join("cloudPos", true), cloudNor: join("cloudNor", false) as Int8Array, cloudPart: join("cloudPart", false) as Uint8Array,
    condStart: join("condStart", true), condEnd: join("condEnd", true), condPart: join("condPart", false) as Uint8Array,
    linesMain: deq(view(core, meta.core, "linesMain")), linesDetail: deq(view(core, meta.core, "linesDetail")),
    linesSilL: deq(view(core, meta.core, "linesSilL")), linesSilP: deq(view(core, meta.core, "linesSilP")),
  };
}
type SurveyData = Awaited<ReturnType<typeof loadSurvey>>;

export async function mountReleve(monde: Monde, opts: ReleveOptions): Promise<Releve> {
  const o = opts.orientation, phone = opts.phone, geo = PLATE[o];
  const keys = resolveKeys(o);
  const renderer = monde.renderer;
  const root = new THREE.Group();
  root.name = "releve";
  // (6 Dec. 2026, night) drawn only once its programs are linked (compileAsync below): the world's first frames drew it
  // while they were still compiling and waited for them (43 + 95 + 31 ms, cold profile, desktop)
  root.visible = false;
  let isReady = false, disposed = false;
  let last: ReleveInput | null = null, lastP = -1, wasDrawn = false, drawnAt = 0;
  const out: ReleveOutput = { cotes: [], drawn: false };

  // shared uniforms of the three point layers (one object per uniform: written once per frame)
  const U = {
    uHeroVP: { value: new THREE.Matrix4() }, uPlate: { value: null as THREE.Texture | null }, uHeroDepth: { value: null as THREE.Texture | null },
    uHasPlate: { value: 0 }, uHasDepth: { value: 0 },
    uPlateSize: { value: new THREE.Vector2(geo.frame[0], geo.frame[1]) }, uDir: { value: new THREE.Vector2(FRONT_DIR[0], FRONT_DIR[1]) },
    uFront: { value: -1e5 }, uScanCol: { value: 0 }, uRed: { value: 0 }, uStandA: { value: 1 }, uGhost: { value: 0 }, uXray: { value: 0.3 },
    uScanD: { value: -99 }, uBand: { value: 0 }, uHall: { value: 0 }, uPlot: { value: 0 },
    uScanN: { value: new THREE.Vector3(0, 0, -1) }, uScanC: { value: new THREE.Vector3(0, 0, -0.5) },
    uCond: { value: 0 }, uCondA: { value: 0 }, uPenY: { value: -9 },
    uPlate2: { value: null as THREE.Texture | null }, uHasPlate2: { value: 0 }, uBuildE: { value: 2 }, uBuildA: { value: 0 }, uHolo: { value: 0 },
    uRef: { value: 26.7 }, uHi: { value: 1.6 }, uShimmer: { value: 0 }, uBokeh: { value: 0 },
    uHalo: { value: 0 }, uRip: { value: 0 }, uDense: { value: 1 },
    // desktop: fine and sharp points on the stand's own surfaces (phones keep their size and their bloom)
    uLift: { value: phone ? 1 : 0.2 }, uCap: { value: phone ? 6 : 3.0 }, uCrisp: { value: phone ? 0 : 1 },
    uDrift: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) }, uCopyX: { value: 0 }, uTopY: { value: 0 },
    uPtr: { value: new THREE.Vector3() }, uStir: { value: 0 },
  };
  const pointMat = (define: string, px: number, seed: number) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: POINT_VS, fragmentShader: POINT_FS,
    uniforms: { ...monde.uniforms, ...U, uPx: { value: px }, uSeed: { value: seed } }, defines: { [define]: 1 },
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });

  let G: null | {
    stand: THREE.Points; halo: THREE.Points; hall: THREE.Points; cond: THREE.Points; occ: THREE.Points;
    lines: LineSegments2; hidden: LineSegments2; detail: LineSegments2;
    ink: ReturnType<typeof inkLine>[]; splatU: { uPx: { value: number }; uHero: { value: number }; uPush: { value: number } };
    mats: THREE.Material[]; geos: THREE.BufferGeometry[]; nLines: number; nDetail: number; penY: Float32Array;
    nStand: number; nHall: number; nCond: number; scanRange: [number, number]; rt: THREE.WebGLRenderTarget; tex: THREE.Texture | null; tex2: THREE.Texture | null;
    cotes: { from: V3; to: V3; label: string; key: string }[];
  } = null;

  function build(sv_: SurveyData) {
    // the stand's survey
    const nStand = sv_.cloudPos.length / 3;
    const gS = new THREE.BufferGeometry();
    gS.setAttribute("position", new THREE.BufferAttribute(sv_.cloudPos, 3));
    gS.setAttribute("aNor", new THREE.BufferAttribute(sv_.cloudNor, 3, true));
    gS.setAttribute("aPart", new THREE.BufferAttribute(Float32Array.from(sv_.cloudPart), 1));
    const mS = pointMat("STAND", phone ? 2.0 : 1.45, 0);
    const stand = new THREE.Points(gS, mS); stand.frustumCulled = false; stand.renderOrder = 3;
    // the hologram's bloom: the same cloud drawn once more as wide additive halos, one point in five (one in ten
    // on phones). The cloud is shuffled (any prefix is uniform), so the halo has its own geometry over the same
    // buffers with a short draw range. Rgb is added, alpha is left alone: the page's night shows through.
    const gHalo = new THREE.BufferGeometry();
    gHalo.setAttribute("position", gS.getAttribute("position"));
    gHalo.setAttribute("aNor", gS.getAttribute("aNor"));
    gHalo.setAttribute("aPart", gS.getAttribute("aPart"));
    gHalo.setDrawRange(0, Math.floor(nStand * (phone ? 0.1 : 0.2)));
    const mHalo = pointMat("STAND", phone ? 2.0 : 1.85, 0);
    mHalo.defines.HALO = 1;
    mHalo.blendSrc = THREE.OneFactor; mHalo.blendDst = THREE.OneFactor;
    mHalo.blendSrcAlpha = THREE.ZeroFactor; mHalo.blendDstAlpha = THREE.OneFactor;
    const halo = new THREE.Points(gHalo, mHalo); halo.frustumCulled = false; halo.renderOrder = 2.5; halo.visible = false;
    // the hall
    const hallData = buildHall(phone ? 0.5 : 0.34, phone ? 0.11 : 0.075);
    const gH = new THREE.BufferGeometry();
    gH.setAttribute("position", new THREE.BufferAttribute(hallData.pos, 3));
    gH.setAttribute("aPart", new THREE.BufferAttribute(hallData.part, 1));
    gH.setAttribute("aT", new THREE.BufferAttribute(hallData.t, 1));
    const mH = pointMat("HALL", phone ? 1.8 : 1.6, 3.1);
    const hall = new THREE.Points(gH, mH); hall.frustumCulled = false; hall.renderOrder = 2;
    // the points that condense onto the drawing
    const nCond = sv_.condStart.length / 3;
    const gC = new THREE.BufferGeometry();
    gC.setAttribute("position", new THREE.BufferAttribute(sv_.condStart, 3));
    gC.setAttribute("aEnd", new THREE.BufferAttribute(sv_.condEnd, 3));
    gC.setAttribute("aPart", new THREE.BufferAttribute(Float32Array.from(sv_.condPart), 1));
    const mC = pointMat("COND", phone ? 1.7 : 1.55, 7.7);
    const cond = new THREE.Points(gC, mC); cond.frustumCulled = false; cond.renderOrder = 4;
    // depth of the stand as splats: the occluder of the drawing (and, once, the hero visibility)
    const splatU = { uHeroVP: U.uHeroVP, uHero: { value: 0 }, uPx: { value: 4 }, uPush: { value: 0.05 } };
    const mSplat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SPLAT_VS, fragmentShader: SPLAT_FS, uniforms: splatU, colorWrite: false, depthWrite: true, depthTest: true });
    const occ = new THREE.Points(gS, mSplat); occ.frustumCulled = false; occ.renderOrder = 0; occ.visible = false;
    // the drawing: main edges and this camera's silhouettes, interleaved by height for the pen (floor up)
    const sil = o === "p" ? sv_.linesSilP : sv_.linesSilL;
    const all = new Float32Array(sv_.linesMain.length + sil.length);
    all.set(sv_.linesMain, 0); all.set(sil, sv_.linesMain.length);
    const order: number[] = [];
    for (let i = 0; i < all.length; i += 6) order.push(i);
    order.sort((a, b) => Math.min(all[a + 1], all[a + 4]) - Math.min(all[b + 1], all[b + 4]));
    const sorted = new Float32Array(all.length), penY = new Float32Array(order.length);
    order.forEach((s, j) => { sorted.set(all.subarray(s, s + 6), j * 6); penY[j] = Math.min(all[s + 1], all[s + 4]); });
    const gL = new LineSegmentsGeometry().setPositions(sorted);
    const gD = new LineSegmentsGeometry().setPositions(sv_.linesDetail);
    const inkMain = inkLine(monde, { width: 1.25, opacity: 0.95 });
    const inkHidden = inkLine(monde, { width: 1, opacity: 0.18, dashed: true });
    const inkDetail = inkLine(monde, { width: 0.8, opacity: 0.28 });
    inkHidden.m.depthFunc = THREE.GreaterDepth;
    const lines = new LineSegments2(gL, inkMain.m), hidden = new LineSegments2(gL, inkHidden.m), detail = new LineSegments2(gD, inkDetail.m);
    hidden.computeLineDistances();
    for (const l of [lines, hidden, detail]) { l.frustumCulled = false; l.renderOrder = 1; l.visible = false; }
    root.add(occ, lines, hidden, detail, hall, halo, stand, cond);

    // the wave's direction: across the screen at the « Écouter » key, a front parallel to the screen's horizon
    const kS = sampleKeys(keys, sv(220));
    const fwd = new THREE.Vector3(kS.target[0] - kS.eye[0], 0, kS.target[2] - kS.eye[2]).normalize();
    U.uScanN.value.copy(fwd);
    let dmin = 1e9, dmax = -1e9;
    for (let i = 0; i < hallData.pos.length; i += 3) { const d = hallData.pos[i] * fwd.x + (hallData.pos[i + 2] + 0.5) * fwd.z; if (d < dmin) dmin = d; if (d > dmax) dmax = d; }

    // hero visibility: the stand's depth seen by the hero camera (splats), once
    const heroCam = new THREE.PerspectiveCamera();
    placeHero(heroCam, geo.shot, geo.frame[0] / geo.frame[1]);
    U.uHeroVP.value.multiplyMatrices(heroCam.projectionMatrix, heroCam.matrixWorldInverse);
    const dw = o === "p" ? 560 : 1280, dh = Math.round((dw * geo.frame[1]) / geo.frame[0]);
    const rt = new THREE.WebGLRenderTarget(dw, dh, { depthBuffer: true });
    rt.depthTexture = new THREE.DepthTexture(dw, dh);
    const dScene = new THREE.Scene();
    const dPts = new THREE.Points(gS, mSplat); dPts.frustumCulled = false; dScene.add(dPts);
    splatU.uHero.value = 1; splatU.uPx.value = o === "p" ? 2.6 : 3.2;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(dScene, heroCam); renderer.setRenderTarget(prev);
    splatU.uHero.value = 0;
    dScene.remove(dPts);
    U.uHeroDepth.value = rt.depthTexture; U.uHasDepth.value = 1;

    G = {
      stand, halo, hall, cond, occ, lines, hidden, detail, ink: [inkMain, inkHidden, inkDetail], splatU,
      mats: [mS, mHalo, mH, mC, mSplat, inkMain.m, inkHidden.m, inkDetail.m], geos: [gS, gHalo, gH, gC, gL, gD],
      nLines: sorted.length / 6, nDetail: sv_.linesDetail.length / 6, penY, nStand, nHall: hallData.pos.length / 3, nCond,
      scanRange: [dmin - 3, dmax + 3], rt, tex: null, tex2: null, cotes: sv_.meta.cotes,
    };
    applyQuality(monde.quality);
  }

  const built = () => G;

  function applyQuality(q: Quality) {
    if (!G) return;
    G.stand.geometry.setDrawRange(0, Math.floor(G.nStand * q.points));
    G.hall.geometry.setDrawRange(0, Math.floor(G.nHall * q.points));
    G.cond.geometry.setDrawRange(0, Math.floor(G.nCond * q.points));
    // fewer points are each a little larger (the same light on screen); the bloom is a luxury of level 0
    U.uDense.value = 1 / Math.sqrt(Math.max(0.25, q.points));
    // (the bloom is a phone's luxury now: on a desktop it blurred the stand into large soft dots)
    haloOn = q.level === 0 && phone;
  }

  let haloOn = true;
  let pendingBuild: HTMLImageElement | null = null;
  const ready = (async () => {
    const data = await loadSurvey(opts.base, phone, opts.signal);
    if (disposed) return;
    build(data);
    if (opts.plate) {
      if (!opts.plate.complete || !opts.plate.naturalWidth) await opts.plate.decode().catch(() => {});
      // (decoded off the main thread: textureFromBitmap)
      const tex = await textureFromBitmap(opts.plate, phone ? 960 : 1280, renderer);
      const g = built();
      if (tex && (disposed || !g)) tex.dispose();
      else if (tex && g) { g.tex = tex; U.uPlate.value = tex; U.uHasPlate.value = 1; renderer.initTexture(tex); }
    }
    if (disposed || !built()) return;
    if (pendingBuild) setBuildPlate(pendingBuild);
    // (6 Dec. 2026, late evening) compiled off the main thread, as the gallery's (one synchronous compile froze the
    // page at the idle mount)
    await renderer.compileAsync(root, monde.camera).catch(() => {});
    if (disposed) return;
    root.visible = true;
    isReady = true;
  })();

  let buildLoading = false;
  function setBuildPlate(img: HTMLImageElement) {
    const g = built();
    if (!g) { pendingBuild = img; return; }
    if (g.tex2 || buildLoading || disposed || !img.complete || !img.naturalWidth) return;
    buildLoading = true;
    // (decoded off the main thread, then uploaded now, while the visitor reads: never in the middle of the glide to
    // « Faire vivre », where its first use used to cost the frames of a texture upload and its mipmaps)
    void textureFromBitmap(img, phone ? 960 : 1280, renderer).then(tex => {
      buildLoading = false;
      const g2 = built();
      if (!tex) return;
      if (disposed || !g2 || g2.tex2) { tex.dispose(); return; }
      g2.tex2 = tex; U.uPlate2.value = tex; U.uHasPlate2.value = 1; renderer.initTexture(tex);
    });
  }

  const removeLayer = monde.addLayer("releve", {
    object: root,
    update() { if (last) apply(last); return false; },
    quality: applyQuality,
    dispose() { teardown(); },
  }, "releve");
  // The survey's shimmer keeps the holds alive (§9.17: never a dead frame). While the film moves, every tick draws;
  // once the scroll has rested (no new frame from the film for .4 s) the shimmer is drawn one tick in two: half the
  // GPU work at rest (§9.13.4), and a shimmer this slow shows no difference.
  let restSkip = false;
  const offFrame = monde.onFrame(() => {
    if (!last || !isReady || surveyAt(last.p).shimmer <= 0) return false;
    if (performance.now() - drawnAt < 400) return true;
    restSkip = !restSkip;
    return restSkip;
  });

  const _v = new THREE.Vector3();
  const project = (v: V3, W: number, H: number): [number, number] => {
    _v.set(v[0], v[1], v[2]).project(monde.camera);
    return [((_v.x + 1) / 2) * W, ((1 - _v.y) / 2) * H];
  };
  const glide = (t: number) => { // mm-glide (.45, 0, .2, 1), close enough for geometry
    const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
    let lo = 0, hi = 1, u = x;
    for (let i = 0; i < 18; i++) { u = (lo + hi) / 2; const bx = 3 * u * (1 - u) ** 2 * 0.45 + 3 * u * u * (1 - u) * 0.2 + u ** 3; if (bx < x) lo = u; else hi = u; }
    return 3 * u * u * (1 - u) + u ** 3;
  };

  /** Writes the frame state (camera, uniforms, visibility). No render. */
  function apply(inp: ReleveInput) {
    if (!G || !isReady) { out.drawn = false; out.cotes = []; return; }
    const { W, H } = monde.size;
    const u: Survey = surveyAt(inp.p);
    const shot = sampleKeys(keys, inp.p);
    monde.place(shot, inp.rect);
    // the world's fog: the night of the survey fades its far points to transparency
    monde.uniforms.uFogOn.value = 0; monde.uniforms.uFogNear.value = 48; monde.uniforms.uFogFar.value = 90;

    U.uFront.value = glide(u.front);
    U.uScanCol.value = glide(u.scanCol);
    U.uRed.value = u.portiqueRed;
    // the survey's cloud gives way as its points arrive on the edges (in place: nothing streams past the lens)
    U.uStandA.value = 1 - u.standOut;
    U.uGhost.value = u.ghost;
    U.uXray.value = 0.3 + 0.25 * u.ghost;
    U.uScanD.value = G.scanRange[0] + (G.scanRange[1] - G.scanRange[0]) * u.scan;
    U.uBand.value = u.band;
    U.uHall.value = u.hall;
    U.uPlot.value = u.plotDraw * (1 - span(inp.p, SCORE.plot[2], SCORE.plot[3]));
    U.uCond.value = u.cond; U.uCondA.value = u.condA;
    U.uShimmer.value = u.shimmer;
    // the hologram at rest: the ring of light and the sparkle (only while the survey is a survey), and its bloom
    U.uRip.value = u.shimmer * glide(u.scanCol);
    U.uHalo.value = haloOn ? u.halo : 0;
    // « Faire vivre »: the built plate's rising edge, in plate fraction (the DOM mask's own edge), and the points'
    // presence ahead of it (in with the first centimetres, gone as the stand stands whole)
    const bE = glide(u.build);
    U.uBuildE.value = (geo.standBox[3] / geo.frame[1] + 0.06) + ((geo.standBox[1] / geo.frame[1] - 0.06) - (geo.standBox[3] / geo.frame[1] + 0.06)) * bE;
    U.uBuildA.value = u.build > 0 && u.build < 1 ? Math.min(1, u.build / 0.05, (1 - u.build) / 0.08) : 0;
    U.uHolo.value = Math.max(u.shimmer, u.band, U.uBuildA.value);
    U.uHi.value = 1.6;
    U.uRes.value.set(W, H);
    U.uCopyX.value = inp.copyRight;
    U.uTopY.value = inp.topFade;
    U.uDrift.value.set((inp.drift[0] * 2) / W, (-inp.drift[1] * 2) / H);
    U.uPtr.value.set(inp.ptr?.[0] ?? 0, inp.ptr?.[1] ?? 0, inp.ptr?.[2] ?? 0);
    U.uStir.value = inp.stir ?? 0;

    G.stand.visible = (u.front > 0 && U.uStandA.value > 0) || U.uBuildA.value > 0;
    G.halo.visible = U.uHalo.value > 0.004 && U.uStandA.value > 0 && U.uBuildA.value <= 0;
    G.hall.visible = u.hall > 0;
    G.cond.visible = u.condA > 0;

    // the drawing: the pen from the floor up; hidden lines dashed; ink where the fold has brought the day
    const lineO = u.lines * (u.draw > 0 ? 1 : 0);
    G.lines.visible = G.occ.visible = lineO > 0;
    G.detail.visible = lineO > 0 && u.detail > 0;
    G.hidden.visible = lineO > 0 && u.hidden > 0;
    if (lineO > 0) {
      const nl = Math.max(1, Math.round(G.nLines * glide(u.draw)));
      (G.lines.geometry as LineSegmentsGeometry).instanceCount = nl;
      (G.detail.geometry as LineSegmentsGeometry).instanceCount = Math.max(0, Math.round(G.nDetail * glide(u.detail)));
      U.uPenY.value = u.draw >= 1 ? 99 : G.penY[Math.min(G.penY.length - 1, nl - 1)];
      const [main, hid, det] = G.ink;
      main.m.opacity = 0.95 * lineO; hid.m.opacity = 0.18 * lineO * u.hidden; det.m.opacity = 0.28 * lineO;
      // dashes 6/4 px: world length of a pixel at the stand
      const dist = Math.hypot(shot.eye[0] - shot.target[0], shot.eye[1] - shot.target[1], shot.eye[2] - shot.target[2]);
      const mPerPx = (2 * dist * Math.tan(THREE.MathUtils.degToRad(shot.fov) / 2)) / Math.max(1, inp.rect.h);
      hid.m.dashSize = 6 * mPerPx; hid.m.gapSize = 4 * mPerPx;
      const dpr = monde.size.dpr;
      for (const k of G.ink) {
        k.m.resolution.set(W, H);
        if (inp.fold) {
          k.u.uFoldOn.value = 1;
          k.u.uFoldC.value.set(inp.fold.cx * dpr, (H - inp.fold.cy) * dpr);
          k.u.uFoldR.value.set(inp.fold.rx * dpr, inp.fold.ry * dpr);
          k.u.uFoldF.value = inp.fold.feather;
        } else k.u.uFoldOn.value = 0;
      }
      G.splatU.uPx.value = (phone ? 3.2 : 4.2) * dpr;
    } else U.uPenY.value = -9;

    // the measured cotes (§9.13.1: « 6,60 m » and « 3,14 m » from buildStand().measures), on screen
    out.cotes = u.cotes > 0 && u.cotesO > 0 ? G.cotes.map(c => ({ a: project(c.from, W, H), b: project(c.to, W, H), key: c.key, label: c.label })) : [];
    out.drawn = G.stand.visible || G.hall.visible || G.cond.visible || G.lines.visible;
  }

  function draw(inp: ReleveInput): ReleveOutput {
    // (the film moved: the scroll, or the pointer's drift)
    if (!last || inp.p !== lastP || inp.drift[0] !== last.drift[0] || inp.drift[1] !== last.drift[1]) drawnAt = performance.now();
    last = inp;
    if (!isReady || disposed) { out.drawn = false; out.cotes = []; return out; }
    lastP = inp.p;
    apply(inp);
    // render while something of the survey is on screen, and once more to clear it; never at rest elsewhere
    if (out.drawn || wasDrawn) monde.renderNow();
    wasDrawn = out.drawn;
    return out;
  }

  async function still(kind: "points" | "traits", w: number, h: number) {
    await ready;
    if (!G) throw new Error("releve: no data");
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d")!;
    const keep = { ...monde.size };
    const sized = monde as unknown as { size: { W: number; H: number; dpr: number } };
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    sized.size = { W: w, H: h, dpr: 1 };
    monde.uniforms.uMondeDpr.value = 1;
    const p = kind === "points" ? sv(214) : sv(345);
    // the plate frame placed so the stand's box sits centred in the still (the survey wider, the drawing closer)
    const b = geo.standBox, bw = b[2] - b[0], bh = b[3] - b[1];
    const k = Math.min((w * (kind === "points" ? 0.64 : 0.8)) / bw, (h * (kind === "points" ? 0.5 : 0.72)) / bh);
    const cx = w / 2, cy = h * (kind === "points" ? 0.54 : 0.5);
    const rect = { x: cx - k * (b[0] + bw / 2), y: cy - k * (b[1] + bh / 2), w: k * geo.frame[0], h: k * geo.frame[1] };
    apply({ p, rect, drift: [0, 0], copyRight: 0, topFade: 0, fold: null });
    // a still is seen longer than a frame: the survey a little denser and brighter (sprites as at DPR 1.5)
    if (kind === "points") { U.uBand.value = 0; U.uShimmer.value = 0; U.uRip.value = 0; U.uHolo.value = 0; U.uScanD.value = G.scanRange[1]; U.uGhost.value = 0.45; U.uHalo.value = 1; G.halo.visible = true; monde.uniforms.uMondeDpr.value = 1.5; }
    if (kind === "traits") {
      (G.lines.geometry as LineSegmentsGeometry).instanceCount = G.nLines; (G.detail.geometry as LineSegmentsGeometry).instanceCount = G.nDetail;
      G.cond.visible = false; G.stand.visible = false; G.halo.visible = false; U.uPenY.value = 99;
      for (const k of G.ink) k.m.resolution.set(w, h);
    }
    renderer.render(monde.scene, monde.camera);
    ctx.fillStyle = "#0E0E10"; ctx.fillRect(0, 0, w, h);
    const grd = ctx.createRadialGradient(w * 0.18, -h * 0.08, 0, w * 0.18, -h * 0.08, w * 0.8);
    grd.addColorStop(0, "rgba(255,236,214,.055)"); grd.addColorStop(1, "rgba(255,236,214,0)");
    ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(renderer.domElement, 0, 0);
    const cotes = kind === "traits" ? G.cotes.map(cc => ({ a: project(cc.from, w, h), b: project(cc.to, w, h), label: cc.label })) : [];
    renderer.setPixelRatio(keep.dpr); renderer.setSize(keep.W, keep.H, false);
    sized.size = keep;
    monde.uniforms.uMondeDpr.value = keep.dpr;
    if (cotes.length) {
      ctx.strokeStyle = "rgba(243,238,230,.78)"; ctx.fillStyle = "rgba(243,238,230,.9)"; ctx.lineWidth = 1.4;
      ctx.font = `500 ${Math.round(w / 64)}px "MM Sans", system-ui, sans-serif`;
      for (const cc of cotes) {
        const dx = cc.b[0] - cc.a[0], dy = cc.b[1] - cc.a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        const tx = (ux * Math.cos(Math.PI * 0.75) - uy * Math.sin(Math.PI * 0.75)) * 8, ty = (ux * Math.sin(Math.PI * 0.75) + uy * Math.cos(Math.PI * 0.75)) * 8;
        ctx.beginPath(); ctx.moveTo(...cc.a); ctx.lineTo(...cc.b);
        for (const at of [cc.a, cc.b]) { ctx.moveTo(at[0] - tx, at[1] - ty); ctx.lineTo(at[0] + tx, at[1] + ty); }
        ctx.stroke();
        const vertical = Math.abs(uy) > Math.abs(ux), mid = [(cc.a[0] + cc.b[0]) / 2, (cc.a[1] + cc.b[1]) / 2];
        ctx.textAlign = vertical ? "right" : "center"; ctx.textBaseline = vertical ? "middle" : "top";
        ctx.fillText(cc.label, mid[0] + (vertical ? -16 : 0), mid[1] + (vertical ? 0 : 14));
      }
    }
    last = null; lastP = -1;
    return c;
  }

  function teardown() {
    if (disposed) return;
    disposed = true;
    offFrame();
    if (G) {
      for (const m of G.mats) m.dispose();
      for (const g of G.geos) g.dispose();
      G.rt.depthTexture?.dispose(); G.rt.dispose();
      G.tex?.dispose(); G.tex2?.dispose();
      G = null;
    }
    root.clear();
  }

  return {
    ready,
    get isReady() { return isReady; },
    draw,
    setBuildPlate,
    still,
    state: () => ({
      ready: isReady, orientation: o,
      points: G ? { stand: G.stand.geometry.drawRange.count === Infinity ? G.nStand : G.stand.geometry.drawRange.count, hall: G.nHall, cond: G.nCond, lines: G.nLines, detail: G.nDetail } : null,
      calls: renderer.info.render.calls, quality: monde.quality,
    }),
    dispose() { removeLayer(); },
  };
}

/** The hero camera exactly (no rect): its projection gives each point its plate pixel. */
function placeHero(cam: THREE.PerspectiveCamera, s: Shot, aspect: number) {
  cam.fov = s.fov; cam.aspect = aspect; cam.near = 0.1; cam.far = 260;
  cam.position.set(...s.eye); cam.up.set(0, 1, 0);
  cam.lookAt(s.target[0], s.eye[1], s.target[2]);
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const proj = new THREE.Vector3(...s.target).project(cam);
  const P = cam.projectionMatrix.elements;
  P[8] = -(s.sx - proj.x); P[9] = -(s.sy - proj.y);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  return cam;
}
