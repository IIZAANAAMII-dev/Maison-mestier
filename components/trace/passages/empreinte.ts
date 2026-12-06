// « L'empreinte devient écran » (owner: the cinematographer pass · direction §9.23, catalogue n°6, T6 + T15).
// The flight of L'empreinte, the last study's print, from the night wall into the boutique's screen on the white
// table. In flight its surface tells the section's title: the photograph becomes a print (CMYK halftone screens,
// ink dots on vergé paper), the print becomes a screen (its pixels, tinted by their subpixels in a shaded matrix, their pitch
// shrinking as the screen comes near), and the screen resolves into the crisp picture it lands on. Each change is a
// front that crosses the card on a diagonal, cell by cell (the wave lives in the dots: no bar, no band).
//   Only while it moves (6 Dec, late, « nette à l'arrivée, nette au départ »): the print and the screen are the
// matter answering the gesture. When the scroll rests, the surface resolves to the photograph (≈ 0.3 s) wherever the
// card is, and the next movement brings the matter back (≈ 0.1 s). The screens are fine (a 2.5–3 px halftone, pixels
// of 3 → 2 px: never the big squares of a coarse mosaic), and they are over before the card docks (by 72 % of the
// flight, when it has made 95 % of its way): it lands crisp.
//
// One small WebGL canvas, fixed above the page (z-flight), drawn only while the card flies; the first and the last
// frame are the photograph itself (the window's picture before, the boutique's product image after). No WebGL: null,
// and the caller keeps the plain flight (lib/motion flight()).
//   Made ahead (6 Dec, late), nothing of it in the scroll path: the caller builds it in an idle moment while the room
// approaches (Gallery.tsx). The picture the window shows (its 1280 / 1920 variant) is fetched again from the HTTP cache
// and decoded off the main thread, straight to the two texture sizes (createImageBitmap from the blob: never from the
// <img>, nor a drawImage of it, which Chrome decodes on the main thread; and no 2D canvas to read back). Where the
// browser offers KHR_parallel_shader_compile the shaders compile off the main thread too. warm(), called in idle
// moments, uploads one texture per call and then draws one frame off screen: the first frame of the flight costs no
// more than the next. set() never uploads: until all of it is ready the photograph stays in its window, and the card
// takes off only at either end of its path (never a jump in the middle of a pass).

type Rect = { left: number; top: number; width: number; height: number };
export type PrintFlight = {
  set(p: number): void; kill(): void;
  /** In an idle moment, ahead of the flight: true once all is ready (the program linked, the picture on the GPU, one
   *  frame drawn off screen) or can never be (see ok()); false: call again later. */
  warm(): boolean;
  /** false when this flight can never fly (no program, the picture failed to decode, the context lost). */
  ok(): boolean;
  /** true while the card is drawn in flight (false: the photograph is in its window). */
  airborne(): boolean;
};

const VERT = `
attribute vec2 aPos;
uniform vec2 uView;      // viewport, css px
uniform vec4 uRect;      // x, y, w, h (css px, top-left origin)
varying vec2 vQ;         // css px from the card's top-left
void main() {
  vec2 q = aPos * (uRect.zw + 4.0) - 2.0;
  vQ = q;
  vec2 xy = uRect.xy + q;
  gl_Position = vec4(xy.x / uView.x * 2.0 - 1.0, 1.0 - xy.y / uView.y * 2.0, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform vec4 uRect;
uniform vec4 uImg;       // the picture's box (cover) in the card's px: x, y, w, h
uniform float uRad, uP, uDpr, uPrint, uPixel, uMotion;
uniform sampler2D uTex, uLo;
uniform vec3 uPaper;
varying vec2 vQ;

float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec2 im(vec2 q) { return (q - uImg.xy) / uImg.zw; }
float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
// a front that crosses the card on its diagonal: p reaches each cell later the further it is (d 0 → 1)
float front(float p, float a, float len, float d) { float t = clamp((p - a - d * len * 0.62) / (len * 0.38), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

// one halftone screen: the ink coverage at q of the channel picked by k (0 c, 1 m, 2 y, 3 k)
float screenInk(vec2 q, float ang, float pitch, int k) {
  float c = cos(ang), s = sin(ang);
  vec2 r = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  vec2 cell = (floor(r / pitch) + 0.5) * pitch;
  vec2 back = vec2(c * cell.x - s * cell.y, s * cell.x + c * cell.y);
  vec3 rgb = texture2D(uLo, im(back)).rgb;
  float K = 1.0 - max(max(rgb.r, rgb.g), rgb.b);
  float v;
  if (k == 3) v = K * 0.86;
  else {
    float ch = k == 0 ? rgb.r : k == 1 ? rgb.g : rgb.b;
    v = (1.0 - ch - K) / max(1e-3, 1.0 - K);
  }
  float rad = pitch * 0.71 * sqrt(clamp(v, 0.0, 1.0));
  float aa = 0.7 / uDpr;
  return 1.0 - smoothstep(rad - aa, rad + aa, length(r - cell));
}

void main() {
  vec2 q = vQ;
  vec2 half_ = uRect.zw * 0.5;
  float sd = sdRound(q - half_, half_, uRad);
  float alpha = clamp(0.5 - sd * uDpr, 0.0, 1.0);
  if (alpha <= 0.0) discard;
  vec2 uv = q / uRect.zw;
  vec3 crisp = texture2D(uTex, im(q)).rgb;

  // the print: four process screens at their angles, ink on vergé
  float pc = screenInk(q, 0.2618, uPrint, 0), pm = screenInk(q, 1.309, uPrint, 1);
  float py = screenInk(q, 0.0, uPrint, 2), pk = screenInk(q, 0.7854, uPrint, 3);
  vec3 print = uPaper;
  print *= mix(vec3(1.0), vec3(0.0, 0.64, 0.90), pc * 0.92);
  print *= mix(vec3(1.0), vec3(0.90, 0.16, 0.50), pm * 0.92);
  print *= mix(vec3(1.0), vec3(1.0, 0.90, 0.05), py * 0.92);
  print *= mix(vec3(1.0), vec3(0.10, 0.09, 0.11), pk);

  // the screen: pixels of three subpixel stripes in a black matrix
  vec2 g = q / uPixel;
  vec2 cell = floor(g), f = fract(g);
  vec3 px = texture2D(uLo, im((cell + 0.5) * uPixel)).rgb;
  float sub = fract(f.x * 3.0), which = floor(f.x * 3.0);
  float e = 0.9 / (uPixel * uDpr);                    // one device pixel, in cell units
  float m = smoothstep(0.05, 0.05 + 2.0 * e, sub) * smoothstep(0.95, 0.95 - 2.0 * e, sub) * smoothstep(0.05, 0.05 + e, f.y) * smoothstep(0.95, 0.95 - e, f.y);
  // (6 Dec, « peaufiner »: the subpixels only tint the picture's own pixel, the matrix only shades it: a screen seen
  // close, never a field of pure red, green and blue stripes. The matrix shows only where a pixel spans more than
  // 4 device px: finer, its stripes would alias into moiré, and the pixel alone reads.)
  vec3 tint = which < 0.5 ? vec3(1.0, 0.72, 0.68) : which < 1.5 ? vec3(0.74, 1.0, 0.76) : vec3(0.7, 0.76, 1.0);
  float res = clamp((uPixel * uDpr - 4.0) / 4.0, 0.0, 1.0);
  vec3 screen = px * mix(vec3(1.0), mix(vec3(0.7), tint * 1.12, m), res) + vec3(0.008);

  // the fronts: photograph → print → screen → photograph, each crossing the card on its diagonal (top left first);
  // all three while the card travels (it has made 95 % of its way at 72 % of the flight: it docks crisp)
  float d = clamp(uv.x * 0.56 + uv.y * 0.44 + (hash(floor(q / 3.0)) - 0.5) * 0.06, 0.0, 1.0);
  float a = front(uP, 0.06, 0.20, d), b = front(uP, 0.28, 0.20, d), c = front(uP, 0.50, 0.22, d);
  vec3 col = mix(crisp, print, a);
  col = mix(col, screen, b);
  col = mix(col, crisp, c);
  // the wave lives in the dots: a little light where a front passes (never a band)
  float w = 4.0 * (a * (1.0 - a) + b * (1.0 - b) + c * (1.0 - c));
  col *= 1.0 + 0.1 * min(1.0, w);
  // only while the card moves: at rest, the photograph
  col = mix(crisp, col, uMotion);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

// (no COMPILE_STATUS query here: it would wait for the compiler; the program's link status tells, once it is ready)
function shader(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

/**
 * The flight with its surface (see the head of this file). `from` is the card's frame (its picture inside), `to` the
 * target's rect (asked every frame), `ease` the flight's ease (the same as the plain flight), `radius` the corners
 * [at the start, at the landing]. onLand / onLeave as lib/motion flight(). Returns null without WebGL.
 */
export function printFlight(from: HTMLElement, to: () => DOMRect, o: {
  ease: (v: number) => number; radius: [number, number]; onLand?: () => void; onLeave?: () => void; phone?: boolean;
}): PrintFlight | null {
  const img = from.querySelector("img");
  if (!img || !img.naturalWidth) return null;
  const canvas = document.createElement("canvas");
  canvas.className = "mm-empreinte";
  canvas.setAttribute("aria-hidden", "true");
  let gl: WebGLRenderingContext | null = null;
  try { gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGLRenderingContext | null; } catch { gl = null; }
  if (!gl) return null;
  // the shaders compile off the main thread where the browser can (the link status is only asked once it is done)
  const parallel = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const vs = shader(gl, gl.VERTEX_SHADER, VERT), fs = shader(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  const U = (n: string) => gl!.getUniformLocation(prog, n);
  let u: Record<"view" | "rect" | "img" | "rad" | "p" | "dpr" | "print" | "pixel" | "motion" | "tex" | "lo" | "paper", WebGLUniformLocation | null>;
  // 0: compiling, 1: ready, -1: failed (the caller's photograph then simply stays in its window)
  let state: 0 | 1 | -1 = 0;
  const ready = () => {
    if (state) return state > 0;
    const g = gl!;
    if (parallel && !g.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { state = -1; return false; }
    state = 1;
    g.useProgram(prog);
    const buf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    const aPos = g.getAttribLocation(prog, "aPos");
    g.enableVertexAttribArray(aPos);
    g.vertexAttribPointer(aPos, 2, g.FLOAT, false, 0, 0);
    u = { view: U("uView"), rect: U("uRect"), img: U("uImg"), rad: U("uRad"), p: U("uP"), dpr: U("uDpr"), print: U("uPrint"), pixel: U("uPixel"), motion: U("uMotion"), tex: U("uTex"), lo: U("uLo"), paper: U("uPaper") };
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, lo);
    g.uniform1i(u.tex, 0); g.uniform1i(u.lo, 1);
    g.uniform3f(u.paper, 0.949, 0.933, 0.902);           // vergé #F2EEE6
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    return true;
  };

  // The picture: a power-of-two copy with mipmaps (crisp when small, no shimmer), and a small one whose bilinear
  // texels are about the average colour of a cell (the dots and the pixels read it: 384 px across, for cells of
  // 2–3 px on a card of 430–900 px). Both decoded off the main thread at their own size, then uploaded by warm().
  const url = img.currentSrc || img.src;
  const aspect = img.naturalWidth / img.naturalHeight;
  if (!url || typeof createImageBitmap !== "function") return null;
  const tex = gl.createTexture(), lo = gl.createTexture();
  if (!tex || !lo) return null;
  // 0: decoding, 1: decoded, 2: on the GPU, -1: failed (the photograph then stays in its window)
  let pics: 0 | 1 | 2 | -1 = 0, killed = false;
  let bitmaps: (ImageBitmap | null)[] = [null, null];
  const sizes: [number, number][] = [[1024, 1024], [384, Math.max(8, Math.round(384 / aspect))]];
  fetch(url, { cache: "force-cache" })
    .then(r => r.ok ? r.blob() : Promise.reject(new Error(String(r.status))))
    .then(b => Promise.all(sizes.map(([w, h]) => createImageBitmap(b, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" }))))
    .then(bs => { if (killed) { bs.forEach(b => b.close()); return; } bitmaps = bs; pics = 1; })
    .catch(() => { if (!killed) pics = -1; });
  // one texture per call (each its own idle moment); true once both are on the GPU
  const upload = () => {
    const g = gl!;
    const k = bitmaps[0] ? 0 : 1, b = bitmaps[k];
    if (!b) { pics = 2; return true; }
    g.activeTexture(k ? g.TEXTURE1 : g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, k ? lo : tex);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, b);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    if (!k) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); }
    else g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    b.close(); bitmaps[k] = null;
    if (bitmaps[0] || bitmaps[1]) return false;
    pics = 2;
    return true;
  };
  // without the extension the link is waited for here, as before (in the caller's idle moment): no program, no flight
  if (!parallel && !ready()) return null;

  canvas.style.visibility = "hidden";
  document.body.append(canvas);
  let dpr = 1, vw = 1, vh = 1;
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  };
  size();
  window.addEventListener("resize", size, { passive: true });
  let lost = false;
  const onLost = (e: Event) => { e.preventDefault(); lost = true; flying = false; canvas.style.visibility = "hidden"; source.style.removeProperty("visibility"); };
  canvas.addEventListener("webglcontextlost", onLost);

  const source = from;
  let flying = false, landed = false;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  /* The matter answers the gesture: `motion` comes up in ≈ 0.1 s when the flight's progress moves (attack τ 50 ms),
     holds while it keeps moving (and 90 ms more, the gap between two frames of a slow wheel), then goes down in
     ≈ 0.3 s (τ 140 ms): at rest the card is the photograph. Time-based, the same on 60 and 120 Hz. */
  let motion = 0, movedAt = -1e9, envAt = 0, lastV = -1, setAt = -1e9, loop = 0;
  let held: { r: Rect; rad: number; p: number } | null = null;
  const envelope = (now: number) => {
    const dt = envAt ? Math.min(64, Math.max(0, now - envAt)) : 0;
    envAt = now;
    const goal = now - movedAt < 90 ? 1 : 0;
    motion += (goal - motion) * (1 - Math.exp(-dt / (goal > motion ? 50 : 140)));
    if (Math.abs(goal - motion) < .004) motion = goal;
  };
  // One loop, only while the matter fades after the scroll rests (the frames the page moves are drawn by set(), in
  // step with the scroll; this loop draws only the frames it does not).
  const tick = () => {
    loop = 0;
    if (!flying || !held || lost) return;
    const now = performance.now();
    envelope(now);
    if (now - setAt > 34) draw(held.r, held.rad, held.p);
    if (motion > 0) loop = requestAnimationFrame(tick);
  };
  const quiet = () => { cancelAnimationFrame(loop); loop = 0; motion = 0; envAt = 0; lastV = -1; held = null; };
  const draw = (r: Rect, rad: number, p: number) => {
    const g = gl!;
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    // the picture covers the card (object-fit: cover), centred
    let iw = r.width, ih = r.width / aspect;
    if (ih < r.height) { ih = r.height; iw = r.height * aspect; }
    g.uniform2f(u.view, vw, vh);
    g.uniform4f(u.rect, r.left, r.top, r.width, r.height);
    g.uniform4f(u.img, (r.width - iw) / 2, (r.height - ih) / 2, iw, ih);
    g.uniform1f(u.rad, rad); g.uniform1f(u.p, p); g.uniform1f(u.dpr, dpr); g.uniform1f(u.motion, motion);
    // the print's screen: a fine offset print seen close (2.5 px on a dense screen, 3 px on a 1x one, where a finer
    // rosette would only alias); the screen's pixels shrink from 3 to 2 px as it nears
    g.uniform1f(u.print, dpr >= 1.5 ? 2.5 : 3);
    const s = Math.min(1, Math.max(0, (p - 0.28) / 0.36));
    g.uniform1f(u.pixel, lerp(3, 2, s * s * (3 - 2 * s)));
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };

  // A pass that began before the flight was ready (a jump, a reload, a fling ahead of the idle moments) stays on the
  // ground: the photograph in its window, the screen with its own picture, until either end of the path, where the
  // card can take off without a jump. Ready from the start of a pass, it flies from wherever the scroll is.
  let grounded = false;
  const set = (p: number) => {
    const v = Math.min(1, Math.max(0, p));
    if (lost) return;
    if (v <= 0) {
      if (flying) { flying = false; canvas.style.visibility = "hidden"; source.style.removeProperty("visibility"); }
      if (landed) { landed = false; o.onLeave?.(); }
      grounded = false;
      quiet();
      return;
    }
    if (v >= 1) {
      if (!landed) { landed = true; o.onLand?.(); }
      flying = false;
      canvas.style.visibility = "hidden";
      source.style.visibility = "hidden";
      grounded = false;
      quiet();
      return;
    }
    if (landed) { landed = false; o.onLeave?.(); }
    const e = o.ease(v);
    if (!flying) {
      // (nothing is made or uploaded here: that is warm()'s, in idle moments)
      if (pics !== 2 || !ready()) grounded = true;
      else if (!grounded || e < .03 || e > .97) grounded = false;
      if (grounded) { source.style.removeProperty("visibility"); return; }
    }
    const now = performance.now();
    // (a still frame asked again, a load or a refresh, is not a movement; nor is the first frame: a reload or a jump
    // into the middle of the flight shows the photograph, not a flash of matter)
    if (lastV >= 0 && Math.abs(v - lastV) > 4e-4) movedAt = now;
    lastV = v;
    envelope(now);
    const a = source.getBoundingClientRect(), b = to();
    const r = { left: lerp(a.left, b.left, e), top: lerp(a.top, b.top, e), width: lerp(a.width, b.width, e), height: lerp(a.height, b.height, e) };
    held = { r, rad: lerp(o.radius[0], o.radius[1], e), p: v };
    draw(held.r, held.rad, v);
    setAt = now;
    if (!flying) { flying = true; canvas.style.visibility = "visible"; source.style.visibility = "hidden"; }
    loop ||= requestAnimationFrame(tick);
  };
  let warmed = false;
  const ok = () => !lost && state >= 0 && pics >= 0;
  return {
    set,
    ok,
    airborne: () => flying,
    warm() {
      if (warmed || !ok()) return true;
      if (pics === 0) return false;                       // still decoding, off the main thread
      if (pics === 1) { upload(); return false; }         // one texture per idle moment
      if (!ready()) return false;                         // still compiling
      // one frame off screen (the canvas is hidden): the driver's first use of the program and the textures
      if (!flying) { draw({ left: 0, top: 0, width: 24, height: 24 }, 0, .5); gl!.clear(gl!.COLOR_BUFFER_BIT); }
      warmed = true;
      canvas.dataset.pret = "";
      return true;
    },
    kill() {
      killed = true;
      bitmaps.forEach(b => b?.close()); bitmaps = [null, null];
      quiet();
      window.removeEventListener("resize", size);
      canvas.removeEventListener("webglcontextlost", onLost);
      source.style.removeProperty("visibility");
      try { gl!.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* gone already */ }
      canvas.remove();
    },
  };
}
