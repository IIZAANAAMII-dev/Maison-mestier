import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { execute, parseReview, parseRoutes, type Verification } from './run.mts';
import { prepareStaticPreview } from './deploy.mts';
import type { AgentRequest } from './providers.mts';

function fixture(t: { after: (fn: () => void) => void }) {
  const folder = mkdtempSync(join(tmpdir(), 'mestier-run-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const repo = join(folder, 'repo');
  mkdirSync(join(repo, 'app'), { recursive: true });
  writeFileSync(join(repo, 'app/page.tsx'), 'export default function Page() { return <h1>Maison</h1>; }\n');
  execFileSync('git', ['init', '-b', 'main'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync('git', ['-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'fixture'], { cwd: repo, stdio: 'ignore' });
  return { repo, output: join(folder, 'result'), folder };
}
const verification = (passed = true): Verification => ({ passed, checks: [{ name: 'Build', passed, detail: passed ? 'OK' : 'Erreur réelle' }], screenshots: [], videos: [], notes: [] });

test('diagnostic sans clé ni appel modèle', async t => {
  const f = fixture(t);
  let called = false;
  const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'diagnostic' }, agent: async () => { called = true; throw new Error('interdit'); }, verify: async () => verification() });
  assert.equal(called, false);
  assert.equal(result.verdict, 'diagnostic_passed');
  assert.equal(JSON.parse(readFileSync(join(f.output, 'usage.json'), 'utf8')).requests, 0);
  assert.equal(JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8')).mode, 'diagnostic');
});

test('pas de clés : arrêt avant API avec rapport exploitable', async t => {
  const f = fixture(t);
  const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_TASK: 'Corriger le titre' }, agent: async () => { throw new Error('ne doit pas appeler'); } });
  assert.equal(result.success, false);
  assert.match(readFileSync(join(f.output, 'report.md'), 'utf8'), /Ajoute les secrets/);
});

test('un contrôle échoué ne peut être approuvé par une réponse enthousiaste', () => {
  assert.equal(parseReview('{"verdict":"approved","summary":"Très bien","issues":[]}', false).verdict, 'changes_requested');
  assert.throws(() => parseReview('Tout est bon', true));
  assert.equal(parseReview('{"verdict":"approved","summary":"Presque","issues":[{"severity":"major","path":"/","detail":"Le menu ne fonctionne pas"}]}', true).verdict, 'changes_requested');
});

test('les sources doivent rester identiques pendant les tests', async t => {
  const f = fixture(t);
  const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'diagnostic' }, verify: async () => { writeFileSync(join(f.repo, 'app/page.tsx'), '// modifié pendant build\n'); return verification(); } });
  assert.equal(result.verdict, 'blocked');
  assert.match(readFileSync(join(f.output, 'report.md'), 'utf8'), /modifié les sources/);
});

test('un candidat réellement vérifié produit un patch applicable', async t => {
  const f = fixture(t);
  let calls = 0;
  const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_TASK: 'Renommer Maison en Mestier', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' }, verify: async () => verification(), agent: async request => {
    calls++;
    if (request.provider === 'anthropic') {
      await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
      await request.onTool('replace_text', { path: 'app/page.tsx', old_text: 'Maison', new_text: 'Mestier' });
      return { text: 'Titre modifié.', turns: 1 };
    }
    return { text: request.images ? '{"verdict":"approved","summary":"Titre vérifié.","issues":[]}' : 'Modifier uniquement le titre.', turns: 1 };
  } });
  assert.equal(calls, 3);
  assert.equal(result.verdict, 'approved');
  assert.match(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), /\+export.*Mestier/);
});

test('efforts et sorties explicites du plan à la seconde revue, sans élargir les droits ni les budgets', async t => {
  const f = fixture(t);
  const calls: Array<Pick<AgentRequest, 'provider' | 'effort' | 'maxOutputTokens' | 'maxTurns'> & { canEdit: boolean }> = [];
  let edits = 0;
  let reviews = 0;
  let verifications = 0;
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_REPAIR_ROUNDS: '1', ATELIER_TASK: 'Renommer le titre en Maison Mestier', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    verify: async () => { verifications++; return verification(); },
    agent: async request => {
      calls.push({ provider: request.provider, effort: request.effort, maxOutputTokens: request.maxOutputTokens, maxTurns: request.maxTurns, canEdit: request.tools.some(tool => tool.name === 'replace_text') });
      if (request.provider === 'anthropic') {
        await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
        await request.onTool('replace_text', { path: 'app/page.tsx', old_text: edits ? 'Mestier' : 'Maison', new_text: edits ? 'Maison Mestier' : 'Mestier' });
        edits++;
        return { text: 'Titre modifié.', turns: 1 };
      }
      if (!request.images) return { text: 'Conserver le nom complet Maison Mestier.', turns: 1 };
      reviews++;
      return { text: reviews === 1
        ? '{"verdict":"changes_requested","summary":"Le titre est incomplet.","issues":[{"severity":"major","path":"app/page.tsx","detail":"Utiliser le nom complet Maison Mestier."}]}'
        : '{"verdict":"approved","summary":"Le titre complet est vérifié.","issues":[]}', turns: 1 };
    },
  });
  assert.equal(result.verdict, 'approved');
  assert.equal(verifications, 2);
  assert.deepEqual(calls, [
    { provider: 'openai', effort: 'medium', maxOutputTokens: 4_000, maxTurns: 5, canEdit: false },
    { provider: 'anthropic', effort: 'high', maxOutputTokens: 8_000, maxTurns: 14, canEdit: true },
    { provider: 'openai', effort: 'high', maxOutputTokens: 8_000, maxTurns: 1, canEdit: false },
    { provider: 'anthropic', effort: 'high', maxOutputTokens: 8_000, maxTurns: 9, canEdit: true },
    { provider: 'openai', effort: 'high', maxOutputTokens: 8_000, maxTurns: 1, canEdit: false },
  ]);
  const usage = JSON.parse(readFileSync(join(f.output, 'usage.json'), 'utf8'));
  assert.equal(usage.maxTokens, 120_000);
  assert.equal(usage.maxRequests, 24);
  assert.match(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), /\+export.*Maison Mestier/);
});

test('routes strictement internes et limitées', () => {
  assert.deepEqual(parseRoutes('["/", "/ateliers/"]'), ['/', '/ateliers/']);
  for (const value of ['["https://example.org"]', '["/../secrets"]', '["//evil"]', '[]', '["/a/","/b/","/c/","/d/"]']) assert.throws(() => parseRoutes(value));
});

test('aucune modification avec un build échoué ne donne pas un faux succès', async t => {
  const f = fixture(t);
  const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_REPAIR_ROUNDS: '0', ATELIER_TASK: 'Examiner le titre', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' }, verify: async () => verification(false), agent: async request => ({ text: request.images ? '{"verdict":"approved","summary":"Le modèle se trompe","issues":[]}' : 'Aucun changement.', turns: 1 }) });
  assert.equal(result.verdict, 'changes_requested');
  assert.equal(result.success, false);
});

test('aperçu préconstruit ne copie que le statique et rejette les liens', t => {
  const f = fixture(t);
  const source = join(f.folder, 'out');
  mkdirSync(source);
  writeFileSync(join(source, 'index.html'), '<h1>Mestier</h1>');
  prepareStaticPreview(source, join(f.folder, 'preview'), 'team_fixture', 'prj_fixture');
  const config = JSON.parse(readFileSync(join(f.folder, 'preview/.vercel/output/config.json'), 'utf8'));
  assert.equal(config.version, 3);
  assert.match(config.routes[0].headers['X-Robots-Tag'], /noindex/);
  symlinkSync('/etc/passwd', join(source, 'bad.txt'));
  assert.throws(() => prepareStaticPreview(source, join(f.folder, 'preview2'), 'team_fixture', 'prj_fixture'), /Liens/);
});
