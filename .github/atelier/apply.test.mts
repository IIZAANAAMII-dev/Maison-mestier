import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifySourceRun } from './apply.mts';

const applyScript = fileURLToPath(new URL('./apply.mts', import.meta.url));

function fixture(t: { after: (fn: () => void) => void }) {
  const temporary = mkdtempSync(join(tmpdir(), 'mestier-apply-test-'));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  const root = join(temporary, 'repo');
  const artifact = join(temporary, 'artifact');
  mkdirSync(join(root, 'app'), { recursive: true });
  mkdirSync(artifact);
  const before = 'export default function Page() { return <h1>Maison</h1>; }\n';
  const after = 'export default function Page() { return <h1>Maison Mestier</h1>; }\n';
  writeFileSync(join(root, 'app/page.tsx'), before);
  const git = (...args: string[]) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  });
  git('init', '-b', 'main');
  git('add', '--', 'app/page.tsx');
  git('-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'fixture');
  const baseSha = git('rev-parse', 'HEAD').toString().trim();
  writeFileSync(join(root, 'app/page.tsx'), after);
  const patch = git('diff', '--no-ext-diff', '--full-index');
  writeFileSync(join(root, 'app/page.tsx'), before);
  const candidate = {
    version: 1, baseSha, mode: 'modifier', verdict: 'approved', checksPassed: true,
    patchSha256: createHash('sha256').update(patch).digest('hex'),
    task: 'Actualiser le titre.', changedFiles: ['app/page.tsx'],
  };
  return {
    root, artifact, git, before, after, baseSha, patch, candidate,
    run(overrides: Record<string, unknown> = {}, payload = patch) {
      writeFileSync(join(artifact, 'candidate.json'), JSON.stringify({ ...candidate, ...overrides }));
      writeFileSync(join(artifact, 'candidate.patch'), payload);
      return spawnSync(process.execPath, [applyScript], {
        cwd: root, encoding: 'utf8',
        env: {
          ...process.env, GITHUB_ACTIONS: 'false', GITHUB_OUTPUT: '',
          ATELIER_EXPECTED_BASE_SHA: '', ATELIER_VERIFIED_RUN_ID: '',
          ATELIER_REPO: root, ATELIER_OUTPUT: artifact,
        },
      });
    },
    assertUntouched() {
      assert.equal(readFileSync(join(root, 'app/page.tsx'), 'utf8'), before);
      assert.equal(git('status', '--porcelain=v1', '--untracked-files=all').length, 0);
      assert.equal(git('rev-parse', 'HEAD').toString().trim(), baseSha);
    },
  };
}

test('applique un vrai patch sur main sans créer de commit ni modifier l’index', t => {
  const f = fixture(t);
  const result = f.run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(f.root, 'app/page.tsx'), 'utf8'), f.after);
  assert.equal(f.git('branch', '--show-current').toString().trim(), 'main');
  assert.equal(f.git('rev-parse', 'HEAD').toString().trim(), f.baseSha);
  assert.equal(f.git('diff', '--cached').length, 0);
  assert.deepEqual(f.git('diff', '--name-only').toString().trim().split('\n'), ['app/page.tsx']);
});

test('refuse une empreinte de patch altérée sans toucher le dépôt', t => {
  const f = fixture(t);
  const result = f.run({ patchSha256: '0'.repeat(64) });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /SHA-256/);
  f.assertUntouched();
});

test('refuse un candidat fondé sur un autre commit sans toucher le dépôt', t => {
  const f = fixture(t);
  const result = f.run({ baseSha: '0'.repeat(40) });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /main a changé/);
  f.assertUntouched();
});

test('refuse la portée .github même avec un manifeste et une empreinte cohérents', t => {
  const f = fixture(t);
  const forbidden = Buffer.from(f.patch.toString('utf8').replaceAll('app/page.tsx', '.github/atelier/override.ts'));
  const result = f.run({
    changedFiles: ['.github/atelier/override.ts'],
    patchSha256: createHash('sha256').update(forbidden).digest('hex'),
  }, forbidden);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /masqué|interdit|protégé/);
  f.assertUntouched();
});

test('vérifie l’exécution exacte et rejette un artefact d’un autre commit sans réseau', async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'mestier-provenance-test-'));
  const vars: Record<string, string> = {
    GITHUB_REPOSITORY: 'owner/repo', ATELIER_RUN_ID: '123', GITHUB_TOKEN: 'fixture-only',
    GITHUB_API_URL: 'https://api.github.com', GITHUB_OUTPUT: join(temporary, 'outputs'),
  };
  const previous = Object.fromEntries(Object.keys(vars).map(key => [key, process.env[key]]));
  Object.assign(process.env, vars);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    rmSync(temporary, { recursive: true, force: true });
  });
  const sha = 'a'.repeat(40);
  const run = {
    id: 123, repository: { full_name: 'owner/repo' }, head_repository: { full_name: 'owner/repo' },
    event: 'workflow_dispatch', head_branch: 'main', path: '.github/workflows/mestier-atelier.yml',
    workflow_id: 456, status: 'completed', conclusion: 'success', head_sha: sha, run_attempt: 2,
  };
  const artifact = {
    id: 789, name: 'mestier-atelier-123-2', expired: false, size_in_bytes: 1000,
    workflow_run: { id: 123, head_sha: sha, head_branch: 'main' },
  };
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const data = url.includes('/workflows/') ? { id: 456, path: '.github/workflows/mestier-atelier.yml' }
      : url.includes('/artifacts?') ? { artifacts: [artifact] } : run;
    return new Response(JSON.stringify(data), { status: 200 });
  });
  await verifySourceRun();
  assert.match(readFileSync(vars.GITHUB_OUTPUT, 'utf8'), /artifact_id=789/);
  assert.match(readFileSync(vars.GITHUB_OUTPUT, 'utf8'), /artifact_name=mestier-atelier-123-2/);
  artifact.workflow_run.head_sha = 'b'.repeat(40);
  await assert.rejects(verifySourceRun(), /provenance/);
});
