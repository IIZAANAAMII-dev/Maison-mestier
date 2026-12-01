import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { execute, parseReview, parseRoutes, parseVerificationProfile, parseImplementer, reviewImages, verifyDocker, type Verification } from './run.mts';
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

test('le profil reste une enum fermée et arrive au vérificateur avant toute exécution API', async t => {
  assert.equal(parseVerificationProfile(undefined), 'standard');
  for (const profile of ['standard', 'essentiels', 'contact'] as const) {
    const f = fixture(t);
    const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_VERIFY_PROFILE: profile },
      agent: async () => assert.fail('Aucun appel modèle'),
      verify: async (_repo, _output, _routes, _image, received) => { assert.equal(received, profile); return verification(); },
    });
    assert.equal(result.success, true);
  }
  for (const invalid of ['', 'Essentiels', 'essentiels\n', '--env=SECRET']) assert.throws(() => parseVerificationProfile(invalid), /Profil/);
  const f = fixture(t);
  const blocked = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_VERIFY_PROFILE: 'unexpected' },
    agent: async () => assert.fail('Aucun appel modèle'), verify: async () => assert.fail('Aucune exécution de projet') });
  assert.equal(blocked.verdict, 'blocked');
});

test('Docker reçoit le profil validé sans recevoir de secret fournisseur', async t => {
  const f = fixture(t), bin = join(f.folder, 'bin');
  mkdirSync(bin);
  const executable = join(bin, 'docker');
  writeFileSync(executable, `#!${process.execPath}\nconst fs = require('node:fs');
const args = process.argv.slice(2), mount = args.find(a => a.startsWith('type=bind,source=') && a.endsWith(',target=/results'));
const output = mount.slice('type=bind,source='.length, -',target=/results'.length);
fs.writeFileSync(output + '/argv.json', JSON.stringify(args));
fs.writeFileSync(output + '/verification.json', JSON.stringify(${JSON.stringify(verification())}));\n`);
  chmodSync(executable, 0o755);
  const oldPath = process.env.PATH;
  process.env.PATH = `${bin}:${oldPath}`;
  t.after(() => { process.env.PATH = oldPath; });
  assert.equal((await verifyDocker(f.repo, f.output, ['/'], 'mestier-checks:local', 'essentiels')).passed, true);
  const args = JSON.parse(readFileSync(join(f.output, 'argv.json'), 'utf8')) as string[];
  assert.ok(args.includes('ATELIER_VERIFY_PROFILE=essentiels'));
  assert.ok(args.includes('none') && args.includes('--read-only'));
  assert.equal(args.some(a => /OPENAI|ANTHROPIC|TOKEN|API_KEY/.test(a)), false);
});

test('la revue priorise les neuf Essentiels, plafonne à douze images et conserve les limites de taille', t => {
  const f = fixture(t), shots = join(f.output, 'screenshots');
  mkdirSync(shots, { recursive: true });
  const report = verification();
  for (const name of ['navigation-home', 'navigation-breadcrumb', 'generic', ...Array.from({ length: 9 }, (_, i) => `essentiels-${i}`), 'extra']) {
    const path = `screenshots/${name}.jpg`;
    writeFileSync(join(f.output, path), 'fixture image');
    report.screenshots.push({ path, label: name });
  }
  const selected = reviewImages(f.output, report, 'essentiels');
  assert.equal(selected.images.length, 12);
  assert.deepEqual(selected.selected.slice(0, 9).map(s => s.label), Array.from({ length: 9 }, (_, i) => `essentiels-${i}`));
  assert.deepEqual(selected.selected.slice(9).map(s => s.label), ['navigation-home', 'navigation-breadcrumb', 'generic']);
  assert.equal(reviewImages(f.output, report).images.length, 7);
  writeFileSync(join(shots, 'contact-desktop.jpg'), 'contact fixture');
  report.screenshots.push({ path: 'screenshots/contact-desktop.jpg', label: 'contact' });
  assert.equal(reviewImages(f.output, report, 'contact').selected[0].label, 'contact');
  report.screenshots = [];
  for (let i = 0; i < 5; i++) {
    const path = `screenshots/big-${i}.jpg`;
    writeFileSync(join(f.output, path), Buffer.alloc(i === 0 ? 5_000_001 : 4_000_000));
    report.screenshots.push({ path, label: String(i) });
  }
  const bounded = reviewImages(f.output, report, 'essentiels');
  assert.equal(bounded.images.length, 3);
  assert.equal(bounded.images.reduce((sum, image) => sum + Buffer.from(image.data, 'base64').length, 0), 12_000_000);
});

function checkpointFixture(f: ReturnType<typeof fixture>) {
  const path = 'docs/atelier/checkpoints/navigation.json';
  const plan = 'Plan existant : conserver le titre et terminer le texte.';
  const review = 'Remplacer À finir par Vérifié, puis refaire les contrôles.';
  const before = readFileSync(join(f.repo, 'app/page.tsx'), 'utf8');
  const content = 'export default function Page() { return <><h1>Mestier</h1><p>À finir</p></>; }\n';
  mkdirSync(join(f.repo, 'docs/atelier/checkpoints'), { recursive: true });
  writeFileSync(join(f.repo, path), JSON.stringify({ version: 1, sourceRunId: '46639216317', plan, review,
    files: [{ path: 'app/page.tsx', beforeSha256: createHash('sha256').update(before).digest('hex'), content }],
  }));
  execFileSync('git', ['add', '.'], { cwd: f.repo });
  execFileSync('git', ['-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'checkpoint fixture'], { cwd: f.repo, stdio: 'ignore' });
  const baseSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: f.repo, encoding: 'utf8' }).trim();
  return { path, plan, review, baseSha, before, content };
}

test('le rédacteur est une enum fermée, refusée avant création de résultats, restauration ou API', async t => {
  assert.equal(parseImplementer(undefined), 'claude');
  assert.equal(parseImplementer('claude'), 'claude');
  assert.equal(parseImplementer('gpt'), 'gpt');
  const f = fixture(t), checkpoint = checkpointFixture(f);
  for (const invalid of ['', 'GPT', 'gpt\n', 'openai', '--env=SECRET']) {
    assert.throws(() => parseImplementer(invalid), /IA chargée des modifications invalide/);
    await assert.rejects(execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_CHECKPOINT: checkpoint.path, ATELIER_IMPLEMENTER: invalid },
      agent: async () => assert.fail('Aucun appel API'), verify: async () => assert.fail('Aucune vérification') }), /IA chargée des modifications invalide/);
    assert.equal(existsSync(f.output), false);
    assert.equal(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), checkpoint.before);
  }
});

for (const implementer of [undefined, 'gpt'] as const) test(`la reprise conserve la base et exige vérification puis revue indépendante (${implementer ?? 'défaut'})`, async t => {
  const f = fixture(t);
  const checkpoint = checkpointFixture(f);
  const sequence: string[] = [];
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_IMPLEMENTER: implementer, ATELIER_CHECKPOINT: checkpoint.path, ATELIER_TASK: 'Terminer le texte de la reprise', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    agent: async request => {
      if (request.tools.some(tool => tool.name === 'replace_text')) {
        sequence.push('writer');
        assert.equal(request.provider, implementer === 'gpt' ? 'openai' : 'anthropic');
        assert.match(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), /Mestier.*À finir/);
        assert.match(request.prompt, /REPRISE CIBLÉE.*DÉJÀ présent/s);
        assert.ok(request.prompt.includes(checkpoint.review));
        assert.equal(request.maxTurns, 12);
        assert.match(request.prompt, /read_file doit couvrir au maximum 200 lignes inclusives/);
        assert.match(request.prompt, /remplacements courts : ne remplace pas une longue fonction entière quand quelques fragments suffisent/);
        await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
        await request.onTool('replace_text', { path: 'app/page.tsx', old_text: 'À finir', new_text: 'Vérifié' });
        return { text: 'Reprise terminée.', turns: 1 };
      }
      sequence.push('review');
      assert.equal(request.provider, implementer === 'gpt' ? 'anthropic' : 'openai');
      assert.deepEqual(request.tools, []);
      assert.ok(request.images);
      assert.equal(request.effort, 'high');
      assert.match(request.prompt, /DIFF COMPLET[\s\S]*Mestier[\s\S]*Vérifié/);
      return { text: '{"verdict":"approved","summary":"Reprise vérifiée.","issues":[]}', turns: 1 };
    },
    verify: async repo => {
      sequence.push('verify');
      assert.match(readFileSync(join(repo, 'app/page.tsx'), 'utf8'), /Mestier.*Vérifié/);
      return verification();
    },
  });
  assert.deepEqual(result, { success: true, verdict: 'approved' });
  assert.deepEqual(sequence, ['writer', 'verify', 'review']);
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.equal(candidate.baseSha, checkpoint.baseSha);
  assert.deepEqual(candidate.changedFiles, ['app/page.tsx']);
  assert.equal(readFileSync(join(f.output, 'plan.md'), 'utf8'), checkpoint.plan);
  const patch = readFileSync(join(f.output, 'candidate.patch'), 'utf8');
  assert.match(patch, /-export.*Maison/);
  assert.match(patch, /\+export.*Mestier.*Vérifié/);
});

test('la reprise est refusée en mode audit avant restauration ou API', async t => {
  const f = fixture(t);
  const checkpoint = checkpointFixture(f);
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'audit', ATELIER_CHECKPOINT: checkpoint.path, ATELIER_TASK: 'Examiner le titre', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    agent: async () => { assert.fail('Aucun appel modèle attendu'); },
    verify: async () => { assert.fail('Aucune vérification attendue'); },
  });
  assert.equal(result.verdict, 'blocked');
  assert.equal(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), checkpoint.before);
  assert.match(readFileSync(join(f.output, 'report.md'), 'utf8'), /réservée aux modes diagnostic et modifier/);
});

for (const passed of [true, false]) test(`le diagnostic rejoue exactement le checkpoint sans clé, API ou réparation (${passed ? 'réussi' : 'échoué'})`, async t => {
  const f = fixture(t), checkpoint = checkpointFixture(f);
  let verifications = 0;
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'diagnostic', ATELIER_CHECKPOINT: checkpoint.path, ATELIER_REPAIR_ROUNDS: '1' },
    agent: async () => assert.fail('Aucun appel modèle, même pour un diagnostic échoué'),
    verify: async repo => {
      verifications++;
      assert.equal(readFileSync(join(repo, 'app/page.tsx'), 'utf8'), checkpoint.content);
      return verification(passed);
    },
  });
  const verdict = passed ? 'diagnostic_passed' : 'diagnostic_failed';
  assert.deepEqual(result, { success: passed, verdict });
  assert.equal(verifications, 1);
  const usage = JSON.parse(readFileSync(join(f.output, 'usage.json'), 'utf8'));
  assert.equal(usage.requests, 0);
  assert.equal(usage.actualTokens, 0);
  assert.equal(readFileSync(join(f.output, 'activity.jsonl'), 'utf8'), '');
  assert.equal(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), checkpoint.content);
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: f.repo, encoding: 'utf8' }).trim(), checkpoint.baseSha);
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.equal(candidate.mode, 'diagnostic');
  assert.equal(candidate.verdict, verdict);
  assert.equal(candidate.checksPassed, passed);
  assert.equal(candidate.baseSha, checkpoint.baseSha);
  assert.deepEqual(candidate.changedFiles, ['app/page.tsx']);
  const patch = readFileSync(join(f.output, 'candidate.patch'));
  assert.equal(candidate.patchSha256, createHash('sha256').update(patch).digest('hex'));
  assert.match(patch.toString('utf8'), /\+export.*Mestier.*À finir/);

  if (passed) {
    // Exercise the unchanged application gate against a clean fixture repository.
    execFileSync('git', ['reset', '--hard', 'HEAD'], { cwd: f.repo, stdio: 'ignore' });
    for (const claimedVerdict of ['diagnostic_passed', 'approved']) {
      writeFileSync(join(f.output, 'candidate.json'), JSON.stringify({ ...candidate, verdict: claimedVerdict }));
      const applied = spawnSync(process.execPath, [join(import.meta.dirname, 'apply.mts')], {
        cwd: f.repo, encoding: 'utf8',
        env: { PATH: process.env.PATH, GITHUB_ACTIONS: 'false', ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output },
      });
      assert.equal(applied.status, 1);
      assert.match(applied.stderr, /Seule une modification approuvée/);
      assert.equal(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), checkpoint.before);
      assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: f.repo, encoding: 'utf8' }), '');
    }
  }
});

test('le diagnostic refuse une modification du checkpoint pendant la vérification', async t => {
  const f = fixture(t), checkpoint = checkpointFixture(f);
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'diagnostic', ATELIER_CHECKPOINT: checkpoint.path },
    agent: async () => assert.fail('Aucun appel modèle'),
    verify: async repo => {
      assert.equal(readFileSync(join(repo, 'app/page.tsx'), 'utf8'), checkpoint.content);
      writeFileSync(join(repo, 'app/page.tsx'), checkpoint.content + '// changement pendant la vérification\n');
      return verification();
    },
  });
  assert.deepEqual(result, { success: false, verdict: 'blocked' });
  assert.match(readFileSync(join(f.output, 'report.md'), 'utf8'), /La vérification a modifié les sources/);
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.equal(candidate.mode, 'diagnostic');
  assert.equal(candidate.checksPassed, false);
  assert.equal(JSON.parse(readFileSync(join(f.output, 'usage.json'), 'utf8')).requests, 0);
});

test('le diagnostic refuse un checkpoint dont la base diffère avant écriture ou vérification', async t => {
  const f = fixture(t), checkpoint = checkpointFixture(f);
  const saved = JSON.parse(readFileSync(join(f.repo, checkpoint.path), 'utf8'));
  saved.files[0].beforeSha256 = '0'.repeat(64);
  writeFileSync(join(f.repo, checkpoint.path), JSON.stringify(saved));
  execFileSync('git', ['add', checkpoint.path], { cwd: f.repo });
  execFileSync('git', ['-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'mismatched checkpoint fixture'], { cwd: f.repo, stdio: 'ignore' });
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'diagnostic', ATELIER_CHECKPOINT: checkpoint.path },
    agent: async () => assert.fail('Aucun appel modèle'), verify: async () => assert.fail('Aucune vérification attendue'),
  });
  assert.equal(result.verdict, 'blocked');
  assert.equal(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), checkpoint.before);
  assert.match(readFileSync(join(f.output, 'report.md'), 'utf8'), /contenu de base ne correspond pas/);
});

for (const failure of ['refused', 'interrupted']) test(`une reprise ne contourne pas une nouvelle revue ${failure}`, async t => {
  const f = fixture(t);
  const checkpoint = checkpointFixture(f);
  let verified = false;
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_CHECKPOINT: checkpoint.path, ATELIER_REPAIR_ROUNDS: '0', ATELIER_TASK: 'Terminer le texte de la reprise', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    verify: async () => { verified = true; return verification(); },
    agent: async request => {
      if (request.provider === 'anthropic') return { text: 'Candidat repris.', turns: 1 };
      assert.ok(verified);
      assert.ok(request.images);
      if (failure === 'interrupted') throw new Error('Revue interrompue');
      return { text: '{"verdict":"changes_requested","summary":"Texte encore incomplet.","issues":[{"severity":"major","path":"app/page.tsx","detail":"Terminer le texte."}]}', turns: 1 };
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.verdict, failure === 'interrupted' ? 'blocked' : 'changes_requested');
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.equal(candidate.baseSha, checkpoint.baseSha);
  assert.deepEqual(candidate.changedFiles, ['app/page.tsx']);
  if (failure === 'interrupted') assert.equal(candidate.checksPassed, false);
  assert.match(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), /\+export.*Mestier/);
});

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
  const checkpoint = checkpointFixture(f);
  const result = await execute({ env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_CHECKPOINT: checkpoint.path, ATELIER_TASK: 'Corriger le titre' }, agent: async () => { throw new Error('ne doit pas appeler'); } });
  assert.equal(result.success, false);
  assert.equal(readFileSync(join(f.repo, 'app/page.tsx'), 'utf8'), checkpoint.before);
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

for (const implementer of [undefined, 'claude', 'gpt'] as const) test(`efforts et rôles du plan à la seconde revue, droits et budgets conservés (${implementer ?? 'défaut'})`, async t => {
  const f = fixture(t);
  const calls: Array<Pick<AgentRequest, 'provider' | 'model' | 'effort' | 'maxOutputTokens' | 'maxTurns'> & { canEdit: boolean }> = [];
  const writerProvider = implementer === 'gpt' ? 'openai' : 'anthropic';
  const reviewerProvider = implementer === 'gpt' ? 'anthropic' : 'openai';
  const writerModel = implementer === 'gpt' ? 'gpt-fixture' : 'claude-fixture';
  const reviewerModel = implementer === 'gpt' ? 'claude-fixture' : 'gpt-fixture';
  const expectedImages = [{ mimeType: 'image/png', data: Buffer.from('image fixture').toString('base64') }];
  let edits = 0;
  let reviews = 0;
  let verifications = 0;
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_IMPLEMENTER: implementer, OPENAI_MODEL: 'gpt-fixture', ANTHROPIC_MODEL: 'claude-fixture', ATELIER_REPAIR_ROUNDS: '1', ATELIER_TASK: 'Renommer le titre en Maison Mestier', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    verify: async (_repo, output) => {
      verifications++;
      mkdirSync(join(output, 'screenshots'), { recursive: true });
      writeFileSync(join(output, 'screenshots/check.png'), 'image fixture');
      return { ...verification(), screenshots: [{ path: 'screenshots/check.png', label: 'Résultat vérifié' }] };
    },
    agent: async request => {
      calls.push({ provider: request.provider, model: request.model, effort: request.effort, maxOutputTokens: request.maxOutputTokens, maxTurns: request.maxTurns, canEdit: request.tools.some(tool => tool.name === 'replace_text') });
      if (request.tools.some(tool => tool.name === 'replace_text')) {
        assert.match(request.instructions, /remplacements ciblés par fonction, de taille raisonnable/);
        assert.match(request.instructions, /sans multiplier les relectures/);
        await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
        await request.onTool('replace_text', { path: 'app/page.tsx', old_text: edits ? 'Mestier' : 'Maison', new_text: edits ? 'Maison Mestier' : 'Mestier' });
        edits++;
        return { text: 'Titre modifié.', turns: 1 };
      }
      if (!request.images) return { text: 'Conserver le nom complet Maison Mestier.', turns: 1 };
      assert.deepEqual(request.tools, []);
      assert.deepEqual(request.images, expectedImages);
      await assert.rejects(request.onTool('replace_text', {}), /Aucun outil/);
      reviews++;
      return { text: reviews === 1
        ? '{"verdict":"changes_requested","summary":"Le titre est incomplet.","issues":[{"severity":"major","path":"app/page.tsx","detail":"Utiliser le nom complet Maison Mestier."}]}'
        : '{"verdict":"approved","summary":"Le titre complet est vérifié.","issues":[]}', turns: 1 };
    },
  });
  assert.equal(result.verdict, 'approved');
  assert.equal(verifications, 2);
  const report = readFileSync(join(f.output, 'report.md'), 'utf8');
  assert.ok(report.includes(`## Revue ${implementer === 'gpt' ? 'Claude' : 'GPT'}`));
  assert.ok(report.includes(`Réalisation et correction : ${implementer === 'gpt' ? 'GPT' : 'Claude'}`));
  assert.deepEqual(calls, [
    { provider: 'openai', model: 'gpt-fixture', effort: 'medium', maxOutputTokens: 4_000, maxTurns: 3, canEdit: false },
    { provider: writerProvider, model: writerModel, effort: 'high', maxOutputTokens: 16_000, maxTurns: 14, canEdit: true },
    { provider: reviewerProvider, model: reviewerModel, effort: 'high', maxOutputTokens: 8_000, maxTurns: 1, canEdit: false },
    { provider: writerProvider, model: writerModel, effort: 'high', maxOutputTokens: 16_000, maxTurns: 9, canEdit: true },
    { provider: reviewerProvider, model: reviewerModel, effort: 'high', maxOutputTokens: 8_000, maxTurns: 1, canEdit: false },
  ]);
  const usage = JSON.parse(readFileSync(join(f.output, 'usage.json'), 'utf8'));
  assert.equal(usage.maxTokens, 120_000);
  assert.equal(usage.maxRequests, 24);
  assert.match(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), /\+export.*Maison Mestier/);
});

test('un arrêt API récupère les écritures partielles sans les approuver et trace uniquement les métadonnées', async t => {
  const f = fixture(t);
  const githubOutput = join(f.folder, 'github-output');
  let verified = false;
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_TASK: 'Corriger le titre', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude', GITHUB_OUTPUT: githubOutput },
    verify: async () => { verified = true; return verification(); },
    agent: async request => {
      if (request.provider === 'openai') {
        await request.onTool('search_text', { query: 'PRIVATE_QUERY', prefix: 'app/', max_results: 1 });
        return { text: 'Corriger le titre.', turns: 1 };
      }
      await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
      await assert.rejects(request.onTool('read_file', { path: 'app/fixture-openai.tsx', start_line: 1, end_line: 2 }));
      await assert.rejects(request.onTool('replace_text', { path: 'app/page.tsx', old_text: 'absent', new_text: 'PRIVATE_REPLACEMENT' }));
      await request.onTool('replace_text', { path: 'app/page.tsx', old_text: 'Maison', new_text: 'Mestier' });
      throw new Error('Budget épuisé fixture-openai');
    },
  });
  assert.deepEqual(result, { success: false, verdict: 'blocked' });
  assert.equal(verified, false);
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.deepEqual(candidate.changedFiles, ['app/page.tsx']);
  assert.equal(candidate.checksPassed, false);
  assert.equal(candidate.verdict, 'blocked');
  assert.match(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), /\+export.*Mestier/);
  assert.match(readFileSync(githubOutput, 'utf8'), /checks_passed=false/);
  const report = readFileSync(join(f.output, 'report.md'), 'utf8');
  assert.match(report, /Aucune correction validée/);
  assert.doesNotMatch(report, /Aucun fichier du site modifié|fixture-openai/);
  const raw = readFileSync(join(f.output, 'activity.jsonl'), 'utf8');
  const activity = raw.trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(activity.map(a => [a.phase, a.tool, a.status]), [
    ['plan', 'search_text', 'success'],
    ['implementation', 'read_file', 'success'],
    ['implementation', 'read_file', 'error'],
    ['implementation', 'replace_text', 'error'],
    ['implementation', 'replace_text', 'success'],
  ]);
  assert.equal(activity[1].path, 'app/page.tsx');
  assert.equal(activity[1].start_line, 1);
  assert.match(activity[2].path, /secret masqué/);
  assert.doesNotMatch(raw, /PRIVATE_QUERY|PRIVATE_REPLACEMENT|export default|fixture-openai|Budget épuisé/);
});

test('un échec de la revue invalide checksPassed même après un build réussi', async t => {
  const f = fixture(t);
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_TASK: 'Corriger le titre', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    verify: async () => verification(),
    agent: async request => {
      if (request.images) throw new Error('Revue interrompue');
      if (request.provider === 'anthropic') {
        await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
        await request.onTool('replace_text', { path: 'app/page.tsx', old_text: 'Maison', new_text: 'Mestier' });
      }
      return { text: 'Titre traité.', turns: 1 };
    },
  });
  assert.equal(result.verdict, 'blocked');
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.equal(candidate.checksPassed, false);
  assert.deepEqual(candidate.changedFiles, ['app/page.tsx']);
  assert.match(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), /\+export.*Mestier/);
});

test('la récupération refuse une copie qui ne respecte plus la policy', async t => {
  const f = fixture(t);
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'modifier', ATELIER_TASK: 'Corriger le titre', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    agent: async request => {
      if (request.provider === 'anthropic') {
        await request.onTool('read_file', { path: 'app/page.tsx', start_line: 1, end_line: 2 });
        await request.onTool('replace_text', { path: 'app/page.tsx', old_text: 'Maison', new_text: 'Mestier' });
        writeFileSync(join(f.repo, 'package.json'), '{"private":true}');
        throw new Error('Arrêt');
      }
      return { text: 'Corriger le titre.', turns: 1 };
    },
  });
  assert.equal(result.verdict, 'blocked');
  assert.equal(readFileSync(join(f.output, 'candidate.patch'), 'utf8'), '');
  const candidate = JSON.parse(readFileSync(join(f.output, 'candidate.json'), 'utf8'));
  assert.equal(candidate.checksPassed, false);
  assert.deepEqual(candidate.changedFiles, []);
  const report = readFileSync(join(f.output, 'report.md'), 'utf8');
  assert.match(report, /récupération des modifications partielles a échoué/);
  assert.match(report, /L’état des fichiers n’a pas pu être confirmé/);
  assert.doesNotMatch(report, /Aucun fichier du site modifié/);
});

test('le contexte compact garde les sources longues découvrables par les outils', async t => {
  const f = fixture(t);
  const marker = 'README_LONG_DISPONIBLE_PAR_OUTIL';
  writeFileSync(join(f.repo, 'README.md'), marker.repeat(400));
  writeFileSync(join(f.repo, 'app/context-probe.tsx'), 'export const probe = true;\n');
  execFileSync('git', ['add', '.'], { cwd: f.repo });
  execFileSync('git', ['-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'context fixture'], { cwd: f.repo, stdio: 'ignore' });
  let readAvailable = false;
  const result = await execute({
    env: { ATELIER_REPO: f.repo, ATELIER_OUTPUT: f.output, ATELIER_MODE: 'audit', ATELIER_TASK: 'Examiner le titre', OPENAI_API_KEY: 'fixture-openai', ANTHROPIC_API_KEY: 'fixture-claude' },
    verify: async () => verification(),
    agent: async request => {
      if (request.images) return { text: '{"verdict":"approved","summary":"Audit terminé.","issues":[]}', turns: 1 };
      assert.doesNotMatch(request.prompt, new RegExp(marker));
      assert.doesNotMatch(request.prompt, /context-probe\.tsx/);
      assert.match(request.prompt, /README\.md est disponible par read_file/);
      const paths = await request.onTool('list_files', { prefix: 'app/', limit: 20 }) as string[];
      assert.ok(paths.includes('app/context-probe.tsx'));
      const read = await request.onTool('read_file', { path: 'README.md', start_line: 1, end_line: 1 }) as { content: string };
      assert.ok(read.content.includes(marker));
      readAvailable = true;
      return { text: 'Audit ciblé.', turns: 1 };
    },
  });
  assert.equal(result.verdict, 'audited');
  assert.equal(readAvailable, true);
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
