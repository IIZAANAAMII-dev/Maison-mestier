// « La galerie, un monde » (spec §5–§8, §12): the GLSL of the ring's world. galerie.ts owns the uniforms and the
// geometry; this file only holds the programs, so the stage's logic stays readable.
//
// Passes, in draw order (renderOrder): the room's floor (one full-screen triangle, analytic: stone, the lacquer
// track and its tide, the window's light, the wall mirrored in the glaze, contact shadows, the flood of the exit and
// its convergence to the « Nos essentiels » lacquer) → the cards' reflection (the same instances, mirrored) → the
// sixteen cards (bent in the vertex shader; the liquid turn; depth in the photographs) → their points (the cloud;
// droplets while turning; the exit's fall) → the dust in the window's beam → the door slab (entry only).
import { MONDE_GLSL } from "./monde";

/* ── Shared ─────────────────────────────────────────────────────────────────────────────────────────────────── */

const COMMON = /* glsl */`
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 tileUV(vec2 uv, float t) {
  float col = mod(t, 2.), row = floor(t / 2. + .001);
  vec2 o = vec2(col * uAtlas.z + uPad.x, 1. - row * uAtlas.w - uPad.y - uAtlas.y);
  return o + uv * uAtlas.xy;
}
// the liquid's surface (W6): a swell that stands still in the WORLD, two octaves; the cards ride over it as the ring
// turns, so there is no clock and a scroll back plays it backward. Returns height, d/ds (along the ring), d/dy.
vec3 swell(float phi, float y) {
  float a = phi * 5. + y * 1.7, b = phi * 11.5 - y * 2.9 + 1.3;
  return vec3(.62 * sin(a) + .38 * sin(b), .62 * cos(a) + .87 * cos(b), .21 * cos(a) - .22 * cos(b));
}`;

/* The window (out of frame, upper left, on the wall of radius uRW): tall, arched, with its glazing bars. Its light is
   found by walking a floor point back along the sun to the wall. */
const WINDOW = /* glsl */`
float windowLight(vec3 q, float pen, float bars) {
  float a = atan(q.x, -q.z);
  vec2 p = vec2((a - uWinA) * uRW, q.y - 3.);
  float d = sdRound(p, vec2(1.5, 4.2), 1.5);
  float b = min(abs(p.x) - .045, min(abs(q.y - 2.3) - .045, abs(q.y - 4.6) - .045));
  float lit = 1. - smoothstep(-pen, pen, d);
  return lit * mix(1., smoothstep(-pen * .5, pen, b), bars) * step(0., q.y);
}
vec3 wallHit(vec3 ro, vec3 rd) {
  float A = max(dot(rd.xz, rd.xz), 1e-6), B = 2. * dot(ro.xz, rd.xz), C = dot(ro.xz, ro.xz) - uRW * uRW;
  return ro + rd * ((-B + sqrt(max(B * B - 4. * A * C, 0.))) / (2. * A));
}`;

/* ── The cards ──────────────────────────────────────────────────────────────────────────────────────────────── */

export const CARD_VS = /* glsl */`
in vec4 aCard;   // angle, radius, y, kind
in vec4 aSize;   // w, h, tile, presence
in vec4 aFx;     // bend, lift, sweep, zoom
in vec4 aDev;    // wave, side, lattice columns, rows
in vec4 aPar;    // hover (eased), depth pivot, depth gain, plate rim
uniform float uMirror, uGap, uFlow, uY0;
uniform vec2 uPtr;
uniform vec4 uAtlas; uniform vec2 uPad;
out vec2 vUv; out vec3 vN; out vec3 vW; out float vDist; out float vPhi; out float vTrail;
flat out vec4 vDev; flat out vec4 vPar;
flat out float vKind, vTile, vPres, vSweep, vZoom, vTheta, vBend; flat out vec2 vSize;
${COMMON}
void main() {
  vec2 q = position.xy * aSize.xy;
  float R0 = aCard.y + aFx.y, R = R0, th = aCard.x;
  // LIQUID 1/3, the sheet (Awwwards sculptural inertia): leading edge leads, trailing edge stretches & bows smoothly
  // with angular velocity; every term × L × bend so flat/resting cards stay crisp.
  float fl = abs(uFlow) * aFx.x, sg = uFlow < 0. ? -1. : 1.;
  float trail = .5 - position.x * sg;
  q.x -= sg * fl * .095 * aSize.x * trail * trail;
  q.y *= 1. - .045 * fl * (1. - 4. * position.x * position.x);
  // subtle velocity-driven perspective shear on fast swipes
  q.y += uFlow * aFx.x * .032 * aSize.y * position.x;
  // the lacquer is the liquid (D19): the reflection lags the card a little
  if (uMirror > .5) q.x -= uFlow * aFx.x * .12 * aSize.x;
  float phi = th + q.x / R0;
  R += .045 * fl * swell(phi, q.y).x + .035 * fl * (1. - abs(position.x) * 2.);
  // tactile 3D pointer tilt on the hovered card (turns gently toward the cursor & catches gallery light)
  float tilt = aPar.x * aFx.x * (1. - uMirror);
  R += tilt * (position.x * uPtr.x * .085 + position.y * uPtr.y * .065);
  vec3 bent = vec3(R * sin(phi), aCard.z + q.y, R * cos(phi));
  vec3 c = vec3(R0 * sin(th), aCard.z, R0 * cos(th));
  vec3 flatP = c + vec3(cos(th), 0., -sin(th)) * q.x + vec3(0., q.y, 0.);
  vec3 p = mix(flatP, bent, aFx.x);
  // true planar mirror across the floor plane uY0 (zero per-card height mismatch)
  if (uMirror > .5) p.y = 2. * uY0 - p.y;
  vec3 nBase = mix(vec3(sin(th), 0., cos(th)), vec3(sin(phi), 0., cos(phi)), aFx.x);
  // tilt the normal slightly with the hover tilt so specular gallery light glides over the surface
  vN = normalize(nBase + vec3(-uPtr.x * .16, -uPtr.y * .14, 0.) * tilt);
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
  vUv = uv; vPhi = phi; vTrail = trail; vTheta = th; vBend = aFx.x;
  vKind = aCard.w; vTile = aSize.z; vPres = aSize.w; vSweep = aFx.z; vZoom = aFx.w; vSize = aSize.xy; vDev = aDev; vPar = aPar;
}`;

export const CARD_FS = /* glsl */`
precision highp float;
uniform sampler2D uPhotos, uDrawings, uHero;
uniform vec4 uAtlas; uniform vec2 uPad;
uniform float uHeroTile, uHeroMix;
uniform float uRadius, uFocus, uBlurK, uBlurMax;
uniform float uFogNear, uFogFar, uFogMax;
uniform vec3 uFogColor, uLight, uSun;
uniform float uSheen, uFeather, uMirror, uReflect, uFlow, uLiqFrag, uParIter, uExposure, uY0;
uniform vec2 uPtr, uStagePtr, uDrag, uTrack;   // hovered card pointer, stage pointer (−1 … 1), touch drag, lacquer annulus
uniform vec4 uMask;                 // the copy's box + 24 px (device px, GL origin): no reflection over the copy
in vec2 vUv; in vec3 vN; in vec3 vW; in float vDist; in float vPhi; in float vTrail;
flat in vec4 vDev; flat in vec4 vPar;
flat in float vKind, vTile, vPres, vSweep, vZoom, vTheta, vBend; flat in vec2 vSize;
out vec4 outColor;
const vec3 WARM = vec3(.972, .71, .62);
${COMMON}
void main() {
  // soft feathered fade near the copy band (never a hard rectangular cut through the reflection)
  float copyFade = 1.;
  if (uMirror > .5 && uMask.z > uMask.x) {
    float dx = max(uMask.x - gl_FragCoord.x, gl_FragCoord.x - uMask.z);
    float dy = max(uMask.y - gl_FragCoord.y, gl_FragCoord.y - uMask.w);
    float distBox = length(max(vec2(dx, dy), 0.)) + min(max(dx, dy), 0.);
    copyFade = smoothstep(-8., 56., distBox);
    if (copyFade < .004) discard;
  }
  vec2 p = (vUv - .5) * vSize;
  float fl = abs(uFlow) * vBend;
  vec3 sw = fl > 0. ? swell(vPhi, p.y) : vec3(0.);
  float d = sdRound(p, vSize * .5, uRadius);
  d += fl * .007 * sw.x;                                       // LIQUID 2/3: the rounded edge flows too (≤ 2 px)
  float aa = max(fwidth(d), 1e-5) * .75;
  float mask = 1. - smoothstep(-aa, aa, d);
  if (mask < .02 || vPres < .002) discard;
  // refined lacquer reflection: soft contact fade (no rounded-corner pinch), smooth cubic falloff, soft annulus edge
  float refl = 1., reflLac = 0.;
  if (uMirror > .5) {
    float len = .36 * mix(1., .55, smoothstep(.4, .65, abs(vTheta)));
    float contact = smoothstep(0., .032, vUv.y);
    float fade = 1. - smoothstep(0., len, vUv.y);
    refl = contact * fade * fade * fade;
    float t = (uY0 - cameraPosition.y) / min(vW.y - cameraPosition.y, -1e-4);
    float r = length((cameraPosition + (vW - cameraPosition) * t).xz);
    reflLac = smoothstep(uTrack.x - .35, uTrack.x + .25, r) * (1. - smoothstep(uTrack.y - .35, uTrack.y + .25, r));
    refl *= uReflect * mix(.045, .24, reflLac) * copyFade;
    if (refl < .004) discard;
  }
  // points → matière (§9.17, as « Le relevé »'s « Faire vivre »): behind the wave the card is its photograph, ahead of
  // it only the holographic points (the cloud). The edge is one clean, narrow feather: no lattice, no swelling squares.
  float s = vDev.y > 0. ? vUv.x : 1. - vUv.x;
  float ahead = s - vDev.x;
  float dev = 1. - smoothstep(-uFeather * .16, uFeather * .16, ahead);
  if (dev < .004) discard;
  float cover = dev, joined = 1.;
  vec2 uv = vUv;
  bool back = (uMirror > .5) == gl_FrontFacing;
  // never a card's back, never a mirrored picture (client review, 1 Dec): the far side is points only
  if (back) discard;
  uv = (uv - .5) * vZoom + .5;
  float bias = clamp((vDist - uFocus) * uBlurK, 0., uBlurMax) + uMirror * (1.2 + 5. * vUv.y);
  float echo = 0.;
  float fk = fl * uLiqFrag * (vKind < .5 ? 1. : .45);
  if (fk > 0.) {
    // LIQUID 3/3, the picture: refracted by the swell's slope (≤ .8 %), dragged toward the trailing edge (≤ 1 %),
    // softened a little; the photograph's red a hair ahead (≤ .25 %, never a channel split: no cyan)
    float sg = uFlow < 0. ? -1. : 1.;
    uv += fk * (vec2(sw.y, sw.z * 1.5) * .0055 + vec2((back ? 1. : -1.) * sg * .01 * vTrail * vTrail, 0.));
    bias += fl * .5;
    if (vKind < .5) echo = uFlow * vBend * uLiqFrag * .0025 * (back ? -1. : 1.);
  }
  vec3 col;
  if (vKind < .5) {
    // 2.5D DEPTH PARALLAX (multi-step parallax occlusion): responds to hovered pointer, ambient stage pointer,
    // card angle to the camera (true perspective window shift as cards glide across the ring), and touch drag.
    vec2 amb = uStagePtr * .014 * (1. - vPar.x) * smoothstep(1.2, 0., abs(vTheta));
    vec2 par = (uPtr * vPar.x * .038 + amb + vec2(-sin(vTheta) * .026, 0.) * (1. - .6 * vPar.x) + uDrag * .014) * vBend;
    float pl = length(par);
    if (pl > .042) par *= .042 / pl;
    if (back) par.x = -par.x;
    par.y *= 1.35;
    if (vPar.z > 0. && pl > 1e-6) {
      float z = texture(uPhotos, tileUV(clamp(uv, .002, .998), vTile)).a;
      vec2 uvp = uv - par * (z - vPar.y) * vPar.z;
      if (uParIter > 1.5) {
        z = texture(uPhotos, tileUV(clamp(uvp, .002, .998), vTile)).a;
        uvp = uv - par * (z - vPar.y) * vPar.z;
      }
      if (uParIter > 2.5) {
        float z3 = texture(uPhotos, tileUV(clamp(uvp, .002, .998), vTile)).a;
        uvp = mix(uvp, uv - par * (z3 - vPar.y) * vPar.z, .65);
        float z4 = texture(uPhotos, tileUV(clamp(uvp, .002, .998), vTile)).a;
        uvp = mix(uvp, uv - par * (z4 - vPar.y) * vPar.z, .5);
      }
      uv = uvp;
    }
    uv = clamp(uv, .002, .998);
    if (uMirror > .5) {
      // soft 5-tap distance-dependent blur in the lacquer glaze (sharp near contact, silky blur further down)
      float rBlur = (.004 + .022 * vUv.y);
      col = texture(uPhotos, tileUV(uv, vTile), bias).rgb * .36;
      col += texture(uPhotos, tileUV(clamp(uv + vec2(rBlur, rBlur * .7), .002, .998), vTile), bias + .6).rgb * .16;
      col += texture(uPhotos, tileUV(clamp(uv + vec2(-rBlur, rBlur * .7), .002, .998), vTile), bias + .6).rgb * .16;
      col += texture(uPhotos, tileUV(clamp(uv + vec2(0., rBlur * 1.6), .002, .998), vTile), bias + 1.).rgb * .16;
      col += texture(uPhotos, tileUV(clamp(uv + vec2(0., -rBlur * .8), .002, .998), vTile), bias + .4).rgb * .16;
      // warm oxblood glaze tint on the lacquer track so reflections integrate organically into the red floor
      float lum = dot(col, vec3(.299, .587, .114));
      col = mix(col, vec3(lum) * vec3(1.06, .64, .58), reflLac * (.32 + .35 * vUv.y));
    } else {
      col = texture(uPhotos, tileUV(uv, vTile), bias).rgb;
      if (abs(vTile - uHeroTile) < .5 && uHeroMix > 0.) col = mix(col, texture(uHero, uv, bias).rgb, uHeroMix);
    }
    if (echo != 0. && uMirror < .5) {
      vec2 ue = clamp(uv + vec2(echo, 0.), .002, .998);
      float r2 = texture(uPhotos, tileUV(ue, vTile), bias).r;
      if (abs(vTile - uHeroTile) < .5 && uHeroMix > 0.) r2 = mix(r2, texture(uHero, ue, bias).r, uHeroMix);
      col.r = max(col.r, r2);
    }
  } else {
    // the drawing: its ink a hair over its own shadow on the paper (W11, ≤ .5 %), with the same look as the photographs
    vec2 par = (uPtr * vPar.x * .015 + vec2(-sin(vTheta) * .012, 0.) * (1. - vPar.x)) * vBend;
    if (back) par.x = -par.x;
    uv = clamp(uv, .002, .998);
    col = texture(uDrawings, tileUV(clamp(uv - par * .27, .002, .998), vTile), bias).rgb;
    if (dot(par, par) > 1e-10) {
      float ink = 1. - dot(texture(uDrawings, tileUV(clamp(uv + par * .2, .002, .998), vTile), bias + 1.).rgb, vec3(.3, .6, .1));
      col *= 1. - .12 * clamp(ink * 1.4, 0., 1.) * (1. - (1. - dot(col, vec3(.3, .6, .1))));
    }
  }
  vec3 Nn = normalize(back ? -vN : vN);
  vec3 V = normalize(cameraPosition - vW);
  col *= mix(.9, 1., smoothstep(-.2, .75, dot(Nn.xz, normalize(uLight.xz)))) * (back ? .9 : 1.);
  vec3 H = normalize(uLight + V);
  float spec = pow(max(dot(Nn.xz, normalize(H.xz)), 0.), 220.) * uSheen * (vKind < .5 ? 1. : .6) * (back ? 0. : 1.);
  col += spec * (vec3(1.) - col);
  // the window's light on the card (W18): a broad lobe from the sun, ≤ 4 % (none on the door's landing frame)
  vec3 Hs = normalize(-uSun + V);
  float sunL = pow(max(dot(Nn.xz, normalize(Hs.xz)), 0.), 6.) * .04 * min(1., vPar.w / .3) * (back ? 0. : 1.);
  col += sunL * (vec3(1.) - col);
  if (fk > 0. && vKind < .5) {
    float glint = smoothstep(.86, 1., sw.y * .7) * fl * fl * .12 * (back ? 0. : 1.);
    col += glint * (vec3(1.) - col);
  }
  // hover: one light band crosses the card once + museum-glass pointer spotlight
  float diag = (vUv.x + vUv.y) * .5;
  float band = exp(-pow((diag - vSweep) / .12, 2.)) * step(-.2, vSweep) * step(vSweep, 1.2);
  col += band * .11 * (vec3(1.) - col);
  if (uMirror < .5 && vPar.x > .001 && !back) {
    vec2 pUv = uPtr * .5 + .5;
    float spot = exp(-dot(vUv - pUv, vUv - pUv) * 4.5) * vPar.x;
    col += spot * .075 * mix(vec3(1.), WARM, .25) * (vec3(1.) - col);
  }
  // subtle edge framing & focus clarity: front card pops slightly brighter, side cards settle gently
  float centerFocus = smoothstep(1.15, 0., abs(vTheta));
  col *= mix(.94, 1.015, centerFocus);
  // refined museum-frame bevel rim: crisp 2.2 px subtle glass highlight top-left, gentle grounding shade bottom-right
  if (uMirror < .5 && vPar.w > 0. && !back) {
    float px = max(fwidth(p.x), 1e-5);
    float edge = (1. - smoothstep(0., 2.2 * px, -d)) * joined * (vPar.w + vPar.x * .25);
    vec2 dir = normalize(p / (vSize * .5) + 1e-5);
    col = mix(col, vec3(1., .99, .97), edge * clamp(dot(dir, vec2(-.832, .555)), 0., 1.) * .42);
    col *= 1. - edge * clamp(dot(dir, vec2(.832, -.555)), 0., 1.) * .18;
  }
  col *= uExposure;
  float fog = smoothstep(uFogNear, uFogFar, vDist) * uFogMax;
  fog = 1. - (1. - fog) * vPres;
  col = mix(col, uFogColor, fog);
  float a = mask * cover * refl;
  outColor = vec4(min(col, vec3(1.)) * a, a);
}`;

/* ── The cloud ──────────────────────────────────────────────────────────────────────────────────────────────── */

/* GOOEY (client idea, 1 Dec), shared by the floor and the points: the drops of the next chapter's ground. Needs
   uniforms uBlobC (CSS px, y down), uRes (CSS px). */
const BLOB = /* glsl */`
float hb(float n) { return fract(sin(n * 78.233) * 43758.5453); }
// the next chapter's ground does not wipe in: it arrives as drops born at the drawing's
// centre that merge like lacquer (a metaball field, threshold with an anti-aliased edge), calm and one-way
float blobField(vec2 px, float t) {
  float R = length(uRes);
  vec2 d0 = px - uBlobC;
  float r0 = R * (.035 + .95 * t * t);
  float f = r0 * r0 / max(dot(d0, d0), 1.);
  for (int i = 0; i < 9; i++) {
    float fi = float(i), h = hb(fi + 3.1), k = hb(fi + 11.7);
    float ang = fi * 2.39996 + .4;
    vec2 c = uBlobC + vec2(cos(ang), sin(ang) * .8) * R * (.05 + (.22 + .3 * h) * smoothstep(0., .8, t));
    float r = R * (.012 + .11 * k) * smoothstep(.02 + .25 * h, .35 + .3 * h, t) * (1. - .4 * smoothstep(.7, 1., t));
    vec2 d = px - c;
    f += r * r / max(dot(d, d), 1.);
  }
  return f;
}
`;

export const POINT_VS = /* glsl */`
${MONDE_GLSL.pars}
uniform vec4 uCA[16];      // angle, radius, y, kind
uniform vec4 uCB[16];      // w, h, tile, wave
uniform vec4 uCC[16];      // side, alpha, lift, lattice columns
uniform sampler2D uPhotos, uDrawings;
uniform vec4 uAtlas; uniform vec2 uPad;
uniform float uFeather, uFocal, uRef, uRadius, uPFogNear, uPFogFar, uPFogMax, uFlow, uY0, uDrop, uPx, uHi, uDense;
uniform float uGather;     // the exit: the points gather into the drawing of « 01 » (0 → 1)
uniform vec4 uDraw;        // where that drawing lies, NDC: origin (top-left of its viewBox), NDC per plan unit
uniform float uDrawA;      // the gathered drawing's presence (it fades under « Nos essentiels » on phones)
uniform float uBlob; uniform vec2 uBlobC, uRes; uniform vec3 uOnSol;   // the ground arriving, and the ink on it
in vec3 aTarget;           // this point's place on the drawing (plan units) and 1 on its accent line
out vec3 vCol; out float vA; out float vFog; out float vWave; out vec2 vStretch;
${MONDE_GLSL.vertex}
${MONDE_GLSL.palette}
const vec3 INK = vec3(.102, .090, .078), ACCENT = vec3(.557, .165, .137);
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
${COMMON}
${BLOB}
void main() {
  int id = int(position.z + .5);
  vec4 A = uCA[id], B = uCB[id], C = uCC[id];
  float n = float(gl_VertexID);
  float r1 = h1(n), r2 = h1(n + 17.31), r3 = h1(n + 41.97), r4 = h1(n + 63.11), r5 = h1(n + 88.7);
  // a survey, not a screen: each point jittered inside its cell (the hero's random scatter, never a lattice)
  vec2 cell = vec2(C.w, C.w / 1.5);
  vec2 uv = clamp(position.xy + .5 + (vec2(r4, r5) - .5) / cell, 0., 1.);
  vec2 q = (uv - .5) * B.xy;
  float s = C.x > 0. ? uv.x : 1. - uv.x;
  float ahead = s - B.w;
  float dev = 1. - smoothstep(-uFeather * .16, uFeather * .16, ahead);
  float live = smoothstep(-uFeather, uFeather * .5, B.w) * (1. - smoothstep(1., 1. + 2. * uFeather, B.w));
  // the wave lives in the points (§9.17): a soft front where they brighten (× 1.6), swell (× 1.3) and warm toward
  // the Maison's ink and red; behind it they land on the photograph and give way to it
  float band = exp(-pow((ahead - .035) / .06, 2.)) * live;
  float there = smoothstep(-.035, .004, ahead) * (1. - dev);
  float warmTo = step(.84, r2);
  float a = C.y * there * (.5 + .5 * band);
  if (sdRound(q, B.xy * .5, uRadius) > 0.) a = 0.;
  float lift = C.z * (r3 * 1.15 - .15) * smoothstep(.02, .3, ahead);
  // DROPLETS (W8, M2): under the turn each point lags its card along the arc by its own amount (× L: at rest the
  // cloud is exactly itself)
  float fl = abs(uFlow);
  float lag = -(uFlow < 0. ? -1. : 1.) * fl * (.05 + .22 * r1 * r1);
  float R = A.y + lift;
  float phi = A.x + (q.x + lag) / A.y;
  vec3 nor = vec3(sin(phi), 0., cos(phi));
  float y = A.z + q.y + lift * .35 * (r1 - .5) + uDrop * .12 * (1. - smoothstep(0., 1., C.y));
  vec3 p = vec3(R * nor.x, y, R * nor.z);
  vec4 w = modelMatrix * vec4(p, 1.);
  bool back = dot(nor, cameraPosition - w.xyz) < 0.;
  // the far side of the ring is depth and light: dimmer points, never a readable picture
  float far = smoothstep(1.35, 2.6, abs(A.x));
  vec3 col;
  if (A.w < .5) col = textureLod(uPhotos, tileUV(vec2(back ? 1. - uv.x : uv.x, uv.y), B.z), 1.).rgb;
  else col = textureLod(uDrawings, tileUV(uv, B.z), 1.).rgb;
  col = mix(col * (1. - .22 * band), mix(VIF, SIGNAL, warmTo * .6), band * .42);
  col = mix(col, mix(col, IVORY, .15), far);
  a *= mix(1., .8, far);
  float size = uPx * (1.1 + .3 * band);
  float wv = band;
  vec4 mv = viewMatrix * w;
  float dist = -mv.z;
  vec4 clip = projectionMatrix * mv;
  clip.z -= .0015 * clip.w;
  // THE EXIT: each point travels (its own delay) onto the line of the first essential's drawing; the wave passes
  // through it on the way (it swells and warms, then settles as ink, the accent line in Maison red)
  float g = clamp((uGather - .42 * r3) / .58, 0., 1.);
  g = g * g * (3. - 2. * g);
  float gw = sin(3.14159 * g);
  if (uGather > 0.) {
    vec2 tn = uDraw.xy + aTarget.xy * uDraw.zw;
    vec2 nd = mix(clip.xy / clip.w, tn, g);
    clip = vec4(nd * clip.w, clip.z, clip.w);
    vec3 inkC = aTarget.z > .5 ? ACCENT : INK;
    // where the next chapter's ground has arrived, the drawing turns to its own ink (as the relevé's lines turn ink
    // where the fold brings the day): the hand-off to the essentials' drawing is exact
    if (uBlob > 0.) {
      vec2 sp = vec2(tn.x * .5 + .5, .5 - tn.y * .5) * uRes;
      float on = smoothstep(.9, 1.1, blobField(sp, uBlob));
      inkC = mix(inkC, uOnSol, on);
    }
    col = mix(mix(col, mix(VIF, SIGNAL, warmTo * .6), gw * .5), inkC, smoothstep(.55, 1., g));
    a = mix(a, .74 * uDrawA, smoothstep(0., .35, g));
    size = mix(size, uPx * .6, g) * (1. + .3 * gw);
    wv = max(wv, gw);
  }
  gl_Position = clip;
  // round crisp sprites, smaller and dimmer with depth, never larger than 6 css px (§9.21 A: no bokeh)
  float css = size * uDense * mix(clamp(uRef / max(dist, 1e-3), .5, uHi), 1., g) * (.82 + .36 * r2);
#ifdef HALO
  // the bloom by construction, one point in five: a wide faint glow of the point's own colour
  css = min(css * 7.5, 18.); a *= .07 * (1. - g); col = mix(col, WARM, .2);
#else
  css = min(css, 6.);
#endif
  gl_PointSize = max(css * uMondeDpr, 1.);
  vStretch = vec2(1. + fl * 1.2 * (.3 + r1), abs(nor.z) * step(.01, fl) * (1. - g));
  a *= mix(mondeDim(dist, uRef), 1., g);
  a *= mix(mix(.3, 1., smoothstep(.06, .5, abs(dot(nor, normalize(cameraPosition - w.xyz))))), 1., g);
  vFog = smoothstep(uPFogNear, uPFogFar, dist) * uPFogMax * (1. - g);
  vCol = col;
  vWave = wv;
  vA = clamp(a, 0., 1.);
  if (vA < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;

export const POINT_FS = /* glsl */`
precision highp float;
${MONDE_GLSL.pars}
uniform float uHolo;
in vec3 vCol; in float vA; in float vFog; in float vWave; in vec2 vStretch;
out vec4 outColor;
${MONDE_GLSL.fragment}
${MONDE_GLSL.holo}
void main() {
  vec2 pc = gl_PointCoord;
  // a droplet under the turn: a little longer along it (round at rest)
  if (vStretch.y > 0.) { vec2 c = (pc - .5) * 2.; c.y *= mix(1., vStretch.x, vStretch.y); pc = c * .5 + .5; }
#ifdef HALO
  float ha = mondeHalo(pc, vA, vFog);
  if (ha < .002) discard;
  outColor = vec4(vCol * ha, ha);
  return;
#endif
  vec4 o = mondeHoloPoint(pc, vCol, vA, vFog, uHolo, vWave);
  if (o.a <= 0.) discard;
  outColor = o;
}`;

/* ── The room: one full-screen pass for the floor ───────────────────────────────────────────────────────────── */

export const FS_VS = /* glsl */`out vec2 vNdc; void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;

export const FLOOR_FS = /* glsl */`
precision highp float;
uniform mat4 uInvVP; uniform vec3 uCam, uSun, uLightCol;
uniform float uRW, uWinA, uY0, uR0, uR1, uRP, uTide, uLobe, uFlood, uPool, uBars, uShadowK, uWake, uTurn, uFlow, uConv, uExposure, uScene, uCove, uOn;
uniform vec2 uAspect;   // W / H, and 1
uniform float uWhite, uBlob, uDrain;   // the exit: the room at its whitest, the sage arriving, the track drained
uniform vec2 uBlobC, uRes;            // the blobs' source (CSS px, y down: the drawing's centre), the stage (CSS px)
uniform vec3 uSol, uSolLow; uniform vec4 uLum;   // « Nos essentiels »' ground (essentiels.css --ne-sol, -low, -lumiere)
uniform vec4 uCA[16], uCB[16];
uniform float uShade[16], uLand[16];
in vec2 vNdc; out vec4 outColor;
const float PI = 3.14159265;
const vec3 STONE_N = vec3(.945, .929, .898), STONE_F = vec3(.929, .910, .875);
const vec3 LAC_A = vec3(.557, .165, .137), LAC_B = vec3(.290, .078, .067), LAC_LIT = vec3(.659, .208, .173);
const vec3 SHADOW = vec3(.165, .078, .063), WALL_F = vec3(.980, .973, .957);
const vec3 LOW = vec3(.247, .067, .055);
${COMMON.split("vec2 tileUV")[0]}
${WINDOW}
// the « Nos essentiels » ground (essentiels.css .ne-laque, now SAUGE), in the stage's CSS space (x right, y down)
vec3 solField(vec2 s) {
  vec3 c = uSol;
  if (uScene > .5) {
    float t3 = length((s - vec2(.5, 1.28)) / vec2(1.3, .95));
    c = mix(c, uSolLow, clamp(1. - t3 / .64, 0., 1.));
    float t1 = length((s - vec2(.14, -.08)) / vec2(.62, .54));
    c = mix(c, uLum.rgb, uLum.a * clamp(1. - t1 / .62, 0., 1.));
  } else {
    c = mix(c, uLum.rgb, .7 * uLum.a * clamp(1. - s.x / .62, 0., 1.));
  }
  return c;
}
${BLOB}
void main() {
  if (uOn < .5) discard;
  vec4 n4 = uInvVP * vec4(vNdc, -1., 1.), f4 = uInvVP * vec4(vNdc, 1., 1.);
  vec3 ro = uCam, rd = normalize(f4.xyz / f4.w - n4.xyz / n4.w);
  vec3 col = vec3(0.);
  float alpha = 0.;
  float tf = rd.y < -1e-5 ? (uY0 - ro.y) / rd.y : -1.;
  vec3 P = ro + rd * tf;
  float r = length(P.xz);
  float reach = uRW + uFlood * 400.;
  if (tf > 0. && r < reach) {
    float phi = atan(P.x, P.z);
    alpha = 1. - smoothstep(uRW - uCove, uRW, r) * (1. - smoothstep(0., .25, uFlood));
    float far = smoothstep(3., 22., tf);
    vec3 stone = mix(STONE_N, STONE_F, far);
    // the lacquer track (D2): an annulus under the ring, its outer edge out of the frame's foot; the flood's front is
    // not a perfect circle (the house fold as a slow lobe)
    float r1 = uR1 * (1. + uLobe * .06 * sin(2. * phi + 1.1));
    float aa = max(fwidth(r), 1e-4) * 1.2;
    float lac = (uR0 < .02 ? 1. : smoothstep(uR0 - aa, uR0 + aa, r)) * (1. - smoothstep(r1 - aa, r1 + aa, r)) * (1. - uDrain);
    vec3 lq = mix(LAC_A, LAC_B, smoothstep(uR0, max(r1, uR0 + .1), r) * .5);
    lq = mix(lq, LAC_LIT, pow(1. - clamp(-rd.y, 0., 1.), 4.) * .17);
    // the window's light, walked back along the sun to the window (with its glazing bars on desktop)
    float l = 0.;
    if (uPool > 0.) {
      vec3 qw = wallHit(P, -uSun);
      l = windowLight(qw, .1 + .03 * length(qw - P), uBars) * uPool;
    }
    stone = mix(stone, uLightCol, l);
    lq = mix(lq, LAC_LIT, l * .62);
    col = mix(stone, lq, lac);
    // the room mirrored in the glaze (Fresnel): stone .10 + .50 F, lacquer .05 + .30 F at most (more turns it pink);
    // the wake: within 3 m of the ring the mirrored ray ripples with the turn (× |L|)
    float wake = uWake * .02 * sin(9. * (r - 4.) - 14. * uTurn) * (1. - smoothstep(0., 3., abs(r - uRP)));
    float F = pow(clamp(1. + rd.y + wake, 0., 1.), 5.);
    float gloss = mix(.10 + .50 * F, .05 + .30 * F, lac) * (1. - uFlood);
    col = mix(col, mix(WALL_F, vec3(1.), smoothstep(.2, .6, F)), gloss);
    // the tide's lip (§4): a hairline toward the lit lacquer at the moving front, never toward white
    if (uTide > 0.) col = mix(col, LAC_LIT, exp(-pow((r - uTide + .09) / .07, 2.)) * .16 * lac);
    // contact shadows in warm umber, lengthened on the trailing side while turning; the landing rings of the entry
    if (abs(r - uRP) < .9) {
      float sh = 0., ring = 0.;
      for (int i = 0; i < 16; i++) {
        vec4 A = uCA[i];
        if (uShade[i] < .001 && uLand[i] <= 0.) continue;
        float dd = mod(phi - A.x + PI, 2. * PI) - PI + uFlow * .075;
        float arc = abs(dd) * A.y - uCB[i].x * .5 - abs(uFlow) * .075 * A.y;
        float dr = r - A.y;
        sh += (1. - smoothstep(-.3, .04, arc)) * (.7 * exp(-dr * dr / .0032) + .3 * exp(-dr * dr / .014)) * uShade[i];
        if (uLand[i] > 0. && uLand[i] < 1.) {
          float ex = length(vec2(max(arc, 0.), dr));
          float rad = uLand[i] * .8;
          ring += exp(-pow((ex - rad) / .05, 2.)) * (1. - uLand[i]);
        }
      }
      col = mix(col, SHADOW, clamp(sh * uShadowK * 1.25, 0., .30));
      col = mix(col, LAC_LIT * 1.12, clamp(ring * .06, 0., .06) * lac);
    }
    // the exit: the rotonde at its brightest, a white of ivory light (the track has drained first)
    col = mix(col, vec3(1., .996, .985), uWhite * .85);
    col *= uExposure;
  }
  vec4 o = vec4(min(col, vec3(1.)) * alpha, alpha);
  // then « Nos essentiels »' sage arrives from the drawing's centre, gooey, and takes the whole frame
  if (uBlob > 0.) {
    vec2 sp = vec2(vNdc.x * .5 + .5, .5 - vNdc.y * .5);
    float f = blobField(sp * uRes, uBlob);
    float fw = max(fwidth(f), 1e-4);
    float cov = smoothstep(1. - fw, 1. + fw, f);
    vec3 sc = solField(sp);
    // a hair of shade inside the drops' edge (wet stone), gone once they have merged into one ground
    sc *= 1. - .05 * exp(-pow((f - 1.15) / .18, 2.)) * (1. - smoothstep(.75, 1., uBlob));
    if (uBlob >= .999) cov = 1.;
    o = mix(o, vec4(sc, 1.), cov);
  }
  if (o.a < .002) discard;
  outColor = o;
}`;

/* ── The door slab (W1): the page is the wall; its rounded opening is where the stand's last view docked ────── */

export const DOOR_FS = /* glsl */`
precision highp float;
uniform mat4 uInvVP; uniform vec3 uCam, uPage, uLacA, uLacB;
uniform vec4 uHole;    // centre x, y, half width, half height (world, on the wall's front plane)
uniform float uZw, uThick, uHoleR, uOn, uExposure; uniform vec2 uSplay;
in vec2 vNdc; out vec4 outColor;
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  if (uOn < .5 || uCam.z < uZw - uThick) discard;
  vec4 n4 = uInvVP * vec4(vNdc, -1., 1.), f4 = uInvVP * vec4(vNdc, 1., 1.);
  vec3 rd = normalize(f4.xyz / f4.w - n4.xyz / n4.w);
  float t0 = max((uZw - uCam.z) / rd.z, 0.), t1 = (uZw - uThick - uCam.z) / rd.z;
  vec3 p0 = uCam + rd * t0, p1 = uCam + rd * t1;
  float d0 = sdRound(p0.xy - uHole.xy, uHole.zw, uHoleR), d1 = sdRound(p1.xy - uHole.xy, uHole.zw + uSplay, uHoleR);
  float aa = fwidth(d0) * .75;
  if (d0 > aa && uCam.z > uZw) { outColor = vec4(uPage, 1.); return; }
  if (d1 <= 0.) { float e = 1. - smoothstep(-aa, aa, d0); if (e > .999 || uCam.z <= uZw) discard; outColor = vec4(uPage * (1. - e), 1. - e); return; }
  // the reveal: where along the wall's thickness the ray meets the opening's side (7 bisection steps)
  float lo = 0., hi = 1.;
  for (int i = 0; i < 7; i++) { float m = (lo + hi) * .5; vec3 pm = mix(p0, p1, m); if (sdRound(pm.xy - uHole.xy, uHole.zw + uSplay * m, uHoleR) > 0.) hi = m; else lo = m; }
  vec3 ph = mix(p0, p1, hi);
  vec2 e2 = vec2(.002, 0.), pp = ph.xy - uHole.xy; vec2 hb = uHole.zw + uSplay * hi;
  vec2 nrm = normalize(vec2(sdRound(pp + e2.xy, hb, uHoleR) - sdRound(pp - e2.xy, hb, uHoleR), sdRound(pp + e2.yx, hb, uHoleR) - sdRound(pp - e2.yx, hb, uHoleR)));
  float key = clamp(dot(-nrm, normalize(vec2(.5, -.85))), 0., 1.);
  vec3 lac = mix(uLacB, uLacA, .35 + .65 * key);
  lac += exp(-pow((hi - .42) / .09, 2.)) * .07;           // one specular band along the reveal
  lac *= uExposure;
  float edge = smoothstep(-aa, aa, d0) * step(uZw, uCam.z);
  outColor = vec4(mix(lac, uPage, edge), 1.);
}`;

/* ── The dust in the window's beam (W13, D10) ───────────────────────────────────────────────────────────────── */

export const DUST_VS = /* glsl */`
${MONDE_GLSL.pars}
uniform float uRW, uWinA, uDustA;
uniform vec3 uSun;
uniform vec4 uMaskA, uMaskB;   // the copy's and the name's boxes + 24 px (device px, GL origin)
uniform vec2 uRes;             // device px
in float aSeed;
out float vA;
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
${WINDOW}
void main() {
  float t = uMondeTime;
  // three sines, ≤ 3 cm/s
  vec3 p = position + vec3(sin(t * .21 + aSeed * 6.3), sin(t * .13 + aSeed * 3.1) * .5, cos(t * .17 + aSeed * 9.7)) * .12;
  vec3 q = wallHit(p, -uSun);
  float beam = windowLight(q, .3, 0.);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  vec2 sp = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
  float off = 1.;
  if (sp.x > uMaskA.x && sp.x < uMaskA.z && sp.y > uMaskA.y && sp.y < uMaskA.w) off = 0.;
  if (sp.x > uMaskB.x && sp.x < uMaskB.z && sp.y > uMaskB.y && sp.y < uMaskB.w) off = 0.;
  float sz = fract(aSeed * 37.7);
  gl_PointSize = (1.2 + 2.8 * sz * sz) * uMondeDpr * clamp(9. / max(-mv.z, .1), .6, 1.4);
  vA = .45 * beam * (.4 + .6 * sz) * uDustA * off;
  if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
}`;
export const DUST_FS = /* glsl */`
precision highp float;
in float vA; out vec4 outColor;
void main() { float a = (1. - smoothstep(.3, 1., length(gl_PointCoord - .5) * 2.)) * vA; if (a < .004) discard; outColor = vec4(vec3(1., .965, .933) * a, a); }`;
