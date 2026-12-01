import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createStaticServer, inspectNavigation, parsePaths, parseRange, resolveStaticFile, verify } from './verify.mjs';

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

test('navigation deadlines and kinds are validated before any browser interaction', async () => {
  for (const [kind, timeoutMs] of [['other', 1000], ['home', 0], ['home', 10_001], ['breadcrumb', NaN]]) {
    await assert.rejects(inspectNavigation({}, kind, { timeoutMs }), /invalide/);
  }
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
