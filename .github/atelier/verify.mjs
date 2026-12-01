/**
 * Runs inside the isolated, network-disabled verification container only.
 * The orchestrator mounts a candidate at /workspace and a results folder at
 * /results. No provider credential is needed, read, or forwarded here.
 */
import { createReadStream } from 'node:fs';
import { lstat, mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectContactJourneys } from './verify-contact.mjs';

const MAX_LOG = 200_000;
const MAX_SCREENSHOTS = 8;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.bin': 'application/octet-stream',
  '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.pdf': 'application/pdf',
  '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

export function parsePaths(value = '["/"]') {
  const paths = JSON.parse(value);
  if (!Array.isArray(paths) || paths.length < 1 || paths.length > 3) {
    throw new Error('ATELIER_PATHS doit contenir une à trois routes.');
  }
  for (const path of paths) {
    if (typeof path !== 'string' || path.length > 200 || (path !== '/' && !/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?$/.test(path))) {
      throw new Error('Route de vérification invalide.');
    }
  }
  return [...new Set(paths)];
}

export function parseVerificationProfile(value = 'standard') {
  if (value !== 'standard' && value !== 'essentiels' && value !== 'contact') throw new Error('Profil de vérification invalide : standard, essentiels ou contact.');
  return value;
}

function isInside(root, file) {
  const part = relative(root, file);
  return part === '' || (part !== '..' && !part.startsWith(`..${sep}`) && !part.startsWith(sep));
}

export async function resolveStaticFile(root, requestUrl) {
  const rawPath = requestUrl.split(/[?#]/, 1)[0];
  let path;
  try { path = decodeURIComponent(rawPath); } catch { return null; }
  if (!path.startsWith('/') || path.startsWith('//') || path.length > 2048 || /[\\\u0000-\u001f\u007f]/.test(path)) return null;
  const parts = path.split('/').filter(Boolean);
  if (parts.some(part => part.startsWith('.'))) return null;
  const base = await realpath(root);
  const candidate = resolve(base, ...parts);
  if (!isInside(base, candidate)) return null;
  for (const file of [candidate, join(candidate, 'index.html'), `${candidate}.html`]) {
    try {
      const resolved = await realpath(file);
      if (!isInside(base, resolved)) continue;
      const info = await stat(resolved);
      if (info.isFile()) return { path: resolved, size: info.size };
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR' && error?.code !== 'ELOOP') throw error;
    }
  }
  return null;
}

export function parseRange(header, size) {
  if (header === undefined) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || size === 0) return false;
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return false;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= size) return false;
  return { start, end };
}

export function createStaticServer(root) {
  return createServer(async (request, response) => {
    try {
      response.setHeader('X-Robots-Tag', 'noindex, nofollow');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('Cache-Control', 'no-store');
      if (!['GET', 'HEAD'].includes(request.method ?? '')) {
        response.writeHead(405, { Allow: 'GET, HEAD' }); response.end(); return;
      }
      const file = await resolveStaticFile(root, request.url ?? '/');
      if (!file) { response.writeHead(404); response.end('Not found'); return; }
      const range = parseRange(request.headers.range, file.size);
      if (range === false) {
        response.writeHead(416, { 'Content-Range': `bytes */${file.size}` }); response.end(); return;
      }
      response.setHeader('Content-Type', MIME[extname(file.path)] ?? 'application/octet-stream');
      response.setHeader('Accept-Ranges', 'bytes');
      response.setHeader('Content-Length', range ? range.end - range.start + 1 : file.size);
      if (range) response.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${file.size}`);
      response.writeHead(range ? 206 : 200);
      if (request.method === 'HEAD') { response.end(); return; }
      const stream = createReadStream(file.path, range ?? undefined);
      stream.on('error', () => response.destroy());
      response.on('close', () => stream.destroy());
      stream.pipe(response);
    } catch {
      if (!response.headersSent) response.writeHead(500);
      response.end('Static verification server error');
    }
  });
}

async function runCheck(script, workdir, resultDir, timeoutMs) {
  const started = Date.now();
  let output = '', truncated = false;
  const result = await new Promise(resolveResult => {
    const child = spawn('npm', ['run', script], {
      cwd: workdir, shell: false, detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: process.env.PATH, HOME: '/tmp', TMPDIR: '/tmp', CI: 'true',
        NEXT_TELEMETRY_DISABLED: '1', npm_config_cache: '/tmp/npm-cache',
        npm_config_update_notifier: 'false', LANG: 'C.UTF-8',
      },
    });
    let timedOut = false;
    const append = chunk => {
      output += chunk.toString();
      if (output.length > MAX_LOG) { output = output.slice(-MAX_LOG); truncated = true; }
    };
    child.stdout.on('data', append); child.stderr.on('data', append);
    const timer = setTimeout(() => {
      timedOut = true;
      try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
    }, timeoutMs);
    child.on('error', error => {
      clearTimeout(timer); append(`\n${error.message}`);
      resolveResult({ passed: false, detail: `Impossible de démarrer npm run ${script}.` });
    });
    child.on('close', code => {
      clearTimeout(timer);
      resolveResult({
        passed: code === 0 && !timedOut,
        detail: timedOut ? `Délai maximal de ${timeoutMs / 1000} s atteint.` : `Code ${code}, ${Math.round((Date.now() - started) / 1000)} s.`,
      });
    });
  });
  await writeFile(join(resultDir, `${script}.log`), (truncated ? '[Début du journal tronqué]\n' : '') + output);
  return { name: `npm run ${script}`, ...result };
}

async function takeScreenshot(page, resultDir, report, filename, label, { type = 'png', locator } = {}) {
  if (report.screenshots.length >= (report.profile && report.profile !== 'standard' ? 12 : MAX_SCREENSHOTS)) return;
  const path = `screenshots/${filename}.${type === 'jpeg' ? 'jpg' : 'png'}`;
  try {
    // Software WebGL and recording share the runner's CPU. Allow a bounded
    // capture deadline without freezing animations or changing the viewport.
    const options = { path: join(resultDir, path), type, timeout: 45_000, ...(type === 'jpeg' ? { quality: 82 } : {}) };
    if (locator) await locator.screenshot(options);
    else await page.screenshot({ ...options, fullPage: false });
    report.screenshots.push({ path, label });
  } catch (error) {
    // A failed capture is still a failed check, but must not prevent the
    // independent title, resource, JavaScript and menu checks from running.
    report.checks.push({ name: `${label} : capture`, passed: false, detail: errorSummary(error) });
  }
}

// Read the rendered chapter, never its GSAP instances or custom events. CSS progress
// and geometry are observations only: the journey below changes the real scroll.
export function essentielsDom({ index, flow = false, reduced = false, wait = false }) {
  const section = document.querySelector('#essentiels');
  const items = [...(section?.querySelectorAll('.ne-item') ?? [])];
  const item = items[index], copy = item?.querySelector('.ne-copy');
  const drawing = item?.querySelector('.ne-fig svg.dessin');
  const box = el => {
    const r = el?.getBoundingClientRect();
    return r ? [r.x, r.y, r.width, r.height] : [];
  };
  const visible = el => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.left < -2 || r.right > innerWidth + 2) return false;
    if (!flow && (r.top < -2 || r.bottom > innerHeight + 2)) return false;
    for (let n = el; n instanceof Element; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (n.hidden || s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.95) return false;
    }
    return true;
  };
  const readable = el => visible(el) && [...el.querySelectorAll('.mm-wi')].every(word => {
    const a = word.getBoundingClientRect(), b = word.closest('.mm-w')?.getBoundingClientRect();
    return !b || (a.top >= b.top - 2 && a.bottom <= b.bottom + 2);
  });
  const title = item?.querySelector('.ne-statement'), plain = item?.querySelector('.ne-plain');
  const paths = [...(drawing?.querySelectorAll('path[data-o]') ?? [])].filter(path => {
    for (let n = path; n && n !== drawing; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
    }
    return true;
  });
  const unfinished = paths.filter(path => {
    const s = getComputedStyle(path);
    return Number(s.opacity) < 0.99 || (s.strokeDasharray !== 'none' && Math.abs(parseFloat(s.strokeDashoffset) || 0) > 0.1);
  }).length;
  const itemBox = item?.getBoundingClientRect();
  const fullItem = Boolean(flow && itemBox && itemBox.height > innerHeight - 48);
  const framed = Boolean(itemBox && (!flow || (fullItem ? itemBox.top >= -2 && itemBox.top <= 48 : itemBox.top >= -2 && itemBox.bottom <= innerHeight + 2)));
  const transform = el => el ? [...new DOMMatrixReadOnly(getComputedStyle(el, '::after').transform).toFloat64Array()] : [];
  const state = {
    index: index + 1, mode: flow ? (reduced ? 'réduit' : 'flux') : 'scène',
    phase: section?.getAttribute('data-ne-phase') ?? null,
    title: (title?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
    copyVisible: readable(title) && readable(plain), drawingVisible: visible(drawing),
    visibleCopies: items.filter(li => readable(li.querySelector('.ne-copy'))).length,
    drawingPaths: paths.length, unfinishedPaths: unfinished, fullItem,
    itemHeight: Math.ceil(itemBox?.height ?? 0), framed,
    overflow: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0) - innerWidth,
    motion: { scroll: scrollY, progress: parseFloat(section?.style.getPropertyValue('--ne-p')) || 0,
      geometry: [...box(copy), ...box(drawing)], sheen: transform(section?.querySelector('.ne-laque')),
      halo: Number(getComputedStyle(section?.querySelector('.ne-fil-halo') ?? document.body).opacity) },
  };
  state.ready = items.length === 3 && state.copyVisible && state.drawingVisible && paths.length > 0
    && framed && state.itemHeight <= 1800 && state.overflow <= 2
    && (flow || state.visibleCopies === 1) && (!reduced || unfinished === 0);
  return wait ? state.ready : state;
}

export function essentielsStable(a, b) {
  const close = (x, y, tolerance) => Array.isArray(x) && Array.isArray(y) && x.length === y.length
    && x.every((n, i) => Number.isFinite(n) && Math.abs(n - y[i]) <= tolerance);
  return Boolean(a?.ready && b?.ready && a.index === b.index
    && Math.abs(a.motion.scroll - b.motion.scroll) <= 0.5 && Math.abs(a.motion.progress - b.motion.progress) <= 0.0001
    && close(a.motion.geometry, b.motion.geometry, 0.5) && close(a.motion.sheen, b.motion.sheen, 0.01)
    && Math.abs(a.motion.halo - b.motion.halo) <= 0.01);
}

const ESSENTIELS_STOPS = [0.24, 0.47, 0.65]; // Completed drawings, before the next scroll threshold.

async function moveEssentiels(page, index, flow, steps = 8, progress) {
  const target = await page.evaluate(({ index, flow, progress }) => {
    const section = document.querySelector('#essentiels');
    const track = section?.querySelector('.ne-track'), item = section?.querySelectorAll('.ne-item')[index];
    if (!track || !item) throw new Error('Les trois Essentiels ne sont pas présents.');
    const r = (flow ? item : track).getBoundingClientRect();
    return Math.max(0, scrollY + r.top + (flow ? -Math.max(24, (innerHeight - r.height) / 2) : (r.height - innerHeight) * progress));
  }, { index, flow, progress: progress ?? ESSENTIELS_STOPS[index] });
  const start = await page.evaluate(() => scrollY);
  for (let i = 1; i <= steps; i++) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), start + (target - start) * i / steps);
    await page.waitForTimeout(90);
  }
}

export async function inspectEssentiels(page, { variant, capture = async () => {} } = {}) {
  if (!['desktop', 'mobile', 'mobile-reduit'].includes(variant)) throw new Error('Variante Essentiels invalide.');
  const flow = variant !== 'desktop', reduced = variant === 'mobile-reduit';
  const checks = [], notes = [];
  const settle = async index => {
    const args = { index, flow, reduced };
    await page.waitForFunction(essentielsDom, { ...args, wait: true }, { timeout: 4000, polling: 100 });
    const deadline = Date.now() + 4000;
    let before = await page.evaluate(essentielsDom, args), stable = 0;
    while (Date.now() < deadline) {
      await page.waitForTimeout(250);
      const after = await page.evaluate(essentielsDom, args);
      stable = essentielsStable(before, after) ? stable + 1 : 0;
      if (stable >= 2) return after;
      before = after;
    }
    throw new Error('Le contenu ne se stabilise pas après le défilement.');
  };
  for (let index = 0; index < 3; index++) {
    let snapshot;
    const name = `Essentiels · ${variant} · état 0${index + 1}`;
    try {
      await moveEssentiels(page, index, flow);
      snapshot = await settle(index);
      // Settling above precedes this observation: deceleration is not mistaken for an autonomous loop.
      await page.waitForTimeout(700);
      const after = await page.evaluate(essentielsDom, { index, flow, reduced });
      if (!essentielsStable(snapshot, after)) throw new Error('La composition change pendant une pause de 700 ms après stabilisation.');
      checks.push({ name, passed: true, detail: `${snapshot.title} — texte et dessin présents, pause stable.${reduced ? ' Tous les traits visibles sont complets.' : ''}` });
    } catch (error) {
      snapshot = await page.evaluate(essentielsDom, { index, flow, reduced }).catch(() => null);
      checks.push({ name, passed: false, detail: `${errorSummary(error)} État DOM : ${JSON.stringify(snapshot)}` });
    }
    if (snapshot?.fullItem) notes.push(`${name} : couple de ${snapshot.itemHeight} px ; capture de l’élément entier, sans agrandir le viewport. La présence simultanée dans un seul écran n’est pas établie.`);
    await capture(index, snapshot);
  }
  if (!flow) {
    for (const [label, indexes, steps] of [['retour progressif 03→02→01', [1, 0], 8], ['aller-retour rapide 01→03→01', [2, 0], 1]]) {
      try {
        for (const index of indexes) { await moveEssentiels(page, index, false, steps); await settle(index); }
        checks.push({ name: `Essentiels · ${label}`, passed: true, detail: 'Le texte et le dessin attendus réapparaissent après chaque franchissement.' });
      } catch (error) { checks.push({ name: `Essentiels · ${label}`, passed: false, detail: errorSummary(error) }); }
    }
    try {
      await moveEssentiels(page, 2, false, 8, 1.06);
      await page.waitForTimeout(750);
      await moveEssentiels(page, 2, false, 8);
      await settle(2);
      checks.push({ name: 'Essentiels · sortie et retour', passed: true, detail: 'Le raccord est traversé dans les deux sens ; le couple 03 est de nouveau rendu. Ce contrôle ne mesure pas la fluidité du raccord.' });
    } catch (error) { checks.push({ name: 'Essentiels · sortie et retour', passed: false, detail: errorSummary(error) }); }
  }
  return { checks, notes };
}

async function inspectEssentielsJourney(browser, origin, variant, resultDir, report) {
  const mobile = variant !== 'desktop', reduced = variant === 'mobile-reduit';
  const viewport = mobile ? { width: reduced ? 320 : 360, height: 844 } : { width: 1440, height: 900 };
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile,
    locale: 'fr-FR', reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block',
    ...(!mobile ? { recordVideo: { dir: join(resultDir, 'videos'), size: { width: 720, height: 450 } } } : {}) });
  const errors = [];
  let page;
  try {
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if ((url.origin !== origin && !['data:', 'blob:'].includes(url.protocol)) || !['GET', 'HEAD'].includes(request.method())) {
        await route.abort('blockedbyclient'); return;
      }
      await route.continue();
    });
    page = await context.newPage();
    page.on('pageerror', error => { if (errors.length < 12) errors.push(error.message.slice(0, 500)); });
    const response = await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 30_000 });
    if (response?.status() !== 200) throw new Error('Accueil indisponible pour le profil Essentiels.');
    await page.waitForTimeout(reduced ? 600 : 1800);
    const skip = page.locator('button.trait-skip');
    if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1000); }
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]));
    const result = await inspectEssentiels(page, { variant, capture: async (index, snapshot) => {
      const fullItem = snapshot?.fullItem && snapshot.itemHeight <= 1800;
      await takeScreenshot(page, resultDir, report, `essentiels-${variant}-0${index + 1}`,
        `Essentiels · ${variant} ${viewport.width}×${viewport.height} · 0${index + 1} · ${snapshot?.title || 'état non confirmé'}${fullItem ? ' · élément entier' : ''}`,
        { type: 'jpeg', ...(fullItem ? { locator: page.locator('#essentiels .ne-item').nth(index) } : {}) });
    } });
    report.checks.push(...result.checks); report.notes.push(...result.notes);
  } catch (error) {
    report.checks.push({ name: `Essentiels · ${variant} : préparation`, passed: false, detail: errorSummary(error) });
  } finally {
    if (errors.length) report.checks.push({ name: `Essentiels · ${variant} : JavaScript`, passed: false, detail: uniqueSummary(errors) });
    const video = page?.video();
    await context.close();
    if (video) report.videos.push({ path: relative(resultDir, await video.path()), label: 'Essentiels · pauses, seuils et retour · bureau' });
  }
}

async function scrollToProgress(page, progress) {
  const max = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - innerHeight));
  const initial = await page.evaluate(() => scrollY);
  const target = Math.round(max * progress);
  const steps = Math.max(1, Math.min(24, Math.ceil(Math.abs(target - initial) / 450)));
  for (let i = 1; i <= steps; i++) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), initial + (target - initial) * i / steps);
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(750);
}

function uniqueSummary(items) { return [...new Set(items)].slice(0, 12).join(' ; '); }
function errorSummary(error) {
  const message = String(error.message ?? error);
  return message.length <= 1500 ? message : `${message.slice(0, 200)}\n[…]\n${message.slice(-1200)}`;
}

// CPU sampling is controlled from Node/CDP, never by evaluating the page. It is
// diagnostic only: no note from this helper changes a navigation check's verdict.
export async function startNavigationCpuProfile(page, resultDir, { exportRoot, commandTimeoutMs = 1500, durationLimitMs = 15_000 } = {}) {
  const filename = 'navigation-home.cpuprofile', maxBytes = 2_000_000;
  const origin = new URL(page.url()).origin;
  let session, cancelled = false, watchdog, stopped, crashed = false, setupError = '';
  const onCrash = () => { crashed = true; };
  page.on('crash', onCrash);
  const bounded = async (operation, phase) => {
    let timer;
    try {
      return await Promise.race([
        operation,
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${phase} : délai hôte dépassé`)), commandTimeoutMs); }),
      ]);
    } finally { clearTimeout(timer); }
  };
  const detach = async () => {
    if (!session) return true;
    try { await bounded(session.detach(), 'détachement'); return true; } catch { return false; }
  };
  const stop = (limited = false) => {
    if (stopped) return stopped;
    stopped = (async () => {
      clearTimeout(watchdog);
      let note = setupError;
      try {
        if (!setupError) {
          const { profile } = await bounded(session.send('Profiler.stop'), 'arrêt');
          if (!profile || !Array.isArray(profile.nodes) || !Array.isArray(profile.samples) || !Array.isArray(profile.timeDeltas)
            || !profile.samples.length || profile.samples.length !== profile.timeDeltas.length
            || !Number.isFinite(profile.endTime - profile.startTime) || profile.endTime < profile.startTime) {
            throw new Error('profil absent ou incomplet');
          }
          const raw = JSON.stringify(profile);
          if (Buffer.byteLength(raw) > maxBytes) throw new Error('profil supérieur à 2 Mo, non enregistré');
          await writeFile(join(resultDir, filename), raw);
          const totals = new Map();
          profile.samples.forEach((id, index) => totals.set(id, (totals.get(id) || 0) + Math.max(0, profile.timeDeltas[index])));
          const nodes = new Map(profile.nodes.map(node => [node.id, node]));
          const top = [...totals].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, us]) => {
            const frame = nodes.get(id)?.callFrame || {};
            let source = '';
            try { source = new URL(frame.url).pathname.slice(-100); } catch { /* native frames have no URL */ }
            const name = String(frame.functionName || '(anonyme)').replace(/[\r\n\t]/g, ' ').slice(0, 80);
            return `${name}${source ? ` (${source}:${(frame.lineNumber ?? -1) + 1}:${(frame.columnNumber ?? -1) + 1})` : ''} ${Math.round(us / 1000)} ms`;
          });
          note = `${filename} ; durée ${Math.round((profile.endTime - profile.startTime) / 1000)} ms ; ${profile.samples.length} échantillons ; intervalle 2 ms ; temps propre échantillonné : ${top.join(' ; ') || 'aucun échantillon'}`;
          if (exportRoot) {
            // The failed candidate's export is otherwise discarded. Keep only
            // three dominant same-origin bundles; never fetch URLs from a profile.
            const bundles = new Map();
            for (const node of profile.nodes) {
              try {
                const url = new URL(node.callFrame?.url);
                if (url.origin !== origin || !/^\/_next\/static\/[A-Za-z0-9._/-]{1,220}\.js$/.test(url.pathname)) continue;
                bundles.set(url.pathname, (bundles.get(url.pathname) || 0) + (totals.get(node.id) || 0));
              } catch { /* native frames and other sources are excluded */ }
            }
            let copied = 0, bytes = 0, skipped = 0;
            for (const [path] of [...bundles].sort((a, b) => b[1] - a[1]).slice(0, 3)) {
              try {
                const file = await resolveStaticFile(exportRoot, path);
                if (!file || file.size > 5_000_000 - bytes) { skipped++; continue; }
                const data = await readFile(file.path);
                if (data.length > 5_000_000 - bytes) { skipped++; continue; }
                const target = join(resultDir, 'profil-sources', path);
                await mkdir(dirname(target), { recursive: true });
                await writeFile(target, data);
                copied++; bytes += data.length;
              } catch { skipped++; }
            }
            note += ` ; ${copied} bundle(s) local(aux), ${bytes} octets, dans profil-sources/ (mêmes chemins /_next/static/)${skipped ? ` ; ${skipped} source(s) absente(s), hors export ou au-delà du plafond de 5 Mo` : ''}`;
          }
        }
      } catch (error) {
        // Only our fixed diagnostic reasons are shown; protocol errors may carry URLs.
        const known = ['arrêt : délai hôte dépassé', 'profil absent ou incomplet', 'profil supérieur à 2 Mo, non enregistré'];
        note = `indisponible — ${known.includes(error.message) ? error.message : 'échec de récupération ou d’écriture du profil'}`;
      } finally {
        cancelled = true;
        const detached = await detach();
        page.off('crash', onCrash);
        if (!detached) note += ' ; détachement CDP non confirmé, fermeture du contexte requise';
      }
      return `Profil CPU accueil : ${note}${limited ? ` ; collecte bornée à ${durationLimitMs / 1000} s côté hôte` : ''}${crashed ? ' ; crash du renderer observé par Playwright' : ''}. Diagnostic seul, critères de navigation inchangés.`;
    })();
    return stopped;
  };
  try {
    await bounded((async () => {
      session = await page.context().newCDPSession(page);
      if (cancelled) { await detach(); return; }
      for (const [method, params] of [['Profiler.enable', {}], ['Profiler.setSamplingInterval', { interval: 2000 }], ['Profiler.start', {}]]) {
        if (cancelled) return;
        await session.send(method, params);
      }
    })(), 'démarrage');
    watchdog = setTimeout(() => { void stop(true); }, durationLimitMs);
    watchdog.unref?.();
  } catch {
    cancelled = true;
    setupError = 'indisponible — démarrage CDP non confirmé dans le délai hôte';
    await stop();
  }
  return { stop: () => stop() };
}

const TRACE_EVENTS = ['mm:route-start', 'mm:curtain-cover', 'mm:menu-covered', 'mm:curtain-lift', 'mm:menu', 'mm:curtain-done', 'mm:ready'];
let traceId = 0;

// Observe existing events and rendered attributes only. The receiving buffer lives
// in Playwright, so a document replacement cannot erase the preceding evidence.
export async function startNavigationTrace(page) {
  const name = `__atelierTrace${++traceId}`, started = Date.now(), until = started + 15_000;
  const events = [], limit = 24;
  let active = true, dropped = 0, latest = {}, previous = {};
  const record = (event, state = {}, terminal = false) => {
    if (!active || (!terminal && Date.now() > until)) return;
    const changed = Object.fromEntries(Object.entries(state).filter(([key, value]) => previous[key] !== value));
    previous = { ...previous, ...state };
    // Keep the first observation plus the most recent changes, without repeating
    // a full DOM snapshot for every event in the reviewer’s input.
    if (events.length === limit) { events.splice(1, 1); dropped++; }
    events.push({ ms: Date.now() - started, event, ...changed });
  };
  const locationPath = value => {
    try { const u = new URL(value); return u.pathname + (/^#[a-zA-Z0-9_-]{1,80}$/.test(u.hash) ? u.hash : ''); } catch { return ''; }
  };
  const navigation = frame => {
    if (frame === page.mainFrame()) record('navigation', { url: locationPath(frame.url()) });
  };
  const crash = () => record('renderer-crash', {}, true);
  await page.exposeBinding(name, ({ frame }, value) => {
    if (!active || Date.now() > until || frame !== page.mainFrame() || !value || !['document', 'dom', 'pageshow', 'pagehide', ...TRACE_EVENTS].includes(value.event)) return;
    const state = {};
    for (const key of ['url', 'route', 'curtain', 'viewTransition', 'menuState', 'navigationType', 'kind', 'readyPage']) {
      if (typeof value[key] === 'string') state[key] = key === 'url' ? locationPath(value[key]) : value[key].slice(0, 80);
    }
    for (const key of ['scrollY', 'documentTime']) if (Number.isFinite(value[key])) state[key] = Math.round(value[key]);
    for (const key of ['menuHidden', 'menuOpen', 'scrollLocked', 'inert', 'headerMenu', 'open', 'persisted']) {
      if (typeof value[key] === 'boolean') state[key] = value[key];
    }
    latest = state;
    record(value.event, state);
  });
  const observe = ({ name, until, eventNames }) => {
    if (window !== window.top || Date.now() >= until) return;
    const abort = new AbortController();
    let last = '';
    const send = (event, detail = {}) => {
      const html = document.documentElement, menu = document.getElementById('sommaire');
      const state = { url: location.origin + location.pathname + location.hash, scrollY, documentTime: performance.timeOrigin,
        route: html?.getAttribute('data-route') ?? '', curtain: html?.getAttribute('data-curtain') ?? '', viewTransition: html?.getAttribute('data-vt') ?? '',
        menuState: menu?.getAttribute('data-state') ?? '', menuHidden: !menu || menu.hidden,
        menuOpen: html?.hasAttribute('data-menu-open') ?? false, scrollLocked: html?.hasAttribute('data-scroll-locked') ?? false,
        inert: Boolean(document.querySelector('main[inert], body > footer[inert]')), headerMenu: Boolean(document.querySelector('.mm-head[data-menu]')),
        navigationType: performance.getEntriesByType('navigation')[0]?.type ?? '' };
      const encoded = JSON.stringify(state);
      if (event === 'dom' && encoded === last) return;
      last = encoded;
      void window[name]({ event, ...state, ...detail }).catch(() => {});
    };
    const observer = new MutationObserver(() => send('dom'));
    observer.observe(document, { subtree: true, attributes: true,
      attributeFilter: ['data-route', 'data-curtain', 'data-vt', 'data-menu-open', 'data-scroll-locked', 'data-state', 'hidden', 'inert', 'data-menu'] });
    for (const event of eventNames) window.addEventListener(event, e => {
      const d = e.detail ?? {};
      send(event, { ...(typeof d.kind === 'string' ? { kind: d.kind } : {}), ...(typeof d.open === 'boolean' ? { open: d.open } : {}),
        ...(event === 'mm:ready' && typeof d.page === 'string' ? { readyPage: d.page } : {}) });
    }, { signal: abort.signal });
    for (const event of ['pageshow', 'pagehide']) window.addEventListener(event, e => send(event, { persisted: e.persisted }), { signal: abort.signal });
    document.addEventListener('DOMContentLoaded', () => send('dom'), { once: true, signal: abort.signal });
    const stop = () => { observer.disconnect(); abort.abort(); clearTimeout(timer); };
    const timer = setTimeout(stop, Math.max(0, until - Date.now()));
    window.addEventListener(name + ':stop', stop, { once: true, signal: abort.signal });
    send('document');
  };
  const args = { name, until, eventNames: TRACE_EVENTS };
  page.on('framenavigated', navigation);
  page.on('crash', crash);
  try {
    await page.addInitScript(observe, args);
    await page.evaluate(observe, args);
  } catch { record('observer-unavailable'); }
  return {
    mark: event => record(event, latest, true),
    snapshot: () => ({ events: events.map(event => ({ ...event })), lastState: { ...latest }, dropped, durationLimitMs: 15_000 }),
    stop: () => {
      active = false;
      page.off('framenavigated', navigation);
      page.off('crash', crash);
      void page.evaluate(name => window.dispatchEvent(new Event(name + ':stop')), name).catch(() => {});
    },
  };
}

async function inspectMenu(page, label, timeoutMs = 10_000) {
  const toggle = page.locator('button[data-menu-toggle]');
  if (!await toggle.isVisible().catch(() => false)) return null;
  const dialog = page.locator('#sommaire[role="dialog"][aria-label="Menu"]');
  const trace = await startNavigationTrace(page);
  let opened = false;
  try {
    trace.mark('before-menu-click');
    await toggle.click();
    await dialog.waitFor({ state: 'visible', timeout: timeoutMs });
    trace.mark('dialog-visible');
    // HeaderClient marks the actual end of its GSAP opening timeline. A
    // visible sheet can still be opening, especially on a busy cloud CPU.
    await page.locator('#sommaire[data-state="open"]').waitFor({ state: 'visible', timeout: timeoutMs });
    trace.mark('menu-open');
    opened = true;
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: timeoutMs });
    trace.mark('menu-hidden');
    return { name: `${label} : menu`, passed: true, detail: 'Ouverture terminée, fermeture Échap confirmée par la disparition du dialogue.', trace: trace.snapshot() };
  } catch (error) {
    trace.mark('menu-failed');
    return {
      name: `${label} : menu`, passed: false,
      detail: `${opened ? 'Fermeture Échap' : 'Ouverture'} non confirmée dans le délai de ${timeoutMs / 1000} s. ${errorSummary(error)}`,
      trace: trace.snapshot(),
    };
  } finally { trace.stop(); }
}

// This function runs in the page. Read rendered DOM only, never app debug hooks,
// input values, storage, or credentials. The same snapshot explains a failed wait.
function navigationDom({ kind, wait = false, requireHeader = true }) {
  const visible = el => {
    if (!el || el.hidden) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    for (let n = el; n instanceof Element; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false;
    }
    return true;
  };
  const text = el => (el?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const href = el => el?.getAttribute('href') ? new URL(el.getAttribute('href'), location.href).pathname : '';
  const dialog = document.querySelector('#sommaire[role="dialog"]');
  const dialogRect = dialog?.getBoundingClientRect();
  const main = document.querySelector('main');
  const covers = [...document.querySelectorAll('.mm-route__panel, .mm-route__veil, .mm-route__flight, .mm-route__dim, .mm-fen-flight, .mm-sommaire-veil')]
    .filter(visible).map(el => el.className).slice(0, 8);
  const locks = ['data-scroll-locked', 'data-menu-open', 'data-route', 'data-curtain', 'data-vt']
    .filter(name => document.documentElement.hasAttribute(name));
  const inert = [...document.querySelectorAll('main, body > footer')].some(el => el.closest('[inert]'));
  const toggle = document.querySelector('button[data-menu-toggle]');
  const header = toggle?.closest('header');
  const headerMenu = Boolean(header?.hasAttribute('data-menu'));
  const headerReleased = Boolean(toggle && !toggle.disabled && !headerMenu && toggle.getAttribute('aria-expanded') !== 'true');
  const state = {
    url: location.pathname + location.hash, viewport: [innerWidth, innerHeight, document.documentElement.clientWidth],
    // A sheet translated off-screen or faded to zero is still a dialog until
    // its layout/visibility is actually removed (the same contract as waitFor hidden).
    scrollY: Math.round(scrollY), dialogVisible: Boolean(dialog && !dialog.hidden && dialogRect.width > 0 && dialogRect.height > 0
      && getComputedStyle(dialog).display !== 'none' && getComputedStyle(dialog).visibility !== 'hidden'), dialogState: dialog?.getAttribute('data-state') ?? null,
    route: document.documentElement.getAttribute('data-route'), curtain: document.documentElement.getAttribute('data-curtain'),
    locks, inert, covers, headerVisible: visible(toggle), headerAway: Boolean(header?.hasAttribute('data-away')), headerMenu, headerReleased,
    title: '', titleVisible: false, cardVisible: false, ctaVisible: false, coherent: false,
  };
  let contentReady = false;
  if (kind === 'home') {
    const gallery = document.querySelector('section[data-section="ateliers"]');
    if (!wait) {
      const geometry = selector => {
        const r = gallery?.querySelector(selector)?.getBoundingClientRect();
        return r ? { top: Math.round(r.top), height: Math.round(r.height) } : null;
      };
      const style = gallery ? getComputedStyle(gallery) : null;
      state.gallery = { mode: gallery?.getAttribute('data-gx') ?? null, ready: Boolean(gallery?.hasAttribute('data-gx-ready')),
        entry: style?.getPropertyValue('--gx-entry').trim() ?? '', exit: style?.getPropertyValue('--gx-exit').trim() ?? '',
        track: geometry('.gx-track'), stage: geometry('.gx-stage'),
        roomsOn: gallery?.querySelectorAll('.gx-room[data-on]').length ?? 0, hitsOn: gallery?.querySelectorAll('.gx-hit[data-on]').length ?? 0 };
    }
    const room = gallery?.querySelector('.gx-room[data-on]');
    if (gallery?.getAttribute('data-gx') === 'monde') {
      const title = document.getElementById(room?.getAttribute('aria-labelledby') ?? '');
      const cta = room?.querySelector('.gx-room-go a');
      const card = gallery.querySelector('.gx-hit[data-on]');
      const canvas = gallery.querySelector('.gx-canvas canvas');
      state.title = text(title);
      state.titleVisible = visible(title);
      state.cardVisible = visible(card) && visible(canvas) && canvas.width > 0 && canvas.height > 0;
      state.ctaVisible = visible(cta) && room?.getAttribute('aria-hidden') !== 'true';
      state.coherent = Boolean(href(cta) && href(cta) === href(card));
      contentReady = state.titleVisible && Boolean(state.title) && state.cardVisible && state.ctaVisible && state.coherent;
    } else {
      // The static/no-WebGL layout uses real image links in place of the canvas.
      const card = [...(gallery?.querySelectorAll('.gx-card, .gx-door') ?? [])].find(visible);
      const img = card?.querySelector('img');
      const title = card?.querySelector('.t-title') ?? gallery?.querySelector('#gx-title');
      state.title = text(title);
      state.titleVisible = visible(title);
      state.cardVisible = visible(img) && img.complete && img.naturalWidth > 0;
      state.ctaVisible = visible(card) && Boolean(href(card));
      state.coherent = /^\/ateliers\/[^/]+\/?$/.test(href(card));
      contentReady = state.titleVisible && Boolean(state.title) && state.cardVisible && state.ctaVisible && state.coherent;
    }
  } else {
    const title = main?.querySelector('h1');
    state.title = text(title);
    state.titleVisible = visible(title);
    contentReady = state.titleVisible && /^Huit ateliers\.?$/u.test(state.title);
  }
  const correctUrl = kind === 'home' ? location.pathname === '/' && location.hash === '#ateliers'
    : /^\/ateliers\/?$/.test(location.pathname) && !location.hash;
  state.ready = correctUrl && Boolean(main) && !state.dialogVisible && !locks.length && !inert && !covers.length
    && headerReleased && (!requireHeader || state.headerVisible) && contentReady;
  return wait ? state.ready : state;
}

/** One deadline covers the clicks and all arrival conditions, not ten seconds per wait. */
export async function inspectNavigation(page, kind, { label = 'Navigation', timeoutMs = 10_000 } = {}) {
  if (!['home', 'breadcrumb'].includes(kind) || !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 10_000) throw new Error('Contrôle de navigation invalide.');
  const started = Date.now(), deadline = started + timeoutMs;
  const timings = {};
  const stamp = step => { timings[step] = Date.now() - started; };
  let stage = 'déclenchement';
  const remaining = () => {
    const time = deadline - Date.now();
    if (time <= 0) throw new Error('Délai global de navigation atteint.');
    return time;
  };
  const name = `${label} : ${kind === 'home' ? 'Menu → Huit ateliers' : 'fil d’Ariane → Les ateliers'}`;
  try {
    if (kind === 'home') {
      stage = 'clic du menu';
      await page.locator('button[data-menu-toggle]').click({ timeout: remaining() });
      stamp('menuClickMs');
      const dialog = page.locator('#sommaire[role="dialog"][aria-label="Menu"]');
      stage = 'ouverture complète du menu';
      await page.locator('#sommaire[data-state="open"]').waitFor({ state: 'visible', timeout: remaining() });
      stamp('menuOpenMs');
      stage = 'clic Huit ateliers';
      await dialog.getByRole('link', { name: 'Huit ateliers', exact: true }).click({ timeout: remaining() });
    } else {
      stage = 'clic du fil d’Ariane';
      await page.locator('main nav[aria-label="Fil d’Ariane"]').getByRole('link', { name: 'Les ateliers', exact: true }).click({ timeout: remaining() });
    }
    stamp('destinationClickMs');
    stage = 'contenu et couches de destination';
    await page.waitForFunction(navigationDom, { kind, wait: true, requireHeader: false }, { polling: 100, timeout: remaining() });
    stamp('contentReadyMs');
    // The header intentionally retreats after scrolling down. Prove it can be
    // recalled by the public pointer interaction instead of requiring it to stay visible.
    // Cross the top-band boundary even if the pointer was previously near the top.
    remaining();
    stage = 'rappel du header';
    await page.mouse.move(8, 120);
    await page.mouse.move(8, 16);
    await page.waitForFunction(navigationDom, { kind, wait: true, requireHeader: true }, { polling: 100, timeout: remaining() });
    const elapsedMs = Date.now() - started;
    remaining();
    return { name, passed: true, detail: `Arrivée utilisable en ${elapsedMs} ms : destination, contenu visible, dialogue et couvertures retirés, inertie et verrous nettoyés, commandes du header accessibles au rappel du pointeur. Jalons depuis le début : ${JSON.stringify(timings)}.`, elapsedMs, timings };
  } catch (error) {
    const elapsedMs = Date.now() - started;
    // Capture diagnostics before a screenshot, which may finish after the UI recovers.
    // The failed result stays failed even when an animation completes afterwards.
    let timer;
    const state = await Promise.race([
      page.evaluate(navigationDom, { kind }).catch(() => ({ unavailable: true })),
      new Promise(resolveState => { timer = setTimeout(() => resolveState({ unavailable: true }), 1000); }),
    ]).finally(() => clearTimeout(timer));
    return { name, passed: false, elapsedMs, timings, detail: `Arrivée non confirmée dans le délai global de ${timeoutMs / 1000} s (${elapsedMs} ms). Étape : ${stage}. Jalons depuis le début : ${JSON.stringify(timings)}. DOM : ${JSON.stringify(state)}. ${errorSummary(error)}` };
  }
}

async function inspectNavigationJourney(browser, origin, kind, resultDir, report, exportRoot) {
  // Independent contexts prevent a stuck menu/route from contaminating the next journey.
  // This wide desktop reproduces the reported viewport; normal 1440px/mobile checks remain.
  const context = await browser.newContext({ viewport: { width: 1920, height: 855 }, deviceScaleFactor: 1,
    locale: 'fr-FR', reducedMotion: 'no-preference', serviceWorkers: 'block' });
  const label = `Bureau 1920×855 · ${kind === 'home' ? '/' : '/ateliers/stands-salons/'}`;
  const pageErrors = [];
  let page;
  try {
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if ((url.origin !== origin && !['data:', 'blob:'].includes(url.protocol)) || !['GET', 'HEAD'].includes(request.method())) {
        await route.abort('blockedbyclient'); return;
      }
      await route.continue();
    });
    page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => { if (pageErrors.length < 12) pageErrors.push(error.message.slice(0, 500)); });
    const response = await page.goto(`${origin}${kind === 'home' ? '/' : '/ateliers/stands-salons/'}`, { waitUntil: 'load', timeout: 30_000 });
    if (response?.status() !== 200) throw new Error(`Page de départ indisponible (HTTP ${response?.status() ?? 'absent'}).`);
    await page.waitForTimeout(1800);
    const skip = page.locator('button.trait-skip');
    if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1000); }
    const trace = await startNavigationTrace(page);
    const cpu = kind === 'home' ? await startNavigationCpuProfile(page, resultDir, { exportRoot }) : null;
    let check;
    try {
      trace.mark('before-journey');
      check = await inspectNavigation(page, kind, { label });
      trace.mark(check.passed ? 'journey-passed' : 'journey-failed');
      check.trace = trace.snapshot();
    } finally {
      trace.stop();
      if (cpu) report.notes.push(await cpu.stop());
    }
    report.checks.push(check);
    await takeScreenshot(page, resultDir, report, `navigation-${kind}`, `${label} · ${check.passed ? 'arrivée confirmée' : 'état après échec, voir diagnostic au délai'}`);
  } catch (error) {
    report.checks.push({ name: `${label} : préparation du parcours`, passed: false, detail: errorSummary(error) });
  } finally {
    if (pageErrors.length) report.checks.push({ name: `${label} : JavaScript du parcours`, passed: false, detail: uniqueSummary(pageErrors) });
    await context.close();
  }
}

async function inspectPage(browser, origin, route, device, resultDir, report, index) {
  const firstRoute = index === 0;
  const slug = `${index}-${device.name}`;
  const context = await browser.newContext({
    viewport: device.viewport, deviceScaleFactor: 1,
    isMobile: device.mobile, hasTouch: device.mobile,
    reducedMotion: device.reduced ? 'reduce' : 'no-preference',
    locale: 'fr-FR', serviceWorkers: 'block',
    ...(firstRoute ? { recordVideo: { dir: join(resultDir, 'videos'), size: device.name === 'desktop' ? { width: 720, height: 450 } : device.viewport } } : {}),
  });
  const failures = [], pageErrors = [], consoleErrors = [], blocked = new Set();
  let abortedMedia = 0;
  await context.route('**/*', async requestRoute => {
    const request = requestRoute.request();
    const url = new URL(request.url());
    if ((url.origin !== origin && !['data:', 'blob:'].includes(url.protocol)) || !['GET', 'HEAD'].includes(request.method())) {
      blocked.add(url.origin); await requestRoute.abort('blockedbyclient'); return;
    }
    await requestRoute.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  page.on('pageerror', error => pageErrors.push(error.message.slice(0, 500)));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 500)); });
  page.on('response', response => {
    if (response.url().startsWith(`${origin}/`) && response.status() >= 400) failures.push(`${response.status()} ${new URL(response.url()).pathname}`);
  });
  page.on('requestfailed', request => {
    if (!request.url().startsWith(`${origin}/`)) return;
    const reason = request.failure()?.errorText ?? 'échec';
    if (request.resourceType() === 'media' && reason.includes('ERR_ABORTED')) { abortedMedia++; return; }
    if (!reason.includes('ERR_ABORTED')) failures.push(`${reason} ${new URL(request.url()).pathname}`);
  });
  const label = `${route} · ${device.name}`;
  try {
    const response = await page.goto(`${origin}${route}`, { waitUntil: 'load', timeout: 30_000 });
    report.checks.push({ name: `${label} : page`, passed: response?.status() === 200, detail: `HTTP ${response?.status() ?? 'absent'}` });
    await page.waitForTimeout(device.reduced ? 600 : 1800);
    const skip = page.locator('button.trait-skip');
    if (await skip.isVisible().catch(() => false)) {
      await skip.click(); await page.waitForTimeout(1000);
    }
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]));
    await scrollToProgress(page, 0);
    if (firstRoute || device.name === 'desktop') await takeScreenshot(page, resultDir, report, `${slug}-haut`, `${label} · haut de page`);
    if (firstRoute && !device.reduced) {
      await scrollToProgress(page, 0.5);
      await takeScreenshot(page, resultDir, report, `${slug}-milieu`, `${label} · milieu du parcours`);
      await scrollToProgress(page, 1);
      await takeScreenshot(page, resultDir, report, `${slug}-bas`, `${label} · bas de page`);
    } else {
      await scrollToProgress(page, 1);
    }
    const metrics = await page.evaluate(() => ({
      title: document.title.trim(),
      headings: [...document.querySelectorAll('h1')].map(e => (e.textContent ?? '').trim()).filter(Boolean),
      overflow: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0) - innerWidth,
      brokenImages: [...document.images].filter(image => image.currentSrc && image.complete && image.naturalWidth === 0 && image.getBoundingClientRect().width > 0)
        .map(image => image.getAttribute('src')).slice(0, 12),
      links: [...document.querySelectorAll('main a[href], header a[href], footer a[href]')]
        .map(anchor => anchor.href).filter(href => href.startsWith(location.origin + '/')).slice(0, 100),
    }));
    report.checks.push(
      { name: `${label} : titre`, passed: metrics.title.length > 0, detail: metrics.title || 'Titre de document vide.' },
      { name: `${label} : h1`, passed: metrics.headings.length > 0, detail: metrics.headings.slice(0, 3).join(' ; ') || 'Aucun h1 non vide.' },
      { name: `${label} : largeur`, passed: metrics.overflow <= 2, detail: `Débordement horizontal : ${metrics.overflow}px.` },
      { name: `${label} : images`, passed: metrics.brokenImages.length === 0, detail: metrics.brokenImages.join(' ; ') || 'Aucune image chargée en échec.' },
    );
    if (firstRoute && !device.reduced) {
      await scrollToProgress(page, 0);
      const menuCheck = await inspectMenu(page, label);
      if (menuCheck) report.checks.push(menuCheck);
      else report.notes.push(`${label} : aucun bouton de menu identifié, interaction non testée.`);
    }
    if (firstRoute && device.name === 'desktop') {
      const urls = [...new Set(metrics.links.map(href => new URL(href).pathname))].slice(0, 20);
      for (const path of urls) {
        const response = await context.request.head(`${origin}${path}`, { timeout: 10_000 });
        if (response.status() >= 400) failures.push(`${response.status()} lien ${path}`);
      }
      report.notes.push(`${urls.length} destinations internes vérifiées en lecture seule.`);
    }
    report.checks.push(
      { name: `${label} : JavaScript`, passed: pageErrors.length === 0, detail: uniqueSummary(pageErrors) || 'Aucune exception non gérée.' },
      { name: `${label} : ressources`, passed: failures.length === 0, detail: uniqueSummary(failures) || 'Aucune ressource interne en échec.' },
    );
    if (consoleErrors.length) report.notes.push(`${label} : console — ${uniqueSummary(consoleErrors)}`);
  } catch (error) {
    report.checks.push({ name: `${label} : parcours`, passed: false, detail: errorSummary(error) });
  } finally {
    if (blocked.size) report.notes.push(`${label} : destinations externes non consultées — ${[...blocked].slice(0, 8).join(', ')}.`);
    if (abortedMedia) report.notes.push(`${label} : ${abortedMedia} chargement(s) média interrompu(s) par le navigateur, sans erreur HTTP ; non comptés comme échecs.`);
    const video = page.video();
    await context.close();
    if (video) {
      const absolute = await video.path();
      report.videos.push({ path: relative(resultDir, absolute), label: `${label} · enregistrement du parcours` });
    }
  }
}

export async function verify({ workdir = process.env.ATELIER_WORKSPACE || '/workspace', resultDir = process.env.ATELIER_RESULTS || '/results', paths, profile } = {}) {
  const report = {
    passed: false, checks: [], screenshots: [], videos: [],
    notes: [
      'Chromium automatisé : bureau 1440×900, mobile 390×844, puis mobile avec mouvement réduit.',
      'La vidéo de bureau est enregistrée en 720×450 pour limiter l’encodage ; le viewport et les captures restent en 1440×900.',
      'L’émulation mobile ne mesure pas les performances GPU d’un vrai iPhone ; aucune garantie de fluidité matérielle n’est déduite des captures.',
      'Vérification hors réseau : aucun message envoyé, liens externes non consultés ; des champs synthétiques sont utilisés uniquement avec le profil contact.',
    ],
  };
  await mkdir(resultDir, { recursive: true });
  await mkdir(join(resultDir, 'screenshots'), { recursive: true });
  await mkdir(join(resultDir, 'videos'), { recursive: true });
  let server, browser;
  try {
    report.profile = parseVerificationProfile(profile === undefined ? process.env.ATELIER_VERIFY_PROFILE : profile);
    const routes = parsePaths(paths === undefined ? process.env.ATELIER_PATHS : JSON.stringify(paths));
    const packageInfo = JSON.parse(await readFile(join(workdir, 'package.json'), 'utf8'));
    if (packageInfo.scripts?.typecheck !== 'next typegen && tsc --noEmit' || packageInfo.scripts?.build !== 'next build') {
      throw new Error('Les commandes du projet ont changé : actualiser le vérificateur depuis le dépôt de confiance.');
    }
    report.checks.push(await runCheck('typecheck', workdir, resultDir, 300_000));
    const build = await runCheck('build', workdir, resultDir, 600_000);
    report.checks.push(build);
    if (build.passed) {
      const exportRoot = join(workdir, 'out');
      if (!(await lstat(exportRoot)).isDirectory()) throw new Error('Le build n’a pas produit le dossier statique out/.');
      server = createStaticServer(exportRoot);
      await new Promise((resolveServer, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolveServer); });
      const origin = `http://127.0.0.1:${server.address().port}`;
      const playwrightModule = process.env.ATELIER_PLAYWRIGHT_MODULE;
      const { chromium } = await import(playwrightModule ? pathToFileURL(resolve(playwrightModule)).href : 'playwright');
      browser = await chromium.launch({
        headless: true,
        ...(process.env.ATELIER_BROWSER_EXECUTABLE ? { executablePath: process.env.ATELIER_BROWSER_EXECUTABLE } : {}),
        args: ['--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      });
      report.notes.push(`Versions de vérification : Node ${process.version}, Chromium ${browser.version()}.`);
      if (report.profile === 'essentiels') {
        report.notes.push('Profil Essentiels : les trois couples texte–dessin en bureau 1440×900, mobile 360×844 et mouvement réduit 320×844 sont capturés en priorité. Neuf JPEG ciblés, puis les arrivées de navigation et les vues générales, dans une limite totale de douze images. Tous les contrôles standard restent exécutés.');
        report.notes.push('Les pauses sont observées pendant 700 ms après convergence de la géométrie et des variables CSS rendues ; aucune comparaison de pixels ni mesure de fluidité matérielle. Les passages aller et retour sont enregistrés sur la vidéo de bureau.');
        for (const variant of ['desktop', 'mobile', 'mobile-reduit']) await inspectEssentielsJourney(browser, origin, variant, resultDir, report);
      }
      if (report.profile === 'contact') {
        report.notes.push('Profil contact : ouverture, brouillon, validation et relecture avec données synthétiques, sans activer de lien mailto. Captures contact prioritaires dans la limite de douze images ; tous les contrôles standard restent exécutés.');
        await inspectContactJourneys(browser, origin, resultDir, report, takeScreenshot);
      }
      report.notes.push(`Deux navigations réelles en bureau 1920×855 : menu de l’accueil vers #ateliers, puis fiche Stands de salon vers /ateliers/. Délai global de 10 s par interaction, contextes indépendants. ${report.profile !== 'standard' ? 'Leurs captures suivent les vues du profil ciblé.' : 'Les captures de ces arrivées sont prioritaires dans la limite de huit images.'}`);
      for (const kind of ['home', 'breadcrumb']) await inspectNavigationJourney(browser, origin, kind, resultDir, report, exportRoot);
      const devices = [
        { name: 'desktop', viewport: { width: 1440, height: 900 }, mobile: false, reduced: false },
        { name: 'mobile', viewport: { width: 390, height: 844 }, mobile: true, reduced: false },
        { name: 'mobile-reduit', viewport: { width: 390, height: 844 }, mobile: true, reduced: true },
      ];
      for (let index = 0; index < routes.length; index++) {
        for (const device of devices) await inspectPage(browser, origin, routes[index], device, resultDir, report, index);
      }
    } else report.notes.push('Captures et vidéo non réalisées : le build a échoué.');
    report.passed = report.checks.length > 0 && report.checks.every(check => check.passed);
  } catch (error) {
    await writeFile(join(resultDir, 'verification-error.log'), String(error.stack ?? error).slice(-MAX_LOG));
    report.checks.push({ name: 'Vérification cloud', passed: false, detail: errorSummary(error) });
  } finally {
    await browser?.close().catch(() => {});
    if (server) await new Promise(resolveServer => server.close(resolveServer));
    await writeFile(join(resultDir, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  }
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = await verify();
    process.stdout.write(`Vérification : ${report.passed ? 'réussie' : 'échec'}, ${report.screenshots.length} captures.\n`);
    process.exitCode = report.passed ? 0 : 1;
  } catch (error) {
    process.stderr.write(`Vérification impossible : ${String(error.message ?? error).slice(0, 1000)}\n`);
    process.exitCode = 1;
  }
}
