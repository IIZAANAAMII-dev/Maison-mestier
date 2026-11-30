// « La galerie des ateliers » v2 (direction §9.16, which replaces §9.13.2; §9.13, §9.14, §9.15). A stage of the home's
// ONE world (./monde.ts): the eight ateliers as sixteen rounded cards, each atelier's photograph (matière) and its
// house drawing (traits, ink on paper), truly bent on a large cylinder in the vertex shader, in two staggered rows
// with varied sizes, floating in the porcelain space with fog, depth-dimmed colour and a lens that softens the far
// side, seen slightly from below the ring's equator so its curve reads. A faint contact shadow on the floor gives
// the ring a place. One key light from the upper left draws a soft sheen across each card as it turns under it.
//
// The home's signature reveal, points → matière (§9.17): every card is first a cloud of points of its own picture's
// colours (the world's shared round sprites, lifted a few centimetres off the cylinder), and develops into its
// photograph as it reaches the front. No bar, no band: the wave lives in the points, which swell, brighten and warm
// as it passes, land on the card and join into the picture. The far side of the ring stays a hologram of points.
//
//   const g = mountGalerie(monde, { cards, phone });   // after monde.mountStage(el, "galerie")
//   await g.ready;                                      // atlases built (two textures), compiled
//   g.draw(frame);                                      // the score position (u, entry, exit), the door, the ring box
//   g.pick(x, y) → card id | -1; g.cardRect(id) → its flat rect on the stage (the hit link, the route's flight)
//
// Budgets (§9.13.4): three draw calls (the 16 cards are ONE instanced mesh; their points ONE cloud, 25 k on desktop
// and 14 k on phones; the floor), two atlas textures (1 280 / 960 px) plus one or two full-resolution heroes for the
// front card (≤ 4 resident), nothing at rest (the reveal is a function of the ring's angle: no clock).
import * as THREE from "three";
import { MONDE_GLSL, type Monde, type MondeShot, type Quality } from "./monde";

/* ── Types ─────────────────────────────────────────────────────────────────────────────────────────────────── */

export type GalerieCardSrc = {
  slug: string;
  /** The photograph (3:2), drawn into the atlas and, at full resolution, as the front card's hero. */
  photo: string;
  /** The house drawing (3:2 SVG, 600 × 400): ink on paper. */
  drawing: string;
};
export type GRect = { x: number; y: number; w: number; h: number };

/** One frame of the score (Galerie.tsx writes it from the scroll). */
export type GalerieFrame = {
  /** −entry … 0 the window becomes the ring; 0 … 7 the ateliers at the front; 7 … 7 + exit the ring recedes. */
  u: number;
  /** 0 → 1 over the entry (the stand's last view, flat in the door, bends onto the ring). */
  entry: number;
  /** 0 → 1 over the exit (the copy leaves, the ring returns to its points under a camera rising over it). */
  exit: number;
  /** 0 → 1 after the exit, while the ring leaves the screen (it keeps turning slowly: never a dead frame). */
  out?: number;
  /** The door (stage px): where the first card lies at entry 0, flat (the dock contract of « Replier »). */
  door: GRect | null;
  /** Where the formed ring must fit (stage px). */
  box: GRect;
  /** Card hovered (2 % closer and one light sweep) or −1. */
  hover: number;
  /** Card unbending (pressed, before the route's flight) or −1. */
  press: number;
  /** Card hidden (its image is flying to the atelier page) or −1. */
  gone: number;
  /** The atelier at the front (its hero texture). */
  active: number;
};

export type Galerie = {
  readonly ready: Promise<void>;
  readonly isReady: boolean;
  draw(f: GalerieFrame): void;
  /** The card under a stage point (0–7 photographs, 8–15 drawings), or −1. */
  pick(x: number, y: number): number;
  /** The card's rect on the stage if it lay flat where it is (CSS px), with its corner radius. */
  cardRect(id: number): (GRect & { r: number }) | null;
  dispose(): void;
};

/* ── The ring ──────────────────────────────────────────────────────────────────────────────────────────────── */

const N = 8;
const STEP = (Math.PI * 2) / N;               // 45° between ateliers
export const RING = {
  /** photographs: radius, width (3:2), row height */
  rP: 4, wP: 1.9, yP: 0.3,
  /** drawings: a little inside the photographs' ring, between them, lower: the two rows really overlap, so the
   *  ring is compact enough for its front photograph to reach about 36 % of the screen's width (§9.20) */
  rD: 3.72, wD: 1.42, yD: -0.22,
  /** the floor just under the ring and the soft contact shadow */
  floorY: -0.82, shadowSigma: 0.3,
};
// varied sizes and a gentle vertical stagger (as in the client's reference), never on card 0 (the door)
const SP = [1, 0.95, 1.04, 0.97, 1.02, 0.95, 1.03, 0.98];
const YP = [0, 0.05, -0.04, 0.035, -0.05, 0.04, -0.02, 0.025];
const SD = [0.97, 1.04, 0.93, 1.0, 0.95, 1.03, 0.97, 0.94];
const YD = [0, -0.045, 0.05, -0.03, 0.04, -0.05, 0.025, -0.02];

/** Points → matière: a card is developed inside `a0` of the front and is a cloud of points beyond `a1`; between them
 *  the wave crosses it, from its edge nearest the front (`feather`: the wave's half width, in card widths). */
const DEV = { a0: (46 * Math.PI) / 180, a1: (92 * Math.PI) / 180, feather: 0.17, lift: 0.07 };
/** The lattice of points of a card (columns × rows; square cells on the 3:2 cards). */
const LATTICE = { desk: { p: [54, 36], d: [42, 28] }, phone: { p: [42, 28], d: [30, 20] } } as const;

type Card = { id: number; kind: 0 | 1; k: number; alpha: number; r: number; y: number; w: number; h: number };
const CARDS: Card[] = [
  ...Array.from({ length: N }, (_, k) => ({ id: k, kind: 0 as const, k, alpha: k * STEP, r: RING.rP, y: RING.yP + YP[k], w: RING.wP * SP[k], h: (RING.wP * SP[k]) / 1.5 })),
  ...Array.from({ length: N }, (_, k) => ({ id: N + k, kind: 1 as const, k, alpha: k * STEP + STEP / 2, r: RING.rD, y: RING.yD + YD[k], w: RING.wD * SD[k], h: (RING.wD * SD[k]) / 1.5 })),
];

/* ── Easing (geometry inside a scrubbed scene: mm-glide) ────────────────────────────────────────────────────── */
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const smooth = (a: number, b: number, v: number) => { const t = span(v, a, b); return t * t * (3 - 2 * t); };
const glide = (t: number) => { // cubic-bezier(.45, 0, .2, 1)
  const x = clamp01(t);
  let lo = 0, hi = 1, u = x;
  for (let i = 0; i < 18; i++) { u = (lo + hi) / 2; const bx = 3 * u * (1 - u) ** 2 * 0.45 + 3 * u * u * (1 - u) * 0.2 + u ** 3; if (bx < x) lo = u; else hi = u; }
  return 3 * u * u * (1 - u) + u ** 3;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The ring turns between ateliers and rests a little at each (a mechanical detent, never a jump). */
export const detent = (u: number) => {
  const c = Math.min(N - 1, Math.max(0, u));
  const k = Math.min(N - 2, Math.floor(c));
  return k + smooth(0.1, 0.9, c - k);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/* ── Shaders (GLSL3) ──────────────────────────────────────────────────────────────────────────────────────── */

const CARD_VS = /* glsl */`
in vec4 aCard;   // angle, radius, y, kind
in vec4 aSize;   // w, h, tile, presence
in vec4 aFx;     // bend, lift, sweep, zoom
in vec4 aDev;    // wave (where the reveal's front stands on the card, 0 → 1 from its edge nearest the front), side, lattice columns, rows
flat out vec4 vDev;
out vec2 vUv;
out vec3 vN;
out vec3 vW;
out float vDist;
flat out float vKind;
flat out float vTile;
flat out float vPres;
flat out float vSweep;
flat out float vZoom;
flat out vec2 vSize;
flat out float vShift;
void main() {
  vec2 q = position.xy * aSize.xy;
  float R = aCard.y + aFx.y;
  float th = aCard.x;
  // the card on the cylinder: arc length along the ring, true curvature (not a flat card turned)
  float phi = th + q.x / R;
  vec3 bent = vec3(R * sin(phi), aCard.z + q.y, R * cos(phi));
  vec3 c = vec3(R * sin(th), aCard.z, R * cos(th));
  vec3 flatP = c + vec3(cos(th), 0., -sin(th)) * q.x + vec3(0., q.y, 0.);
  vec3 p = mix(flatP, bent, aFx.x);
  vN = normalize(mix(vec3(sin(th), 0., cos(th)), vec3(sin(phi), 0., cos(phi)), aFx.x));
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vKind = aCard.w; vTile = aSize.z; vPres = aSize.w; vSweep = aFx.z; vZoom = aFx.w; vSize = aSize.xy; vDev = aDev;
  // light parallax inside the frame (§9.9): the picture drifts against the turn, within its overscan
  vShift = clamp(sin(th), -1., 1.) * (1. - aFx.w) * .45;
}`;

const CARD_FS = /* glsl */`
precision highp float;
uniform sampler2D uPhotos, uDrawings, uHero;
uniform vec4 uAtlas;        // tileW/atlasW, tileH/atlasH, cellW/atlasW, cellH/atlasH
uniform vec2 uPad;          // pad/atlasW, pad/atlasH
uniform float uHeroTile, uHeroMix;
uniform float uRadius, uFocus, uBlurK, uBlurMax;
uniform float uFogNear, uFogFar, uFogMax;
uniform vec3 uFogColor, uPaper, uLight;
uniform float uSheen, uFeather;
in vec2 vUv; in vec3 vN; in vec3 vW; in float vDist;
flat in float vKind; flat in float vTile; flat in float vPres; flat in float vSweep; flat in float vZoom; flat in vec2 vSize; flat in float vShift;
flat in vec4 vDev;
out vec4 outColor;
const vec3 WARM = vec3(.972, .71, .62);          // ivory warmed toward the Maison's signal red: the wave's light
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 tileUV(vec2 uv, float t) {
  float col = mod(t, 2.), row = floor(t / 2. + .001);
  vec2 o = vec2(col * uAtlas.z + uPad.x, 1. - row * uAtlas.w - uPad.y - uAtlas.y);
  return o + uv * uAtlas.xy;
}
void main() {
  vec2 p = (vUv - .5) * vSize;
  float d = sdRound(p, vSize * .5, uRadius);
  float aa = max(fwidth(d), 1e-5) * .75;
  float mask = 1. - smoothstep(-aa, aa, d);
  if (mask < .02 || vPres < .002) discard;
  // points → matière (§9.17): behind the wave the card is its photograph; at the wave it is still a lattice of round
  // points that swell until they join; ahead of it there is no card yet, only the cloud (the points layer)
  float s = vDev.y > 0. ? vUv.x : 1. - vUv.x;
  float ahead = s - vDev.x;
  float dev = 1. - smoothstep(-uFeather, uFeather, ahead);
  if (dev < .004) discard;
  vec2 g = vUv * vDev.zw;
  float rr = length(fract(g) - .5);
  float rad = mix(.2, .82, smoothstep(0., .8, dev));
  float soft = max(fwidth(g.x), fwidth(g.y)) * .9 + .05;
  float joined = smoothstep(.72, .98, dev);
  float cover = mix(1. - smoothstep(rad - soft, rad + soft, rr), 1., joined);
  if (cover < .01) discard;
  float live = smoothstep(-uFeather, uFeather * .5, vDev.x) * (1. - smoothstep(1., 1. + 2. * uFeather, vDev.x));
  float wave = exp(-pow(ahead / (uFeather * 1.15), 2.)) * live;
  vec2 uv = vUv;
  // each point carries one colour of the picture; the picture's own detail comes as the points join
  uv = mix((floor(g) + .5) / vDev.zw, uv, smoothstep(.35, .9, dev));
  bool back = !gl_FrontFacing;
  if (back) uv.x = 1. - uv.x;                     // the far side reads the right way round
  uv = (uv - .5) * vZoom + .5 + vec2(vShift * (1. - vZoom), 0.);
  uv = clamp(uv, .002, .998);
  // the lens: the far side of the ring is softly out of focus (mip bias), the front is sharp
  float bias = clamp((vDist - uFocus) * uBlurK, 0., uBlurMax);
  vec3 col;
  if (vKind < .5) {
    col = texture(uPhotos, tileUV(uv, vTile), bias).rgb;
    if (abs(vTile - uHeroTile) < .5 && uHeroMix > 0.) col = mix(col, texture(uHero, uv, bias).rgb, uHeroMix);
  } else {
    col = texture(uDrawings, tileUV(uv, vTile), bias).rgb;
  }
  // matière: a soft key from the upper left; the faces turning away from it fall a little darker (a card facing
  // the eye keeps its exact picture: the door's hand-off stays pixel-true)
  vec3 N = normalize(back ? -vN : vN);
  vec3 V = normalize(cameraPosition - vW);
  vec2 Lh = normalize(uLight.xz);
  col *= mix(.9, 1., smoothstep(-.2, .75, dot(N.xz, Lh))) * (back ? .9 : 1.);
  // the sheen of the key on the curved card as it turns under it: a narrow vertical band where the cylinder's normal
  // bisects the eye and the light (one light effect per viewport: §9.10 ruling)
  vec3 H = normalize(uLight + V);
  float spec = pow(max(dot(N.xz, normalize(H.xz)), 0.), 220.) * uSheen * (vKind < .5 ? 1. : .6) * (back ? 0. : 1.);
  col += spec * (vec3(1.) - col);
  // hover: one light band crosses the card once (6 → 10 %)
  float diag = (vUv.x + vUv.y) * .5;
  float band = exp(-pow((diag - vSweep) / .12, 2.)) * step(-.2, vSweep) * step(vSweep, 1.2);
  col += band * .08 * (vec3(1.) - col);
  // the wave lives in the points: they warm and brighten as it passes (never a bar: only the points themselves), and
  // a faint warm trail settles behind it
  float trail = exp(ahead / (uFeather * 2.6)) * step(ahead, 0.) * live;
  float tint = (vKind < .5 ? 1. : .45) * (1. - joined);
  col = mix(col, WARM, min(wave * .26 + trail * .06, .4) * tint);
  col += wave * .2 * (1. - joined) * (vec3(1.) - col);
  // the porcelain space: the far cards dissolve into it
  float fog = smoothstep(uFogNear, uFogFar, vDist) * uFogMax;
  fog = 1. - (1. - fog) * vPres;
  col = mix(col, uFogColor, fog);
  float a = mask * cover;
  outColor = vec4(col * a, a);
}`;

/* The cloud: every card's points, the world's shared round sprite (smaller and dimmer with depth), each carrying one
   colour of its picture, lifted a few centimetres off the cylinder; they land on the card as the wave reaches them. */
const POINT_VS = /* glsl */`
${MONDE_GLSL.pars}
uniform vec4 uCA[16];      // angle, radius, y, kind
uniform vec4 uCB[16];      // w, h, tile, wave
uniform vec4 uCC[16];      // side, alpha, lift, lattice columns
uniform sampler2D uPhotos, uDrawings;
uniform vec4 uAtlas;
uniform vec2 uPad;
uniform float uFeather, uFocal, uRef, uRadius, uPFogNear, uPFogFar, uPFogMax;
out vec3 vCol;
out float vA;
out float vFog;
out float vHolo;
${MONDE_GLSL.vertex}
const vec3 WARM = vec3(.972, .71, .62);
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 tileUV(vec2 uv, float t) {
  float col = mod(t, 2.), row = floor(t / 2. + .001);
  vec2 o = vec2(col * uAtlas.z + uPad.x, 1. - row * uAtlas.w - uPad.y - uAtlas.y);
  return o + uv * uAtlas.xy;
}
void main() {
  int id = int(position.z + .5);
  vec4 A = uCA[id], B = uCB[id], C = uCC[id];
  vec2 uv = position.xy + .5;
  vec2 q = position.xy * B.xy;
  float n = float(gl_VertexID);
  float r1 = h1(n), r2 = h1(n + 17.31), r3 = h1(n + 41.97);
  float s = C.x > 0. ? uv.x : 1. - uv.x;
  float ahead = s - B.w;
  float dev = 1. - smoothstep(-uFeather, uFeather, ahead);
  float live = smoothstep(-uFeather, uFeather * .5, B.w) * (1. - smoothstep(1., 1. + 2. * uFeather, B.w));
  float wave = exp(-pow(ahead / (uFeather * 1.15), 2.)) * live;
  // the scan that finds the card (the entry): its points are born from the edge nearest the front
  float born = smoothstep(0., .3, C.y * 1.3 - s * .3);
  float a = born * (1. - smoothstep(.5, .96, dev));
  if (sdRound(q, B.xy * .5, uRadius) > 0.) a = 0.;
  // lifted along the cylinder's normal (some in front, a few behind); they land as the wave arrives
  float lift = C.z * (r3 * 1.15 - .15) * smoothstep(.02, .3, ahead);
  float R = A.y + lift;
  float phi = A.x + q.x / A.y;
  vec3 nor = vec3(sin(phi), 0., cos(phi));
  vec3 p = vec3(R * nor.x, A.z + q.y + lift * .35 * (r1 - .5), R * nor.z);
  vec4 w = modelMatrix * vec4(p, 1.);
  bool back = dot(nor, cameraPosition - w.xyz) < 0.;
  vec2 suv = vec2(back ? 1. - uv.x : uv.x, uv.y);
  vec3 col;
  if (A.w < .5) {
    col = textureLod(uPhotos, tileUV(suv, B.z), 2.5).rgb * .94;
  } else {
    // the drawing: its ink carries the points; the paper is only a breath of them
    col = textureLod(uDrawings, tileUV(suv, B.z), 1.5).rgb;
    float ink = 1. - smoothstep(.5, .93, dot(col, vec3(.3, .6, .1)));
    a *= mix(.2, 1., ink);
    col = mix(col * .93, col * .7, ink);
  }
  col = mix(col, WARM, wave * (A.w < .5 ? .3 : .14));
  col += wave * .18 * (vec3(1.) - col);
  vec4 mv = viewMatrix * w;
  float dist = -mv.z;
  vec4 clip = projectionMatrix * mv;
  clip.z -= .0015 * clip.w;                                  // on its own card, a point sits just above the picture
  gl_Position = clip;
  // the lattice's pitch on screen: the points nearly touch where the wave swells them, and shrink with depth
  float pitch = uFocal * (B.x / C.w) / max(dist, 1e-3);
  // (the sprite's soft rim leaves a disc of about three quarters of its size: the points nearly touch)
  float css = pitch * (.98 + .14 * r2) * (1. + .3 * wave);
  gl_PointSize = max(css * uMondeDpr, 1.6);
  a *= mondeDim(dist, uRef) * min(1., .72 * (1. + .6 * wave)) * (.9 + .1 * r1);
  vFog = smoothstep(uPFogNear, uPFogFar, dist) * uPFogMax;
  vCol = col;
  vHolo = 1. - wave;
  vA = clamp(a, 0., 1.);
  if (vA < .006) gl_Position = vec4(2., 2., 2., 1.);
}`;
const POINT_FS = /* glsl */`
precision highp float;
${MONDE_GLSL.pars}
in vec3 vCol; in float vA; in float vFog; in float vHolo;
out vec4 outColor;
${MONDE_GLSL.fragment}
void main() {
  float a = mondeSprite(gl_PointCoord) * vA;
  // the holographic finish, on the points only (§9.17): a 2 px interlace at 4 %, a hint of colour at each sprite's rim
  a *= 1. - .04 * step(1., mod(gl_FragCoord.y / uMondeDpr, 2.));
  if (a < .004) discard;
  vec3 col = vCol + vec3(.05, 0., -.05) * (gl_PointCoord.x - .5) * 2. * vHolo;
  outColor = mondeOut(col, a, vFog);
}`;

const FLOOR_VS = /* glsl */`
out vec3 vW; out float vDist;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
const FLOOR_FS = /* glsl */`
precision highp float;
uniform float uR, uSigma, uStrength, uFogNear, uFogFar;
uniform vec3 uInk;
in vec3 vW; in float vDist;
out vec4 outColor;
void main() {
  float r = length(vW.xz);
  // a soft contact shadow under the ring (ambient occlusion on a porcelain floor), never a line
  float s = exp(-pow((r - uR) / uSigma, 2.)) + .22 * exp(-pow((r - uR) / (uSigma * 2.4), 2.));
  float fog = smoothstep(uFogNear, uFogFar, vDist);
  float a = clamp(s * uStrength * (1. - fog * .85), 0., .2);
  if (a < .002) discard;
  outColor = vec4(uInk * a, a);
}`;

/* ── Atlas: eight 3:2 tiles in two columns (padded, so the lens's mip levels never bleed) ─────────────────────── */

type AtlasSpec = { tileW: number; tileH: number; pad: number; W: number; H: number };
const atlasSpec = (phone: boolean): AtlasSpec => {
  // 1 280 px wide on desktop, 960 on phones (§9.13.4)
  const W = phone ? 960 : 1280, pad = 8;
  const tileW = W / 2 - 2 * pad, tileH = Math.round(tileW / 1.5);
  return { tileW, tileH, pad, W, H: 4 * (tileH + 2 * pad) };
};

async function loadImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement | null> {
  if (signal?.aborted) return null;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try { await img.decode(); } catch { return null; }
  return signal?.aborted ? null : img;
}

/** The house drawing as a texture: ink only (the page's one red stays with the page), heavier hairlines for the card's
 *  size, the labels left out (illegible at this scale; the drawings keep them on the atelier pages). */
async function loadDrawing(url: string, signal?: AbortSignal): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    let svg = await res.text();
    svg = svg
      .replace(/rgb\(142 42 35\)/g, "rgb(26 23 20/.86)")
      .replace(/stroke:rgb\(246 243 237\)/g, "stroke:rgb(252 251 248)")
      .replace(/stroke-width:1\.25px/g, "stroke-width:2px")
      .replace(/stroke-width:1px/g, "stroke-width:1.5px")
      .replace("</style>", ".d-legende{display:none}</style>")
      .replace(/<svg([^>]*?)>/, (m, a: string) => (/\swidth=/.test(a) ? m : `<svg${a} width="1200" height="800">`));
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const src = URL.createObjectURL(blob);
    const img = await loadImage(src, signal);
    window.setTimeout(() => URL.revokeObjectURL(src), 4000);
    return img;
  } catch { return null; }
}

function makeAtlas(spec: AtlasSpec, ground: string) {
  const c = document.createElement("canvas");
  c.width = spec.W; c.height = spec.H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  return { canvas: c, ctx, tex: t };
}

function drawTile(ctx: CanvasRenderingContext2D, spec: AtlasSpec, k: number, img: CanvasImageSource, iw: number, ih: number, ground?: string) {
  const col = k % 2, row = Math.floor(k / 2);
  const cw = spec.tileW + 2 * spec.pad, ch = spec.tileH + 2 * spec.pad;
  const x = col * cw + spec.pad, y = row * ch + spec.pad;
  // cover-fit into the 3:2 tile
  const ta = spec.tileW / spec.tileH, ia = iw / ih;
  let sw = iw, sh = ih, sx = 0, sy = 0;
  if (ia > ta) { sw = ih * ta; sx = (iw - sw) / 2; } else { sh = iw / ta; sy = (ih - sh) / 2; }
  if (ground) { ctx.fillStyle = ground; ctx.fillRect(x - spec.pad, y - spec.pad, cw, ch); }
  // the gutter: the picture continued (stretched) under the tile, so blurred mips keep its colours
  ctx.drawImage(img, sx, sy, sw, sh, x - spec.pad, y - spec.pad, cw, ch);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, spec.tileW, spec.tileH);
}

/* ── Camera shots ──────────────────────────────────────────────────────────────────────────────────────────── */

const FOV = 34;
type Shot = { eye: [number, number, number]; target: [number, number, number]; sx: number; sy: number; fov: number; lv?: number };

/** The formed ring, fitted into `box` (stage px): the front photograph's top at the box top, the floor's shadow inside
 *  the box bottom. The ring is the subject (§9.20): its front photograph takes about 36 % of the width on desktop and
 *  about 78 % on phones, as far as the box's height allows; its flanks, seen edge-on, may pass the screen's edges. */
function ringShot(W: number, H: number, box: GRect, phone: boolean, eyeY: number): Shot & { D: number } {
  const F = H / 2 / Math.tan((FOV * Math.PI) / 360);
  const { rP, wP, rD, floorY, shadowSigma } = RING;
  const topY = Math.max(...CARDS.filter(c => !c.kind).map(c => c.y + c.h / 2)), a = topY - eyeY; // the highest photograph's top above the eye
  const b = eyeY - floorY, rF = rP + shadowSigma * 0.9;                     // the shadow's near edge below the eye
  const dLow = Math.min(...CARDS.filter(c => c.kind).map(c => c.y - c.h / 2)), c = eyeY - dLow, cd = rD * Math.cos(STEP / 2); // the lowest drawing's bottom
  // (phones: the faint shadow may pass under the copy's band; the cards fill the box)
  // (the floor's faint shadow may end a little under the box: only the cards must stand clear of the copy)
  const spanV = (D: number) => F * a / (D - rP) + Math.max(phone ? 0 : F * b / (D - rF) - 40, F * c / (D - cd));
  const halfW = (D: number) => F * (rP / Math.sqrt(Math.max(1e-3, D * D - rP * rP))) + F * (wP * 0.32) / D;
  let lo = rP + 1.2, hi = 60;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (spanV(m) > box.h) lo = m; else hi = m; }
  let D = hi;
  if (phone) {
    // seen closer: the front photograph at up to ~78 % of the width, its neighbours peeking on both sides
    const dW = rP + (F * wP) / (W * 0.78);
    D = Math.max(D, dW);
  } else {
    // the front card at about 36 % of the width, and ≤ 640 CSS px: the 1 280 px pictures keep ≥ 1 × their density
    // at DPR 2 (§2.8). Only on a very wide and short screen do the flanks have to stay inside twice the box.
    // (an upright tablet has the height for a wider card: up to 58 % of its width)
    const share = Math.min(0.58, Math.max(0.36, 0.36 + (H / W - 0.7) * 0.3));
    D = Math.max(D, rP + (F * wP) / Math.min(640, W * share));
    while (halfW(D) > box.w && D < 60) D += 0.05;
  }
  // the eye's horizon on screen: the ring centred in the box (the front photograph's top on the box top when it fills it)
  const slack = Math.max(0, box.h - spanV(D));
  const horizon = box.y + slack * (phone ? 0.35 : 0.5) + (F * a) / (D - rP);
  const ty = horizon + (F * eyeY) / D;                                       // the target (0, 0, 0) on screen
  const cx = box.x + box.w / 2;
  return { eye: [0, eyeY, D], target: [0, 0, 0], fov: FOV, sx: (2 * cx) / W - 1, sy: 1 - (2 * ty) / H, D };
}

/** Card 0 flat, filling the door (the stand's last view docked by « Replier »): a level camera in front of it. */
function doorShot(W: number, H: number, door: GRect): Shot {
  const F = H / 2 / Math.tan((FOV * Math.PI) / 360);
  const c0 = CARDS[0];
  const d = (F * c0.w) / door.w;
  return {
    eye: [0, c0.y, c0.r + d], target: [0, c0.y, c0.r], fov: FOV,
    sx: (2 * (door.x + door.w / 2)) / W - 1, sy: 1 - (2 * (door.y + door.h / 2)) / H,
  };
}

const mixShot = (a: Shot, b: Shot, t: number): Shot => ({
  eye: [lerp(a.eye[0], b.eye[0], t), lerp(a.eye[1], b.eye[1], t), lerp(a.eye[2], b.eye[2], t)],
  target: [lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t), lerp(a.target[2], b.target[2], t)],
  sx: lerp(a.sx, b.sx, t), sy: lerp(a.sy, b.sy, t), fov: lerp(a.fov, b.fov, t), lv: lerp(a.lv ?? 1, b.lv ?? 1, t),
});

/* ── The stage ─────────────────────────────────────────────────────────────────────────────────────────────── */

export function mountGalerie(monde: Monde, opts: { cards: GalerieCardSrc[]; phone: boolean; signal?: AbortSignal }): Galerie {
  const { phone } = opts;
  const renderer = monde.renderer;
  const root = new THREE.Group();
  root.name = "galerie";
  const spec = atlasSpec(phone);
  const photos = makeAtlas(spec, "#EDE6D8");      // ivory while a picture decodes (never a hole)
  const drawings = makeAtlas(spec, "#FCFBF8");    // paper
  photos.tex.anisotropy = drawings.tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const porcelain = monde.color(0xf6f3ed), paper = monde.color(0xfcfbf8), ink = monde.color(0x15181f);
  const U = {
    uPhotos: { value: photos.tex as THREE.Texture }, uDrawings: { value: drawings.tex as THREE.Texture },
    uHero: { value: photos.tex as THREE.Texture }, uHeroTile: { value: -1 }, uHeroMix: { value: 0 },
    uAtlas: { value: new THREE.Vector4(spec.tileW / spec.W, spec.tileH / spec.H, (spec.tileW + 2 * spec.pad) / spec.W, (spec.tileH + 2 * spec.pad) / spec.H) },
    uPad: { value: new THREE.Vector2(spec.pad / spec.W, spec.pad / spec.H) },
    uRadius: { value: 0.12 }, uFocus: { value: 6 }, uBlurK: { value: 0.42 }, uBlurMax: { value: phone ? 1.6 : 2.4 },
    uFogNear: { value: 7 }, uFogFar: { value: 16 }, uFogMax: { value: 0.6 },
    uFogColor: { value: new THREE.Vector3(porcelain.r, porcelain.g, porcelain.b) },
    uPaper: { value: new THREE.Vector3(paper.r, paper.g, paper.b) },
    uLight: { value: new THREE.Vector3(-0.42, 0.5, 1).normalize() },
    uSheen: { value: 0.09 }, uFeather: { value: DEV.feather },
  };
  const lat = phone ? LATTICE.phone : LATTICE.desk;

  /* geometry: one plane, 48 columns for the curvature, instanced 16 times */
  const plane = new THREE.PlaneGeometry(1, 1, 48, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = plane.index;
  geo.setAttribute("position", plane.getAttribute("position"));
  geo.setAttribute("uv", plane.getAttribute("uv"));
  const aCard = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4);
  const aSize = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4);
  const aFx = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4);
  const aDev = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4);
  for (const a of [aCard, aSize, aFx, aDev]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aCard", aCard);
  geo.setAttribute("aSize", aSize);
  geo.setAttribute("aFx", aFx);
  geo.setAttribute("aDev", aDev);
  geo.instanceCount = 16;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: CARD_VS, fragmentShader: CARD_FS, uniforms: U,
    side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: true, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const cards = new THREE.Mesh(geo, mat);
  cards.frustumCulled = false;
  cards.renderOrder = 2;
  root.add(cards);

  /* the cloud: every card's lattice of points in ONE draw call (position: u − .5, v − .5, the card), shuffled so any
     prefix of it is uniform (the slow-frame degrade shows 60 % of them) */
  const perP = lat.p[0] * lat.p[1], perD = lat.d[0] * lat.d[1];
  const nPts = N * (perP + perD);
  const pp = new Float32Array(nPts * 3);
  {
    let o = 0;
    for (const cd of CARDS) {
      const [cols, rows] = cd.kind ? lat.d : lat.p;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { pp[o++] = (i + 0.5) / cols - 0.5; pp[o++] = (j + 0.5) / rows - 0.5; pp[o++] = cd.id; }
    }
    // Fisher–Yates with a fixed seed (the same cloud on every visit)
    let seed = 20261130;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = nPts - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      for (let k = 0; k < 3; k++) { const t = pp[i * 3 + k]; pp[i * 3 + k] = pp[j * 3 + k]; pp[j * 3 + k] = t; }
    }
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);
  const cA = new Float32Array(64), cB = new Float32Array(64), cC = new Float32Array(64);
  const PU = {
    ...monde.uniforms,
    uCA: { value: cA }, uCB: { value: cB }, uCC: { value: cC },
    uPhotos: U.uPhotos, uDrawings: U.uDrawings, uAtlas: U.uAtlas, uPad: U.uPad, uFeather: U.uFeather, uRadius: U.uRadius,
    uFocal: { value: 1000 }, uRef: { value: 6 }, uPFogNear: { value: 7 }, uPFogFar: { value: 16 }, uPFogMax: { value: 0.6 },
  };
  const pMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: POINT_VS, fragmentShader: POINT_FS, uniforms: PU,
    transparent: true, depthTest: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const cloud = new THREE.Points(pGeo, pMat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 3;
  root.add(cloud);
  const applyQuality = (q: Quality) => pGeo.setDrawRange(0, Math.round(nPts * Math.min(1, q.points)));
  applyQuality(monde.quality);

  const FU = {
    uR: { value: RING.rP - 0.1 }, uSigma: { value: RING.shadowSigma }, uStrength: { value: 0 },
    uFogNear: { value: 8 }, uFogFar: { value: 22 }, uInk: { value: new THREE.Vector3(ink.r, ink.g, ink.b) },
  };
  const floorGeo = new THREE.PlaneGeometry(RING.rP * 4, RING.rP * 4, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, uniforms: FU,
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = RING.floorY;
  floor.renderOrder = 1;
  floor.frustumCulled = false;
  root.add(floor);

  /* textures */
  let disposed = false, isReady = false;
  const heroCache = new Map<number, { url: string; tex: THREE.Texture | null }>();
  let heroWant = -1, heroShown = -1;
  const heroUrl = (k: number) => opts.cards[k]?.photo;
  async function hero(k: number) {
    if (k < 0 || heroCache.has(k)) return;
    const url = heroUrl(k);
    if (!url) return;
    const rec = { url, tex: null as THREE.Texture | null };
    heroCache.set(k, rec);
    rec.tex = await monde.texture(url, phone ? 960 : 1280);
    if (disposed) return;
    // keep two (the front one and the one before it): ≤ 4 textures resident with the two atlases (§9.13.4)
    for (const [j, r] of heroCache) if (j !== k && j !== heroShown && heroCache.size > 2) { monde.releaseTexture(r.url); heroCache.delete(j); }
    monde.invalidate();
  }

  const ready = (async () => {
    const jobs: Promise<void>[] = [];
    opts.cards.forEach((c, k) => {
      jobs.push(loadImage(c.photo, opts.signal).then(img => {
        if (!img || disposed) return;
        drawTile(photos.ctx, spec, k, img, img.naturalWidth, img.naturalHeight);
        photos.tex.needsUpdate = true; monde.invalidate();
      }));
      jobs.push(loadDrawing(c.drawing, opts.signal).then(img => {
        if (!img || disposed) return;
        drawTile(drawings.ctx, spec, k, img, img.width || 1200, img.height || 800, "#FCFBF8");
        drawings.tex.needsUpdate = true; monde.invalidate();
      }));
    });
    // the door's picture first: the swap at the landing frame must be exact
    await jobs[0];
    hero(0);
    await Promise.all(jobs);
    if (disposed) return;
    renderer.compile(root, monde.camera);
    isReady = true;
  })();

  /* live state (time-based: hover, sweep, unbend, the hero's fade) */
  let last: GalerieFrame | null = null;
  const lift = new Float32Array(16), press = new Float32Array(16), sweep = new Float32Array(16).fill(-1);
  let hovered = -1;
  let heroMix = 0;
  let shotD = 10, focus = 6;
  const order = CARDS.map((_, i) => i);
  const theta = new Float32Array(16), pres = new Float32Array(16), bend = new Float32Array(16), zoom = new Float32Array(16), depth = new Float32Array(16);
  const wave = new Float32Array(16), side = new Float32Array(16).fill(1), cloudA = new Float32Array(16);
  const pos = new THREE.Vector3();

  function apply(dt: number): boolean {
    const f = last;
    if (!f) return false;
    const { W, H } = monde.size;
    let anim = false;
    const e = clamp01(f.entry), x = clamp01(f.exit);

    /* the camera: from the door to the ring, a slow push while the ateliers pass, then away */
    const eyeY = phone ? -0.3 : -0.38;
    const ring = ringShot(W, H, f.box, phone, eyeY);
    const pass = clamp01(f.u / (N - 1));
    const push = 1.035 - 0.035 * pass;                                 // a 3–4 % push: never a dead hold (the fit is its end)
    const away = glide(x);
    // the exit: the camera rises over the ring and looks down on it (a survey's view of the eight ateliers) while the
    // ring returns to its points and settles lower in the frame: it stays the subject until the next chapter has
    // risen over it (never an empty screen)
    const R: Shot = {
      ...ring,
      eye: [0, eyeY + (phone ? 4.2 : 4.8) * away, ring.D * push * (1 + (phone ? 0.1 : 0.18) * away)],
      sy: lerp(ring.sy, phone ? -0.04 : -0.06, away),
      lv: 1 - 0.9 * away,
    };
    let shot: Shot = R;
    const ce = glide(span(e, 0, 0.86));
    if (f.door && ce < 1) shot = mixShot(doorShot(W, H, f.door), R, ce);
    monde.place(shot as MondeShot);
    shotD = shot.eye[2];

    /* the ring's turn: rests at each atelier (detent), keeps turning the same way as it leaves */
    const rho = -STEP * detent(f.u) - STEP * 0.6 * glide(x) - STEP * 0.5 * clamp01(f.out ?? 0);

    // card 0 bends onto the ring as the camera leaves the door
    const b0 = glide(span(e, 0.04, 0.72));
    for (const cd of CARDS) {
      const i = cd.id;
      theta[i] = wrap(cd.alpha + rho);
      const ang = Math.abs(theta[i]);
      // points → matière: developed at the front, a cloud of points beyond; the wave crosses the card in between
      let dv = 1 - span(ang, DEV.a0, DEV.a1), ca = 1;
      // arrival: the survey finds the cards one after the other around the ring (their points are born, nearest
      // first), then those at the front develop; card 0 is the stand's last view, a photograph from the first frame
      const dist = Math.abs(wrap(cd.alpha)) / STEP;
      if (f.door && i !== 0) {
        ca = smooth(0.15 + 0.07 * dist, 0.36 + 0.09 * dist, e);
        dv *= smooth(0.5 + 0.07 * dist, 0.86 + 0.035 * dist, e);
      }
      // leaving: the ring returns to its points, the sides first, the front atelier last
      const fr = 1 - ang / Math.PI;
      dv *= 1 - smooth(0.02 + 0.3 * fr, 0.46 + 0.4 * fr, x);
      wave[i] = lerp(-2 * DEV.feather, 1 + 2.5 * DEV.feather, dv);
      // the wave runs from the card's edge nearest the front
      side[i] = theta[i] >= 0 ? 1 : -1;
      cloudA[i] = i === f.gone ? 0 : ca;
      pres[i] = i === f.gone ? 0 : 1;
      const bb = i === 0 ? (f.door ? b0 : 1) : 1;
      // pressed: the card unbends to flat (the route's flight takes it from there)
      const want = i === f.press ? 1 : 0;
      const k = 1 - Math.exp(-dt / 0.07);
      const np = press[i] + (want - press[i]) * k;
      if (Math.abs(np - press[i]) > 1e-4) anim = true;
      press[i] = Math.abs(want - np) < 1e-3 ? want : np;
      bend[i] = bb * (1 - press[i]);
      zoom[i] = lerp(1, 0.95, bend[i]);
    }

    /* hover: 2 % closer (radially, toward the eye), and one light sweep when it starts */
    if (f.hover !== hovered) {
      if (f.hover >= 0) sweep[f.hover] = -0.25;
      hovered = f.hover;
    }
    for (let i = 0; i < 16; i++) {
      const want = i === hovered ? 0.02 * Math.max(1, shotD - CARDS[i].r) : 0;
      const k = 1 - Math.exp(-dt / 0.16);
      const nl = lift[i] + (want - lift[i]) * k;
      if (Math.abs(nl - lift[i]) > 1e-4) anim = true;
      lift[i] = Math.abs(want - nl) < 1e-4 ? want : nl;
      if (sweep[i] > -1) {
        sweep[i] += dt / 0.85 * 1.5;
        if (sweep[i] > 1.3) sweep[i] = -1; else anim = true;
      }
    }

    /* the front card's hero: the full-resolution picture fades in over the atlas tile (.35 s) */
    const act = Math.max(0, Math.min(N - 1, f.active));
    if (act !== heroWant) { heroWant = act; void hero(act); }
    const want = heroCache.get(heroWant)?.tex ?? null;
    if (want && heroShown !== heroWant) {
      if (heroMix > 0.02 && heroShown >= 0) { heroMix = Math.max(0, heroMix - dt / 0.12); anim = true; }
      else { heroShown = heroWant; U.uHero.value = want; U.uHeroTile.value = heroWant; heroMix = 0; anim = true; }
    } else if (want && heroMix < 1) { heroMix = Math.min(1, heroMix + dt / 0.35); anim = true; }
    U.uHeroMix.value = heroMix;

    /* write the instances, far to near (the alpha fringe of the rounded corners blends right) */
    const cam = monde.camera.position;
    for (const cd of CARDS) {
      const i = cd.id;
      const r = cd.r + lift[i];
      pos.set(r * Math.sin(theta[i]), cd.y, r * Math.cos(theta[i]));
      depth[i] = pos.distanceToSquared(cam);
    }
    order.sort((a, b) => depth[b] - depth[a]);
    const C = aCard.array as Float32Array, S = aSize.array as Float32Array, X = aFx.array as Float32Array, V = aDev.array as Float32Array;
    order.forEach((i, j) => {
      const cd = CARDS[i];
      const [cols, rows] = cd.kind ? lat.d : lat.p;
      C[j * 4] = theta[i]; C[j * 4 + 1] = cd.r; C[j * 4 + 2] = cd.y; C[j * 4 + 3] = cd.kind;
      S[j * 4] = cd.w; S[j * 4 + 1] = cd.h; S[j * 4 + 2] = cd.k; S[j * 4 + 3] = pres[i];
      X[j * 4] = bend[i]; X[j * 4 + 1] = lift[i]; X[j * 4 + 2] = sweep[i]; X[j * 4 + 3] = zoom[i];
      V[j * 4] = wave[i]; V[j * 4 + 1] = side[i]; V[j * 4 + 2] = cols; V[j * 4 + 3] = rows;
    });
    aCard.needsUpdate = aSize.needsUpdate = aFx.needsUpdate = aDev.needsUpdate = true;
    // the cloud reads the same cards (by id): where the wave stands, which side it comes from, how far the points float
    const liftAmp = DEV.lift * (1 + 1.4 * away);
    for (const cd of CARDS) {
      const i = cd.id, o = i * 4;
      cA[o] = theta[i]; cA[o + 1] = cd.r + lift[i]; cA[o + 2] = cd.y; cA[o + 3] = cd.kind;
      cB[o] = cd.w; cB[o + 1] = cd.h; cB[o + 2] = cd.k; cB[o + 3] = wave[i];
      cC[o] = side[i]; cC[o + 1] = cloudA[i]; cC[o + 2] = liftAmp; cC[o + 3] = (cd.kind ? lat.d : lat.p)[0];
    }

    /* the lens, the fog and the floor */
    const front = shot.eye[2] - RING.rP;
    focus = front;
    const pxPerUnit = (H / 2 / Math.tan((FOV * Math.PI) / 360)) / Math.max(0.5, front);
    U.uRadius.value = (phone ? 26 : 34) / pxPerUnit;                    // --r-l at the front card's size (the door's)
    U.uFocus.value = focus + 0.4;
    U.uBlurK.value = phone ? 0.3 : 0.38;
    U.uFogNear.value = front + 0.8 - 1.2 * away;
    U.uFogFar.value = shot.eye[2] + RING.rP + 1.5;
    U.uFogMax.value = 0.58 + 0.14 * away;
    PU.uFocal.value = H / 2 / Math.tan((FOV * Math.PI) / 360);
    PU.uRef.value = front;
    // the cloud keeps more of its presence in the porcelain than the cards do (the far side stays a legible hologram)
    PU.uPFogNear.value = front + 1.2; PU.uPFogFar.value = U.uFogFar.value + 1; PU.uPFogMax.value = 0.5 - 0.2 * away;
    FU.uStrength.value = 0.05 * smooth(0.35, 1, f.door ? e : 1) * (1 - 0.7 * away);
    FU.uFogNear.value = front + 1;
    FU.uFogFar.value = shot.eye[2] + RING.rP * 2.5;
    floor.visible = FU.uStrength.value > 0.001;
    // the world's shared fog: the porcelain space (written directly: setFog would ask for another frame)
    const MU = monde.uniforms;
    MU.uFogColor.value.copy(U.uFogColor.value); MU.uFogNear.value = U.uFogNear.value; MU.uFogFar.value = U.uFogFar.value; MU.uFogOn.value = 1;
    return anim;
  }

  let lastT = performance.now();
  const removeLayer = monde.addLayer("galerie", {
    object: root,
    update(fi) {
      const now = performance.now();
      const dt = Math.min(0.064, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      return apply(fi.dt > 0 ? fi.dt : dt);
    },
    quality: applyQuality,
    dispose() { teardown(); },
  }, "galerie");

  /* picking: the ray against each card's cylinder (or plane while it is flat) */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(px: number, py: number) {
    if (!last || monde.stage !== "galerie") return -1;
    const { W, H } = monde.size;
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2);
    ray.setFromCamera(ndc, monde.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    let best = -1, bestT = Infinity;
    for (const cd of CARDS) {
      const i = cd.id;
      if (pres[i] < 0.5 || wave[i] < 0.5) continue;       // a card still in points is not a target
      const r = cd.r + lift[i];
      const th = theta[i];
      if (bend[i] < 0.5) {
        // the flat card: its plane
        const n = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
        const c = new THREE.Vector3(r * Math.sin(th), cd.y, r * Math.cos(th));
        const den = n.dot(d);
        if (Math.abs(den) < 1e-5) continue;
        const t = c.clone().sub(o).dot(n) / den;
        if (t <= 0 || t >= bestT) continue;
        const hp = o.clone().addScaledVector(d, t).sub(c);
        const tx = hp.x * Math.cos(th) - hp.z * Math.sin(th);
        if (Math.abs(tx) <= cd.w / 2 && Math.abs(hp.y) <= cd.h / 2) { best = i; bestT = t; }
        continue;
      }
      // x² + z² = r²
      const A = d.x * d.x + d.z * d.z, B = 2 * (o.x * d.x + o.z * d.z), Cc = o.x * o.x + o.z * o.z - r * r;
      const disc = B * B - 4 * A * Cc;
      if (disc < 0) continue;
      const sq = Math.sqrt(disc);
      for (const t of [(-B - sq) / (2 * A), (-B + sq) / (2 * A)]) {
        if (t <= 0 || t >= bestT) continue;
        const hx = o.x + d.x * t, hy = o.y + d.y * t, hz = o.z + d.z * t;
        const ang = wrap(Math.atan2(hx, hz) - th);
        if (Math.abs(ang * r) <= cd.w / 2 && Math.abs(hy - cd.y) <= cd.h / 2) { best = i; bestT = t; }
      }
    }
    return best;
  }

  /** The card's flat rect (its four corners projected as if it lay flat where it is), stage px. */
  const corner = new THREE.Vector3();
  function cardRect(id: number) {
    const cd = CARDS[id];
    if (!cd || !last) return null;
    const { W, H } = monde.size;
    const r = cd.r + lift[id], th = theta[id];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) {
      corner.set(r * Math.sin(th) + Math.cos(th) * sx * cd.w, cd.y + sy * cd.h, r * Math.cos(th) - Math.sin(th) * sx * cd.w).project(monde.camera);
      const X = ((corner.x + 1) / 2) * W, Y = ((1 - corner.y) / 2) * H;
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
    }
    const front = Math.max(0.5, monde.camera.position.z - r * Math.cos(th));
    const px = (H / 2 / Math.tan((FOV * Math.PI) / 360)) / front;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: U.uRadius.value * px };
  }

  function teardown() {
    if (disposed) return;
    disposed = true;
    geo.dispose(); plane.dispose(); mat.dispose(); floorGeo.dispose(); floorMat.dispose(); pGeo.dispose(); pMat.dispose();
    photos.tex.dispose(); drawings.tex.dispose();
    heroCache.forEach(r => monde.releaseTexture(r.url));
    heroCache.clear();
  }

  return {
    ready,
    get isReady() { return isReady; },
    draw(f) { last = f; monde.invalidate(); },
    pick,
    cardRect,
    dispose() { removeLayer(); },
  };
}
