import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { createStaticServer, parsePaths, parseRange, resolveStaticFile, verify } from './verify.mjs';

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
