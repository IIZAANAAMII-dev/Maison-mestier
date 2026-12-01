import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { pathToFileURL } from 'node:url';
import { EventEmitter } from 'node:events';
import { createStaticServer, startNavigationCpuProfile, startNavigationTrace, inspectNavigation, inspectEssentiels, essentielsDom, essentielsStable, parsePaths, parseVerificationProfile, parseRange, resolveStaticFile, verify } from './verify.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'mestier-static-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'export', 'ateliers'), { recursive: true });
  await writeFile(join(root, 'export', 'index.html'), '<h1>Maison Mestier</h1>');
  await writeFile(join(root, 'export', 'ateliers', 'index.html'), '<h1>Ateliers</h1>');
  await writeFile(join(root, 'export', 'film.mp4'), '0123456789');
  await writeFile(join(root, 'secret.txt'), 'must never be served');
  await writeFile(join(root, 'export', '.env'), 'must never be served');
  await symlink(join(root, 'secret.txt'), join(root, 'export', 'outside.txt'));
  return { root, exported: join(root, 'export') };
}

function rawRequest(port, path, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolveResult, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path, method, headers }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => resolveResult({ status: response.statusCode, headers: response.headers, body }));
    });
    req.on('error', reject); req.end();
  });
}

test('the verification route list accepts only bounded internal page paths', () => {
  assert.deepEqual(parsePaths(), ['/']);
  assert.deepEqual(parsePaths('["/", "/ateliers/stands-salons/", "/la-maison"]'), ['/', '/ateliers/stands-salons/', '/la-maison']);
  for (const value of ['null', '{}', '[]', '["/","/a","/b","/c"]', '["https://example.com"]', '["//example.com"]', '["/../"]', '["/%2e%2e/"]', '["/a?x=1"]', '["/a//b"]', '["/a b"]', '[5]']) {
    assert.throws(() => parsePaths(value));
  }
});

test('static resolver serves export routes but rejects escapes, dotfiles and symlinks outside the export', async t => {
  const { exported } = await fixture(t);
  assert.match((await resolveStaticFile(exported, '/')).path, /index\.html$/);
  assert.match((await resolveStaticFile(exported, '/ateliers/?x=1')).path, /ateliers\/index\.html$/);
  for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/.env', '/%2eenv', '/outside.txt', '/a\\..\\secret.txt', '/%00', '/%zz', '//secret.txt']) {
    assert.equal(await resolveStaticFile(exported, path), null, path);
  }
});

test('media ranges support regular, open and suffix requests while rejecting malformed or unsatisfiable ranges', () => {
  assert.equal(parseRange(undefined, 10), null);
  assert.deepEqual(parseRange('bytes=2-5', 10), { start: 2, end: 5 });
  assert.deepEqual(parseRange('bytes=8-', 10), { start: 8, end: 9 });
  assert.deepEqual(parseRange('bytes=-3', 10), { start: 7, end: 9 });
  assert.deepEqual(parseRange('bytes=0-999', 10), { start: 0, end: 9 });
  for (const value of ['bytes=10-', 'bytes=9-2', 'bytes=-0', 'bytes=-', 'bytes=1-2,4-5', 'items=0-3', 'bytes=999999999999999999-']) {
    assert.equal(parseRange(value, 10), false, value);
  }
  assert.equal(parseRange('bytes=0-', 0), false);
});

test('HTTP server serves valid pages and video ranges, and refuses writes and raw traversal', async t => {
  const { exported } = await fixture(t);
  const server = createStaticServer(exported);
  await new Promise(resolveServer => server.listen(0, '127.0.0.1', resolveServer));
  t.after(() => new Promise(resolveServer => server.close(resolveServer)));
  const port = server.address().port;
  const page = await rawRequest(port, '/ateliers/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-type'], /^text\/html/);
  assert.match(page.headers['x-robots-tag'], /noindex/);
  const ranged = await rawRequest(port, '/film.mp4', { headers: { Range: 'bytes=2-5' } });
  assert.equal(ranged.status, 206);
  assert.equal(ranged.body, '2345');
  assert.equal(ranged.headers['content-range'], 'bytes 2-5/10');
  assert.equal((await rawRequest(port, '/film.mp4', { headers: { Range: 'bytes=90-' } })).status, 416);
  const head = await rawRequest(port, '/', { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal(head.body, '');
  assert.equal((await rawRequest(port, '/', { method: 'POST' })).status, 405);
  for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/outside.txt', '/.env']) {
    const response = await rawRequest(port, path);
    assert.equal(response.status, 404, path);
    assert.doesNotMatch(response.body, /must never/);
  }
});

test('invalid verification configuration produces an explicit failed report before executing project code', async t => {
  const { root } = await fixture(t);
  const resultDir = join(root, 'results');
  const result = await verify({ workdir: '/does-not-exist', resultDir, paths: ['https://example.com/'] });
  assert.equal(result.passed, false);
  assert.equal(result.checks.length, 1);
  assert.match(result.checks[0].detail, /Route de vérification invalide/);
  assert.deepEqual(JSON.parse(await readFile(join(resultDir, 'verification.json'), 'utf8')), result);
});

test('the verification profile is validated before running project code', async t => {
  assert.equal(parseVerificationProfile(), 'standard');
  assert.equal(parseVerificationProfile('essentiels'), 'essentiels');
  assert.equal(parseVerificationProfile('contact'), 'contact');
  for (const value of ['', 'Essentiels', 'standard\n', null, {}, '--env=SECRET']) assert.throws(() => parseVerificationProfile(value), /Profil/);
  const { root } = await fixture(t);
  const result = await verify({ workdir: '/does-not-exist', resultDir: join(root, 'invalid-profile'), profile: 'unknown' });
  assert.equal(result.passed, false);
  assert.equal(result.checks.length, 1);
  assert.match(result.checks[0].detail, /Profil de vérification invalide/);
  await assert.rejects(inspectEssentiels({}, { variant: 'unknown' }), /Variante/);
});

test('pause observations tolerate subpixel rounding but reject ongoing movement and hidden content', () => {
  const before = { ready: true, index: 1, motion: { scroll: 100, progress: 0.24, geometry: [10, 20, 100, 80], sheen: [1, 0, 0, 1, 20, 0], halo: 0.9 } };
  const tiny = structuredClone(before); tiny.motion.geometry[1] += 0.2;
  assert.equal(essentielsStable(before, tiny), true);
  for (const mutate of [s => { s.motion.geometry[0] += 2; }, s => { s.motion.progress += 0.02; }, s => { s.motion.sheen[4] += 3; }, s => { s.motion.halo -= 0.2; }, s => { s.ready = false; }]) {
    const changed = structuredClone(before); mutate(changed);
    assert.equal(essentielsStable(before, changed), false);
  }
});

test('navigation deadlines and kinds are validated before any browser interaction', async () => {
  for (const [kind, timeoutMs] of [['other', 1000], ['home', 0], ['home', 10_001], ['breadcrumb', NaN]]) {
    await assert.rejects(inspectNavigation({}, kind, { timeoutMs }), /invalide/);
  }
});

test('CPU profiling survives DOM loss and saves only bounded dominant local bundles beside the full profile', async t => {
  const { root, exported } = await fixture(t);
  const output = join(root, 'results'), chunks = join(exported, '_next', 'static', 'chunks');
  await mkdir(output); await mkdir(chunks, { recursive: true });
  await writeFile(join(chunks, 'app.js'), 'function sampleDrawing() {}');
  await writeFile(join(chunks, 'oversized.js'), Buffer.alloc(5_000_001, 32));
  await symlink(join(root, 'secret.txt'), join(chunks, 'escape.js'));
  const frame = (id, name, url) => ({ id, callFrame: { functionName: name, scriptId: String(id), url, lineNumber: 2, columnNumber: 17 } });
  let profile = { startTime: 0, endTime: 2_000_000, nodes: [
    frame(1, 'sampleDrawing', 'http://fixture.test/_next/static/chunks/app.js?query=excluded'),
    frame(2, 'compile', 'http://fixture.test/_next/static/chunks/oversized.js'),
    frame(3, 'outside', 'http://fixture.test/_next/static/chunks/escape.js'),
    frame(4, 'fourth', 'http://fixture.test/_next/static/chunks/fourth.js'),
    frame(5, 'external', 'https://external.test/_next/static/chunks/external.js'),
  ], samples: [5, 1, 2, 3, 4], timeDeltas: [1_000_000, 400_000, 300_000, 200_000, 100_000] };
  const commands = [];
  let detached = 0;
  const page = new EventEmitter();
  page.url = () => 'http://fixture.test/';
  page.evaluate = () => { throw new Error('The renderer DOM is unavailable'); };
  page.context = () => ({ newCDPSession: async () => ({
    send: async (method, params) => { commands.push([method, params]); return method === 'Profiler.stop' ? { profile } : {}; },
    detach: async () => { detached++; },
  }) });
  const cpu = await startNavigationCpuProfile(page, output, { exportRoot: exported });
  const note = await cpu.stop();
  assert.deepEqual(JSON.parse(await readFile(join(output, 'navigation-home.cpuprofile'), 'utf8')), profile);
  assert.equal(await readFile(join(output, 'profil-sources', '_next', 'static', 'chunks', 'app.js'), 'utf8'), 'function sampleDrawing() {}');
  for (const file of ['oversized', 'escape', 'fourth', 'external']) {
    await assert.rejects(readFile(join(output, 'profil-sources', '_next', 'static', 'chunks', `${file}.js`)), { code: 'ENOENT' });
  }
  assert.match(note, /sampleDrawing .*app\.js:3:18\) 400 ms/);
  assert.match(note, /1 bundle\(s\).*2 source\(s\)/);
  assert.doesNotMatch(note, /query=excluded|external\.test/);
  assert.equal(await cpu.stop(), note);
  assert.deepEqual(commands.map(([method]) => method), ['Profiler.enable', 'Profiler.setSamplingInterval', 'Profiler.start', 'Profiler.stop']);
  assert.deepEqual(commands[1][1], { interval: 2000 });
  assert.equal(detached, 1);
  assert.equal(page.listenerCount('crash'), 0);

  const tooLarge = join(root, 'large-results'); await mkdir(tooLarge);
  profile = { ...profile, nodes: [frame(1, 'x'.repeat(2_000_001), '')] };
  const limited = await startNavigationCpuProfile(page, tooLarge);
  assert.match(await limited.stop(), /indisponible.*supérieur à 2 Mo/);
  await assert.rejects(readFile(join(tooLarge, 'navigation-home.cpuprofile')), { code: 'ENOENT' });
});

test('CPU profiling has a host watchdog, reports crash and timeout, and cancels late CDP setup or results', async t => {
  const { root } = await fixture(t);
  const output = join(root, 'results'); await mkdir(output);
  let resolveStop, detached = 0, stops = 0;
  const delayed = new Promise(resolve => { resolveStop = resolve; });
  const page = new EventEmitter();
  page.url = () => 'http://fixture.test/';
  page.context = () => ({ newCDPSession: async () => ({
    send: async method => { if (method === 'Profiler.stop') { stops++; return delayed; } return {}; },
    detach: async () => { detached++; },
  }) });
  const cpu = await startNavigationCpuProfile(page, output, { commandTimeoutMs: 20, durationLimitMs: 20 });
  page.emit('crash');
  await new Promise(resolve => setTimeout(resolve, 70));
  const note = await cpu.stop();
  assert.match(note, /indisponible.*arrêt : délai hôte dépassé/);
  assert.match(note, /collecte bornée.*crash du renderer/);
  assert.equal(stops, 1); assert.equal(detached, 1); assert.equal(page.listenerCount('crash'), 0);
  resolveStop({ profile: { nodes: [], samples: [], timeDeltas: [], startTime: 0, endTime: 1 } });
  await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(readFile(join(output, 'navigation-home.cpuprofile')), { code: 'ENOENT' });

  let attach, lateDetached = 0, lateCommands = 0;
  page.context = () => ({ newCDPSession: () => new Promise(resolve => { attach = resolve; }) });
  const pending = await startNavigationCpuProfile(page, output, { commandTimeoutMs: 20 });
  assert.match(await pending.stop(), /démarrage CDP non confirmé/);
  attach({ send: async () => { lateCommands++; }, detach: async () => { lateDetached++; } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(lateCommands, 0); assert.equal(lateDetached, 1); assert.equal(page.listenerCount('crash'), 0);
});

test('the bounded trace survives document loss, excludes fields and URL parameters, and releases its navigation listener', async () => {
  const page = new EventEmitter(), frame = { url: () => 'http://fixture.test/ateliers/?private=hidden' };
  let receive;
  page.mainFrame = () => frame;
  page.exposeBinding = async (_name, callback) => { receive = callback; };
  page.addInitScript = async () => {};
  page.evaluate = async () => {};
  const trace = await startNavigationTrace(page);
  receive({ frame }, { event: 'dom', url: 'http://fixture.test/?private=hidden#ateliers', scrollY: 10, menuState: 'opening', input: 'private-input', storage: 'private-storage' });
  receive({ frame: {} }, { event: 'dom', menuState: 'foreign-frame' });
  page.emit('framenavigated', frame);
  page.evaluate = async () => { throw new Error('Document unavailable'); };
  trace.mark('menu-failed');
  assert.ok(trace.snapshot().events.some(event => event.event === 'navigation' && event.url === '/ateliers/'));
  assert.ok(trace.snapshot().events.some(event => event.menuState === 'opening'));
  for (let i = 0; i < 80; i++) receive({ frame }, { event: 'dom', scrollY: i });
  const now = Date.now;
  Date.now = () => now() + 16_000;
  try {
    receive({ frame }, { event: 'dom', scrollY: 999 });
    page.emit('crash');
    trace.mark('menu-failed');
  } finally { Date.now = now; }
  const snapshot = trace.snapshot();
  assert.equal(snapshot.events.length, 24);
  assert.ok(snapshot.dropped > 0);
  assert.equal(snapshot.events[0].menuState, 'opening');
  assert.equal(snapshot.lastState.scrollY, 79);
  assert.equal(snapshot.events.at(-1).event, 'menu-failed');
  assert.ok(snapshot.events.at(-1).ms >= 15_000);
  assert.ok(snapshot.events.some(event => event.event === 'renderer-crash'));
  assert.doesNotMatch(JSON.stringify(snapshot), /private|foreign-frame/);
  trace.stop();
  assert.equal(page.listenerCount('framenavigated'), 0);
  assert.equal(page.listenerCount('crash'), 0);
  trace.mark('too-late');
  assert.deepEqual(trace.snapshot(), snapshot);
});

test('one deadline covers menu opening, clicking and arrival; late recovery cannot turn a failure into success', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const page = (arrivalTime, stuck = false) => {
    const spend = (duration, options) => {
      if (duration > options.timeout) { t.mock.timers.setTime(Date.now() + options.timeout); throw new Error('Timed out'); }
      t.mock.timers.setTime(Date.now() + duration);
    };
    const link = { click: async options => spend(2000, options) };
    return {
      locator: selector => selector === 'button[data-menu-toggle]' ? { click: async options => spend(1000, options) }
        : selector.includes('data-state') ? { waitFor: async options => spend(3000, options) }
          : { getByRole: () => link },
      mouse: { move: async () => {} },
      waitForFunction: async (_fn, args, options) => { spend(args.requireHeader ? 50 : arrivalTime, options); if (stuck) throw new Error('Timed out'); },
      // The diagnostic may already observe a recovered page. The expired wait must still fail.
      evaluate: async () => ({ url: '/#ateliers', ready: true }),
    };
  };
  assert.equal((await inspectNavigation(page(2000), 'home')).passed, true);
  const expired = await inspectNavigation(page(5000), 'home');
  assert.equal(expired.passed, false);
  assert.equal(expired.elapsedMs, 10_000);
  assert.match(expired.detail, /"ready":true/);
  assert.equal((await inspectNavigation(page(500, true), 'home')).passed, false);
});

test('an auto-hidden header must become accessible through a real pointer recall', async () => {
  for (const canRecall of [true, false]) {
    const moves = [];
    const link = { click: async () => {} };
    const page = {
      locator: () => ({ ...link, waitFor: async () => {}, getByRole: () => link }),
      mouse: { move: async (x, y) => { moves.push([x, y]); } },
      waitForFunction: async (_fn, args) => {
        if (!args.requireHeader) return; // The gallery is ready while the header is intentionally away.
        assert.ok(moves.some(([, y]) => y >= 96) && moves.at(-1)[1] < 96);
        if (!canRecall) throw new Error('Header unavailable');
      },
      evaluate: async () => ({ url: '/#ateliers', headerAway: true, headerReleased: true, headerVisible: false }),
    };
    const result = await inspectNavigation(page, 'home');
    assert.equal(result.passed, canRecall);
    if (!canRecall) assert.match(result.detail, /"headerAway":true/);
  }
});

test('Essentiels journeys inspect real rendered pairs, reverse scroll, tall mobile framing and reduced drawings', async t => {
  let chromium;
  try {
    const module = process.env.ATELIER_PLAYWRIGHT_MODULE;
    ({ chromium } = await import(module ? pathToFileURL(module).href : 'playwright'));
  } catch (error) {
    if (process.env.ATELIER_PLAYWRIGHT_MODULE || error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    t.skip('Playwright absent ; utiliser ATELIER_PLAYWRIGHT_MODULE pour les fixtures UI.'); return;
  }
  const { exported } = await fixture(t);
  await writeFile(join(exported, 'index.html'), `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    * { box-sizing:border-box; } body { margin:0; font:18px sans-serif; } .before { height:1200px; } .after { height:1400px; }
    #essentiels { position:relative; } .ne-track { height:500vh; } .ne-stage { position:sticky; top:0; height:100vh; }
    .ne-laque { position:absolute; inset:0; background:#181818; z-index:-1; }
    .ne-laque::after { content:''; position:absolute; inset:0; transform:translateX(0px); }
    .ne-item { position:absolute; inset:0; list-style:none; color:white; }
    .ne-copy { position:absolute; left:80px; top:200px; width:400px; }
    .ne-fig { position:absolute; right:80px; top:180px; width:400px; height:300px; }
    .dessin { width:100%; height:100%; } .dessin path { fill:none; stroke:white; stroke-width:2; stroke-dasharray:100; stroke-dashoffset:0; }
    @media(max-width:899px), (prefers-reduced-motion:reduce) {
      .ne-track { height:auto; } .ne-stage { position:relative; height:auto; }
      .ne-item { position:relative; height:620px; }
      .ne-copy { left:24px; right:24px; top:80px; width:auto; }
      .ne-fig { left:24px; right:24px; top:280px; width:auto; height:250px; }
      .tall .ne-item { height:1000px; } .tall .ne-fig { top:450px; height:400px; }
    }
  </style></head><body><div class="before"></div><section id="essentiels"><div class="ne-track"><div class="ne-stage"><div class="ne-laque"></div>
    ${[1, 2, 3].map(i => `<li class="ne-item"><div class="ne-copy"><h3 class="ne-statement">Essentiel ${i}</h3><p class="ne-plain">Un texte d’usage lisible ${i}.</p></div><div class="ne-fig"><svg class="dessin" viewBox="0 0 100 100"><path data-o="0" d="M10 10 L90 10 L90 90"/></svg></div></li>`).join('')}
  </div></div></section><div class="after"></div><script>
    const params = new URL(location.href).searchParams;
    if (params.has('tall')) document.body.classList.add('tall');
    if (params.has('unfinished')) document.querySelector('.dessin path').style.strokeDashoffset = '50px';
    if (params.has('hidden')) document.querySelector('.ne-plain').style.opacity = '0';
    const section = document.querySelector('#essentiels'), track = section.querySelector('.ne-track');
    function draw() {
      const flow = matchMedia('(max-width:899px), (prefers-reduced-motion:reduce)').matches;
      const p = (scrollY - (track.getBoundingClientRect().top + scrollY)) / Math.max(1, track.clientHeight-innerHeight);
      section.style.setProperty('--ne-p', flow ? '1' : String(p));
      section.querySelectorAll('.ne-item').forEach((item,i) => {
        const shown = flow || (p>=0 && p<1 && i===(p<.27?0:p<.495?1:2));
        item.querySelector('.ne-copy').style.opacity = shown ? '1' : '0';
        item.querySelector('.ne-fig').style.opacity = shown ? '1' : '0';
      });
    }
    addEventListener('scroll',draw); draw();
  </script></body></html>`);
  const server = createStaticServer(exported);
  await new Promise(resolveServer => server.listen(0, '127.0.0.1', resolveServer));
  t.after(() => new Promise(resolveServer => server.close(resolveServer)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true,
    ...(process.env.ATELIER_BROWSER_EXECUTABLE ? { executablePath: process.env.ATELIER_BROWSER_EXECUTABLE } : {}), args: ['--no-sandbox'] });
  t.after(() => browser.close());
  await t.test('desktop captures all three states and restores each state after slow, fast and exit crossings', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage(); await page.goto(origin);
      const captures = [];
      const result = await inspectEssentiels(page, { variant: 'desktop', capture: async (index, snapshot) => captures.push([index, snapshot.title]) });
      assert.equal(result.checks.length, 6);
      assert.ok(result.checks.every(check => check.passed), JSON.stringify(result.checks));
      assert.deepEqual(captures, [[0, 'Essentiel 1'], [1, 'Essentiel 2'], [2, 'Essentiel 3']]);
    } finally { await context.close(); }
  });
  await t.test('a tall mobile pair is explicitly framed as one bounded element, with its title and drawing', async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 844 }, isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage(); await page.goto(origin + '/?tall');
      const captured = [];
      const result = await inspectEssentiels(page, { variant: 'mobile', capture: async (index, snapshot) => {
        captured.push(snapshot.fullItem);
        if (index === 0) {
          const png = await page.locator('#essentiels .ne-item').nth(index).screenshot({ type: 'png' });
          assert.equal(png.readUInt32BE(16), 360); assert.equal(png.readUInt32BE(20), 1000);
        }
      } });
      assert.ok(result.checks.every(check => check.passed), JSON.stringify(result.checks));
      assert.deepEqual(captured, [true, true, true]);
      assert.equal(result.notes.length, 3);
    } finally { await context.close(); }
  });
  await t.test('reduced mode rejects unfinished strokes and a hidden usage paragraph', async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 844 }, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      for (const bug of ['', 'unfinished', 'hidden']) {
        await page.goto(origin + '/?' + bug);
        await page.locator('#essentiels .ne-item').first().scrollIntoViewIfNeeded();
        const state = await page.evaluate(essentielsDom, { index: 0, flow: true, reduced: true });
        assert.equal(state.ready, !bug, JSON.stringify(state));
        if (bug === 'unfinished') assert.ok(state.unfinishedPaths > 0);
      }
    } finally { await context.close(); }
  });
  assert.equal(browser.contexts().length, 0);
});

test('real browser navigation checks reject changed URLs whose UI is still blocked or incomplete', async t => {
  let chromium;
  try {
    const module = process.env.ATELIER_PLAYWRIGHT_MODULE;
    ({ chromium } = await import(module ? pathToFileURL(module).href : 'playwright'));
  } catch (error) {
    if (process.env.ATELIER_PLAYWRIGHT_MODULE || error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    t.skip('Playwright absent ; utiliser ATELIER_PLAYWRIGHT_MODULE pour les fixtures UI.'); return;
  }
  const { exported } = await fixture(t);
  const common = `<style>
    body { margin:0; font:18px sans-serif; } header { height:50px; } header[data-away] { transform:translateY(-88px); } main { min-height:1000px; padding:20px; }
    #sommaire { position:fixed; inset:60px auto auto 20px; width:400px; height:180px; background:white; z-index:20; }
    .gx-canvas { position:absolute; top:180px; left:20px; } .gx-hit { position:absolute; top:180px; left:20px; width:180px; height:100px; }
    .gx-room { margin-top:140px; } .mm-route__panel { position:fixed; inset:0; background:black; z-index:30; }
  </style><header><button data-menu-toggle>Menu</button></header><div class="mm-route__panel" hidden></div>`;
  await writeFile(join(exported, 'index.html'), `${common}
    <div id="sommaire" role="dialog" aria-label="Menu" hidden><a href="/#ateliers">Huit ateliers</a><input value="private-field-must-not-appear"></div>
    <main><h1>Maison Mestier</h1><section data-section="ateliers" data-gx="monde" hidden>
      <h3 id="atelier-name">Stands de salon</h3><div class="gx-canvas"><canvas width="180" height="100"></canvas></div>
      <a class="gx-hit" data-on href="/ateliers/stands-salons/" aria-label="Carte Stands de salon"></a>
      <div class="gx-room" data-on aria-hidden="false" aria-labelledby="atelier-name"><p class="gx-room-go"><a href="/ateliers/stands-salons/">Ouvrir l’atelier</a></p></div>
    </section></main><script>
      const bug = new URL(location.href).searchParams.get('bug');
      const toggle = document.querySelector('button'), dialog = document.querySelector('#sommaire'), main = document.querySelector('main');
      const header = document.querySelector('header');
      window.addEventListener('pointermove', event => { if (event.clientY < 96 && bug !== 'header-stuck') header.removeAttribute('data-away'); });
      toggle.onclick = () => { setTimeout(() => { dialog.hidden = false; dialog.dataset.state = 'open'; document.documentElement.setAttribute('data-menu-open',''); main.inert = true; }, bug === 'slow' ? 450 : 0); };
      dialog.querySelector('a').onclick = event => {
        event.preventDefault(); history.pushState(null,'','/#ateliers');
        setTimeout(() => {
          document.querySelector('section').hidden = false;
          const canvas = document.querySelector('canvas'); canvas.getContext('2d').fillRect(0,0,180,100);
          if (bug !== 'dialog') { dialog.hidden = true; dialog.removeAttribute('data-state'); }
          document.documentElement.removeAttribute('data-menu-open'); main.inert = false;
          if (bug === 'lock') { document.documentElement.setAttribute('data-scroll-locked',''); main.inert = true; }
          if (bug === 'title') document.querySelector('h3').style.opacity = '0';
          if (bug === 'card') canvas.style.display = 'none';
          if (bug === 'cta') document.querySelector('.gx-room-go').style.visibility = 'hidden';
          if (bug === 'mismatch') document.querySelector('.gx-hit').href = '/ateliers/digital/';
          if (bug === 'auto-hide' || bug === 'header-stuck') header.setAttribute('data-away','');
          if (bug === 'header-menu') header.setAttribute('data-menu','');
        }, bug === 'slow' ? 450 : 25);
      };
    </script>`);
  await mkdir(join(exported, 'ateliers/stands-salons'), { recursive: true });
  await writeFile(join(exported, 'ateliers/stands-salons/index.html'), `${common}<main>
    <nav aria-label="Fil d’Ariane"><a href="/ateliers/">Les ateliers</a></nav><h1>Stands de salon</h1></main>
    <script>const stuck = new URL(location.href).searchParams.has('cover'); document.querySelector('main a').onclick = event => {
      event.preventDefault(); history.pushState(null,'','/ateliers/'); document.querySelector('h1').textContent = 'Huit ateliers.';
      document.querySelector('.mm-route__panel').hidden = !stuck;
    };</script>`);
  const server = createStaticServer(exported);
  await new Promise(resolveServer => server.listen(0, '127.0.0.1', resolveServer));
  t.after(() => new Promise(resolveServer => server.close(resolveServer)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true,
    ...(process.env.ATELIER_BROWSER_EXECUTABLE ? { executablePath: process.env.ATELIER_BROWSER_EXECUTABLE } : {}), args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const check = async (route, kind, timeoutMs = 1000) => {
    const context = await browser.newContext({ viewport: { width: 1920, height: 855 } });
    try {
      const page = await context.newPage();
      await page.goto(origin + route);
      return await inspectNavigation(page, kind, { timeoutMs });
    } finally { await context.close(); }
  };
  await t.test('accepts actual usable gallery and breadcrumb arrivals', async () => {
    assert.equal((await check('/', 'home')).passed, true);
    assert.equal((await check('/ateliers/stands-salons/', 'breadcrumb')).passed, true);
  });
  await t.test('accepts intentional header retreat only when pointer recall restores the controls', async () => {
    assert.equal((await check('/?bug=auto-hide', 'home')).passed, true);
    const stuck = await check('/?bug=header-stuck', 'home');
    assert.equal(stuck.passed, false);
    assert.match(stuck.detail, /"headerAway":true/);
    const menu = await check('/?bug=header-menu', 'home');
    assert.equal(menu.passed, false);
    assert.match(menu.detail, /"headerMenu":true/);
  });
  await t.test('rejects persistent dialog, inert/scroll locks and incomplete gallery despite the correct hash', async () => {
    for (const bug of ['dialog', 'lock', 'title', 'card', 'cta', 'mismatch']) {
      const result = await check(`/?bug=${bug}`, 'home');
      assert.equal(result.passed, false, bug);
      assert.match(result.detail, /"url":"\/#ateliers"/, bug);
      assert.doesNotMatch(result.detail, /private-field-must-not-appear/);
    }
  });
  await t.test('rejects a route whose covering panel remains after the URL and heading change', async () => {
    const result = await check('/ateliers/stands-salons/?cover=1', 'breadcrumb');
    assert.equal(result.passed, false);
    assert.match(result.detail, /mm-route__panel/);
  });
  await t.test('opening and arrival share one deadline', async () => {
    const result = await check('/?bug=slow', 'home', 800);
    assert.equal(result.passed, false);
    assert.match(result.detail, /délai global de 0.8 s/);
  });
  assert.equal(browser.contexts().length, 0);
});
