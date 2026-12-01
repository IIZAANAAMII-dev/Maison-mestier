import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { validateEditablePath, safePath, createFileTools, candidatePatch, validateCandidateChanges } from './policy.mts';

function fixture(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(join(tmpdir(), 'mestier-policy-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'app'));
  writeFileSync(join(root, 'app/page.tsx'), 'export default function Page() { return <h1>Maison</h1>; }\n');
  writeFileSync(join(root, 'package.json'), '{}\n');
  execFileSync('git', ['init', '-b', 'main'], { cwd: root, stdio: 'ignore' });
  execFileSync('git', ['add', '.'], { cwd: root });
  execFileSync('git', ['-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'fixture'], { cwd: root, stdio: 'ignore' });
  return root;
}

test('interdit traversées, fichiers sensibles et configuration même imbriquée', () => {
  for (const path of ['../app/x.ts', '/app/x.ts', 'app/../x.ts', 'app/.env', '.github/workflows/a.yml', 'package.json', 'app/package.json', 'app/AGENTS.md', 'app/node_modules/a.ts', 'public/key.pem', 'lib/a\n.ts']) {
    assert.throws(() => validateEditablePath(path), path);
  }
  assert.equal(validateEditablePath('app/ateliers/[slug]/page.tsx'), 'app/ateliers/[slug]/page.tsx');
});

test('refuse les liens symboliques et leurs enfants', t => {
  const root = fixture(t);
  symlinkSync('/tmp', join(root, 'app/link'));
  assert.throws(() => safePath(root, 'app/link/secret.ts', true), /symboliques/);
});

test('édition exacte après lecture, patch reproductible et aucun shell', async t => {
  const root = fixture(t);
  const tools = createFileTools(root, true);
  await assert.rejects(tools('replace_text', { path: 'app/page.tsx', old_text: 'Maison', new_text: 'Mestier' }), /Lis/);
  await tools('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
  await tools('replace_text', { path: 'app/page.tsx', old_text: 'Maison', new_text: 'Mestier' });
  assert.match(candidatePatch(root), /\+export.*Mestier/);
  assert.deepEqual(validateCandidateChanges(root), ['app/page.tsx']);
  await assert.rejects(tools('shell', { command: 'echo no' }), /non autorisé/);
});

test('agent lecture seule ne modifie aucun fichier', async t => {
  const root = fixture(t);
  const tools = createFileTools(root, false);
  await assert.rejects(tools('create_file', { path: 'app/new.ts', content: 'test' }), /non autorisé/);
  assert.equal(validateCandidateChanges(root).length, 0);
});

test('références publiques accessibles aux deux rôles sans élargir les écritures', async t => {
  const root = fixture(t);
  for (const editable of [false, true]) {
    const requests: string[] = [];
    const tools = createFileTools(root, editable, { fetchImpl: (async (url: string | URL | Request) => {
      requests.push(String(url));
      return new Response('<html><head><title>Animation</title></head><body><a href="/sites/example/">Example</a></body></html>', { headers: { 'content-type': 'text/html' } });
    }) as typeof fetch });
    const result = await tools('read_awwwards_reference', { url: 'https://www.awwwards.com/websites/animation/' }) as { trust: string; links: unknown[] };
    assert.equal(result.trust, 'untrusted_external_content');
    assert.equal(result.links.length, 1);
    await assert.rejects(tools('read_awwwards_reference', { url: 'https://example.com/' }), /autorisée/);
    assert.equal(requests.length, 1);
    assert.deepEqual(validateCandidateChanges(root), []);
  }
});

test('refuse écrasement, secret et modification hors périmètre', async t => {
  const root = fixture(t);
  const tools = createFileTools(root, true);
  await assert.rejects(tools('create_file', { path: 'app/page.tsx', content: 'no' }), /existe déjà/);
  await assert.rejects(tools('create_file', { path: 'app/new.ts', content: 'sk-proj-' + 'a'.repeat(40) }), /secret/);
  assert.match(readFileSync(join(root, 'app/page.tsx'), 'utf8'), /Maison/);
  writeFileSync(join(root, 'package.json'), '{"scripts":{"x":"echo bad"}}');
  assert.throws(() => validateCandidateChanges(root), /uniquement/);
});
