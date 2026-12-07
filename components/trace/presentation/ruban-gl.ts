import type * as THREE from "three";
import { headAt, type Route } from "./route";

/*
 * The live ribbon of « La Maison » (Presentation.tsx): the portique's own band (components/trace/hero/stand-v4.ts, read
 * only: its lacquer and its champagne edge from makeMaterials(), its day studio from studioEnvironment(), its grade
 * from TONE_GLSL), following the route of presentation/route.ts on the paper.
 *
 * One canvas the size of the screen, inside the sheet, moved to the screen's place in the sheet at every frame; a
 * perspective camera whose z = 0 plane is the sheet at 1 CSS px per unit, so the HTML and the 3D agree to the pixel.
 * The band is one mesh whose vertices read their centre and frame from a float texture (one texel row per frame
 * vector), rewritten each frame on the CPU: the head unrolls toward the reading line (a spring: it hurries after a
 * fast scroll and settles), the rest of the band waits rolled up at the head; a fast scroll sends a wave along the
 * free lengths (reversed when the scroll is); the pointer lifts the band under it and turns the studio's reflections
 * in the coat; the atelier being read lifts its shape. Depth-only cards and the sheet itself hide what passes under
 * them; a soft shadow on the paper says how high the band flies; the slits are cut where it goes through the paper.
 * Renders on demand only (the caller asks a frame on scroll and while frame() says it is still moving).
 */

export type RubanView = {
  /** sheet y at the top of the screen, and the screen's size (px) */
  top: number; width: number; height: number;
  /** the reading line (sheet y) */
  read: number;
  /** the pointer in sheet px, or null (touch, outside) */
  pointer: { x: number; y: number } | null;
  /** the atelier scene being read, pointed or focused (−1: none) */
  scene: number;
  /** a fine pointer drives the reflections; otherwise the scroll does */
  fine: boolean;
  now: number;
  /** px drawn beyond the screen's top and bottom: the sheet moved by the browser runs a frame ahead of this drawing,
   *  and the canvas (glued to the sheet) must still cover the screen meanwhile */
  margin?: number;
};

export type RubanGL = {
  setRoute(route: Route): Promise<void>;
  frame(view: RubanView): boolean;
  /** the head has signed the whole M */
  signed(): boolean;
  dispose(): void;
};

const TW = 1024;
type Three = typeof import("three");

const BAND_PARS = /* glsl */`
uniform highp sampler2D uFrames;
uniform float uHalfThick;
attribute float aI;
vec4 rbC, rbB, rbN;
`;
const BAND_NORMAL = /* glsl */`
int rbI = int(aI + .5);
ivec2 rbQ = ivec2(rbI % ${TW}, (rbI / ${TW}) * 3);
rbC = texelFetch(uFrames, rbQ, 0);
rbB = texelFetch(uFrames, rbQ + ivec2(0, 1), 0);
rbN = texelFetch(uFrames, rbQ + ivec2(0, 2), 0);
vec3 objectNormal = normalize(rbB.xyz * normal.x + rbN.xyz * normal.y + vec3(0., 0., 1e-6));
`;
const BAND_VERTEX = /* glsl */`
vec3 transformed = rbC.xyz + rbB.xyz * ((position.x * rbC.w + position.y) * rbN.w) + rbN.xyz * (position.z * uHalfThick * rbN.w);
`;

export async function mountRubanGL(host: HTMLElement, route: Route, opts: { phone: boolean; onLost: (why: string) => void }): Promise<RubanGL> {
  const [T, S] = await Promise.all([import("three"), import("../hero/stand-v4")]) as [Three, typeof import("../hero/stand-v4")];
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  // The context first, as the world does (monde/monde.ts): a browser without WebGL2 falls back to the drawn ribbon
  // quietly, where three would write three console errors before throwing (6 Dec. 2026, no-GPU check).
  const attrs: WebGLContextAttributes = { alpha: true, antialias: true, premultipliedAlpha: true, stencil: false, powerPreference: "high-performance" };
  const context = canvas.getContext("webgl2", attrs);
  if (!context) { canvas.remove(); throw new Error("WebGL2 refused"); }
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, context, ...attrs });
  } catch (e) {
    canvas.remove();
    throw e;
  }
  const lost = (e: Event) => { e.preventDefault(); opts.onLost("context-lost"); };
  canvas.addEventListener("webglcontextlost", lost);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  const dprCap = opts.phone ? 1.5 : 1.75;

  // ── the studio and the materials (the portique's own) ──
  const scene = new T.Scene();
  // its programs linked off the main thread first (stand-v4 studioEnvironmentAsync: ≈ 180 ms frozen on a cold visit)
  const env = await S.studioEnvironmentAsync(T, renderer, S.LACQUER_ENV);
  scene.environment = env;
  scene.environmentIntensity = 1.15;
  const envDiffuse = { value: 1.6 };
  const { materials, uniforms: U } = S.makeMaterials(T, envDiffuse, { bleed: false });
  U.uCoatF90.value = 1;
  const key = new T.DirectionalLight(0xfff4e8, 2.1);
  key.position.set(-0.42, 0.72, 1);
  scene.add(key, key.target);

  const frames = { value: null as THREE.DataTexture | null };
  const exposure = { value: 1.06 };
  const halfThick = { value: 1 };
  const patch = (mat: THREE.MeshPhysicalMaterial, name: string) => {
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, r) => {
      base.call(mat, shader, r);
      shader.uniforms.uFrames = frames;
      shader.uniforms.uExposure = exposure;
      shader.uniforms.uHalfThick = halfThick;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\n" + BAND_PARS)
        .replace("#include <beginnormal_vertex>", BAND_NORMAL)
        .replace("#include <begin_vertex>", BAND_VERTEX);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uExposure;\n" + S.TONE_GLSL)
        .replace("#include <tonemapping_fragment>", "gl_FragColor.rgb = maisonTone(gl_FragColor.rgb, uExposure);");
    };
    mat.customProgramCacheKey = () => "ruban-" + name;
    mat.side = T.FrontSide;
    return mat;
  };
  const lacquer = patch(materials.lacquer, "laque");
  const fillet = patch(materials.fillet, "filet");
  // the other pieces of the stand are not drawn here
  for (const [name, m] of Object.entries(materials)) if (name !== "lacquer" && name !== "fillet") m.dispose();

  // the shadow on the paper (and the band's faint relief where it runs under the sheet)
  const shadowMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, premultipliedAlpha: true,
    uniforms: { uFrames: frames, uLight: { value: new T.Vector2(0.2, -0.34) }, uN: { value: 2 } },
    vertexShader: /* glsl */`
      uniform highp sampler2D uFrames; uniform vec2 uLight; uniform int uN;
      attribute float aI;
      varying float vU; varying float vA; varying float vK;
      void main(){
        int i = int(aI + .5);
        ivec2 q = ivec2(i % ${TW}, (i / ${TW}) * 3);
        vec4 C = texelFetch(uFrames, q, 0), B = texelFetch(uFrames, q + ivec2(0, 1), 0), N = texelFetch(uFrames, q + ivec2(0, 2), 0);
        int i0 = max(i - 2, 0), i1 = min(i + 2, uN - 1);
        vec4 C0 = texelFetch(uFrames, ivec2(i0 % ${TW}, (i0 / ${TW}) * 3), 0), C1 = texelFetch(uFrames, ivec2(i1 % ${TW}, (i1 / ${TW}) * 3), 0);
        float z = C.z;
        vec2 bp = B.xy; float bl = length(bp);
        vec2 tp = C1.xy - C0.xy; float tl = length(tp);
        vec2 dir = tl > 1e-3 ? vec2(-tp.y, tp.x) / tl : vec2(0., 1.);
        float half_ = C.w * max(bl, .12);
        float lift = max(z, 0.);
        float blur = 1.6 + .5 * lift;
        vec2 c = C.xy + uLight * lift + vec2(.6, -.9);
        vU = position.x;
        vK = half_ / (half_ + blur);
        vA = N.w * (z >= 0. ? .24 * exp(-lift / 40.) + .045 : .045 * B.w * B.w);
        // where the band turns back on itself (the M's pen turns) its shadow would fan out: let the band cover it
        vec2 ta = C.xy - C0.xy, tb = C1.xy - C.xy;
        float la = length(ta), lb = length(tb);
        vA *= smoothstep(-.3, .5, la > 1e-3 && lb > 1e-3 ? dot(ta / la, tb / lb) : 1.);
        gl_Position = projectionMatrix * viewMatrix * vec4(c + dir * position.x * (half_ + blur), .25, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying float vU; varying float vA; varying float vK;
      void main(){
        float a = vA * (1. - smoothstep(vK, 1., abs(vU)));
        gl_FragColor = vec4(vec3(.11, .065, .045) * a, a);
      }`,
  });
  // the slits: a cut line and its lit lip, opened when the head goes through (and closed again when it is scrolled back)
  const cut = { value: 0 };
  const slitMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: { uHead: cut },
    vertexShader: /* glsl */`
      attribute vec4 aC; attribute float aS; uniform float uHead; varying vec4 vC;
      void main(){ vC = vec4(aC.rgb, aC.a * clamp((uHead - aS + 4.) / 14., 0., 1.)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * vC.a, vC.a); }`,
  });
  const hideMat = new T.MeshBasicMaterial({ colorWrite: false });

  const band = new T.Mesh(new T.BufferGeometry(), [lacquer, fillet]);
  const shadow = new T.Mesh(new T.BufferGeometry(), shadowMat);
  const slits = new T.Mesh(new T.BufferGeometry(), slitMat);
  const hide = new T.Group();
  for (const o of [band, shadow, slits]) o.frustumCulled = false;
  hide.renderOrder = -2; band.renderOrder = 1; shadow.renderOrder = 2; slits.renderOrder = 3;
  scene.add(hide, band, shadow, slits);
  const camera = new T.PerspectiveCamera(20, 1, 1, 10);

  // ── state ──
  let R = route;
  let data = new Float32Array(4);
  let tex: THREE.DataTexture | null = null;
  let H = 0, Hv = 0, first = true;
  let lastNow = 0, lastTop = 0, amp = 0, dir = 1, phase = 0;
  let px = 0, py = 0, pres = 0, yaw = 0, pitch = .7, settle = 0;
  let lifts: number[] = [0, 0, 0, 0];
  // first sample of the band's far end (degenerate, folded into the roll) as written last frame: what lies beyond it
  // has not moved and is not written again
  let folded = 0;
  let size = { w: 0, h: 0, dpr: 0 };
  let disposed = false;
  // per-sample scratch (world: x, −y, z)
  let wx = new Float32Array(1), wy = new Float32Array(1), wz = new Float32Array(1), wt = new Float32Array(1);

  function build(r: Route) {
    R = r;
    const N = r.n;
    const rows = Math.ceil(N / TW) * 3;
    data = new Float32Array(TW * rows * 4);
    tex?.dispose();
    tex = new T.DataTexture(data, TW, rows, T.RGBAFormat, T.FloatType);
    tex.minFilter = tex.magFilter = T.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    frames.value = tex;
    wx = new Float32Array(N); wy = new Float32Array(N); wz = new Float32Array(N); wt = new Float32Array(N);
    // the procedural detail of the materials is in metres: the band is the portique's width
    U.uStandInv.value.makeScale(0.9 / r.rib, 0.9 / r.rib, 0.9 / r.rib);
    halfThick.value = r.thick / 2;
    shadowMat.uniforms.uN.value = N;

    // the band's cross-section: two lacquer faces tucked under the champagne edges (position = side scale, offset
    // across, offset through in half-thicknesses; normal = (across, through))
    const fil = r.fil, ht = r.thick / 2, C = 4, K = 6;
    type V = [number, number, number, number, number];
    const strips: { v: V[]; nrm: [number, number, number]; group: number }[] = [];
    const camber = .34;
    const face = (side: number): V[] => Array.from({ length: C + 1 }, (_, j) => {
      const u = -1 + (2 * j) / C;
      return [u, -u * fil, side, Math.sin(camber * u) * side, Math.cos(camber * u) * side];
    });
    strips.push({ v: face(1), nrm: [0, 0, 1], group: 0 }, { v: face(-1), nrm: [0, 0, -1], group: 0 });
    const edge = (side: number): V[] => Array.from({ length: K + 1 }, (_, k) => {
      const a = -Math.PI / 2 + (Math.PI * k) / K;
      return [side, side * (-fil + fil * Math.cos(a)), Math.sin(a), side * Math.cos(a) * ht, Math.sin(a) * fil];
    });
    strips.push({ v: edge(1), nrm: [0, 1, 0], group: 1 }, { v: edge(-1), nrm: [0, -1, 0], group: 1 });
    const per = strips.reduce((a, s) => a + s.v.length, 0);
    const pos = new Float32Array(N * per * 3), nrm = new Float32Array(N * per * 3), ai = new Float32Array(N * per);
    let o = 0;
    for (let i = 0; i < N; i++) for (const st of strips) for (const v of st.v) {
      pos[o * 3] = v[0]; pos[o * 3 + 1] = v[1]; pos[o * 3 + 2] = v[2];
      nrm[o * 3] = v[3]; nrm[o * 3 + 1] = v[4]; ai[o] = i; o++;
    }
    const idx: number[][] = [[], []];
    let base = 0;
    for (const st of strips) {
      const m = st.v.length;
      // winding: test one quad in the canonical frame (t = x, b = y, n = z)
      const at = (i: number, k: number) => [i * 4, st.v[k][0] * 10 + st.v[k][1], st.v[k][2] * 1];
      const a = at(0, 0), b = at(1, 0), c = at(0, 1);
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const mid = st.v[Math.floor(m / 2)];
      const want = [0, mid[3], mid[4]];
      const flip = cr[0] * want[0] + cr[1] * want[1] + cr[2] * want[2] < 0;
      for (let i = 0; i < N - 1; i++) for (let k = 0; k < m - 1; k++) {
        const p = i * per + base + k, q = (i + 1) * per + base + k;
        if (!flip) idx[st.group].push(p, q, p + 1, p + 1, q, q + 1);
        else idx[st.group].push(p, p + 1, q, p + 1, q + 1, q);
      }
      base += m;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(nrm, 3));
    g.setAttribute("aI", new T.BufferAttribute(ai, 1));
    const all = new Uint32Array(idx[0].length + idx[1].length);
    all.set(idx[0]); all.set(idx[1], idx[0].length);
    g.setIndex(new T.BufferAttribute(all, 1));
    g.addGroup(0, idx[0].length, 0);
    g.addGroup(idx[0].length, idx[1].length, 1);
    band.geometry.dispose();
    band.geometry = g;

    // the shadow strip
    const sp = new Float32Array(N * 2 * 3), si = new Float32Array(N * 2), sx: number[] = [];
    for (let i = 0; i < N; i++) { sp[i * 6] = -1; sp[i * 6 + 3] = 1; si[i * 2] = si[i * 2 + 1] = i; }
    for (let i = 0; i < N - 1; i++) { const a = i * 2, b = a + 2; sx.push(a, b, a + 1, a + 1, b, b + 1); }
    const sg = new T.BufferGeometry();
    sg.setAttribute("position", new T.BufferAttribute(sp, 3));
    sg.setAttribute("aI", new T.BufferAttribute(si, 1));
    sg.setIndex(new T.BufferAttribute(new Uint32Array(sx), 1));
    shadow.geometry.dispose();
    shadow.geometry = sg;

    // the slits
    const lp: number[] = [], lc: number[] = [], ls: number[] = [], li: number[] = [];
    const quad = (x: number, y: number, dx: number, dy: number, half: number, off: number, w: number, c: [number, number, number, number], at: number) => {
      // across the band (perpendicular to its path), offset `off` along it
      const ax = -dy, ay = dx;
      const cx = x + dx * off, cy = y + dy * off;
      const b = lp.length / 3;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        lp.push(cx + ax * half * s + dx * w * .5 * t, -(cy + ay * half * s + dy * w * .5 * t), .35);
        lc.push(...c); ls.push(at);
      }
      li.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    for (const s of r.slits) {
      quad(s.x, s.y, s.dx, s.dy, s.half, 0, 1.3, [.12, .09, .07, .55], s.s);
      quad(s.x, s.y, s.dx, s.dy, s.half - .5, 1.35, 1, [1, 1, 1, .7], s.s);
      quad(s.x, s.y, s.dx, s.dy, s.half, -2.2, 3.2, [.12, .09, .07, .08], s.s);
    }
    const lg = new T.BufferGeometry();
    lg.setAttribute("position", new T.Float32BufferAttribute(lp, 3));
    lg.setAttribute("aC", new T.Float32BufferAttribute(lc, 4));
    lg.setAttribute("aS", new T.Float32BufferAttribute(ls, 1));
    lg.setIndex(li);
    slits.geometry.dispose();
    slits.geometry = lg;

    // what hides the band: the sheet (under it, the band is under the paper) and the paper cards
    for (const c of [...hide.children]) { hide.remove(c); (c as THREE.Mesh).geometry.dispose(); }
    const sheet = new T.Mesh(new T.PlaneGeometry(r.sheet.w + 4000, r.sheet.h + 4000), hideMat);
    sheet.position.set(r.sheet.w / 2, -r.sheet.h / 2, 0);
    sheet.renderOrder = -2;
    hide.add(sheet);
    for (const c of r.cards) {
      const s = new T.Shape(), x = 0, y = 0, w = c.w, h = c.h, rr = Math.min(c.r, w / 2, h / 2);
      s.moveTo(x + rr, y); s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr); s.lineTo(x + w, y + h - rr);
      s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h); s.lineTo(x + rr, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rr);
      s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
      const m = new T.Mesh(new T.ShapeGeometry(s, 3), hideMat);
      // shape space is y up: flip it into the sheet (y down → world −y)
      m.position.set(c.x, -(c.y + c.h), c.z);
      m.renderOrder = -2;
      hide.add(m);
    }
    lifts = new Array(4).fill(0);
    folded = N;
    first = true;
  }

  build(route);

  // ── one frame ──
  const smooth = (v: number, target: number, rate: number, dt: number) => v + (target - v) * (1 - Math.exp(-rate * dt));
  function pose(view: RubanView) {
    const N = R.n, step = R.step, W = R.rib;
    const dt = first ? 0 : Math.min(1 / 20, Math.max(0, (view.now - lastNow) / 1000));
    lastNow = view.now;

    // the head chases the reading line
    const target = headAt(R, view.read);
    if (first || Math.abs(target - H) > 4000) { H = target; Hv = 0; }
    else {
      const w = 7.5;
      Hv += (w * w * (target - H) - 2 * w * Hv) * dt;
      H += Hv * dt;
    }
    // the scroll's speed: a wave runs along the free lengths, in the scroll's direction
    const v = first || dt === 0 ? 0 : (view.top - lastTop) / dt;
    lastTop = view.top;
    const want = Math.min(1, Math.abs(v) / 1500);
    if (Math.abs(v) > 30) dir = Math.sign(v);
    amp = smooth(amp, want, want > amp ? 9 : 1.8, dt);
    phase += dt * Math.PI * 2 * (.55 + .9 * amp) * dir;
    // the pointer
    if (view.pointer) {
      if (pres < .01) { px = view.pointer.x; py = view.pointer.y; }
      px = smooth(px, view.pointer.x, 10, dt); py = smooth(py, view.pointer.y, 10, dt);
    }
    pres = smooth(pres, view.pointer ? 1 : 0, view.pointer ? 5 : 2.5, dt);
    // the studio turns with the pointer (or, by touch, with the page)
    const yawT = view.fine && view.pointer ? (view.pointer.x / view.width - .5) * .9 : Math.sin(view.top / 640) * .35;
    const pitchT = .7 + (view.fine && view.pointer ? ((view.pointer.y - view.top) / view.height - .5) * .5 : Math.cos(view.top / 900) * .12);
    yaw = smooth(yaw, yawT, 3.5, dt); pitch = smooth(pitch, pitchT, 3.5, dt);
    settle = Math.max(Math.abs(yaw - yawT), Math.abs(pitch - pitchT)) * 400
      + (view.pointer ? Math.hypot(px - view.pointer.x, py - view.pointer.y) : 0);
    scene.environmentRotation.set(pitch, yaw, 0);
    for (let k = 0; k < lifts.length; k++) lifts[k] = smooth(lifts[k], k === view.scene ? 1 : 0, 4, dt);

    // positions (world), up to the head
    const kx = (Math.PI * 2) / (opts.phone ? 280 : 420);
    const flutter = Math.min(1, Math.abs(Hv) / 2600);
    const sig = (W * 2.2) ** 2 * 2;
    const hi = Math.min(N - 1, Math.floor(H / step) + 1);
    for (let i = 0; i <= hi; i++) {
      const s = R.s[i], o = R.open[i];
      let z = R.z[i], tw = R.tw[i];
      if (o > 0) {
        const wv = Math.sin(kx * s - phase);
        z += o * amp * W * .42 * wv;
        tw += o * amp * .5 * Math.sin(kx * s - phase + .9);
        const back = H - s;
        if (back < 320) tw += o * flutter * .7 * Math.sin(back * .035 - view.now * .008) * Math.exp(-back / 160);
        if (pres > .01) {
          const dx = R.x[i] - px, dy = R.y[i] - py, gk = Math.exp(-(dx * dx + dy * dy) / sig) * pres * o;
          z += gk * W * .55; tw += gk * .35 * Math.sign(dx || 1);
        }
        const sc = R.scene[i];
        if (sc >= 0) z += lifts[sc] * o * W * .3;
      }
      wx[i] = R.x[i]; wy[i] = -R.y[i]; wz[i] = z; wt[i] = tw;
    }
    return { hi };
  }

  function write(hi: number) {
    const N = R.n, W = R.rib;
    const d = data;
    const put = (i: number, cx: number, cy: number, cz: number, hw: number, bx: number, by: number, bz: number, nx: number, ny: number, nz: number, p: number) => {
      const col = i % TW, row = Math.floor(i / TW) * 3;
      let a = (row * TW + col) * 4;
      d[a] = cx; d[a + 1] = cy; d[a + 2] = cz; d[a + 3] = hw;
      a += TW * 4;
      d[a] = bx; d[a + 1] = by; d[a + 2] = bz; d[a + 3] = R.veil[i];
      a += TW * 4;
      d[a] = nx; d[a + 1] = ny; d[a + 2] = nz; d[a + 3] = p;
    };
    // frames along the laid band: t from the neighbours, b across (in the paper's plane, then twisted), n = t × b
    let pbx = 0, pby = 1;
    // (one head, rewritten in place by each laid sample: a new object per sample and per frame fed the collector, and
    // Math.hypot is several times slower than the square root it stands for; ribbon frame on a phone, 6 Dec)
    const head = { x: wx[0], y: wy[0], z: wz[0], tx: 1, ty: 0, tz: 0, bx: 0, by: 1, bz: 0, nx: 0, ny: 0, nz: 1, hw: R.hw[0], o: R.open[0] };
    const last = Math.min(hi, N - 1);
    const Hs = Math.min(H, R.length);
    cut.value = Hs;
    for (let i = 0; i <= last; i++) {
      const a = Math.max(0, i - 1), b = Math.min(last, i + 1);
      let tx = wx[b] - wx[a], ty = wy[b] - wy[a], tz = wz[b] - wz[a];
      const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let bx = -ty, by = tx;
      const bl = Math.sqrt(bx * bx + by * by);
      if (bl < 1e-4) { bx = pbx; by = pby; } else { bx /= bl; by /= bl; }
      pbx = bx; pby = by;
      // n0 = t × b0 (b0 has no z)
      const n0x = -tz * by, n0y = tz * bx, n0z = tx * by - ty * bx;
      const c = Math.cos(wt[i]), s = Math.sin(wt[i]);
      const Bx = c * bx + s * n0x, By = c * by + s * n0y, Bz = s * n0z;
      const Nx = c * n0x - s * bx, Ny = c * n0y - s * by, Nz = c * n0z;
      const inside = R.s[i] <= Hs;
      put(i, wx[i], wy[i], wz[i], R.hw[i], Bx, By, Bz, Nx, Ny, Nz, inside ? 1 : 0);
      if (inside) {
        const j = Math.min(last, i + 1), f = j > i ? Math.min(1, (Hs - R.s[i]) / R.step) : 0;
        head.x = wx[i] + (wx[j] - wx[i]) * f; head.y = wy[i] + (wy[j] - wy[i]) * f; head.z = wz[i] + (wz[j] - wz[i]) * f;
        head.tx = tx; head.ty = ty; head.tz = tz; head.bx = Bx; head.by = By; head.bz = Bz;
        head.nx = Nx; head.ny = Ny; head.nz = Nz; head.hw = R.hw[i]; head.o = R.open[i];
      }
    }
    // the rest of the band, rolled up at the head (its axis across the band, rolling over toward the reader)
    const r0 = W * .44 * Math.min(1, Math.max(0, (head.o - .15) / .5)) * (H < R.length - 2 ? 1 : 0);
    const turns = 1.6, Lroll = r0 > .5 ? turns * Math.PI * 2 * r0 * .78 : 0;
    const cx = head.x + head.nx * r0, cy = head.y + head.ny * r0, cz = head.z + head.nz * r0;
    let far = N;
    for (let i = Math.min(N, Math.floor(Hs / R.step)); i < N; i++) {
      const s = R.s[i];
      if (s <= Hs) continue;
      const u = s - Hs;
      if (u > Lroll) { far = i; break; }
      const phi = u / (r0 * .78), r = r0 * (1 - .45 * phi / (Math.PI * 2 * turns));
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const x = cx + r * (-head.nx * cp + head.tx * sp), y = cy + r * (-head.ny * cp + head.ty * sp), z = cz + r * (-head.nz * cp + head.tz * sp);
      const nx = head.nx * cp - head.tx * sp, ny = head.ny * cp - head.ty * sp, nz = head.nz * cp - head.tz * sp;
      put(i, x, y, z, head.hw, head.bx, head.by, head.bz, nx, ny, nz, 1);
    }
    // the far end: no width, gathered at the roll's centre (only its first sample moves with the head; samples that
    // were laid or rolled last frame are folded back)
    for (let i = far, end = Math.max(far + 1, Math.min(N, folded)); i < end && i < N; i++) put(i, cx, cy, cz, 0, 0, 1, 0, 0, 0, 1, 0);
    folded = far;
    if (tex) tex.needsUpdate = true;
  }

  function place(view: RubanView) {
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    // (the margin widens the frame, never the drawing: same eye, same distance, so a point lands on the same pixel)
    const m = Math.max(0, Math.round(view.margin ?? 0)), h = view.height + 2 * m;
    if (view.width !== size.w || h !== size.h || dpr !== size.dpr) {
      size = { w: view.width, h, dpr };
      renderer.setPixelRatio(dpr);
      renderer.setSize(view.width, h, false);
      canvas.style.height = h + "px";
    }
    canvas.style.transform = `translate3d(0, ${(view.top - m).toFixed(2)}px, 0)`;
    const D = view.height * 2.6;
    camera.fov = (2 * Math.atan(h / 2 / D) * 180) / Math.PI;
    camera.aspect = view.width / h;
    camera.near = D - 900; camera.far = D + 900;
    camera.position.set(view.width / 2, -(view.top + view.height / 2), D);
    camera.updateProjectionMatrix();
  }

  return {
    async setRoute(r: Route) {
      build(r);
      await renderer.compileAsync(scene, camera).catch(() => {});
    },
    frame(view: RubanView) {
      if (disposed) return false;
      place(view);
      const { hi } = pose(view);
      write(hi);
      renderer.render(scene, camera);
      first = false;
      const target = headAt(R, view.read);
      return Math.abs(target - H) > .5 || Math.abs(Hv) > 2 || amp > .004 || (pres > .005 && pres < .995) || settle > .3
        || lifts.some((l, k) => Math.abs(l - (k === view.scene ? 1 : 0)) > .004);
    },
    signed() { return H >= R.length - 1; },
    dispose() {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", lost);
      band.geometry.dispose(); shadow.geometry.dispose(); slits.geometry.dispose();
      for (const c of hide.children) (c as THREE.Mesh).geometry.dispose();
      lacquer.dispose(); fillet.dispose(); shadowMat.dispose(); slitMat.dispose(); hideMat.dispose();
      tex?.dispose(); env.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
