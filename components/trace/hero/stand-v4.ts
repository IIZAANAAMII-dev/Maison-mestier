// « Le stand », v4 (direction §2.9). The one object of the site, rebuilt in code so that the
// pre-rendered plates of the home (art/lookdev) and the live laboratoire (stage.ts) share the same
// pieces, the same materials, the same light rigs and the same camera maths.
//
// The v3 GLB (public/trace/stand.glb, removed in v4: see art/lookdev/measure.mjs) is only a measured reference: the ribbon centreline, its width
// and its twist were sampled from it (art/lookdev/measure.mjs) and are baked below, so nothing here
// needs the 900 KB file at run time.
//
// Units are metres, glTF axes: y up, the stand faces +z, the visitor arrives from the front right.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Three = typeof THREE;
export type Vec3 = [number, number, number];

// ───────────────────────────────────────── dimensions ─────────────────────────────────────────

/** Top of the plinth: the floor of the stand. */
export const Y0 = 0.18;

export const PLINTH = {
  w: 6.6, d: 4.0, cx: 0, cz: -0.5,
  /** Corner radius and superellipse exponent of the outline (continuous corner). */
  r: 0.7, n: 4,
  /** Travertine slab thickness, its rounded top chamfer (one continuous line of light along the front edge),
   *  the recessed shadow gap below it. */
  slab: 0.14, chamfer: 0.008, gap: 0.04, gapInset: 0.06,
  /** 5 mm joints, every 0.9 m along x (slabs run front to back), on the top face and down the slab's edge: the
   *  module grid is the scale ruler of the photograph. */
  joint: 0.005, pitch: 0.9,
} as const;

/** The portique's feet (stand-photo pass 2): brushed-brass shoes that seat the band on the travertine, one under the
 *  leg, one under the loop's contact (the loop stands on its edge there). Plan centre, length along the band, width
 *  across it, thickness, chamfer. */
export const SHOES = {
  leg: { at: [-2.607, 0, 0.489] as Vec3, along: [-0.13, 0, 0.991] as Vec3, l: 0.8, w: 0.105, t: 0.012 },
  loop: { at: [2.13, 0, -1.622] as Vec3, along: [0.959, 0, -0.284] as Vec3, l: 0.46, w: 0.1, t: 0.012 },
  chamfer: 0.002,
} as const;

export const COUNTER = {
  cx: -0.72, cz: 0.25, w: 1.6, d: 0.6, r: 0.04,
  /** Total height above the stand floor, lacquer top slab, its overhang and edge radius. */
  h: 1.05, top: 0.03, overhang: 0.012, edge: 0.008,
  /** Recessed toe: 36 mm high, 50 mm deep, a shadow rather than a black part. */
  toe: 0.036, toeInset: 0.05,
  /** Convex half-round reeds (cannelures): radius, pitch, stop under the top and above the toe. They run over
   *  the front, wrap the two front corners and the sides, and stop at a flat reveal around the central band. */
  reed: { r: 0.014, pitch: 0.032, top: 0.06, bottom: 0.05, back: 0.06, reveal: 0.016 },
  /** The smooth central band (10 mm proud) and the niche cut into it (8 mm deep pocket), holding the brushed-brass M. */
  panel: { w: 0.42, h: 0.52, r: 0.012, band: 0.04, proud: 0.032, m: 0.24 },
} as const;

export const WALL = {
  cx: -0.2, cz: -1.95, w: 3.5, t: 0.07, bottom: Y0 + 0.028, top: 2.8,
  /** Champagne frame profile (20 × 20 mm), flush with the stretched fabric. */
  frame: 0.02,
  /** Polished champagne M, left of centre: a flat face, a 1.5 mm chamfer, standing 5 mm off the fabric. */
  m: { x: -0.95, y: 2.02, h: 0.78, depth: 0.014, standoff: 0.005 },
} as const;

export const BENCH = { cx: 0.56, cz: -1.3, w: 1.1, d: 0.46, seat: 0.43 } as const;

/** The portique. Centreline fitted to the v3 ribbon (centripetal Catmull-Rom, 14 points), width and
 *  twist profiles as knots evenly spaced along the faired curve (arc length 0 → 1). */
export const RIBBON = {
  points: [
    [-2.606, 0.13, 0.491], [-2.646, 2.292, 0.349], [-2.415, 2.864, 0.229], [-1.585, 3.117, 0.084],
    [0.300, 3.014, -0.085], [1.178, 2.595, -0.214], [1.461, 1.843, -0.430], [1.467, 0.820, -0.808],
    [1.727, 0.620, -1.091], [2.269, 0.610, -1.499], [2.577, 0.950, -1.792], [2.600, 1.649, -1.991],
    [2.157, 2.577, -1.968], [1.599, 2.901, -1.652],
  ] as Vec3[],
  width: [0.72, 0.759, 0.814, 0.85, 0.882, 0.921, 0.965, 1.006, 1.035, 1.058, 1.079, 1.094, 1.09, 1.064, 1.019, 0.966, 0.923, 0.912, 0.937, 0.977, 1.001, 0.986, 0.93, 0.835, 0.75],
  /** radians, relative to the parallel-transport frame (see ribbonFrames); filled by art/lookdev/measure.mjs */
  twist: [4.5848, 4.5266, 4.4428, 4.3835, 4.3462, 4.382, 4.5124, 4.6209, 4.6784, 4.7232, 4.7768, 4.8486, 4.9418, 5.0637, 5.1418, 5.1462, 4.8323, 4.1277, 3.2002, 2.6891, 2.6076, 2.7024, 2.9142, 3.24, 3.4713] as number[],
  thickness: 0.036, fillet: 0.006, bullnose: 0.004,
  segments: 400, across: 8,
} as const;

// ───────────────────────────────────────── materials ─────────────────────────────────────────

/** Final material values (direction §2.9.1). Colours are sRGB hex. */
export const MATERIALS = {
  /** Satin-deep lacquer under a clearcoat (stand-photo pass): the coat mirrors the studio's own sources, the key softbox
   *  as one long soft band, the warm card and the thin rim (LACQUER_ENV); a two-scale orange peel breaks the edges of
   *  those reflections the way a sprayed coat does. */
  /** The Maison lacquer, as the hero shows it (unchanged in pass 2). By day the coat mirrors the rig's own ivory studio
   *  (rig.lacquerEnv) and a polariser on the lens holds its grazing mirror (rig.coat): the red keeps its body. */
  lacquer: { color: "#A51E12", roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.055, specularIntensity: 0.28, ior: 1.5, peel: { f: 140, a: 0.0006 }, peelFine: { f: 420, a: 0.0003 } },
  /** Kept for the contract (v4 first delivery); both faces of the portique are now `lacquer`. */
  lacquerUnder: { color: "#A51E12", roughness: 0.44, specularIntensity: 0.5, specularColor: "#FF9C8C" },
  /** Brushed brass: anisotropic (streaks along the piece), a satin lobe. */
  champagne: { color: "#D8C3A0", metalness: 1, roughness: 0.3, brush: 0.35, anisotropy: 0.72 },
  champagnePolished: { color: "#E6D3B0", metalness: 1, roughness: 0.13 },
  /** The 6 mm edge of the portique: champagne satin, unbrushed (a brushed streak at that scale sparkles). */
  fillet: { color: "#E8D4AE", metalness: 1, roughness: 0.26 },
  /** Honed travertine, vein cut: bands along the slabs on the top (front to back) and horizontal beds on the edge, open
   *  pores elongated along them (half of them filled, lighter), one tone per slab. */
  stone: { color: "#E9E2D6", roughness: 0.56, specularIntensity: 0.5, travertine: { a: 0.085, beds: 40, pores: 0.34, slab: 0.05 } },
  ivoryPlaster: { color: "#EFE8DC", roughness: 0.66, specularIntensity: 0.42, mottle: { f: 2.2, a: 0.022 }, mottle2: { f: 11, a: 0.012 }, grain: { f: 210, a: 0.006 } },
  fabric: { color: "#E6DED0", roughness: 0.88, sheen: 0.4, sheenRoughness: 0.8, sheenColor: "#FFF6E8", weave: { f: 320, a: 0.035 } },
  boucle: { color: "#EAE2D5", roughness: 0.95, sheen: 1, sheenRoughness: 0.7, sheenColor: "#FFF1DF" },
  /** Recesses are light, not paint (pass 2): a mid matte; occlusion makes them dark. */
  reveal: { color: "#4A423A", roughness: 0.85 },
  /** The counter's recessed toe: the same mid matte, read as shadow. */
  shade: { color: "#4A423A", roughness: 0.85 },
  /** The back of the counter's niche: the plaster a shade deeper (the brass M sits in a pocket, not on a label). */
  niche: { color: "#D9D0C2", roughness: 0.7 },
  /** The studio: honed microcement floor and plaster sweep, with a slow mottle (the floor is a surface, not a void). */
  cyclo: { color: "#E9E7E4", roughness: 0.9, specularIntensity: 0.18 },
} as const;

export type MaterialName = keyof typeof MATERIALS;
export type StandMaterials = Record<MaterialName, THREE.MeshPhysicalMaterial>;


/** Shared uniforms of the procedural detail (one set per build). The procedural detail lives in the stand's own frame
 *  (uStandInv: world → stand), so the travertine, the plaster and the brush stay on the pieces when the stand turns. */
type DetailUniforms = {
  uEnvDiffuse: { value: number };
  /** The portique's red bounce (one-bounce GI, stand-photo pass 2): the band as BLEED_N small emitters (xyz + area,
   *  normal), in the stand's frame; uBleed scales their radiance (the lit lacquer), uBleedColor is the lacquer albedo. */
  uBleed: { value: number }; uBleedColor: { value: THREE.Vector3 };
  /** World direction to the key: a face of the band bounces what it receives (the key, or only the ambient). */
  uBleedKey: { value: THREE.Vector3 };
  uEmit: { value: THREE.Vector4[] }; uEmitN: { value: THREE.Vector4[] };
  uStandInv: { value: THREE.Matrix4 };
  /** The plinth's occlusion of the studio floor (the cyclo only): strength, and world → stand. */
  uGround: { value: number }; uGroundInv: { value: THREE.Matrix4 };
  /** The sweep's own inter-reflection: light the lit floor sends to the cove and the wall, falling off up the wall (the
   *  cyclo only). */
  uWall: { value: THREE.Vector3 };
  /** A gain on the sweep (the one-pass render: the room under the stand's key). */
  uRoom: { value: number };
  /** Grazing reflectance of the lacquer's coat (1 = bare lens; a polariser holds it lower). */
  uCoatF90: { value: number };
};
export const BLEED_N = 48;

const NOISE = /* glsl */`
varying vec3 vMsWorld;
uniform float uEnvDiffuse;
uniform mat4 uStandInv;
float msHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float msNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(msHash(i), msHash(i + vec3(1,0,0)), f.x), mix(msHash(i + vec3(0,1,0)), msHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(msHash(i + vec3(0,0,1)), msHash(i + vec3(1,0,1)), f.x), mix(msHash(i + vec3(0,1,1)), msHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float msFbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * msNoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
vec3 msGrad(vec3 p){ float e = .07; float c = msNoise(p);
  return vec3(msNoise(p + vec3(e,0,0)) - c, msNoise(p + vec3(0,e,0)) - c, msNoise(p + vec3(0,0,e)) - c) / e; }
// g is a gradient in the stand's frame: back to world, then to view
vec3 msBump(vec3 n, vec3 g, float amp){ vec3 v = (viewMatrix * vec4(transpose(mat3(uStandInv)) * g, 0.)).xyz; return normalize(n - amp * (v - dot(v, n) * n)); }
`;

type DetailOptions = {
  peel?: { f: number; a: number };
  /** A second, finer orange peel (the spray's own texture). */
  peelFine?: { f: number; a: number };
  /** Honed travertine, vein cut (bands on the top, beds on the edge, pores, slab tone); `slabs` gives the slab pitch
   *  and origin along x. */
  travertine?: { a: number; beds: number; pores: number; slab: number };
  slabs?: { pitch: number; origin: number };
  /** A second, finer mottle (plaster: the trowel's passes). */
  mottle2?: { f: number; a: number };
  bump?: { f: number; a: number };
  mottle?: { f: number; a: number };
  veins?: { f: number; a: number };
  pores?: { f: number; a: number };
  brush?: number;
  /** Share of the punctual lights' specular (glossy pieces reflect the softboxes of the environment
   *  instead: a jittered point light in a mirror-like coat would print a pattern of dots). */
  directSpec?: number;
  /** Joints between slabs: on the top face and (edge) down the slab's edge. */
  joints?: { pitch: number; width: number; origin: number; top?: number };
  /** Receives the portique's red bounce. */
  bleed?: boolean;
  /** The clearcoat's grazing reflectance follows uCoatF90 (a polariser on the lens, set by the rig). */
  coat?: boolean;
  /** The studio floor: the plinth occludes it (contact occlusion round the slab and under its shadow gap). */
  ground?: boolean;
  /** Contact occlusion on a top face round a piece standing on it (stand frame, metres): under the counter's body and
   *  a few centimetres round its foot, where no light is left (the toe's recess reads as one shadow, with no sliver). */
  contact?: { cx: number; cz: number; w: number; d: number; r: number; y: number };
  /** Routed reeds: each one a touch different in value (hand-finished plaster, ±2 %). */
  reeds?: number;
  /** Stretched fabric in its frame (stand frame, metres): a 3 mm dark reveal at the frame and the tension's pillow. */
  pillow?: { x0: number; x1: number; y0: number; y1: number; reveal: number };
};

const fx = (n: number) => n.toFixed(5);

/** Procedural detail in the stand's frame (the pieces carry no UVs), image-based light whose diffuse part is scaled by
 *  uEnvDiffuse (reflections stay whole, soft shadowed light comes from the real lights), and the portique's red bounce. */
function detail(material: THREE.MeshPhysicalMaterial, o: DetailOptions, u: DetailUniforms) {
  material.userData.envDiffuse = u.uEnvDiffuse;
  material.onBeforeCompile = shader => {
    shader.uniforms.uEnvDiffuse = u.uEnvDiffuse;
    shader.uniforms.uStandInv = u.uStandInv;
    if (o.bleed) Object.assign(shader.uniforms, { uBleed: u.uBleed, uBleedColor: u.uBleedColor, uBleedKey: u.uBleedKey, uEmit: u.uEmit, uEmitN: u.uEmitN });
    if (o.ground) Object.assign(shader.uniforms, { uGround: u.uGround, uGroundInv: u.uGroundInv, uWall: u.uWall, uRoom: u.uRoom });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMsWorld;\nuniform mat4 uStandInv;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMsWorld = (uStandInv * modelMatrix * vec4(transformed, 1.0)).xyz;");
    let f = shader.fragmentShader.replace("#include <common>", "#include <common>\nfloat msSpecGate = 1.0;\n" + NOISE +
      (o.bleed ? `uniform float uBleed; uniform vec3 uBleedColor, uBleedKey; uniform vec4 uEmit[${BLEED_N}]; uniform vec4 uEmitN[${BLEED_N}];\n` : "") +
      (o.ground ? "uniform float uGround, uRoom; uniform mat4 uGroundInv; uniform vec3 uWall;\n" : ""));
    // the plinth grounds itself: a slab of height h hides, from a floor point at distance d of its edge, the share
    // ½ (1 − d / √(d² + h²)) of the sky; under the slab's overhang the floor is in its shadow gap
    if (o.ground) {
      const G = PLINTH;
      f = f.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse += uWall * (.5 - .5 * inverseTransformDirection(normal, viewMatrix).y) * (1. - .3 * smoothstep(1., 12., vMsWorld.y)) * BRDF_Lambert(material.diffuseColor);`);
      f = f.replace("#include <opaque_fragment>", `{ vec3 gp = (uGroundInv * vec4(vMsWorld, 1.)).xyz;
      vec2 q = abs(gp.xz - vec2(${fx(G.cx)}, ${fx(G.cz)})) - vec2(${fx(G.w / 2 - G.r)}, ${fx(G.d / 2 - G.r)});
      float gd = (q.x > 0. && q.y > 0.) ? pow(q.x * q.x * q.x * q.x + q.y * q.y * q.y * q.y, .25) - ${fx(G.r)} : max(q.x, q.y) - ${fx(G.r)};
      float occ = gd > 0. ? .5 * (1. - gd / sqrt(gd * gd + ${fx(0.2 * 0.2)})) : .5 + .4 * smoothstep(0., .05, -gd);
      outgoingLight *= uRoom * (1. - uGround * occ * (1. - smoothstep(0., .05, gp.y))); }
#include <opaque_fragment>`);
    }
    // punctual specular: scaled by directSpec, and gated off for a directional light that comes from below (the floor
    // bounce is a matte travertine floor: it lights, it does not glint; a punctual glint from below printed fireflies)
    const ds = fx(o.directSpec ?? 1);
    f = f.replace("#include <lights_physical_pars_fragment>", THREE.ShaderChunk.lights_physical_pars_fragment
      .replace("clearcoatSpecularDirect += ccIrradiance *", `clearcoatSpecularDirect += msSpecGate * ${ds} * ccIrradiance *`)
      .replace("sheenSpecularDirect += irradiance *", "sheenSpecularDirect += msSpecGate * irradiance *")
      .replace("reflectedLight.directSpecular += irradiance * specularBRDF", `reflectedLight.directSpecular += msSpecGate * ${ds} * irradiance * specularBRDF`));
    f = f.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin
      .replace("getDirectionalLightInfo( directionalLight, directLight );",
        "getDirectionalLightInfo( directionalLight, directLight );\n\t\tmsSpecGate = ( vec4( directLight.direction, 0.0 ) * viewMatrix ).y < -0.02 ? 0.0 : 1.0;"));
    f = f.replace("#include <lights_fragment_maps>", THREE.ShaderChunk.lights_fragment_maps
      .replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "iblIrradiance += uEnvDiffuse * getIBLIrradiance( geometryNormal );"));
    // the red bounce: unshadowed form factors of the band's emitters (the near field is what reads: the plinth under
    // the loop, the wall beside the twist, the counter's flank facing the leg)
    if (o.bleed) f = f.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
    { vec3 nS = normalize(mat3(uStandInv) * inverseTransformDirection(normal, viewMatrix)); float F = 0.;
      vec3 kS = normalize(mat3(uStandInv) * uBleedKey);
      for (int i = 0; i < ${BLEED_N}; i++) { vec3 v = uEmit[i].xyz - vMsWorld; float d2 = max(dot(v, v), 1e-4); vec3 w = v * inversesqrt(d2);
        float c = dot(uEmitN[i].xyz, w); vec3 nf = c > 0. ? -uEmitN[i].xyz : uEmitN[i].xyz;
        F += (.12 + .88 * max(dot(nf, kS), 0.)) * uEmit[i].w * max(dot(nS, w), 0.) * abs(c) / (3.14159 * d2 + uEmit[i].w); }
      reflectedLight.indirectDiffuse += uBleed * F * uBleedColor * material.diffuseColor; }`);
    if (o.coat) {
      shader.uniforms.uCoatF90 = u.uCoatF90;
      f = f.replace("#include <lights_physical_fragment>", THREE.ShaderChunk.lights_physical_fragment
        .replace("material.clearcoatF90 = 1.0;", "material.clearcoatF90 = uCoatF90;")).replace("float msSpecGate = 1.0;", "float msSpecGate = 1.0;\nuniform float uCoatF90;");
    }
    let color = "";
    if (o.mottle) color += `diffuseColor.rgb *= 1.0 + ${fx(o.mottle.a)} * (msFbm(vMsWorld * ${fx(o.mottle.f)}) - .5) * 2.0;\n`;
    if (o.mottle2) color += `diffuseColor.rgb *= 1.0 + ${fx(o.mottle2.a)} * (msFbm(vMsWorld * vec3(${fx(o.mottle2.f)}, ${fx(o.mottle2.f * 0.55)}, ${fx(o.mottle2.f)}) + 5.3) - .5) * 2.0;\n`;
    if (o.contact) {
      const k = o.contact;
      color += `{ vec2 cq = abs(vMsWorld.xz - vec2(${fx(k.cx)}, ${fx(k.cz)})) - vec2(${fx(k.w / 2 - k.r)}, ${fx(k.d / 2 - k.r)});
      float cd = length(max(cq, 0.)) + min(max(cq.x, cq.y), 0.) - ${fx(k.r)};
      diffuseColor.rgb *= 1. - .72 * (1. - smoothstep(-.005, .04, cd)) * (1. - smoothstep(.0, .012, abs(vMsWorld.y - ${fx(k.y)}))); }\n`;
    }
    if (o.reeds) color += `diffuseColor.rgb *= 1.0 + ${fx(o.reeds)} * (msNoise(vec3((vMsWorld.x + vMsWorld.z) * 29.0, 1.3, 2.7)) - .5) * 2.0;\n`;
    if (o.pillow) {
      const p = o.pillow;
      color += `{ float d = min(min(vMsWorld.x - ${fx(p.x0)}, ${fx(p.x1)} - vMsWorld.x), min(vMsWorld.y - ${fx(p.y0)}, ${fx(p.y1)} - vMsWorld.y));
      if (d > -0.001) { diffuseColor.rgb *= mix(.5, 1., smoothstep(${fx(p.reveal * 0.5)}, ${fx(p.reveal)}, d)) * (1. - .035 * exp(-max(d, 0.) / .09)); } }\n`;
    }
    // Travertine, vein cut: bands run along the slabs (front to back) on the top and lie as horizontal beds on the
    // slab's edge, gently waving; clouds; a tone per slab; open pores elongated along the bands, half of them filled
    // (lighter); the darker bands honey-coloured.
    if (o.travertine) {
      const t = o.travertine, sl = o.slabs ?? { pitch: 0.9, origin: 0 };
      color += `{ vec3 p = vMsWorld;
      vec3 gN = normalize(mat3(uStandInv) * inverseTransformDirection(normalize(vNormal), viewMatrix));
      float top = smoothstep(.55, .85, gN.y);
      float warp = msFbm(p * vec3(1.1, .5, 1.1)) - .5;
      float sid = floor((p.x - ${fx(sl.origin)}) / ${fx(sl.pitch)});
      float tbE = p.y * ${fx(t.beds)} + warp * 2.4 + (msFbm(p * vec3(.35, 2.5, .35) + 7.1) - .5) * 1.6;
      float tbT = p.x * 9.0 + warp * 4.5 + (msFbm(p * vec3(2.4, .3, .5) + 3.7) - .5) * 3.4 + sid * 3.7;
      float tb = mix(tbE, tbT, top);
      float bed = (msNoise(vec3(tb, .37, .61)) - .5) + .5 * (msNoise(vec3(tb * 2.9 + 11.0, 1.3, .2)) - .5) + .25 * (msNoise(vec3(tb * 7.3, 4.1, .9)) - .5);
      float cloud = msFbm(p * vec3(2.2, 2.2, 1.1) + 3.3) - .5;
      float slab = fract(sin(sid * 91.73 + 7.0) * 4375.85) - .5;
      float seam = 1.0 - smoothstep(.0, .05, abs(msNoise(vec3(tb * 1.4, 2.1, .4)) - .5));
      diffuseColor.rgb *= 1.0 + ${fx(t.a)} * (bed * mix(1.7, 1.15, top) + cloud * mix(.7, 1.3, top) - seam * .8) + ${fx(t.slab)} * slab;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, .985, .9), clamp(-bed * 2.4 + .1, 0., 1.) * .6);
      // pores, elongated along the bands (x on the edge, z on the top), in clusters
      vec3 ps = mix(vec3(26.0, 150.0, 15.0), vec3(120.0, 40.0, 24.0), top);
      float cl = smoothstep(.5, .7, msFbm(p * mix(vec3(3.0, 9.0, 2.0), vec3(8.0, 3.0, 1.5), top) + 2.0));
      float pn = msNoise(p * ps);
      float pore = smoothstep(.78, .86, pn) * cl;
      float pn2 = msNoise(p * ps * 2.3 + 4.0);
      float filled = smoothstep(.8, .87, pn2) * (.3 + .7 * cl);
      diffuseColor.rgb *= 1.0 - ${fx(t.pores)} * pore * vec3(.95, 1.0, 1.08);
      diffuseColor.rgb *= 1.0 + .05 * filled; }\n`;
    }
    if (o.veins) color += `{ float v = msFbm(vec3(vMsWorld.x * ${fx(o.veins.f * 1.7)}, vMsWorld.y * ${fx(o.veins.f * 6.0)}, vMsWorld.z * ${fx(o.veins.f * .22)}));
      float w = msFbm(vMsWorld * ${fx(o.veins.f * .6)} + 4.1);
      diffuseColor.rgb *= 1.0 + ${fx(o.veins.a)} * ((v - .5) * 2.0 + .6 * (w - .5));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.012, 1.0, .975), smoothstep(.45, .7, w)); }\n`;
    if (o.pores) color += `{ float p = smoothstep(.80, .9, msNoise(vMsWorld * ${fx(o.pores.f)})) * smoothstep(.3, .6, msNoise(vMsWorld * ${fx(o.pores.f * .13)}));
      diffuseColor.rgb *= 1.0 - ${fx(o.pores.a * 7.0)} * p; }\n`;
    // joints: 3 mm, a touch darker than the stone (a filled joint, not a black line), on the top and down the edge
    if (o.joints) color += `{ float jw = ${fx(o.joints.width)}; float jx = (vMsWorld.x - ${fx(o.joints.origin)}) / ${fx(o.joints.pitch)};
      float jd = abs(fract(jx + .5) - .5) * ${fx(o.joints.pitch)}; float jf = max(fwidth(vMsWorld.x), 1e-4);
      float jm = 1.0 - smoothstep(jw * .5 - jf * .5, jw * .5 + jf * .5, jd);
      diffuseColor.rgb *= 1.0 - .5 * jm * min(1.0, jw / jf + .25); }\n`;
    if (color) f = f.replace("#include <color_fragment>", "#include <color_fragment>\n" + color);
    if (o.brush) f = f.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * (1.0 + ${fx(o.brush)} * (msNoise(vec3(vMsWorld.x * 260., vMsWorld.y * 3., vMsWorld.z * 260.)) - .5) * 2.0), .2, 1.);`);
    let normal = "";
    if (o.bump) normal += `normal = msBump(normal, msGrad(vMsWorld * ${fx(o.bump.f)}), ${fx(o.bump.a)});\n`;
    if (o.pores) normal += `normal = msBump(normal, msGrad(vMsWorld * ${fx(o.pores.f)}), ${fx(o.pores.a)});\n`;
    if (o.travertine) normal += `normal = msBump(normal, msGrad(vMsWorld * vec3(26.0, 160.0, 15.0)), .002);\n`;
    if (normal) f = f.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + normal);
    if (o.peel) f = f.replace("#include <clearcoat_normal_fragment_maps>", `#include <clearcoat_normal_fragment_maps>
      clearcoatNormal = msBump(clearcoatNormal, msGrad(vMsWorld * ${fx(o.peel.f)}), ${fx(o.peel.a)});` +
      (o.peelFine ? `\n      clearcoatNormal = msBump(clearcoatNormal, msGrad(vMsWorld * ${fx(o.peelFine.f)} + 3.7), ${fx(o.peelFine.a)});` : ""));
    shader.fragmentShader = f;
  };
  const key = "ms6" + JSON.stringify(o);
  material.customProgramCacheKey = () => key;
  return material;
}

/** Fresh detail uniforms (the stand's frame is the world until a turn moves it). */
export function detailUniforms(three: Three = THREE, envDiffuse = { value: 0.18 }): DetailUniforms {
  const T = three;
  return {
    uEnvDiffuse: envDiffuse, uBleed: { value: 0 }, uBleedColor: { value: new T.Vector3(0.33, 0.017, 0.009) }, uBleedKey: { value: new T.Vector3(-0.2, 0.9, 0.4) },
    uEmit: { value: Array.from({ length: BLEED_N }, () => new T.Vector4(0, -50, 0, 0)) },
    uEmitN: { value: Array.from({ length: BLEED_N }, () => new T.Vector4(0, 1, 0, 0)) },
    uStandInv: { value: new T.Matrix4() },
    uGround: { value: 0.85 }, uGroundInv: { value: new T.Matrix4() }, uCoatF90: { value: 1 }, uWall: { value: new T.Vector3() }, uRoom: { value: 1 },
  };
}

export function makeMaterials(three: Three = THREE, envDiffuse = { value: 0.18 }, options: { bleed?: boolean } = {}): { materials: StandMaterials; uniforms: DetailUniforms } {
  const T = three;
  const bleed = options.bleed !== false;
  const u = detailUniforms(T, envDiffuse);
  const M = MATERIALS;
  const P = (p: THREE.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial(p);
  const c = (hex: string) => new T.Color(hex);
  const lac = new T.Color(M.lacquer.color);
  u.uBleedColor.value.set(lac.r, lac.g, lac.b);
  const W = WALL, wf = W.frame;
  const cy = detailUniforms(T, { value: 0.3 });
  const materials: StandMaterials = {
    lacquer: detail(P({ name: "Laque Maison", color: c(M.lacquer.color), roughness: M.lacquer.roughness, metalness: 0,
      clearcoat: M.lacquer.clearcoat, clearcoatRoughness: M.lacquer.clearcoatRoughness, specularIntensity: M.lacquer.specularIntensity, ior: M.lacquer.ior }),
      { peel: M.lacquer.peel, peelFine: M.lacquer.peelFine, directSpec: 0, coat: true }, u),
    lacquerUnder: detail(P({ name: "Laque Maison satinée", color: c(M.lacquerUnder.color), roughness: M.lacquerUnder.roughness, metalness: 0,
      specularIntensity: M.lacquerUnder.specularIntensity, specularColor: c(M.lacquerUnder.specularColor) }), { directSpec: 0.15 }, u),
    // brushed: an anisotropic lobe along the piece (u of the extrusions: horizontal on the M and the frame's rails); its
    // glints come from the environment's softboxes: the punctual lights' specular is kept low (the floor bounce, from
    // below, would print fireflies on the underside of the frame's bottom rail)
    champagne: detail(P({ name: "Champagne brossé", color: c(M.champagne.color), metalness: 1, roughness: M.champagne.roughness,
      anisotropy: M.champagne.anisotropy, anisotropyRotation: 0 }), { brush: M.champagne.brush, directSpec: 0.1 }, u),
    fillet: detail(P({ name: "Filet champagne", color: c(M.fillet.color), metalness: 1, roughness: M.fillet.roughness }), { directSpec: 1 }, u),
    champagnePolished: detail(P({ name: "Champagne poli", color: c(M.champagnePolished.color), metalness: 1, roughness: M.champagnePolished.roughness }), { directSpec: 0 }, u),
    stone: detail(P({ name: "Travertin adouci", color: c(M.stone.color), roughness: M.stone.roughness, metalness: 0, specularIntensity: M.stone.specularIntensity }),
      { travertine: M.stone.travertine, slabs: { pitch: PLINTH.pitch, origin: 0 }, joints: { pitch: PLINTH.pitch, width: PLINTH.joint, origin: 0 }, bleed,
        contact: { cx: COUNTER.cx, cz: COUNTER.cz, w: COUNTER.w, d: COUNTER.d, r: COUNTER.r, y: Y0 } }, u),
    ivoryPlaster: detail(P({ name: "Plâtre ivoire", color: c(M.ivoryPlaster.color), roughness: M.ivoryPlaster.roughness, metalness: 0,
      specularIntensity: M.ivoryPlaster.specularIntensity }), { mottle: M.ivoryPlaster.mottle, mottle2: M.ivoryPlaster.mottle2, bump: M.ivoryPlaster.grain, reeds: 0.02, bleed }, u),
    niche: detail(P({ name: "Fond de niche", color: c(M.niche.color), roughness: M.niche.roughness, metalness: 0, specularIntensity: 0.35 }),
      { mottle: M.ivoryPlaster.mottle, bleed }, u),
    fabric: detail(P({ name: "Toile tendue", color: c(M.fabric.color), roughness: M.fabric.roughness, sheen: M.fabric.sheen,
      sheenRoughness: M.fabric.sheenRoughness, sheenColor: c(M.fabric.sheenColor) }),
      { bump: M.fabric.weave, mottle: { f: 1.4, a: 0.014 }, bleed,
        pillow: { x0: W.cx - W.w / 2 + wf, x1: W.cx + W.w / 2 - wf, y0: W.bottom + wf, y1: W.top - wf, reveal: 0.003 } }, u),
    boucle: detail(P({ name: "Bouclette laine", color: c(M.boucle.color), roughness: M.boucle.roughness, sheen: M.boucle.sheen,
      sheenRoughness: M.boucle.sheenRoughness, sheenColor: c(M.boucle.sheenColor) }), { bump: { f: 90, a: 0.08 }, mottle: { f: 30, a: 0.03 } }, u),
    reveal: detail(P({ name: "Creux d’ombre", color: c(M.reveal.color), roughness: M.reveal.roughness }), {}, u),
    shade: detail(P({ name: "Retrait du comptoir", color: c(M.shade.color), roughness: M.shade.roughness, specularIntensity: 0.3 }), {}, u),
    // the studio floor: honed microcement, a slow mottle at 0.5–1.5 m and a finer one (the sweep is not a void)
    cyclo: detail(P({ name: "Cyclo plâtre", color: c(M.cyclo.color), roughness: M.cyclo.roughness, specularIntensity: M.cyclo.specularIntensity }),
      { mottle: { f: 0.8, a: 0.02 }, mottle2: { f: 4.5, a: 0.007 }, ground: true },
      cy),
  };
  materials.cyclo.userData.ground = cy.uGround;
  materials.cyclo.userData.wall = cy.uWall;
  materials.cyclo.userData.room = cy.uRoom;
  materials.cyclo.userData.groundInv = cy.uGroundInv;
  return { materials, uniforms: u };
}

// ───────────────────────────────────────── geometry helpers ─────────────────────────────────────────

/** Plan outline of a rounded rectangle whose corners are superellipse quarters (continuous corners).
 *  Returns [x, y] points counter-clockwise in shape space (shape y = −world z). */
export function squircleRect(w: number, d: number, r: number, n = 4, perCorner = 18): [number, number][] {
  const out: [number, number][] = [];
  const cx = w / 2 - r, cy = d / 2 - r;
  const corners: [number, number, number][] = [[cx, cy, 0], [-cx, cy, Math.PI / 2], [-cx, -cy, Math.PI], [cx, -cy, Math.PI * 1.5]];
  for (const [ox, oy, a0] of corners) for (let i = 0; i <= perCorner; i++) {
    const a = a0 + (i / perCorner) * Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    out.push([ox + r * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n), oy + r * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n)]);
  }
  return out;
}

function shapeOf(T: Three, pts: [number, number][], ox = 0, oy = 0) {
  const s = new T.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x + ox, y + oy) : s.moveTo(x + ox, y + oy)));
  s.closePath();
  return s;
}

/** Extrude a plan shape upward from y0, with a chamfer or round of `bevel` on both edges, smoothing
 *  the side walls below a 30° crease. */
function slabFrom(T: Three, shape: THREE.Shape, y0: number, height: number, bevel: number, segments = 1) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
    bevelSegments: segments, curveSegments: 12, steps: 1,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  return toCreasedNormals(g, THREE.MathUtils.degToRad(30));
}

/** Parse an SVG path made of M/L/C/S/Z commands (absolute or relative) into three.js shapes. */
export function svgShapes(T: Three, d: string): THREE.Shape[] {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  const shapes: THREE.Shape[] = [];
  let s: THREE.Shape | null = null, cmd = "", i = 0, x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0;
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case "M": { x = ox + num(); y = oy + num(); s = new T.Shape(); s.moveTo(x, y); shapes.push(s); sx = x; sy = y; lcx = x; lcy = y; cmd = rel ? "l" : "L"; break; }
      case "L": { x = ox + num(); y = oy + num(); s!.lineTo(x, y); lcx = x; lcy = y; break; }
      case "C": { const a = ox + num(), b = oy + num(), c2 = ox + num(), d2 = oy + num(); x = ox + num(); y = oy + num(); s!.bezierCurveTo(a, b, c2, d2, x, y); lcx = c2; lcy = d2; break; }
      case "S": { const a = 2 * x - lcx, b = 2 * y - lcy, c2 = ox + num(), d2 = oy + num(); x = ox + num(); y = oy + num(); s!.bezierCurveTo(a, b, c2, d2, x, y); lcx = c2; lcy = d2; break; }
      case "Z": { s?.closePath(); x = sx; y = sy; break; }
      default: i++;
    }
  }
  return shapes;
}

/** The script M as a relief: extruded along +z, `height` metres tall, centred on the origin. */
export function monogramGeometry(T: Three, mPath: string, height: number, depth: number, bevel: number, segments = 3) {
  const shapes = svgShapes(T, mPath);
  // build in SVG units, then scale (SVG y points down)
  const probe = new T.ShapeGeometry(shapes);
  probe.computeBoundingBox();
  const b = probe.boundingBox!;
  probe.dispose();
  const k = height / (b.max.y - b.min.y);
  const g = new T.ExtrudeGeometry(shapes, {
    depth: Math.max(1e-4, depth - 2 * bevel) / k, bevelEnabled: true, bevelThickness: bevel / k, bevelSize: bevel / k,
    bevelOffset: -bevel / k, bevelSegments: segments, curveSegments: 10,
  });
  g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, bevel / k);
  g.scale(k, -k, k);
  // the mirror reversed the winding: swap two corners of every triangle
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute;
    const n = a.itemSize, arr = a.array as Float32Array;
    for (let t = 0; t < a.count; t += 3) for (let c = 0; c < n; c++) {
      const i1 = (t + 1) * n + c, i2 = (t + 2) * n + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp;
    }
  }
  const out = toCreasedNormals(g, THREE.MathUtils.degToRad(35));
  const nn = out.attributes.normal;
  for (let j = 0; j < nn.count; j++) if (!Number.isFinite(nn.getX(j) + nn.getY(j) + nn.getZ(j))) nn.setXYZ(j, 0, 0, 1);
  return out;
}

// ───────────────────────────────────────── the plinth ─────────────────────────────────────────

function buildPlinth(T: Three, m: StandMaterials) {
  const group = new T.Group();
  group.name = "socle";
  const P = PLINTH;
  const outline = squircleRect(P.w, P.d, P.r, P.n, 22);
  // a crisp 45° chamfer (one segment): one fine line of light along the top edge, a stone fabrication, not a bullnose
  const slab = new T.Mesh(slabFrom(T, shapeOf(T, outline, P.cx, -P.cz), P.gap, P.slab, P.chamfer, 1), m.stone);
  slab.name = "socle-dalle";
  const inner = squircleRect(P.w - 2 * P.gapInset, P.d - 2 * P.gapInset, P.r - P.gapInset, P.n, 22);
  const gap = new T.Mesh(slabFrom(T, shapeOf(T, inner, P.cx, -P.cz), 0, P.gap + 0.004, 0.002, 1), m.reveal);
  gap.name = "socle-creux";
  group.add(slab, gap);
  return group;
}

/** The portique's brushed-brass shoes (SHOES): chamfered plates on the travertine that seat the band. */
function buildShoes(T: Three, m: StandMaterials) {
  const group = new T.Group();
  group.name = "portique-pieds";
  for (const s of [SHOES.leg, SHOES.loop]) {
    const g = new RoundedBoxGeometry(s.l, s.t, s.w, 2, SHOES.chamfer);
    const mesh = new T.Mesh(g, m.champagne);
    mesh.position.set(s.at[0], Y0 + s.t / 2 - 0.0005, s.at[2]);
    mesh.rotation.y = Math.atan2(-s.along[2], s.along[0]);
    mesh.name = "portique-pied";
    group.add(mesh);
  }
  return group;
}

// ───────────────────────────────────────── the counter ─────────────────────────────────────────

type OutlineSample = { x: number; z: number; nx: number; nz: number; groove: number };

/** Plan outline of the counter body with the reeds resolved: each sample carries its outward normal and the
 *  lateral offset to the nearest reed axis (Infinity on smooth zones). The loop starts on the back face and
 *  runs back → left side → front-left corner → front → front-right corner → right side → back-right corner.
 *  The reeds run in two continuous strips: from the back of the left side, round the front-left corner, to the
 *  central band; and from the band, round the front-right corner, to the back of the right side.
 *  `every` keeps one reed in n (the others flattened): the draftsman's convention of the « trait » drawing. */
function counterOutline(every = 1): OutlineSample[] {
  const C = COUNTER, R = C.reed;
  const hw = C.w / 2, hd = C.d / 2, r = C.r;
  type Seg = { len: number; at: (u: number) => [number, number, number, number] };
  const line = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number): Seg => {
    const len = Math.hypot(bx - ax, bz - az);
    return { len, at: u => [ax + ((bx - ax) * u) / len, az + ((bz - az) * u) / len, nx, nz] };
  };
  const arc = (cx: number, cz: number, a0: number, a1: number): Seg => ({
    len: Math.abs(a1 - a0) * r,
    at: u => { const a = a0 + ((a1 - a0) * u) / (Math.abs(a1 - a0) * r); return [cx + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a)]; },
  });
  // (x right, z towards the viewer)
  const segs: Seg[] = [
    line(hw - r, -hd, -hw + r, -hd, 0, -1),                    // back, right → left
    arc(-hw + r, -hd + r, -Math.PI / 2, -Math.PI),             // back-left corner
    line(-hw, -hd + r, -hw, hd - r, -1, 0),                    // left side, back → front
    arc(-hw + r, hd - r, Math.PI, Math.PI / 2),                // front-left corner
    line(-hw + r, hd, hw - r, hd, 0, 1),                       // front, left → right
    arc(hw - r, hd - r, Math.PI / 2, 0),                       // front-right corner
    line(hw, hd - r, hw, -hd + r, 1, 0),                       // right side, front → back
    arc(hw - r, -hd + r, 0, -Math.PI / 2),                     // back-right corner
  ];
  const starts: number[] = [];
  let total = 0;
  for (const sg of segs) { starts.push(total); total += sg.len; }
  const at = (s: number) => {
    let i = segs.length - 1;
    while (i > 0 && s < starts[i]) i--;
    return segs[i].at(Math.min(segs[i].len, Math.max(0, s - starts[i])));
  };
  // the reed strips, in loop length
  const frontMid = starts[4] + segs[4].len / 2;
  const band = C.panel.w / 2 + C.panel.band + R.reveal;
  const strips: [number, number][] = [[starts[2] + R.back, frontMid - band], [frontMid + band, starts[7] - R.back]];
  const s: { s: number; g: number }[] = [];
  // smooth zones: every segment end, and dense samples on the arcs
  segs.forEach((sg, i) => { s.push({ s: starts[i], g: Infinity }); if (i % 2) for (let k = 1; k < 10; k++) s.push({ s: starts[i] + (sg.len * k) / 10, g: Infinity }); });
  s.push({ s: frontMid, g: Infinity });
  const inStrip: [number, number][] = [];
  let reed = 0;
  for (const [a, b] of strips) {
    const n = Math.floor((b - a) / R.pitch), s0 = a + ((b - a) - n * R.pitch) / 2;
    for (let k = 0; k < n; k++, reed++) {
      const axis = s0 + (k + 0.5) * R.pitch;
      const flat = every > 1 && reed % every !== 0;
      for (let j = 0; j <= 14; j++) { const e = -R.r + (2 * R.r * j) / 14; s.push({ s: axis + e, g: flat ? Infinity : e }); }
    }
    inStrip.push([s0, s0 + n * R.pitch]);
  }
  // drop smooth samples that fall inside a reed (the arcs' dense samples): the reed's own samples carry it
  const out: OutlineSample[] = [];
  s.sort((p, q) => p.s - q.s);
  for (const q of s) {
    if (!Number.isFinite(q.g) && inStrip.some(([a, b]) => q.s > a + 1e-6 && q.s < b - 1e-6)) {
      // keep it only on the flats between reeds
      const [a] = inStrip.find(([a0, b0]) => q.s > a0 && q.s < b0)!;
      const ph = (q.s - a) % R.pitch;
      if (ph < 0.5 * R.pitch - R.r || ph > 0.5 * R.pitch + R.r) { /* a flat between reeds */ } else continue;
    }
    const [x, z, nx, nz] = at(q.s);
    const prev = out[out.length - 1];
    if (prev && Math.hypot(prev.x - x, prev.z - z) < 1e-6) { if (Number.isFinite(q.g)) prev.groove = q.g; continue; }
    out.push({ x, z, nx, nz, groove: q.g });
  }
  return out;
}

/** The counter body: a ring of plan samples swept through rows; reeds are convex half-rounds with spherical
 *  ends. `every` > 1 flattens all reeds but one in `every` (the « trait » drawing). */
export function counterBodyGeometry(T: Three, every = 1) {
  const C = COUNTER, R = C.reed;
  const ring = counterOutline(every);
  const yb = Y0 + C.toe, yt = Y0 + C.h - C.top;
  const rr = 0.006, rg = R.r;
  const ya = yb + R.bottom, yz = yt - R.top;
  const rows: { y: number; inset: number }[] = [];
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; rows.push({ y: yb + rr - rr * Math.cos(a), inset: rr - rr * Math.sin(a) }); }
  for (let i = 0; i <= 8; i++) rows.push({ y: ya - rg + rg * Math.sin((i / 8) * Math.PI / 2), inset: 0 });
  for (let i = 0; i <= 8; i++) rows.push({ y: yz + rg - rg * Math.cos((i / 8) * Math.PI / 2), inset: 0 });
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; rows.push({ y: yt - rr + rr * Math.sin(a), inset: rr - rr * Math.cos(a) }); }
  rows.sort((a, b) => a.y - b.y);
  const pos: number[] = [];
  for (const row of rows) {
    const beyond = row.y < ya ? ya - row.y : row.y > yz ? row.y - yz : 0;
    for (const sm of ring) {
      let dep = 0;
      if (Number.isFinite(sm.groove) && row.inset === 0) dep = Math.sqrt(Math.max(0, rg * rg - sm.groove * sm.groove - beyond * beyond));
      const k = dep - row.inset;
      pos.push(C.cx + sm.x + sm.nx * k, row.y, C.cz + sm.z + sm.nz * k);
    }
  }
  const W = ring.length, idx: number[] = [];
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W; i++) {
    const a = j * W + i, b = j * W + ((i + 1) % W), c = (j + 1) * W + i, d = (j + 1) * W + ((i + 1) % W);
    idx.push(a, b, c, b, d, c);
  }
  // caps: the top and bottom faces (hidden under the slab and in the toe, but closed for the drawing's occlusion)
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // orientation check: a front sample's normal must point to +z
  const probe = ring.findIndex(sm => sm.nz > 0.99 && !Number.isFinite(sm.groove));
  const mid = Math.floor(rows.length / 2) * W + Math.max(0, probe);
  if (g.attributes.normal.getZ(mid) < 0) {
    for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  // crisp where a reed meets the flat (90°), smooth across each half-round
  return toCreasedNormals(g, THREE.MathUtils.degToRad(40));
}

/** A rounded rectangle path (r on every corner), centred on the origin. */
function roundedRectPath<P extends THREE.Path>(p: P, w: number, h: number, r: number, cw = true) {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  if (cw) {
    p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.quadraticCurveTo(x1, y0, x1, y0 + r); p.lineTo(x1, y1 - r); p.quadraticCurveTo(x1, y1, x1 - r, y1);
    p.lineTo(x0 + r, y1); p.quadraticCurveTo(x0, y1, x0, y1 - r); p.lineTo(x0, y0 + r); p.quadraticCurveTo(x0, y0, x0 + r, y0);
  } else {
    p.moveTo(x0 + r, y0); p.quadraticCurveTo(x0, y0, x0, y0 + r); p.lineTo(x0, y1 - r); p.quadraticCurveTo(x0, y1, x0 + r, y1);
    p.lineTo(x1 - r, y1); p.quadraticCurveTo(x1, y1, x1, y1 - r); p.lineTo(x1, y0 + r); p.quadraticCurveTo(x1, y0, x1 - r, y0); p.lineTo(x0 + r, y0);
  }
  return p;
}

function buildCounter(T: Three, m: StandMaterials, mPath: string) {
  const C = COUNTER, R = C.reed, Pn = C.panel;
  const group = new T.Group();
  group.name = "comptoir";
  const body = new T.Mesh(counterBodyGeometry(T), m.ivoryPlaster);
  body.name = "comptoir-corps";
  // recessed toe (50 mm deep, 36 mm high): a shadow
  const toe = new T.Mesh(slabFrom(T, shapeOf(T, squircleRect(C.w - 2 * C.toeInset, C.d - 2 * C.toeInset, C.r, 2, 6), C.cx, -C.cz), Y0 - 0.002, C.toe + 0.006, 0.002), m.shade);
  toe.name = "comptoir-retrait";
  // lacquer top, 12 mm overhang, 8 mm round
  const top = new T.Mesh(slabFrom(T, shapeOf(T, squircleRect(C.w + 2 * C.overhang, C.d + 2 * C.overhang, C.r + C.overhang, 2, 8), C.cx, -C.cz),
    Y0 + C.h - C.top, C.top, C.edge, 5), m.lacquer);
  top.name = "comptoir-plateau";
  // the central band (10 mm proud, the reeds' full height) with the niche cut through it: the M sits in a
  // pocket, on the body's face, 2 mm behind the band's face
  const yb = Y0 + C.toe, yt = Y0 + C.h - C.top;
  const ya = yb + R.bottom - R.r, yz = yt - R.top + R.r;
  const bandW = Pn.w + 2 * Pn.band, bandH = yz - ya;
  const panelY = (yb + yt) / 2 + 0.03;
  const front = C.cz + C.d / 2;
  const bs = roundedRectPath(new T.Shape(), bandW, bandH, Pn.r);
  const hole = roundedRectPath(new T.Path(), Pn.w, Pn.h, Pn.r, false);
  const holed = new T.Shape(bs.getPoints(12));
  holed.holes.push(new T.Path(hole.getPoints(12).map(p => new T.Vector2(p.x, p.y + (panelY - (ya + yz) / 2)))));
  const bev = 0.0025;
  const bg = new T.ExtrudeGeometry(holed, { depth: Pn.proud - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 12 });
  bg.translate(C.cx, (ya + yz) / 2, front + bev - 0.0006);
  const band = new T.Mesh(toCreasedNormals(bg, THREE.MathUtils.degToRad(30)), m.ivoryPlaster);
  band.name = "comptoir-panneau";
  // brushed-brass relief M, 8 mm, bevel 1.5 mm, on the body's face inside the niche
  const mg = monogramGeometry(T, mPath, Pn.m, 0.008, 0.0015);
  mg.translate(C.cx, panelY, front - 0.0004);
  const mark = new T.Mesh(mg, m.champagne);
  mark.name = "comptoir-monogramme";
  // the niche's back, a shade deeper than the body (the pocket reads by its light: occlusion and the top's shadow)
  const nb = new T.Mesh(new T.ShapeGeometry(new T.Shape(roundedRectPath(new T.Path(), Pn.w + 0.004, Pn.h + 0.004, Pn.r).getPoints(12))), m.niche);
  nb.position.set(C.cx, panelY, front - 0.0008);
  nb.name = "comptoir-niche";
  group.add(body, toe, top, band, mark, nb);
  return { group, panelY, front };
}

// ───────────────────────────────────────── the wall ─────────────────────────────────────────

function buildWall(T: Three, m: StandMaterials, mPath: string) {
  const W = WALL;
  const group = new T.Group();
  group.name = "mur";
  const h = W.top - W.bottom;
  const body = new T.Mesh(new RoundedBoxGeometry(W.w, h, W.t, 3, 0.01), m.fabric);
  body.position.set(W.cx, W.bottom + h / 2, W.cz);
  body.name = "mur-toile";
  const front = W.cz + W.t / 2;
  const f = W.frame;
  const bar = (w: number, hh: number, x: number, y: number) => {
    const b = new T.Mesh(new RoundedBoxGeometry(w, hh, f, 2, 0.003), m.champagne);
    b.position.set(x, y, front - f / 2 + 0.0006);
    b.name = "mur-cadre";
    return b;
  };
  const frame = new T.Group();
  frame.name = "mur-cadre";
  frame.add(bar(W.w, f, W.cx, W.top - f / 2), bar(W.w, f, W.cx, W.bottom + f / 2),
    bar(f, h - 2 * f, W.cx - W.w / 2 + f / 2, W.bottom + h / 2), bar(f, h - 2 * f, W.cx + W.w / 2 - f / 2, W.bottom + h / 2));
  // the back is finished too (the orbit of « Replier » may see it): the same frame on the rear face
  const back = new T.Group();
  back.name = "mur-cadre";
  for (const b of [bar(W.w, f, W.cx, W.top - f / 2), bar(W.w, f, W.cx, W.bottom + f / 2),
    bar(f, h - 2 * f, W.cx - W.w / 2 + f / 2, W.bottom + h / 2), bar(f, h - 2 * f, W.cx + W.w / 2 - f / 2, W.bottom + h / 2)]) {
    b.position.z = W.cz - W.t / 2 + f / 2 - 0.0006;
    back.add(b);
  }
  frame.add(back);
  // shadow gap under the wall
  const base = new T.Mesh(new T.BoxGeometry(W.w - 0.03, W.bottom - Y0 + 0.004, W.t - 0.03), m.reveal);
  base.position.set(W.cx, (Y0 + W.bottom) / 2, W.cz);
  base.name = "mur-socle";
  const mg = monogramGeometry(T, mPath, W.m.h, W.m.depth, 0.006, 2);
  mg.translate(W.m.x, W.m.y, front + W.m.standoff);
  const mark = new T.Mesh(mg, m.champagnePolished);
  mark.name = "mur-monogramme";
  group.add(body, frame, base, mark);
  return { group, front };
}

// ───────────────────────────────────────── the bench ─────────────────────────────────────────

function buildBench(T: Three, m: StandMaterials) {
  const B = BENCH;
  const group = new T.Group();
  group.name = "banquette";
  // a bouclé block floating on a recessed shadow-gap base, in the counter's language
  const base = 0.07;
  const cushion = new T.Mesh(new RoundedBoxGeometry(B.w, B.seat - base, B.d, 6, 0.05), m.boucle);
  cushion.position.set(B.cx, Y0 + base + (B.seat - base) / 2, B.cz);
  cushion.name = "banquette-assise";
  const toe = new T.Mesh(new RoundedBoxGeometry(B.w - 0.08, base + 0.01, B.d - 0.08, 2, 0.006), m.reveal);
  toe.position.set(B.cx, Y0 + (base + 0.01) / 2 - 0.004, B.cz);
  toe.name = "banquette-retrait";
  group.add(cushion, toe);
  return group;
}

// ───────────────────────────────────────── the portique ─────────────────────────────────────────

/** Catmull-Rom (uniform) interpolation of evenly spaced 1D knots at u ∈ [0, 1]. */
export function knots(values: readonly number[], u: number) {
  const n = values.length;
  if (n === 1) return values[0];
  const x = Math.min(n - 1, Math.max(0, u * (n - 1)));
  const i = Math.min(n - 2, Math.floor(x)), t = x - i;
  const p0 = values[Math.max(0, i - 1)], p1 = values[i], p2 = values[i + 1], p3 = values[Math.min(n - 1, i + 2)];
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

export type RibbonFrames = { points: THREE.Vector3[]; tangents: THREE.Vector3[]; normals: THREE.Vector3[]; length: number };

/** The faired centreline of the portique and its parallel-transport frames (twist-free). */
export function ribbonFrames(three: Three = THREE, spec: { points: readonly Vec3[]; segments: number } = RIBBON): RibbonFrames {
  const T = three;
  const curve = new T.CatmullRomCurve3(spec.points.map(p => new T.Vector3(...p)), false, "centripetal");
  // dense, then faired: two Gaussian passes (σ ≈ 13 cm) with point reflection at both ends, which keeps
  // the end positions and tangents and makes the curvature continuous (no reflection kinks at knots)
  const M = 960;
  let P = curve.getSpacedPoints(M);
  const sigma = 8, R = 24, w: number[] = [];
  for (let k = -R; k <= R; k++) w.push(Math.exp((-k * k) / (2 * sigma * sigma)));
  for (let pass = 0; pass < 2; pass++) {
    const src = P;
    P = src.map((_, i) => {
      if (i === 0 || i === M) return src[i].clone();
      const o = new T.Vector3(); let ws = 0;
      for (let k = -R; k <= R; k++) {
        let j = i + k, q: THREE.Vector3;
        if (j < 0) q = src[0].clone().multiplyScalar(2).sub(src[-j]);
        else if (j > M) q = src[M].clone().multiplyScalar(2).sub(src[2 * M - j]);
        else q = src[j];
        o.addScaledVector(q, w[k + R]); ws += w[k + R];
      }
      return o.multiplyScalar(1 / ws);
    });
  }
  // resample evenly
  const cum = [0];
  for (let i = 1; i <= M; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const L = cum[M], N = spec.segments;
  const points: THREE.Vector3[] = [];
  let j = 1;
  for (let i = 0; i <= N; i++) {
    const s = (L * i) / N;
    while (j < M && cum[j] < s) j++;
    const t = (s - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
    points.push(P[j - 1].clone().lerp(P[j], Math.min(1, Math.max(0, t))));
  }
  const tangents = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(N, i + 1)];
    return b.clone().sub(a).normalize();
  });
  // parallel transport, starting from the projection of world +x
  const normals: THREE.Vector3[] = [];
  let n0 = new T.Vector3(1, 0, 0).sub(tangents[0].clone().multiplyScalar(tangents[0].x)).normalize();
  if (n0.lengthSq() < 1e-6) n0 = new T.Vector3(0, 0, 1);
  normals.push(n0);
  const q = new T.Quaternion();
  for (let i = 1; i <= N; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    normals.push(normals[i - 1].clone().applyQuaternion(q));
    // re-orthogonalise
    const t = tangents[i], n = normals[i];
    n.sub(t.clone().multiplyScalar(n.dot(t))).normalize();
  }
  return { points, tangents, normals, length: L };
}

/** Width direction (b) and thickness direction (n) of the band at frame i. */
function bandAxes(T: Three, f: RibbonFrames, i: number, twist: readonly number[]) {
  const N = f.points.length - 1;
  const th = knots(twist, i / N);
  const t = f.tangents[i], n0 = f.normals[i], m0 = new T.Vector3().crossVectors(t, n0);
  const b = n0.clone().multiplyScalar(Math.cos(th)).addScaledVector(m0, Math.sin(th));
  const n = new T.Vector3().crossVectors(t, b);
  return { b, n };
}

function gridGeometry(T: Three, rows: number, cols: number, at: (i: number, j: number) => THREE.Vector3, flip: boolean) {
  const pos = new Float32Array((rows + 1) * (cols + 1) * 3);
  let k = 0;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = at(i, j); pos[k++] = p.x; pos[k++] = p.y; pos[k++] = p.z; }
  const idx: number[] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildRibbon(T: Three, m: StandMaterials, spec: typeof RIBBON = RIBBON) {
  const group = new T.Group();
  group.name = "portique";
  const f = ribbonFrames(T, spec);
  const N = f.points.length - 1;
  const h = spec.thickness / 2, hf = h + 0.0005, fil = spec.fillet, bull = spec.bullnose;
  const axes = f.points.map((_, i) => bandAxes(T, f, i, spec.twist));
  const half = f.points.map((_, i) => knots(spec.width, i / N) / 2);
  const at = (i: number, b: number, n: number) => f.points[i].clone().addScaledVector(axes[i].b, b).addScaledVector(axes[i].n, n);
  const C = spec.across;
  // lacquer faces (front n+, back n−), tucked 1.5 mm under the fillets
  const face = gridGeometry(T, N, C, (i, j) => at(i, -half[i] + fil - 0.0015 + ((2 * (half[i] - fil + 0.0015)) * j) / C, h), false);
  const back = gridGeometry(T, N, C, (i, j) => at(i, -half[i] + fil - 0.0015 + ((2 * (half[i] - fil + 0.0015)) * j) / C, -h), true);
  // make the face normals point along +n (and the back along −n)
  const fixFacing = (g: THREE.BufferGeometry, sign: number) => {
    const nrm = g.attributes.normal, mid = Math.floor(N / 2) * (C + 1) + Math.floor(C / 2);
    const v = new T.Vector3(nrm.getX(mid), nrm.getY(mid), nrm.getZ(mid));
    if (v.dot(axes[Math.floor(N / 2)].n) * sign < 0) {
      const idx = g.index!.array as Uint32Array | Uint16Array;
      for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
      g.index!.needsUpdate = true;
      g.computeVertexNormals();
    }
  };
  fixFacing(face, 1); fixFacing(back, -1);
  const faceMesh = new T.Mesh(face, m.lacquer); faceMesh.name = "portique-laque";
  // both faces are the same lacquer (no grey inner face at grazing angles: the lacquer reflects LACQUER_ENV)
  const backMesh = new T.Mesh(back, m.lacquer); backMesh.name = "portique-revers";
  // champagne fillets: profile from the inner bottom, round the outer bullnose, to the inner top
  const profile = () => {
    const pts: [number, number][] = [];
    const arcN = 6;
    pts.push([-fil, -hf]);
    for (let k = 0; k <= arcN; k++) { const a = -Math.PI / 2 + (k / arcN) * Math.PI / 2; pts.push([-bull + bull * Math.cos(a), -hf + bull + bull * Math.sin(a)]); }
    for (let k = 0; k <= arcN; k++) { const a = (k / arcN) * Math.PI / 2; pts.push([-bull + bull * Math.cos(a), hf - bull + bull * Math.sin(a)]); }
    pts.push([-fil, hf]);
    return pts;
  };
  const filletGeo = (side: number) => {
    const prof = profile();
    return gridGeometry(T, N, prof.length - 1, (i, j) => {
      const [db, n] = prof[j];
      return at(i, side * (half[i] + db), n);
    }, side < 0);
  };
  const fl = filletGeo(1), fr = filletGeo(-1);
  const fixOut = (g: THREE.BufferGeometry, side: number) => {
    const nrm = g.attributes.normal, cols = 2 * 7 + 2, mid = Math.floor(N / 2) * cols + 7;
    const v = new T.Vector3(nrm.getX(mid), nrm.getY(mid), nrm.getZ(mid));
    if (v.dot(axes[Math.floor(N / 2)].b) * side < 0) {
      const idx = g.index!.array as Uint32Array | Uint16Array;
      for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
      g.index!.needsUpdate = true;
      g.computeVertexNormals();
    }
  };
  fixOut(fl, 1); fixOut(fr, -1);
  // end caps (the brass edge wraps round the clean 90° cut)
  const cap = (i: number, sign: number) => {
    const pts: THREE.Vector3[] = [];
    const ring: [number, number][] = [];
    const arcN = 6, H = half[i];
    const corner = (cb: number, cn: number, a0: number) => { for (let k = 0; k <= arcN; k++) { const a = a0 + (k / arcN) * Math.PI / 2; ring.push([cb + bull * Math.cos(a), cn + bull * Math.sin(a)]); } };
    corner(H - bull, -hf + bull, -Math.PI / 2);
    corner(H - bull, hf - bull, 0);
    corner(-H + bull, hf - bull, Math.PI / 2);
    corner(-H + bull, -hf + bull, Math.PI);
    for (const [b, n] of ring) pts.push(at(i, b, n));
    const c = f.points[i].clone();
    const pos: number[] = [c.x, c.y, c.z];
    for (const p of pts) pos.push(p.x, p.y, p.z);
    const idx: number[] = [];
    for (let k = 0; k < ring.length; k++) { const a = 1 + k, b = 1 + ((k + 1) % ring.length); if (sign > 0) idx.push(0, a, b); else idx.push(0, b, a); }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const want = f.tangents[i].clone().multiplyScalar(sign);
    const nn = g.attributes.normal;
    if (new T.Vector3(nn.getX(0), nn.getY(0), nn.getZ(0)).dot(want) < 0) {
      for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
      g.setIndex(idx);
      g.computeVertexNormals();
    }
    return g;
  };
  const filletMeshes = [fl, fr, cap(0, -1), cap(N, 1)].map(g => { const mm = new T.Mesh(g, m.fillet); mm.name = "portique-filet"; return mm; });
  group.add(faceMesh, backMesh, ...filletMeshes);
  // measures
  let crown = f.points[0], crownY = -Infinity;
  for (let i = 0; i <= N; i++) {
    for (const s of [-1, 1]) for (const tn of [-1, 1]) {
      const p = at(i, s * half[i], tn * hf);
      if (p.y > crownY) { crownY = p.y; crown = f.points[i]; }
    }
  }
  // the red bounce's emitters: 24 along the band × 2 across, in the stand's frame (the group is at the origin)
  const emit: { p: THREE.Vector3; n: THREE.Vector3; area: number }[] = [];
  const ALONG = BLEED_N / 2;
  for (let k = 0; k < ALONG; k++) {
    const i = Math.round(((k + 0.5) / ALONG) * N);
    for (const j of [-0.5, 0.5]) emit.push({ p: at(i, j * half[i], 0), n: axes[i].n.clone(), area: (f.length / ALONG) * half[i] });
  }
  return { group, frames: f, crown: crown.clone(), crownY, at, half, axes, emit };
}

// ───────────────────────────────────────── the whole stand ─────────────────────────────────────────

export type StandMeasures = {
  /** Plinth width (x) and depth (z), portique height above the stand floor, in metres. */
  plinthWidth: number; plinthDepth: number; portiqueHeight: number;
  /** French decimal labels, rounded to the centimetre: « 6,60 m ». */
  labels: { plinthWidth: string; plinthDepth: string; portiqueHeight: string };
  /** World anchors for annotations and camera work. */
  anchors: {
    crown: THREE.Vector3; crownTop: THREE.Vector3; counterTop: THREE.Vector3; wallM: THREE.Vector3;
    counter: THREE.Vector3; center: THREE.Vector3;
    /** Dimension lines (world): plinth width on the floor in front, portique height at the left. */
    cotes: { from: THREE.Vector3; to: THREE.Vector3; label: string; key: "plinthWidth" | "portiqueHeight" }[];
    /** Points that bound the stand silhouette (for framing). */
    hull: THREE.Vector3[];
  };
};

export type StandBuild = {
  group: THREE.Group;
  parts: Record<"socle" | "comptoir" | "mur" | "banquette" | "portique", THREE.Group>;
  materials: StandMaterials;
  /** IBL diffuse share on the stand (lookdev §4). */
  envDiffuse: { value: number };
  cycloEnvDiffuse: { value: number };
  /** The portique's red bounce on the ivory pieces (radiance scale; a rig sets it through Studio.apply). */
  bleed: { value: number };
  /** The plinth's contact occlusion on the studio floor (0 = the bare room, for the plates' fond pass). */
  ground: { value: number };
  /** Call after moving the stand (the turn): the procedural detail, the red bounce and the floor's occlusion follow. */
  syncFrame: () => void;
  measures: StandMeasures;
  dispose: () => void;
};

export type StandOptions = {
  /** The house monogram outline (components/graphics/paths.ts, M_PATH). */
  mPath: string;
  /** Show the bench (default false: deleted in the v4 finish, §9.4 — the counter gives the scale). */
  bench?: boolean;
  /** The portique's red bounce on the ivory pieces (default true). It costs 96 uniform vectors and a 48-step loop in
   *  four materials: the live laboratoire turns it off on phones (the plates and the stills keep it). */
  bleed?: boolean;
};

export const metres = (v: number) => v.toFixed(2).replace(".", ",") + " m";

/**
 * Builds the v4 stand. `glb` is accepted for the contract (direction §2.9.1) but unused: the v3
 * model was measured once, offline, and the measures are baked in RIBBON.
 */
export function buildStand(three: Three, glb: unknown, options: StandOptions): StandBuild {
  void glb;
  const T = three;
  const { materials, uniforms } = makeMaterials(T, undefined, { bleed: options.bleed });
  const group = new T.Group();
  group.name = "stand-v4";
  const socle = buildPlinth(T, materials);
  const counter = buildCounter(T, materials, options.mPath);
  const wall = buildWall(T, materials, options.mPath);
  const bench = buildBench(T, materials);
  const ribbon = buildRibbon(T, materials);
  ribbon.group.add(buildShoes(T, materials));
  ribbon.emit.forEach((e, i) => {
    if (i >= BLEED_N) return;
    uniforms.uEmit.value[i].set(e.p.x, e.p.y, e.p.z, e.area);
    uniforms.uEmitN.value[i].set(e.n.x, e.n.y, e.n.z, 0);
  });
  const parts = { socle, comptoir: counter.group, mur: wall.group, banquette: bench, portique: ribbon.group };
  group.add(socle, counter.group, wall.group, ribbon.group);
  if (options.bench === true) group.add(bench);
  group.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  // the floor bounce (createStudio) is shadowed by every piece but the plinth, whose top is the surface that bounces
  for (const part of [counter.group, wall.group, ribbon.group, bench]) part.traverse(o => { if (o instanceof T.Mesh) { o.userData.bounceCaster = true; o.layers.enable(BOUNCE_LAYER); } });

  const P = PLINTH;
  const zFront = P.cz + P.d / 2;
  const plinthWidth = Math.round(P.w * 100) / 100, plinthDepth = Math.round(P.d * 100) / 100;
  const portiqueHeight = Math.round((ribbon.crownY - Y0) * 100) / 100;
  const xLeft = Math.min(...ribbon.frames.points.map(p => p.x)) - 0.55;
  const footZ = ribbon.frames.points[0].z;
  const hull: THREE.Vector3[] = [];
  for (const p of squircleRect(P.w, P.d, P.r, P.n, 6)) { hull.push(new T.Vector3(p[0] + P.cx, Y0, -p[1] + P.cz), new T.Vector3(p[0] + P.cx, 0, -p[1] + P.cz)); }
  for (let i = 0; i < ribbon.frames.points.length; i += 8) for (const s of [-1, 1]) hull.push(ribbon.at(i, s * ribbon.half[i], 0));
  const measures: StandMeasures = {
    plinthWidth, plinthDepth, portiqueHeight,
    labels: { plinthWidth: metres(plinthWidth), plinthDepth: metres(plinthDepth), portiqueHeight: metres(portiqueHeight) },
    anchors: {
      crown: ribbon.crown.clone(),
      crownTop: new T.Vector3(ribbon.crown.x, ribbon.crownY, ribbon.crown.z),
      counterTop: new T.Vector3(COUNTER.cx, Y0 + COUNTER.h, COUNTER.cz),
      wallM: new T.Vector3(WALL.m.x, WALL.m.y, wall.front + WALL.m.depth),
      counter: new T.Vector3(COUNTER.cx, counter.panelY, counter.front),
      center: new T.Vector3(P.cx, (Y0 + ribbon.crownY) / 2, P.cz),
      cotes: [
        // at the height of the plinth's top, so the line runs parallel to the edge it measures (same vanishing point)
        { key: "plinthWidth", from: new T.Vector3(P.cx - P.w / 2, Y0, zFront + 0.36), to: new T.Vector3(P.cx + P.w / 2, Y0, zFront + 0.36), label: metres(plinthWidth) },
        { key: "portiqueHeight", from: new T.Vector3(xLeft, Y0, footZ), to: new T.Vector3(xLeft, ribbon.crownY, footZ), label: metres(portiqueHeight) },
      ],
      hull,
    },
  };
  const dispose = () => {
    group.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose(); });
    for (const mat of Object.values(materials)) mat.dispose();
  };
  const syncFrame = () => {
    group.updateMatrixWorld(true); uniforms.uStandInv.value.copy(group.matrixWorld).invert();
    (materials.cyclo.userData.groundInv as { value: THREE.Matrix4 }).value.copy(uniforms.uStandInv.value);
  };
  materials.lacquer.userData.bleed = uniforms.uBleed;
  materials.lacquer.userData.bleedKey = uniforms.uBleedKey;
  materials.lacquer.userData.coat = uniforms.uCoatF90;
  return { group, parts, materials, envDiffuse: uniforms.uEnvDiffuse, cycloEnvDiffuse: materials.cyclo.userData.envDiffuse as { value: number },
    bleed: uniforms.uBleed, ground: materials.cyclo.userData.ground as { value: number }, syncFrame, measures, dispose };
}

// ───────────────────────────────────────── the studio ─────────────────────────────────────────

/** Studio sweep: floor, a 3.2 m cove (pass 2: the horizon of a real studio reads, softly), a back wall. Profile in (z, y), swept along x. */
export function cycloramaGeometry(three: Three = THREE, { width = 90, front = 45, wall = -10, radius = 3.2, height = 40 } = {}) {
  const T = three;
  const prof: [number, number][] = [];
  const zc = wall + radius;
  for (let i = 0; i <= 24; i++) prof.push([front + ((zc - front) * i) / 24, 0]);
  for (let i = 1; i <= 48; i++) { const a = (i / 48) * Math.PI / 2; prof.push([zc - Math.sin(a) * radius, radius - Math.cos(a) * radius]); }
  for (let i = 1; i <= 24; i++) prof.push([wall, radius + ((height - radius) * i) / 24]);
  const cols = 31, pos: number[] = [], index: number[] = [];
  for (const [z, y] of prof) for (let j = 0; j < cols; j++) pos.push((j / (cols - 1) - 0.5) * width, y, z);
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < index.length; i += 3) { const t = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = t; }
    g.setIndex(index);
    g.computeVertexNormals();
  }
  return g;
}

type Panel = { pos: Vec3; size: [number, number]; intensity: number; color: string; look?: Vec3 };
export type StudioEnv = { top: Vec3; horizon: Vec3; bottom: Vec3; panels: Panel[] };

/** Diffusion panel falloff: flat centre, soft superellipse edge (linear values). */
function softboxTexture(T: Three) {
  const W = 128;
  const data = new Uint8Array(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = Math.abs((x / (W - 1)) * 2 - 1), v = Math.abs((y / (W - 1)) * 2 - 1);
    const e = Math.pow(Math.max(0, 1 - Math.pow(Math.pow(u, 6) + Math.pow(v, 6), 1 / 6)), 0.55);
    const i = (y * W + x) * 4, c = Math.round(255 * Math.min(1, e * 1.25));
    data[i] = data[i + 1] = data[i + 2] = c; data[i + 3] = 255;
  }
  const t = new T.DataTexture(data, W, W);
  t.needsUpdate = true;
  return t;
}

/** The studio's own little world: a gradient dome and emissive softboxes (rendered once into a PMREM). */
function studioScene(T: Three, env: StudioEnv) {
  const scene = new T.Scene();
  const dome = new T.Mesh(new T.SphereGeometry(60, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { top: { value: new T.Vector3(...env.top) }, mid: { value: new T.Vector3(...env.horizon) }, bottom: { value: new T.Vector3(...env.bottom) } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 vDir; uniform vec3 top, mid, bottom; void main(){ float y = vDir.y; vec3 c = y > 0. ? mix(mid, top, pow(y, .6)) : mix(mid, bottom, pow(-y, .45)); gl_FragColor = vec4(c, 1.); }",
  }));
  scene.add(dome);
  const soft = softboxTexture(T);
  for (const p of env.panels) {
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide, map: soft });
    mat.color.set(p.color).multiplyScalar(p.intensity);
    const mesh = new T.Mesh(new T.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(...p.pos);
    mesh.lookAt(...(p.look || [0, 1.2, 0]));
    scene.add(mesh);
  }
  return { scene, soft };
}

/** The PMREM pass over the studio's world, then everything but the result is let go. */
function bake(T: Three, pmrem: THREE.PMREMGenerator, scene: THREE.Scene, soft: THREE.Texture) {
  const rt = pmrem.fromScene(scene, 0, 0.1, 100);
  pmrem.dispose();
  scene.traverse(o => {
    if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
  });
  soft.dispose();
  return rt.texture;
}

/** A studio environment (PMREM) built from a gradient dome and emissive softboxes. */
export function studioEnvironment(three: Three, renderer: THREE.WebGLRenderer, env: StudioEnv) {
  const { scene, soft } = studioScene(three, env);
  return bake(three, new three.PMREMGenerator(renderer), scene, soft);
}

/** What three keeps private in its PMREMGenerator (r187) and the warm-up below needs. */
type PmremInside = { _ggxMaterial: THREE.Material | null; _integrationMaterial: THREE.Material | null; _boxMesh: THREE.Mesh };

/**
 * studioEnvironment, its GPU programs linked off the main thread first (6 Dec. 2026, night). On a browser that has
 * never drawn it, the first PMREM of a visit froze the page ≈ 180 ms in one task while its shaders linked: the dome,
 * the softboxes, and three's own GGX and integration passes (the live ribbon of the home, measured in a cold
 * profile). Here they are handed to renderer.compileAsync (KHR_parallel_shader_compile) and the pass runs once they
 * are ready, so it only draws. three makes its two passes' materials during its first pass and keeps them private:
 * that pass is run once with the drawing switched off, which makes them (and allocates the targets the real pass
 * reuses) and links nothing. Same result as studioEnvironment; without the extension it costs what it cost before.
 */
export async function studioEnvironmentAsync(three: Three, renderer: THREE.WebGLRenderer, env: StudioEnv, signal?: AbortSignal) {
  const T = three;
  const { scene, soft } = studioScene(T, env);
  const pmrem = new T.PMREMGenerator(renderer);
  try {
    const draw = renderer.render;
    let probe: THREE.WebGLRenderTarget | null = null;
    renderer.render = () => {};
    try { probe = pmrem.fromScene(new T.Scene(), 0, 0.1, 100); } finally { renderer.render = draw; }
    probe?.dispose();
    const inside = pmrem as unknown as PmremInside;
    const passes = new T.Scene();
    for (const m of [inside._ggxMaterial, inside._integrationMaterial]) if (m) passes.add(new T.Mesh(inside._boxMesh.geometry, m));
    // the programs are keyed as for a render target (no tone mapping, linear output): any target of the renderer's
    const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
    const camera = new T.PerspectiveCamera(90, 1, 0.1, 100);
    const before = renderer.getRenderTarget();
    let ready: Promise<unknown>;
    renderer.setRenderTarget(target);
    try { ready = Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(passes, camera)]); }
    finally { renderer.setRenderTarget(before); target.dispose(); }
    await Promise.race([ready, new Promise(r => setTimeout(r, 3000))]);
  } catch { /* the pass below links whatever is left, as before */ }
  if (signal?.aborted) { pmrem.dispose(); scene.traverse(o => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); soft.dispose(); throw new DOMException("aborted", "AbortError"); }
  return bake(T, pmrem, scene, soft);
}

/** The daylight window gobo: a semicircle over a rectangle, no mullions. Its penumbra grows with height, as a real
 *  window's patch does (pass 2): 8 / 1 024 at the sill, 30 / 1 024 at the crown. */
export function archTexture(three: Three = THREE, size = 1024) {
  const T = three;
  const data = new Uint8Array(size * size * 4);
  const fSill = (8 / 1024) * size, fCrown = (30 / 1024) * size;
  // arch: width 0.44, total height 0.64 of the texture, centred, top at 0.18
  const w = 0.44 * size, top = 0.18 * size, bottom = 0.82 * size, cx = size / 2, r = w / 2, cy = top + r;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // signed distance to the arch outline (negative inside)
    const dx = Math.abs(x - cx);
    const d = y < cy ? Math.hypot(x - cx, y - cy) - r : Math.max(dx - r, y - bottom);
    const up = Math.min(1, Math.max(0, (bottom - y) / (bottom - top)));
    const feather = fSill + (fCrown - fSill) * up;
    const v = 1 - Math.min(1, Math.max(0, (d + feather / 2) / feather));
    const s = v * v * (3 - 2 * v);
    const i = ((size - 1 - y) * size + x) * 4, c = Math.round(255 * s);
    data[i] = data[i + 1] = data[i + 2] = c; data[i + 3] = 255;
  }
  const t = new T.DataTexture(data, size, size);
  t.colorSpace = T.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Light rigs of « La lumière se lève » (direction §2.9.3). Light transport is linear: the cyclo is
 *  ivory plaster in every key, only the lights change, so a crossfade of two keys is the room lit by
 *  both rigs at those weights. Intensities are three.js physical units (candela for spots). */
export type Rig = {
  /** Red-gel washes on the cyclo only (flagged off the stand). */
  washes: number;
  /** Daylight window (arch gobo): weight, and where the arch sits (0 = high, as in jour; 1 = low). */
  window: number; windowLow: number;
  /** Stand key, 4 300 K, on the stand and (keyFloor) on the sweep: the key is framed on the stand. */
  key: number; keyFloor: number;
  /** Where the key stands: 0 = the evening softbox (LIGHTS.key, high, 5 m), 1 = the morning sun (LIGHTS.keyDay: far,
   *  44° up from the upper left, a small source: shadows that read and say the hour). Default 0. */
  keyAt?: number;
  /** The studio floor's sheen: how much of the stand it mirrors at the plates' grazing view (plates only). */
  sheen?: number;
  /** The one-pass render (the laboratoire, its stills): the key's weight on the room and the stand together (default
   *  keyFloor), and a gain on the sweep so the room keeps the plates' exposure under that key (default 1). */
  keyAll?: number; roomAll?: number;
  /** A soft fill from the camera side, on the stand only (the evening room needs it to read the lacquer). */
  fill?: number;
  /** Rim light from behind the stand, on the stand only: draws the champagne edge against the room. */
  rim?: number;
  /** Ambient: shadowed dome (sky occlusion), floor bounce, IBL. */
  dome: number; domeStand: number; bounce: number; bounceCyclo: number; envIntensity: number; envDiffuse: number; cycloEnvDiffuse: number;
  env: StudioEnv;
  exposure: number; vignette: number;
  /** Colour of the sky dome (default LIGHTS.dome.color): dawn is warm. */
  domeColor?: string;
  /** Colour of the window light (default LIGHTS.window.color, 5 200 K). */
  windowColor?: string;
  /** Strength of the lacquer's strip reflections (LACQUER_ENV), default 1. */
  lacquer?: number;
  /** Colour of the floor bounce on the stand (default LIGHTS.bounce.color). */
  bounceColor?: string;
  /** Colour of the sky dome on the stand (default domeColor): the room's ambient may be red, the stand's stays ivory. */
  domeStandColor?: string;
  /** What the lacquer and the metals mirror (default LACQUER_ENV, the dark room): the rig's own studio, flagged. */
  lacquerEnv?: StudioEnv;
  /** The portique's red bounce on the ivory pieces (radiance of the lit lacquer, default 0). */
  bleed?: number;
  /** A polariser on the lens: the grazing reflectance of the lacquer's coat (default 1, none). */
  coat?: number;
  /** The sweep's own inter-reflection (the lit floor lights the cove and the wall), on the cyclo only (default 0). */
  wallBounce?: number;
  /** The lacquer under this key's white balance, as a factor on its albedo (default none): under the evening's warm
   *  balance the Maison red leans to orange; daylight shows it deeper, towards oxblood (never tomato). */
  lacquerTint?: Vec3;
};

// two black flags, as a photographer sets them for lacquer and polished metal: a tall one at camera right, a long one
// overhead behind; they give the reflections their dark lines (otherwise an ivory room mirrors as an ivory fog)
const FLAGS: Panel[] = [
  // a long grey card low in front of the stand: what the wall M's polished face looks at, from the hero view (camera
  // left) through the turn (camera right); the face takes a deeper tone, its chamfers the key
  { pos: [1.0, 0.2, 11.5], size: [22, 4.5], intensity: 0.42, color: "#9A8E7E", look: [-0.3, 2, -1.6] },
  { pos: [15, 3.5, 1.5], size: [3.2, 10], intensity: 0, color: "#000000", look: [0, 1.5, -0.5] },
  { pos: [-1, 14, -9], size: [14, 3.2], intensity: 0, color: "#000000", look: [0, 1.5, -0.5] },
];
const ENV_DAY: StudioEnv = {
  top: [1.0, 0.99, 0.97], horizon: [0.84, 0.82, 0.79], bottom: [0.46, 0.44, 0.41],
  panels: [
    { pos: [0, 16, 2], size: [16, 9], intensity: 5.0, color: "#FFF8F0", look: [0, 0, 0] },
    { pos: [-16, 6, 8], size: [2.4, 14], intensity: 8, color: "#FFF6EC" },
    { pos: [15, 7, 12], size: [2.4, 14], intensity: 5, color: "#FFFFFF" },
    { pos: [6, 9, -16], size: [10, 3], intensity: 3.5, color: "#FFF8F0" },
    ...FLAGS,
  ],
};
const ENV_RED: StudioEnv = {
  top: [0.05, 0.012, 0.01], horizon: [0.09, 0.014, 0.01], bottom: [0.03, 0.004, 0.003],
  panels: [
    { pos: [-4, 16, 6], size: [12, 8], intensity: 7, color: "#FFE9D6", look: [0, 0, 0] },
    { pos: [-16, 6, 6], size: [2.4, 14], intensity: 12, color: "#FFE2C8" },
    { pos: [15, 6, 10], size: [2.4, 12], intensity: 6, color: "#FFEADA" },
    { pos: [8, 9, 18], size: [10, 2.2], intensity: 5, color: "#FFF0E2" },
    { pos: [0, 5, -16], size: [18, 8], intensity: 0.6, color: "#B05A58" },
    // tall strips behind the stand and a top strip: long highlights along the lacquer's silhouette
    { pos: [-12, 5, -12], size: [3, 12], intensity: 16, color: "#FFE4CC" },
    { pos: [12, 5, -12], size: [3, 12], intensity: 16, color: "#FFE4CC" },
    { pos: [0, 14, -8], size: [14, 2.5], intensity: 12, color: "#FFEBDA", look: [0, 1.5, 0] },
    // a warm card low at camera-left, for the polished metal: the wall M reads champagne, never brown (its face
    // mirrors the direction (−.47, −.13, .87): the card is centred there, a little below the horizon)
    { pos: [-12, 0.5, 21], size: [11, 8], intensity: 5, color: "#FFE3C8", look: [0, 1.5, -0.5] },
  ],
};
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixEnv = (A: StudioEnv, B: StudioEnv, t: number): StudioEnv => ({
  top: lerp3(A.top, B.top, t), horizon: lerp3(A.horizon, B.horizon, t), bottom: lerp3(A.bottom, B.bottom, t),
  // the flags stay black at any mix (one set, from B)
  panels: [...A.panels.filter(p => p.intensity > 0).map(p => ({ ...p, intensity: p.intensity * (1 - t) })),
    ...B.panels.map(p => ({ ...p, intensity: p.intensity * (p.intensity > 0 ? t : 1) }))],
});
const envMix = (t: number): StudioEnv => mixEnv(ENV_RED, ENV_DAY, t);
const ENV_DAWN = envMix(0.45);
const ENV_MORNING = envMix(0.75);

/** The lacquer's reflections in the evening (design « La laque vraie »): the studio as a photographer flags it for
 *  lacquer. A dark warm room; the key's diffusion frame as the one large, soft source, so the crown carries a long soft
 *  band; a dimmer overhead bandeau for the length of the ribbon; the warm bounce card at camera right; the thin rim
 *  strip behind; low behind the stand, the pale image wall the counter's top mirrors; and below, the lit travertine of
 *  the plinth (the undersides of the band mirror it: they are never black). Soft-edged panels: reflections fade. */
export const LACQUER_ENV: StudioEnv = {
  top: [0.03, 0.029, 0.027], horizon: [0.042, 0.04, 0.037], bottom: [0.016, 0.015, 0.014],
  panels: [
    // the key softbox (LIGHTS.key: a box at (−4, 17, 7)), its diffusion seen a little larger than the light's box
    { pos: [-4, 17, 7], size: [8, 6], intensity: 8, color: "#FFF5EA", look: [0, 1.3, -0.5] },
    // a long dim bandeau overhead: the crown's length
    { pos: [1, 19, 0], size: [24, 3], intensity: 2.6, color: "#FFF6EC", look: [0, 1.5, -0.5] },
    // the warm bounce card, camera right, low
    { pos: [17, 5, 20], size: [7, 6], intensity: 2.4, color: "#FFE4C8", look: [0, 1.5, -0.5] },
    // the thin rim strip, behind
    { pos: [3, 9, -15], size: [1.4, 12], intensity: 7, color: "#FFF1E4", look: [0, 1.5, -0.5] },
    // a narrow vertical at camera left: the left leg keeps one line of light
    { pos: [-12, 5.5, 15], size: [1.6, 12], intensity: 3.2, color: "#FFF3E6", look: [0, 1.5, -0.5] },
    // the image wall behind, low and pale: what the counter's lacquer top mirrors
    { pos: [0, 3.2, -18], size: [18, 5], intensity: 0.8, color: "#F1E8DC", look: [0, 1.2, 0] },
    // the ceiling: large and dim, keeps the top surfaces from going black
    { pos: [0, 18, -1], size: [14, 10], intensity: 0.9, color: "#FFF8F0", look: [0, 0, -0.5] },
  ],
};
/** The lacquer's reflections by day (pass 2): the rig's own ivory studio (its walls, its floor, the plinth), the key's
 *  diffusion frame 2.5 × brighter than the room, and the two black flags that draw the dark lines. In daylight the red
 *  is never lit as a void. */
export const LACQUER_DAY: StudioEnv = {
  top: [0.42, 0.4, 0.37], horizon: [0.44, 0.405, 0.365], bottom: [0.34, 0.31, 0.275],
  panels: [
    // the sun's diffusion frame (LIGHTS.keyDay's direction), 2.5 × the room
    { pos: [-9.2, 14.4, 10.6], size: [9, 6], intensity: 1.15, color: "#FFF6EC", look: [0, 1.3, -0.5] },
    // the lit travertine of the plinth, below
    { pos: [0, -6, 0], size: [16, 12], intensity: 0.6, color: "#F2E9DB", look: [0, 1.2, 0] },
    // black flags: camera right, overhead behind, low behind right
    { pos: [15, 3.5, 1.5], size: [3.2, 10], intensity: 0, color: "#000000", look: [0, 1.5, -0.5] },
    { pos: [-1, 14, -9], size: [14, 3.2], intensity: 0, color: "#000000", look: [0, 1.5, -0.5] },
    { pos: [6, 2.5, -15], size: [6, 4], intensity: 0, color: "#000000", look: [0, 1.5, -0.5] },
  ],
};

/** Four keys of one sunrise. `aube` and `matin` are real in-between rigs (not blends of plates): the room
 *  brightens monotonically from the evening red to the day, warm on the way (a sunrise, never grey or mauve).
 *  Pass 2: the evening keeps its high softbox (keyAt 0); by day the key is a morning sun from the upper left (keyAt 1),
 *  for the stand and the room alike, so shadows read and say the hour; the ambient is shadowed (sky dome, floor
 *  bounce: occlusion and contact shadows), with little unshadowed fill. */
export const LIGHT_RIGS: Record<"rouge" | "aube" | "matin" | "jour", Rig> = {
  rouge: { washes: 1, window: 0, windowLow: 1, key: 1, keyFloor: 0.05, dome: 0.012, domeStand: 0.3, bounce: 1.0, bounceCyclo: 0, fill: 1, rim: 1,
    envIntensity: 1, envDiffuse: 0.1, cycloEnvDiffuse: 0.03, env: ENV_RED, exposure: 1.0, vignette: 0.16, lacquer: 1,
    keyAt: 0, lacquerEnv: LACQUER_ENV, bleed: 0.8, sheen: 0.045, keyAll: 0.8, roomAll: 1 },
  aube: { washes: 1, window: 0.9, windowLow: 1, key: 1.2, keyFloor: 0.1, dome: 0.035, domeStand: 0.45, bounce: 0.9, bounceCyclo: 0.03, fill: 0.85, rim: 0.85,
    envIntensity: 1, envDiffuse: 0.11, cycloEnvDiffuse: 0.04, env: ENV_DAWN, exposure: 1.0, vignette: 0.13,
    domeColor: "#FFD9BC", windowColor: "#FFE6CC", lacquer: 1, keyAt: 0.2, lacquerEnv: mixEnv(LACQUER_ENV, LACQUER_DAY, 0.3), bleed: 0.9, sheen: 0.05, coat: 0.9, keyAll: 0.96, roomAll: 1 },
  matin: { washes: 0.34, window: 0.95, windowLow: 0.05, key: 1.05, keyFloor: 0.5, dome: 0.5, domeStand: 0.5, bounce: 1.0, bounceCyclo: 0.45, fill: 0.15, rim: 0.25,
    envIntensity: 1, envDiffuse: 0.05, cycloEnvDiffuse: 0.42, env: ENV_MORNING, exposure: 1.16, vignette: 0.07,
    domeColor: "#FFEBD8", windowColor: "#FFF0DE", lacquer: 1, keyAt: 0.8, lacquerEnv: mixEnv(LACQUER_ENV, LACQUER_DAY, 0.8), bleed: 1.1, sheen: 0.065, domeStandColor: "#FFEBD8", coat: 0.6, wallBounce: 2.95, lacquerTint: [1.0, 1.28, 2.4] as Vec3, keyAll: 1.05, roomAll: 0.7 },
  jour: { washes: 0, window: 1.25, windowLow: 0, key: 1.15, keyFloor: 0.68, dome: 0.6, domeStand: 0.55, bounce: 1.2, bounceCyclo: 0.6, fill: 0.1, rim: 0,
    envIntensity: 1, envDiffuse: 0.05, cycloEnvDiffuse: 0.5, env: ENV_DAY, exposure: 1.18, vignette: 0.04, lacquer: 1,
    keyAt: 1, lacquerEnv: LACQUER_DAY, bleed: 1.2, sheen: 0.07, domeStandColor: "#FFF3E4", coat: 0.5, wallBounce: 5.0, lacquerTint: [1.05, 1.45, 3.3] as Vec3, keyAll: 1.15, roomAll: 0.7 },
};
export type RigName = keyof typeof LIGHT_RIGS;

/** Fixed light positions shared by every rig. */
export const LIGHTS = {
  /** 4 300 K under the evening white balance (it reads ivory, never peach), a soft 4.4 m box, framed on the stand. */
  key: { color: "#FFF5EC", cd: 1350, pos: [-4, 17, 7] as Vec3, target: [-0.5, 0.7, -0.3] as Vec3, angle: 0.4, penumbra: 0.8, size: 4.4 },
  /** The morning sun (pass 2, rig.keyAt = 1): the same light far away (34 m: no pool, no falloff across the room), 44° up
   *  from the upper left, a 2.6 m source (≈ 4.4°: penumbrae of 8 cm per metre), wide enough for the whole sweep;
   *  `focus` keeps its shadow map on the stand. Same illuminance on the stand as the evening box at rig.key = 1. */
  keyDay: { cd: 4705, pos: [-16.0, 24.5, 18.3] as Vec3, target: [-0.3, 0.9, -0.4] as Vec3, angle: 0.9, penumbra: 0.5, size: 2.6, focus: 0.27 },
  /** Red-gel washes, aimed at the sweep only (the stand is flagged): a long soft pool behind the stand
   *  falling to oxblood at the edges and the top, a fill on the left, a floor wash in front. */
  washes: [
    { pos: [-1, 1.5, 32] as Vec3, target: [-4.6, -1.6, -10] as Vec3, cd: 1550, angle: 0.2, penumbra: 1 },
    { pos: [-6, 2, 30] as Vec3, target: [-7, -2.5, -10] as Vec3, cd: 750, angle: 0.3, penumbra: 1 },
    { pos: [8, 2, 30] as Vec3, target: [2, 0, -10] as Vec3, cd: 110, angle: 0.4, penumbra: 1 },
    { pos: [6, 12, 24] as Vec3, target: [0.5, 0, 5] as Vec3, cd: 620, angle: 0.55, penumbra: 1 },
  ],
  /** A warm red gel (orange side of the brand hue): mixed with daylight it gives coral and peach, never mauve;
   *  the plate grade (plates.py hue) locks the evening room on the brand hue. */
  washColor: "#B44A36",
  /** Daylight through an arched window just behind and to the left of the camera (so the arch reads
   *  undistorted from the hero viewpoint): it lands on the sweep left of the stand, its top at ≈ 22 %
   *  of the frame in jour and lower, ≈ 48 %, in aube (the light rises). */
  window: { color: "#FFF6EA", cd: 9000, pos: [15.6, 7.0, 32.6] as Vec3, posLow: [15.2, 4.2, 32.6] as Vec3, high: [-10.09, 1.26, -7.01] as Vec3, low: [-8.6, 0.55, -5.7] as Vec3, angle: 0.0785 },
  dome: { color: "#FFFDF8", minY: 0.12 },
  /** A warm bounce (the travertine floor of the stand), never pink: the plinth stays ivory. On the stand it is a shadowed
   *  light from below (every piece but the plinth occludes it), sampled over the lower hemisphere down to `minY`. */
  bounce: { color: "#F2E9DB", minY: 0.08 },
  /** The warm bounce card from the camera side (a 4 m card: soft), stand pass only. */
  fill: { color: "#FFE9D6", cd: 420, pos: [17, 6, 21] as Vec3, target: [-0.4, 1.6, -0.5] as Vec3, angle: 0.22, penumbra: 0.8, size: 4 },
  /** Rim from behind left, stand pass only (no shadow: nothing stands between it and the edges it draws). */
  rim: { color: "#FFE8D4", cd: 1200, pos: [3, 10, -14] as Vec3, target: [0.2, 1.8, -0.6] as Vec3, angle: 0.45, penumbra: 0.6 },
} as const;

/** Layer of the pieces that occlude the floor bounce (all but the plinth). */
export const BOUNCE_LAYER = 5;

export type Studio = {
  scene: THREE.Scene;
  cyclo: THREE.Mesh;
  key: THREE.SpotLight; washes: THREE.SpotLight[]; window: THREE.SpotLight; dome: THREE.DirectionalLight; bounce: THREE.HemisphereLight; fill: THREE.SpotLight; rim: THREE.SpotLight;
  /** The shadowed floor bounce on the stand (light from below; the plinth does not occlude it). */
  floor: THREE.DirectionalLight;
  /** Apply a rig (or a blend of named rigs) to the lights; rebuilds the environment when it changes. */
  apply: (rig: Rig | RigName) => Rig;
  /** Move the key inside its softbox and the dome over the sky for sample s of n (area shadows, sky occlusion). */
  jitter: (s: number, n: number) => void;
  /** Which lights reach the stand pass (washes are flagged off the stand). "all": the room and the stand in one
   *  pass (dock, laboratoire), the stand keeps its own lights. */
  standPass: (on: boolean | "all") => void;
  dispose: () => void;
};

export const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export function createStudio(three: Three, renderer: THREE.WebGLRenderer, materials: StandMaterials, options: { shadowSize?: number; cyclo?: boolean } = {}): Studio {
  const T = three;
  const scene = new T.Scene();
  const ms = options.shadowSize ?? 2048;
  const cyclo = new T.Mesh(cycloramaGeometry(T), materials.cyclo);
  cyclo.name = "cyclo";
  cyclo.receiveShadow = true;
  cyclo.visible = options.cyclo !== false;
  scene.add(cyclo);
  const L = LIGHTS;
  const key = new T.SpotLight(L.key.color, L.key.cd, 0, L.key.angle, L.key.penumbra, 2);
  key.position.set(...L.key.pos); key.target.position.set(...L.key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(ms, ms);
  // attached shadows (pass 2): a small bias, no peter-panning at the counter's toe or under the plinth
  key.shadow.bias = -0.0001; key.shadow.normalBias = 0.006; key.shadow.radius = 2;
  key.shadow.camera.near = 6; key.shadow.camera.far = 40;
  const washes = L.washes.map(w => {
    const s = new T.SpotLight(L.washColor, w.cd, 0, w.angle, w.penumbra, 2);
    s.position.set(...w.pos); s.target.position.set(...w.target);
    scene.add(s, s.target);
    return s;
  });
  const win = new T.SpotLight(L.window.color, L.window.cd, 0, L.window.angle, 0.3, 2);
  win.position.set(...L.window.pos); win.target.position.set(...L.window.high);
  win.map = archTexture(T);
  win.castShadow = true;
  win.shadow.mapSize.set(ms, ms);
  win.shadow.bias = -0.0003; win.shadow.normalBias = 0.03; win.shadow.radius = 3;
  win.shadow.camera.near = 8; win.shadow.camera.far = 90;
  const dome = new T.DirectionalLight(L.dome.color, 1);
  dome.castShadow = true;
  dome.shadow.mapSize.set(ms, ms);
  Object.assign(dome.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 60 });
  dome.shadow.bias = -0.0004; dome.shadow.normalBias = 0.016; dome.shadow.radius = 2;
  const bounce = new T.HemisphereLight("#000000", L.bounce.color, 0.6);
  const fill = new T.SpotLight(L.fill.color, 0, 0, L.fill.angle, L.fill.penumbra, 2);
  fill.position.set(...L.fill.pos); fill.target.position.set(...L.fill.target);
  fill.castShadow = true;
  fill.shadow.mapSize.set(ms / 2, ms / 2);
  fill.shadow.bias = -0.0003; fill.shadow.normalBias = 0.03; fill.shadow.radius = 4;
  fill.shadow.camera.near = 10; fill.shadow.camera.far = 50;
  const rim = new T.SpotLight(L.rim.color, 0, 0, L.rim.angle, L.rim.penumbra, 2);
  rim.position.set(...L.rim.pos); rim.target.position.set(...L.rim.target);
  // the floor bounce: from below, shadowed by every piece but the plinth (BOUNCE_LAYER), stand only
  const floor = new T.DirectionalLight(L.bounce.color, 0);
  floor.castShadow = true;
  floor.shadow.mapSize.set(ms, ms);
  Object.assign(floor.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 60 });
  floor.shadow.bias = -0.0004; floor.shadow.normalBias = 0.014; floor.shadow.radius = 2;
  floor.shadow.camera.layers.set(BOUNCE_LAYER);
  for (const l of [key, dome, win]) l.shadow.camera.layers.enable(1);
  scene.add(key, key.target, win, win.target, dome, dome.target, bounce, fill, fill.target, rim, rim.target, floor, floor.target);

  const _k = new T.Vector3(), _c = new T.Color();
  let envTex: THREE.Texture | null = null, envKey = "";
  // the lacquer mirrors the rig's own flagged studio (LACQUER_ENV in the evening, LACQUER_DAY by day)
  let lacquerEnv: THREE.Texture | null = null, lacKey = "";
  const winBase = new T.Vector3(...L.window.pos);
  const keyC = new T.Vector3(...L.key.pos);
  let keySize: number = L.key.size;
  const E0 = L.key.cd / new T.Vector3(...L.key.pos).distanceToSquared(new T.Vector3(...L.key.target));
  const E1 = L.keyDay.cd / new T.Vector3(...L.keyDay.pos).distanceToSquared(new T.Vector3(...L.keyDay.target));
  let current: Rig = LIGHT_RIGS.jour;
  let standOnly = false, allPass = true;
  const apply = (r: Rig | RigName) => {
    const rig = typeof r === "string" ? LIGHT_RIGS[r] : r;
    current = rig;
    const k = JSON.stringify(rig.env);
    if (k !== envKey) { envTex?.dispose(); envTex = studioEnvironment(T, renderer, rig.env); envKey = k; scene.environment = envTex; }
    const lk = JSON.stringify(rig.lacquerEnv ?? LACQUER_ENV);
    if (lk !== lacKey) {
      lacquerEnv?.dispose(); lacquerEnv = studioEnvironment(T, renderer, rig.lacquerEnv ?? LACQUER_ENV); lacKey = lk;
      materials.lacquer.envMap = lacquerEnv;
    }
    const bleed = materials.lacquer.userData.bleed as { value: number } | undefined;
    if (bleed) bleed.value = rig.bleed ?? 0;
    const wall = materials.cyclo.userData.wall as { value: THREE.Vector3 } | undefined;
    if (wall) { _c.set(L.bounce.color); wall.value.set(_c.r, _c.g, _c.b).multiplyScalar(rig.wallBounce ?? 0); }
    const lt = rig.lacquerTint ?? [1, 1, 1];
    for (const m of [materials.lacquer, materials.lacquerUnder]) { m.color.set(MATERIALS.lacquer.color); m.color.r *= lt[0]; m.color.g *= lt[1]; m.color.b *= lt[2]; }
    const coat = materials.lacquer.userData.coat as { value: number } | undefined;
    if (coat) coat.value = rig.coat ?? 1;
    scene.environmentIntensity = rig.envIntensity;
    (materials.cyclo.userData.envDiffuse as { value: number }).value = rig.cycloEnvDiffuse;
    (materials.stone.userData.envDiffuse as { value: number }).value = rig.envDiffuse;
    // the key between its evening box and the morning sun (same illuminance on the stand at equal rig.key)
    const ka = Math.min(1, Math.max(0, rig.keyAt ?? 0)), mixn = (a: number, b: number) => a + (b - a) * ka;
    keyC.set(...L.key.pos).lerp(_k.set(...L.keyDay.pos), ka);
    key.target.position.set(...L.key.target).lerp(_k.set(...L.keyDay.target), ka);
    keySize = mixn(L.key.size, L.keyDay.size);
    const kd = keyC.distanceTo(key.target.position);
    key.position.copy(keyC);
    (materials.lacquer.userData.bleedKey as { value: THREE.Vector3 } | undefined)?.value.copy(keyC).sub(key.target.position).normalize();
    key.angle = mixn(L.key.angle, L.keyDay.angle); key.penumbra = mixn(L.key.penumbra, L.keyDay.penumbra);
    key.shadow.focus = mixn(1, L.keyDay.focus);
    key.shadow.camera.near = Math.max(4, kd - 13); key.shadow.camera.far = kd + 18;
    key.shadow.camera.updateProjectionMatrix();
    key.intensity = mixn(E0, E1) * kd * kd * (standOnly ? rig.key : allPass ? (rig.keyAll ?? rig.keyFloor) : rig.keyFloor);
    const room = materials.cyclo.userData.room as { value: number } | undefined;
    if (room) room.value = allPass ? (rig.roomAll ?? 1) : 1;
    washes.forEach((w, i) => { w.intensity = standOnly ? 0 : L.washes[i].cd * rig.washes; });
    win.intensity = L.window.cd * rig.window;
    win.color.set(rig.windowColor ?? L.window.color);
    dome.color.set(standOnly ? (rig.domeStandColor ?? rig.domeColor ?? L.dome.color) : (rig.domeColor ?? L.dome.color));
    materials.lacquer.envMapIntensity = rig.lacquer ?? 1;
    win.target.position.copy(new T.Vector3(...L.window.high).lerp(new T.Vector3(...L.window.low), rig.windowLow));
    winBase.set(...L.window.pos).lerp(new T.Vector3(...L.window.posLow), rig.windowLow);
    win.position.copy(winBase);
    dome.intensity = standOnly ? rig.domeStand : rig.dome;
    // the stand's ambient is shadowed (sky dome above, floor bounce below); the unshadowed hemisphere only lights the
    // sweep (its own inter-reflection)
    bounce.intensity = standOnly ? 0 : rig.bounceCyclo;
    floor.intensity = standOnly || allPass ? rig.bounce : 0;
    floor.color.set(rig.bounceColor ?? L.bounce.color);
    fill.intensity = standOnly || allPass ? L.fill.cd * (rig.fill ?? 0) : 0;
    rim.intensity = standOnly || allPass ? L.rim.cd * (rig.rim ?? 0) : 0;
    return rig;
  };
  const _v = new T.Vector3(), _u = new T.Vector3(), _w = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const jitter = (s: number, n: number) => {
    const c = keyC;
    const dir = _v.copy(key.target.position).sub(c).normalize();
    _u.crossVectors(dir, up).normalize(); _w.crossVectors(_u, dir).normalize();
    const a = n > 1 ? halton(s + 1, 2) - 0.5 : 0, b = n > 1 ? halton(s + 1, 3) - 0.5 : 0;
    key.position.copy(c).addScaledVector(_u, a * keySize).addScaledVector(_w, b * keySize);
    const t = n > 1 ? (s + 0.5) / n : 0.5, minY = L.dome.minY;
    const y = Math.sqrt(minY * minY + (1 - minY * minY) * (1 - t));
    const rr = Math.sqrt(Math.max(0, 1 - y * y)), ph = s * 2.39996323 + 0.7;
    dome.target.position.set(0, 1, -0.5);
    dome.position.set(rr * Math.cos(ph), y, rr * Math.sin(ph)).multiplyScalar(25).add(dome.target.position);
    // the window is a wide source: a small offset softens the arch edge and its shadows
    const wa = n > 1 ? halton(s + 1, 5) - 0.5 : 0, wb = n > 1 ? halton(s + 1, 7) - 0.5 : 0;
    win.position.set(winBase.x + wa * 0.8, winBase.y + wb * 0.8, winBase.z);
    // the floor bounce: uniform over the lower hemisphere (a lit floor all round), down to minY below the horizon
    const tf = n > 1 ? halton(s + 1, 11) : 0.5, pf = n > 1 ? 2 * Math.PI * halton(s + 1, 13) : 0.4;
    const yf = -(L.bounce.minY + (1 - L.bounce.minY) * tf), rf = Math.sqrt(Math.max(0, 1 - yf * yf));
    floor.target.position.set(0, 1.2, -0.5);
    floor.position.set(rf * Math.cos(pf), yf, rf * Math.sin(pf)).multiplyScalar(25).add(floor.target.position);
    // the warm card is a 4 m board: its light comes from all of it
    const fa = n > 1 ? halton(s + 1, 17) - 0.5 : 0, fb = n > 1 ? halton(s + 1, 19) - 0.5 : 0;
    const fc = new T.Vector3(...L.fill.pos), fd = _v.copy(fill.target.position).sub(fc).normalize();
    _u.crossVectors(fd, up).normalize(); _w.crossVectors(_u, fd).normalize();
    fill.position.copy(fc).addScaledVector(_u, fa * L.fill.size).addScaledVector(_w, fb * L.fill.size);
    key.target.updateMatrixWorld(); dome.target.updateMatrixWorld(); win.target.updateMatrixWorld(); floor.target.updateMatrixWorld(); fill.target.updateMatrixWorld();
  };
  // standPass(false) is the sweep alone (the plate renderer's bg passes); until it is called (the laboratoire) the room
  // and the stand share one pass
  const standPass = (on: boolean | "all") => { standOnly = on === true; allPass = on === "all"; apply(current); };
  const dispose = () => {
    envTex?.dispose(); lacquerEnv?.dispose(); win.map?.dispose(); cyclo.geometry.dispose();
    for (const l of [key, win, dome, fill, floor]) l.shadow.dispose();
  };
  apply("jour");
  jitter(0, 1);
  return { scene, cyclo, key, washes, window: win, dome, bounce, fill, rim, floor, apply, jitter, standPass, dispose };
}

// ───────────────────────────────────────── the grade ─────────────────────────────────────────

/** The photographic grade shared by the plate renderer (art/lookdev/render.js) and the laboratoire (stage.ts).
 *  An AgX-style roll-off on an exact body: below the knee the image is Khronos PBR Neutral (its toe, then linear), so
 *  the Maison red and the darks of the grade targets keep their values; above it, a long hyperbolic shoulder that
 *  never reaches pure white (`white`) with AgX's path to white (bright colours desaturate as they climb), hue kept.
 *  Pure AgX was measured: it lifts the lit lacquer from L* 35 to L* 60 (a candy red), so only its shoulder is used.
 *  `maisonTone(linear, exposure)` returns display-linear sRGB. */
export const TONE = { knee: 0.6, white: 0.97, desat: 0.2 };
export const TONE_GLSL = /* glsl */`
vec3 maisonTone(vec3 c, float exposure){
  vec3 x = max(c, 0.) * exposure;
  float lo = min(x.r, min(x.g, x.b));
  x -= lo < .08 ? lo - 6.25 * lo * lo : .04;
  float peak = max(x.r, max(x.g, x.b));
  const float K = ${TONE.knee.toFixed(4)}, W = ${TONE.white.toFixed(4)}, D = ${TONE.desat.toFixed(4)};
  if (peak <= K) return x;
  float t = (peak - K) / (W - K);
  float np = K + (W - K) * t / (1. + t);
  return mix(x * (np / peak), vec3(np), 1. - 1. / (1. + D * t));
}
`;

// ───────────────────────────────────────── cameras ─────────────────────────────────────────

/** A level camera with lens shift (verticals stay vertical, lookdev §8). fov is vertical, in degrees;
 *  sx/sy place the target on screen in NDC; aperture is the lens radius in metres (accumulated DOF);
 *  focus defaults to the target distance. */
export type Shot = { eye: Vec3; target: Vec3; fov: number; sx: number; sy: number; aperture?: number; focus?: number };

export const CAMERAS = {
  /** Hero, landscape (frame Maison, centred). Overscan plates use `overscan(…, 1.1)`. The lens (stand-photo pass): a
   *  0.05 m pupil focused on the counter (26.3 m): the stand stays sharp front to back, as a real stand would at this
   *  distance, while the sweep behind it softens a little (≈ 2 px on the wall, 7 px on the back of the cyclo). */
  heroL: { eye: [12.6, 4.9, 22.8], target: [-0.1, 1.3, -0.45], fov: 15.434, sx: 0, sy: -0.0873, aperture: 0.07, focus: 26.3 } as Shot,
  /** Hero, portrait: same target, the stand in the middle band, room for the masthead above. */
  heroP: { eye: [12.2, 10, 25.5], target: [-0.1, 1.3, -0.45], fov: 35.242, sx: -0.0192, sy: 0.0902, aperture: 0.06, focus: 29.6 } as Shot,
  /** Laboratoire presets (« Ensemble · Matières · Accueil »), orbit target and distances. */
  labo: {
    ensemble: { target: [0, 1.35, -0.45] as Vec3, azimuth: 0.5, polar: 1.36, distance: 23, fov: 18 },
    matieres: { target: [1.45, 2.0, -0.6] as Vec3, azimuth: 0.95, polar: 1.42, distance: 9.5, fov: 18 },
    accueil: { target: [-0.72, 1.0, 0.3] as Vec3, azimuth: 0.15, polar: 1.4, distance: 9.6, fov: 18 },
  },
} as const;

/** A wider frame whose centre w × h is exactly `shot`: same eye and target, larger field. */
export function overscan(shot: Shot, k: number): Shot {
  if (k === 1) return shot;
  return { ...shot, fov: (2 * Math.atan(Math.tan((shot.fov * Math.PI) / 360) * k) * 180) / Math.PI, sx: shot.sx / k, sy: shot.sy / k };
}

const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _fwd = new THREE.Vector3(), _p = new THREE.Vector3();
/** Places a PerspectiveCamera for `shot` at w × h; for sample s of n adds sub-pixel jitter and a lens
 *  offset (depth of field). Returns the camera for chaining. */
export function placeCamera(camera: THREE.PerspectiveCamera, shot: Shot, w: number, h: number, s = 0, n = 1, jitter = 1) {
  camera.fov = shot.fov; camera.aspect = w / h; camera.near = 0.1; camera.far = 200;
  const eye = _p.set(...shot.eye);
  camera.position.copy(eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(shot.target[0], shot.eye[1], shot.target[2]);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  const proj = new THREE.Vector3(...shot.target).project(camera);
  const P = camera.projectionMatrix.elements;
  const focus = shot.focus || new THREE.Vector3(...shot.eye).distanceTo(new THREE.Vector3(...shot.target));
  const r = Math.sqrt(halton(s + 1, 5)) * (shot.aperture || 0), th = 2 * Math.PI * halton(s + 1, 7);
  const ax = n > 1 ? r * Math.cos(th) : 0, ay = n > 1 ? r * Math.sin(th) : 0;
  camera.matrixWorld.extractBasis(_right, _up, _fwd);
  camera.position.addScaledVector(_right, ax).addScaledVector(_up, ay);
  camera.updateMatrixWorld(true);
  const jx = n > 1 ? ((halton(s + 1, 2) - 0.5) * 2 * jitter) / w : 0, jy = n > 1 ? ((halton(s + 1, 3) - 0.5) * 2 * jitter) / h : 0;
  const shiftX = shot.sx - proj.x + jx, shiftY = shot.sy - proj.y + jy;
  P[8] = -shiftX - (P[0] * ax) / focus;
  P[9] = -shiftY - (P[5] * ay) / focus;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return camera;
}

/** Projects a world point to pixel coordinates of a w × h frame rendered with `shot`. */
export function toPixels(camera: THREE.PerspectiveCamera, shot: Shot, w: number, h: number, p: THREE.Vector3) {
  placeCamera(camera, shot, w, h);
  const v = p.clone().project(camera);
  return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h] as [number, number];
}
