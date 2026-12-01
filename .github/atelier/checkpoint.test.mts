import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { restoreCheckpoint } from './checkpoint.mts';

const sourcePath = 'docs/atelier/checkpoints/navigation.json';
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
type Payload = { version: number; sourceRunId: string; plan: string; review: string; files: Array<{ path: string; beforeSha256: string; content: string }> };

function fixture(t: { after: (fn: () => void) => void }, change?: (data: Payload) => void, first = 'export const a = 1;\n') {
  const repo = mkdtempSync(join(tmpdir(), 'mestier-checkpoint-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  mkdirSync(join(repo, 'app'));
  mkdirSync(join(repo, 'docs/atelier/checkpoints'), { recursive: true });
  const second = 'export const b = 1;\n';
  writeFileSync(join(repo, 'app/a.ts'), first);
  writeFileSync(join(repo, 'app/b.ts'), second);
  const payload: Payload = { version: 1, sourceRunId: '46639216317', plan: 'Plan conservé', review: 'Revue précédente, sans approbation', files: [
    { path: 'app/a.ts', beforeSha256: hash(first), content: 'export const a = 2;\n' },
    { path: 'app/b.ts', beforeSha256: hash(second), content: 'export const b = 2;\n' },
  ] };
  change?.(payload);
  writeFileSync(join(repo, sourcePath), JSON.stringify(payload));
  execFileSync('git', ['init', '-b', 'main'], { cwd: repo, stdio: 'ignore' });
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync('git', ['-c', 'user.name=Tests', '-c', 'user.email=tests@example.invalid', 'commit', '-m', 'fixture'], { cwd: repo, stdio: 'ignore' });
  return { repo, payload, first, second };
}

function unchanged(repo: string, first: string, second: string) {
  assert.equal(readFileSync(join(repo, 'app/a.ts'), 'utf8'), first);
  assert.equal(readFileSync(join(repo, 'app/b.ts'), 'utf8'), second);
}

test('restaure deux fichiers existants et restitue le contexte sans approbation', t => {
  const { repo, payload } = fixture(t);
  assert.deepEqual(restoreCheckpoint(repo, sourcePath), {
    sourceRunId: payload.sourceRunId, plan: payload.plan, review: payload.review, changedFiles: ['app/a.ts', 'app/b.ts'],
  });
  for (const file of payload.files) assert.equal(readFileSync(join(repo, file.path), 'utf8'), file.content);
});

test('un mauvais hash du deuxième fichier rejette avant toute écriture ou staging', t => {
  const { repo, first, second } = fixture(t, data => { data.files[1].beforeSha256 = '0'.repeat(64); });
  const index = readFileSync(join(repo, '.git/index'));
  assert.throws(() => restoreCheckpoint(repo, sourcePath), /base/);
  unchanged(repo, first, second);
  assert.deepEqual(readFileSync(join(repo, '.git/index')), index);
});

test('rejette traversée et configuration dans les destinations', t => {
  for (const path of ['../app/a.ts', 'app/../a.ts', 'package.json', '.github/workflows/a.yml', 'app/AGENTS.md']) {
    const { repo, first, second } = fixture(t, data => { data.files[1].path = path; });
    assert.throws(() => restoreCheckpoint(repo, sourcePath));
    unchanged(repo, first, second);
  }
});

test('source limitée au dossier de checkpoints sans liens symboliques', t => {
  const { repo, first, second } = fixture(t);
  for (const path of ['../navigation.json', 'docs/atelier/checkpoints/../navigation.json', 'app/a.ts']) {
    assert.throws(() => restoreCheckpoint(repo, path), /Chemin/);
  }
  symlinkSync('navigation.json', join(repo, 'docs/atelier/checkpoints/link.json'));
  assert.throws(() => restoreCheckpoint(repo, 'docs/atelier/checkpoints/link.json'), /symboliques/);
  unlinkSync(join(repo, 'app/b.ts'));
  symlinkSync('a.ts', join(repo, 'app/b.ts'));
  assert.throws(() => restoreCheckpoint(repo, sourcePath), /symboliques/);
  assert.equal(readFileSync(join(repo, 'app/a.ts'), 'utf8'), first);
  assert.notEqual(first, second);
});

test('rejette secrets, contenu binaire et limites en octets avant écriture', t => {
  const changes: Array<(data: Payload) => void> = [
    data => { data.files[1].content = 'sk-proj-' + 'a'.repeat(40); },
    data => { data.review = 'sk-ant-' + 'b'.repeat(40); },
    data => { data.files[1].content = 'a\0b'; },
    data => { data.files[1].content = 'é'.repeat(100_001); },
    data => { for (const file of data.files) file.content = 'a'.repeat(175_001); },
    data => { data.plan = 'x'.repeat(800_001); },
    data => { data.files = Array.from({ length: 13 }, () => ({ ...data.files[0] })); },
  ];
  for (const change of changes) {
    const { repo, first, second } = fixture(t, change);
    assert.throws(() => restoreCheckpoint(repo, sourcePath));
    unchanged(repo, first, second);
  }
});

test('rejette version, identifiant, contexte excessif, doublons et fichiers absents', t => {
  const changes: Array<(data: Payload) => void> = [
    data => { data.version = 2; },
    data => { data.sourceRunId = '1; commande'; },
    data => { data.plan = 'x'.repeat(12_001); },
    data => { data.review = 'x'.repeat(12_001); },
    data => { data.files[1] = { ...data.files[0] }; },
    data => { data.files[1].path = 'app/absent.ts'; },
  ];
  for (const change of changes) {
    const { repo, first, second } = fixture(t, change);
    assert.throws(() => restoreCheckpoint(repo, sourcePath));
    unchanged(repo, first, second);
  }
});

test('un patch dépassant 150000 octets annule les fichiers et restaure exactement l’index', t => {
  const { repo, first, second } = fixture(t, data => { data.files[0].content = 'b'.repeat(80_000) + '\n'; }, 'a'.repeat(80_000) + '\n');
  const index = readFileSync(join(repo, '.git/index'));
  assert.throws(() => restoreCheckpoint(repo, sourcePath), /patch.*150000/);
  unchanged(repo, first, second);
  assert.deepEqual(readFileSync(join(repo, '.git/index')), index);
});
