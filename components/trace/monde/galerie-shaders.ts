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
uniform float uMirror, uGap, uFlow;
uniform vec4 uAtlas; uniform vec2 uPad;
out vec2 vUv; out vec3 vN; out vec3 vW; out float vDist; out float vPhi; out float vTrail;
flat out vec4 vDev; flat out vec4 vPar;
flat out float vKind, vTile, vPres, vSweep, vZoom, vTheta, vBend; flat out vec2 vSize;
${COMMON}
void main() {
  vec2 q = position.xy * aSize.xy;
  float R0 = aCard.y + aFx.y, R = R0, th = aCard.x;
  // LIQUID 1/3, the sheet (§7.2, middle dose): the leading edge is on time, the trailing edge lags (t²: a stretch,
  // never a rigid skew, ≤ 6 % of the width), the middle thins (≤ 3 %), the card rides the world-fixed swell (≤ 3 cm).
  // Every term × L × the card's bend: a flat card (the door, a pressed card) never flows; at rest L is exactly 0.
  float fl = abs(uFlow) * aFx.x, sg = uFlow < 0. ? -1. : 1.;
  float trail = .5 - position.x * sg;
  q.x -= sg * fl * .06 * aSize.x * trail * trail;
  q.y *= 1. - .03 * fl * (1. - 4. * position.x * position.x);
  // the lacquer is the liquid (D19): the reflection lags the card a little (≤ 10 % of a width)
  if (uMirror > .5) q.x -= uFlow * aFx.x * .1 * aSize.x;
  float phi = th + q.x / R0;
  R += .03 * fl * swell(phi, q.y).x;
  vec3 bent = vec3(R * sin(phi), aCard.z + q.y, R * cos(phi));
  vec3 c = vec3(R0 * sin(th), aCard.z, R0 * cos(th));
  vec3 flatP = c + vec3(cos(th), 0., -sin(th)) * q.x + vec3(0., q.y, 0.);
  vec3 p = mix(flatP, bent, aFx.x);
  if (uMirror > .5) p.y = 2. * (aCard.z - aSize.y * .5 - uGap) - p.y;
  vN = normalize(mix(vec3(sin(th), 0., cos(th)), vec3(sin(phi), 0., cos(phi)), aFx.x));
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
uniform vec2 uPtr, uDrag, uTrack;   // pointer on the hovered card (−1 … 1), the finger's offset (card widths), the lacquer annulus
uniform vec4 uMask;                 // the copy's box + 24 px (device px, GL origin): no reflection over the copy
in vec2 vUv; in vec3 vN; in vec3 vW; in float vDist; in float vPhi; in float vTrail;
flat in vec4 vDev; flat in vec4 vPar;
flat in float vKind, vTile, vPres, vSweep, vZoom, vTheta, vBend; flat in vec2 vSize;
out vec4 outColor;
const vec3 WARM = vec3(.972, .71, .62);
${COMMON}
void main() {
  if (uMirror > .5 && gl_FragCoord.x > uMask.x && gl_FragCoord.x < uMask.z && gl_FragCoord.y > uMask.y && gl_FragCoord.y < uMask.w) discard;
  vec2 p = (vUv - .5) * vSize;
  float fl = abs(uFlow) * vBend;
  vec3 sw = fl > 0. ? swell(vPhi, p.y) : vec3(0.);
  float d = sdRound(p, vSize * .5, uRadius);
  d += fl * .007 * sw.x;                                       // LIQUID 2/3: the rounded edge flows too (≤ 2 px)
  float aa = max(fwidth(d), 1e-5) * .75;
  float mask = 1. - smoothstep(-aa, aa, d);
  if (mask < .02 || vPres < .002) discard;
  // the reflection (§6.3): the foot in the glaze, gone within 40 % of the card's height (× .6 beyond ±30°), strong on
  // the lacquer (.36), faint on the stone (.09): where the eye's ray meets the floor
  float refl = 1.;
  if (uMirror > .5) {
    float len = .4 * mix(1., .6, smoothstep(.45, .6, abs(vTheta)));
    refl = 1. - smoothstep(0., len, vUv.y); refl *= refl;
    float t = (uY0 - cameraPosition.y) / min(vW.y - cameraPosition.y, -1e-4);
    float r = length((cameraPosition + (vW - cameraPosition) * t).xz);
    float lac = smoothstep(uTrack.x - .05, uTrack.x + .05, r) * (1. - smoothstep(uTrack.y - .1, uTrack.y + .1, r));
    refl *= uReflect * mix(.09, .36, lac);
    if (refl < .004) discard;
  }
  // points → matière (§9.17): behind the wave the card is its photograph; at the wave a lattice of points that swell
  // until they join; ahead of it only the cloud (the points layer)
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
  vec2 uv = mix((floor(g) + .5) / vDev.zw, vUv, smoothstep(.35, .9, dev));
  bool back = (uMirror > .5) == gl_FrontFacing;
  if (back) uv.x = 1. - uv.x;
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
    // DEPTH (§8): what is near in the photograph moves more than what is far; the subject's plane (pivot) stays still.
    // The pointer on the hovered card, the card's own angle to the eye, the finger's drag; × the bend (the door and
    // a pressed card are flat pictures). At θ 0 with no pointer and no drag, par is 0: the picture is exact.
    vec2 par = (uPtr * vPar.x * .015 + vec2(-sin(vTheta) * .012, 0.) * (1. - vPar.x) + uDrag * .005) * vBend;
    float pl = length(par);
    if (pl > .015) par *= .015 / pl;
    if (back) par.x = -par.x;
    par.y *= 1.5;
    if (vPar.z > 0. && pl > 1e-6) {
      float z = texture(uPhotos, tileUV(clamp(uv, .002, .998), vTile)).a;
      vec2 uvp = uv - par * (z - vPar.y) * vPar.z;
      if (uParIter > 1.5) { z = texture(uPhotos, tileUV(clamp(uvp, .002, .998), vTile)).a; uvp = uv - par * (z - vPar.y) * vPar.z; }
      uv = uvp;
    }
    uv = clamp(uv, .002, .998);
    col = texture(uPhotos, tileUV(uv, vTile), bias).rgb;
    if (abs(vTile - uHeroTile) < .5 && uHeroMix > 0.) col = mix(col, texture(uHero, uv, bias).rgb, uHeroMix);
    if (echo != 0.) {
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
  // hover: one light band crosses the card once
  float diag = (vUv.x + vUv.y) * .5;
  float band = exp(-pow((diag - vSweep) / .12, 2.)) * step(-.2, vSweep) * step(vSweep, 1.2);
  col += band * .08 * (vec3(1.) - col);
  // the plate's rim (D7): a ≤ 3.5 px white edge on the lit top-left, a 16 % shade bottom-right; developed cards only
  if (uMirror < .5 && vPar.w > 0. && !back) {
    float px = max(fwidth(p.x), 1e-5);
    float edge = (1. - smoothstep(0., 3.5 * px, -d)) * joined * vPar.w;
    vec2 dir = normalize(p / (vSize * .5) + 1e-5);
    col = mix(col, vec3(1.), edge * clamp(dot(dir, vec2(-.832, .555)), 0., 1.) * .9);
    col *= 1. - edge * clamp(dot(dir, vec2(.832, -.555)), 0., 1.) * .16;
  }
  float trailW = exp(ahead / (uFeather * 2.6)) * step(ahead, 0.) * live;
  float tint = (vKind < .5 ? 1. : .45) * (1. - joined);
  col = mix(col, WARM, min(wave * .26 + trailW * .06, .4) * tint);
  col += wave * .2 * (1. - joined) * (vec3(1.) - col);
  col *= uExposure;
  float fog = smoothstep(uFogNear, uFogFar, vDist) * uFogMax;
  fog = 1. - (1. - fog) * vPres;
  col = mix(col, uFogColor, fog);
  float a = mask * cover * refl;
  outColor = vec4(min(col, vec3(1.)) * a, a);
}`;

/* ── The cloud ──────────────────────────────────────────────────────────────────────────────────────────────── */

export const POINT_VS = /* glsl */`
${MONDE_GLSL.pars}
uniform vec4 uCA[16];      // angle, radius, y, kind
uniform vec4 uCB[16];      // w, h, tile, wave
uniform vec4 uCC[16];      // side, alpha, lift, lattice columns
uniform sampler2D uPhotos, uDrawings;
uniform vec4 uAtlas; uniform vec2 uPad;
uniform float uFeather, uFocal, uRef, uRadius, uPFogNear, uPFogFar, uPFogMax, uFlow, uFall, uY0, uDrop;
out vec3 vCol; out float vA; out float vFog; out float vHolo; out vec2 vStretch;
${MONDE_GLSL.vertex}
const vec3 WARM = vec3(.972, .71, .62);
const vec3 IVORY = vec3(.953, .933, .902), LAQ = vec3(.557, .165, .137);
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
${COMMON}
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
  float born = smoothstep(0., .3, C.y * 1.3 - s * .3);
  float a = born * (1. - smoothstep(.5, .96, dev));
  if (sdRound(q, B.xy * .5, uRadius) > 0.) a = 0.;
  float lift = C.z * (r3 * 1.15 - .15) * smoothstep(.02, .3, ahead);
  // DROPLETS (W8, M2): under the turn each point lags its card along the arc by its own amount, and is drawn as a
  // short streak along the motion (≤ 10 css px); all × L, so at rest the cloud is exactly itself
  float fl = abs(uFlow);
  float lag = -(uFlow < 0. ? -1. : 1.) * fl * (.05 + .22 * r1 * r1);
  float R = A.y + lift;
  float phi = A.x + (q.x + lag) / A.y;
  vec3 nor = vec3(sin(phi), 0., cos(phi));
  // the drops of the entry (W4): each cloud is born 12 cm high and lands
  float y = A.z + q.y + lift * .35 * (r1 - .5) + uDrop * .12 * (1. - smoothstep(0., 1., C.y));
  // the exit (§12): the points fall as droplets into the lacquer, each after its own delay, and redden on the way
  float h0 = y - uY0;
  float fall = clamp((uFall - .35 * r2) / .65, 0., 1.);
  y -= fall * fall * (2.2 + 1.6 * r1);
  float hgt = y - uY0;
  vec3 p = vec3(R * nor.x, y, R * nor.z);
  vec4 w = modelMatrix * vec4(p, 1.);
  bool back = dot(nor, cameraPosition - w.xyz) < 0.;
  vec2 suv = vec2(back ? 1. - uv.x : uv.x, uv.y);
  vec3 col;
  if (A.w < .5) {
    col = textureLod(uPhotos, tileUV(suv, B.z), 2.5).rgb * .94;
  } else {
    col = textureLod(uDrawings, tileUV(suv, B.z), 1.5).rgb;
    float ink = 1. - smoothstep(.5, .93, dot(col, vec3(.3, .6, .1)));
    a *= mix(.2, 1., ink);
    col = mix(col * .93, col * .7, ink);
  }
  col = mix(col, WARM, wave * (A.w < .5 ? .3 : .14));
  col += wave * .18 * (vec3(1.) - col);
  if (fall > 0.) {
    float t = clamp(1. - hgt / max(h0, .05), 0., 1.);
    col = mix(mix(col, IVORY, smoothstep(0., .25, fall)), LAQ, smoothstep(.6, 1., t));
    a *= smoothstep(0., .12, hgt);
  }
  vec4 mv = viewMatrix * w;
  float dist = -mv.z;
  vec4 clip = projectionMatrix * mv;
  clip.z -= .0015 * clip.w;
  gl_Position = clip;
  float pitch = uFocal * (B.x / C.w) / max(dist, 1e-3);
  float deep = smoothstep(uRef + 1.5, uPFogFar - 2., dist);
  float css = pitch * (.98 + .14 * r2) * (1. + .3 * wave) * mix(1., .7, deep);
  float st = 1. + fl * 1.2 * (.3 + r1);
  css = min(css * st, 10.);
  gl_PointSize = max(css * uMondeDpr, 1.6);
  vStretch = vec2(st, abs(nor.z) * step(.01, fl));
  a *= mondeDim(dist, uRef) * min(1., .72 * (1. + .6 * wave)) * (.9 + .1 * r1) / mix(1., st, .5);
  a *= mix(.3, 1., smoothstep(.06, .5, abs(dot(nor, normalize(cameraPosition - w.xyz)))));
  vFog = smoothstep(uPFogNear, uPFogFar, dist) * uPFogMax * (1. - fall);
  vCol = col;
  vHolo = 1. - wave;
  vA = clamp(a, 0., 1.);
  if (vA < .006) gl_Position = vec4(2., 2., 2., 1.);
}`;

export const POINT_FS = /* glsl */`
precision highp float;
${MONDE_GLSL.pars}
in vec3 vCol; in float vA; in float vFog; in float vHolo; in vec2 vStretch;
out vec4 outColor;
${MONDE_GLSL.fragment}
void main() {
  vec2 pc = gl_PointCoord;
  // a droplet: long along the turn, thin across it (a thinning tail); round at rest
  if (vStretch.y > 0.) { vec2 c = (pc - .5) * 2.; c.y *= mix(1., vStretch.x, vStretch.y); pc = c * .5 + .5; }
  float a = mondeSprite(pc) * vA;
  a *= 1. - .04 * step(1., mod(gl_FragCoord.y / uMondeDpr, 2.));
  if (a < .004) discard;
  vec3 col = vCol + vec3(.05, 0., -.05) * (gl_PointCoord.x - .5) * 2. * vHolo;
  outColor = mondeOut(col, a, vFog);
}`;

/* ── The room: one full-screen pass for the floor ───────────────────────────────────────────────────────────── */

export const FS_VS = /* glsl */`out vec2 vNdc; void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;

export const FLOOR_FS = /* glsl */`
precision highp float;
uniform mat4 uInvVP; uniform vec3 uCam, uSun, uLightCol;
uniform float uRW, uWinA, uY0, uR0, uR1, uRP, uTide, uLobe, uFlood, uPool, uBars, uShadowK, uWake, uTurn, uFlow, uConv, uExposure, uScene, uCove, uOn;
uniform vec2 uAspect;   // W / H, and 1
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
// the « Nos essentiels » lacquer (essentiels.css .ne-laque), in the stage's CSS space (x right, y down, 0 → 1)
vec3 lacquerField(vec2 s) {
  vec3 c = LAC_A;
  if (uScene > .5) {
    float t3 = length((s - vec2(.5, 1.28)) / vec2(1.3, .95));
    c = mix(c, LOW, clamp(1. - t3 / .64, 0., 1.));
    float t1 = length((s - vec2(.14, -.08)) / vec2(.62, .54));
    c = mix(c, vec3(1., .808, .729), .1 * clamp(1. - t1 / .62, 0., 1.));
  } else {
    c = mix(c, vec3(1., .808, .729), .07 * clamp(1. - s.x / .62, 0., 1.));
  }
  return c;
}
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
    float lac = (uR0 < .02 ? 1. : smoothstep(uR0 - aa, uR0 + aa, r)) * (1. - smoothstep(r1 - aa, r1 + aa, r));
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
      col = mix(col, SHADOW, clamp(sh * uShadowK, 0., .22));
      col = mix(col, LAC_LIT * 1.12, clamp(ring * .06, 0., .06) * lac);
    }
    col *= uExposure;
  }
  // the exit's last frames converge, in screen space, to the essentials' own lacquer: no white pixel remains
  vec4 o = vec4(min(col, vec3(1.)) * alpha, alpha);
  if (uConv > 0.) o = mix(o, vec4(lacquerField(vec2(vNdc.x * .5 + .5, .5 - vNdc.y * .5)), 1.), uConv);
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
