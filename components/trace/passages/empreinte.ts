// « L'empreinte devient écran » (owner: the cinematographer pass · direction §9.23, catalogue n°6, T6 + T15).
// The flight of L'empreinte, the last study's print, from the night wall into the boutique's screen on the white
// table. In flight its surface tells the section's title: the photograph becomes a print (CMYK halftone screens,
// ink dots on vergé paper), the print becomes a screen (RGB subpixel stripes in a black matrix, their pitch
// shrinking as the screen comes near), and the screen resolves into the crisp picture it lands on. Each change is a
// front that crosses the card on a diagonal, cell by cell (the wave lives in the dots: no bar, no band).
//
// One small WebGL canvas, fixed above the page (z-flight), drawn only while the card flies; the source and the
// target are the same picture (empreinte-carte), so the first and the last frame are the photograph itself (the
// DOM card before, the boutique's product image after: ≤ 8/255 at both handoffs). No WebGL: null, and the caller
// keeps the plain flight (lib/motion flight()).

type Rect = { left: number; top: number; width: number; height: number };
export type PrintFlight = { set(p: number): void; kill(): void };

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
uniform float uRad, uP, uDpr, uPrint, uPixel;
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
  vec3 stripe = which < 0.5 ? vec3(px.r, 0.0, 0.0) : which < 1.5 ? vec3(0.0, px.g, 0.0) : vec3(0.0, 0.0, px.b);
  // (emissive: each lit subpixel carries three times its channel, so the screen's light equals the picture's)
  vec3 screen = min(vec3(1.0), stripe * m * 2.75 + px * 0.3) + vec3(0.01);

  // the fronts: photograph → print → screen → photograph, each crossing the card on its diagonal (top left first)
  float d = clamp(uv.x * 0.56 + uv.y * 0.44 + (hash(floor(q / 9.0)) - 0.5) * 0.06, 0.0, 1.0);
  float a = front(uP, 0.02, 0.27, d), b = front(uP, 0.33, 0.27, d), c = front(uP, 0.69, 0.29, d);
  vec3 col = mix(crisp, print, a);
  col = mix(col, screen, b);
  col = mix(col, crisp, c);
  // the wave lives in the dots: a little light where a front passes (never a band)
  float w = 4.0 * (a * (1.0 - a) + b * (1.0 - b) + c * (1.0 - c));
  col *= 1.0 + 0.1 * min(1.0, w);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

function shader(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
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
  const vs = shader(gl, gl.VERTEX_SHADER, VERT), fs = shader(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl!.getUniformLocation(prog, n);
  const u = { view: U("uView"), rect: U("uRect"), img: U("uImg"), rad: U("uRad"), p: U("uP"), dpr: U("uDpr"), print: U("uPrint"), pixel: U("uPixel"), tex: U("uTex"), lo: U("uLo"), paper: U("uPaper") };

  // The picture: a power-of-two copy with mipmaps (crisp when small, no shimmer), and a small one whose bilinear
  // texels are the average colour of a cell (the dots and the pixels read it).
  const texFrom = (src: CanvasImageSource, w: number, h: number, mip: boolean) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const cx = c.getContext("2d");
    if (!cx) return null;
    cx.imageSmoothingQuality = "high";
    cx.drawImage(src, 0, 0, w, h);
    const t = gl!.createTexture();
    gl!.bindTexture(gl!.TEXTURE_2D, t);
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, c);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    if (mip) { gl!.generateMipmap(gl!.TEXTURE_2D); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR); }
    else gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    return t;
  };
  const aspect = img.naturalWidth / img.naturalHeight;
  let tex: WebGLTexture | null = null, lo: WebGLTexture | null = null;
  try {
    tex = texFrom(img, 1024, 1024, true);
    lo = texFrom(img, 192, Math.max(8, Math.round(192 / aspect)), false);
  } catch { tex = null; }
  if (!tex || !lo) return null;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lo);
  gl.uniform1i(u.tex, 0); gl.uniform1i(u.lo, 1);
  gl.uniform3f(u.paper, 0.949, 0.933, 0.902);           // vergé #F2EEE6
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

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
  const onLost = (e: Event) => { e.preventDefault(); lost = true; canvas.style.visibility = "hidden"; source.style.removeProperty("visibility"); };
  canvas.addEventListener("webglcontextlost", onLost);

  const source = from;
  let flying = false, landed = false;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const draw = (r: Rect, rad: number, p: number) => {
    const g = gl!;
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    // the picture covers the card (object-fit: cover), centred
    let iw = r.width, ih = r.width / aspect;
    if (ih < r.height) { ih = r.height; iw = r.height * aspect; }
    g.uniform2f(u.view, vw, vh);
    g.uniform4f(u.rect, r.left, r.top, r.width, r.height);
    g.uniform4f(u.img, (r.width - iw) / 2, (r.height - ih) / 2, iw, ih);
    g.uniform1f(u.rad, rad); g.uniform1f(u.p, p); g.uniform1f(u.dpr, dpr);
    // the print's screen (≈ 5–6.5 px: a coarse offset print seen close); the screen's pixels shrink as it nears
    g.uniform1f(u.print, o.phone ? 5 : 6.5);
    const s = Math.min(1, Math.max(0, (p - 0.4) / 0.5));
    g.uniform1f(u.pixel, lerp(o.phone ? 8 : 11, o.phone ? 3 : 3.5, s * s * (3 - 2 * s)));
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };

  const set = (p: number) => {
    const v = Math.min(1, Math.max(0, p));
    if (lost) return;
    if (v <= 0) {
      if (flying) { flying = false; canvas.style.visibility = "hidden"; source.style.removeProperty("visibility"); }
      if (landed) { landed = false; o.onLeave?.(); }
      return;
    }
    if (v >= 1) {
      if (!landed) { landed = true; o.onLand?.(); }
      flying = false;
      canvas.style.visibility = "hidden";
      source.style.visibility = "hidden";
      return;
    }
    if (landed) { landed = false; o.onLeave?.(); }
    const e = o.ease(v);
    const a = source.getBoundingClientRect(), b = to();
    const r = { left: lerp(a.left, b.left, e), top: lerp(a.top, b.top, e), width: lerp(a.width, b.width, e), height: lerp(a.height, b.height, e) };
    draw(r, lerp(o.radius[0], o.radius[1], e), v);
    if (!flying) { flying = true; canvas.style.visibility = "visible"; source.style.visibility = "hidden"; }
  };
  return {
    set,
    kill() {
      window.removeEventListener("resize", size);
      canvas.removeEventListener("webglcontextlost", onLost);
      source.style.removeProperty("visibility");
      try { gl!.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* gone already */ }
      canvas.remove();
    },
  };
}
