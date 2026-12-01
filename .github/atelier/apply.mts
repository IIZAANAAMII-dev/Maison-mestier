import { appendFileSync, chmodSync, copyFileSync, existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { validateEditablePath } from './policy.mts';

type Candidate = {
  version: 1;
  baseSha: string;
  mode: 'modifier';
  verdict: 'approved';
  checksPassed: true;
  patchSha256: string;
  task: string;
  changedFiles: string[];
};

const MAX_PATCH_BYTES = 4 * 1024 * 1024;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_FILES = 64;
const SHA = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error('Variable manquante : ' + name);
  return value;
}

function git(root: string, args: string[], index?: string): Buffer {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1' };
  if (index) env.GIT_INDEX_FILE = index;
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.autocrlf=false', ...args], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024,
  });
}

function text(buffer: Buffer): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
}

function ensureRegularPath(root: string, path: string, mustExist = false): void {
  let current = root;
  const parts = path.split('/');
  for (let i = 0; i < parts.length; i++) {
    current = join(current, parts[i]);
    if (!existsSync(current)) {
      // lstat also detects a dangling symlink that existsSync would miss.
      try {
        if (lstatSync(current).isSymbolicLink()) throw new Error('Lien symbolique interdit : ' + path);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
      if (mustExist) throw new Error('Fichier attendu absent : ' + path);
      return;
    }
    const stat = lstatSync(current);
    if (stat.isSymbolicLink() || (i < parts.length - 1 && !stat.isDirectory()) || (i === parts.length - 1 && !stat.isFile())) {
      throw new Error('Type de fichier interdit : ' + path);
    }
  }
}

function readArtifactFile(directory: string, filename: string, limit: number): Buffer {
  const path = join(directory, filename);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > limit) throw new Error('Artefact invalide : ' + filename);
  return readFileSync(path);
}

function parseCandidate(value: unknown): Candidate {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Manifeste candidate.json invalide.');
  const candidate = value as Candidate;
  if (candidate.version !== 1 || candidate.mode !== 'modifier' || candidate.verdict !== 'approved' || candidate.checksPassed !== true) {
    throw new Error('Seule une modification approuvée avec vérifications réussies peut être appliquée.');
  }
  if (!SHA.test(candidate.baseSha) || !/^[a-f0-9]{64}$/.test(candidate.patchSha256)) throw new Error('Empreintes du manifeste invalides.');
  if (typeof candidate.task !== 'string' || candidate.task.length > 20000) throw new Error('Description de tâche invalide.');
  if (!Array.isArray(candidate.changedFiles) || candidate.changedFiles.length > MAX_FILES) throw new Error('Liste de fichiers invalide.');
  const files = candidate.changedFiles.map(validateEditablePath);
  if (new Set(files).size !== files.length) throw new Error('Fichiers en double dans le manifeste.');
  return candidate;
}

function sameFiles(actual: string[], expected: string[]): void {
  if (JSON.stringify([...actual].sort()) !== JSON.stringify([...expected].sort())) {
    throw new Error('La liste réelle des fichiers diffère du manifeste.');
  }
}

function output(values: Record<string, string>): void {
  if (!process.env.GITHUB_OUTPUT) return;
  for (const [name, value] of Object.entries(values)) {
    if (/[\r\n]/.test(value)) throw new Error('Sortie GitHub invalide.');
    appendFileSync(process.env.GITHUB_OUTPUT, name + '=' + value + '\n');
  }
}

async function githubRequest(path: string): Promise<any> {
  const api = process.env.GITHUB_API_URL || 'https://api.github.com';
  if (api !== 'https://api.github.com') throw new Error('Seule l’API GitHub officielle est prise en charge.');
  const response = await fetch(api + path, {
    headers: { Authorization: 'Bearer ' + required('GITHUB_TOKEN'), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    signal: AbortSignal.timeout(30000), redirect: 'error',
  });
  if (!response.ok) throw new Error('Vérification GitHub impossible (HTTP ' + response.status + ').');
  return response.json();
}

export async function verifySourceRun(): Promise<void> {
  const repository = required('GITHUB_REPOSITORY');
  const runId = required('ATELIER_RUN_ID');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) || !/^[1-9][0-9]{0,19}$/.test(runId)) {
    throw new Error('Dépôt ou identifiant d’exécution invalide.');
  }
  const path = '/repos/' + repository;
  const [run, workflow] = await Promise.all([
    githubRequest(path + '/actions/runs/' + runId),
    githubRequest(path + '/actions/workflows/mestier-atelier.yml'),
  ]);
  if (String(run.id) !== runId || run.repository?.full_name !== repository || run.head_repository?.full_name !== repository ||
      run.event !== 'workflow_dispatch' || run.head_branch !== 'main' || run.path !== '.github/workflows/mestier-atelier.yml' ||
      run.workflow_id !== workflow.id || workflow.path !== '.github/workflows/mestier-atelier.yml' ||
      run.status !== 'completed' || run.conclusion !== 'success' || !SHA.test(run.head_sha) ||
      !Number.isSafeInteger(run.run_attempt) || run.run_attempt < 1) {
    throw new Error('L’exécution source doit être un Atelier manuel réussi sur main, dans ce dépôt.');
  }
  const artifactName = 'mestier-atelier-' + runId + '-' + run.run_attempt;
  const data = await githubRequest(path + '/actions/runs/' + runId + '/artifacts?per_page=100&name=' + encodeURIComponent(artifactName));
  const artifacts = (data.artifacts || []).filter((artifact: any) => artifact.name === artifactName && !artifact.expired);
  if (artifacts.length !== 1) throw new Error('L’artefact de cette tentative est absent, expiré ou ambigu.');
  const artifact = artifacts[0];
  if (!Number.isSafeInteger(artifact.id) || artifact.workflow_run?.id !== run.id || artifact.workflow_run?.head_sha !== run.head_sha ||
      artifact.workflow_run?.head_branch !== 'main' || artifact.size_in_bytes <= 0 || artifact.size_in_bytes > 500 * 1024 * 1024) {
    throw new Error('La provenance de l’artefact ne correspond pas à l’exécution.');
  }
  output({ artifact_id: String(artifact.id), base_sha: run.head_sha, run_id: runId, artifact_name: artifactName });
  console.log('Exécution ' + runId + ' vérifiée ; artefact ' + artifactName + '.');
}

export function applyCandidate(): void {
  const root = realpathSync(required('ATELIER_REPO'));
  const directory = realpathSync(required('ATELIER_OUTPUT'));
  const relativeOutput = relative(root, directory);
  if (!relativeOutput || (!relativeOutput.startsWith('..' + sep) && !isAbsolute(relativeOutput))) {
    throw new Error('Le dossier de résultats doit être distinct du dépôt.');
  }
  if (text(git(root, ['rev-parse', '--show-toplevel'])).trim() !== root || text(git(root, ['branch', '--show-current'])).trim() !== 'main') {
    throw new Error('L’application est autorisée uniquement dans le dépôt racine, sur main.');
  }
  if (git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).length) throw new Error('Le dépôt doit être propre avant application.');
  const candidate = parseCandidate(JSON.parse(text(readArtifactFile(directory, 'candidate.json', 256 * 1024))));
  const head = text(git(root, ['rev-parse', 'HEAD'])).trim();
  if (head !== candidate.baseSha) throw new Error('main a changé depuis cet Atelier. Relance une nouvelle proposition sur la version actuelle.');
  if (process.env.GITHUB_ACTIONS === 'true' && (!process.env.ATELIER_EXPECTED_BASE_SHA || !process.env.ATELIER_VERIFIED_RUN_ID)) {
    throw new Error('La vérification de provenance GitHub est obligatoire.');
  }
  if (process.env.ATELIER_EXPECTED_BASE_SHA && process.env.ATELIER_EXPECTED_BASE_SHA !== candidate.baseSha) {
    throw new Error('La base du candidat ne correspond pas au commit de l’exécution source.');
  }
  const patch = readArtifactFile(directory, 'candidate.patch', MAX_PATCH_BYTES);
  const actualHash = createHash('sha256').update(patch).digest();
  if (!timingSafeEqual(actualHash, Buffer.from(candidate.patchSha256, 'hex'))) throw new Error('Le patch a une empreinte SHA-256 différente du manifeste.');
  const patchText = text(patch);
  if (patchText.includes('\0') || /^(?:GIT binary patch|Binary files |deleted file mode |rename from |rename to |copy from |copy to |old mode |new mode )/m.test(patchText)) {
    throw new Error('Le patch contient une suppression, un déplacement, un changement de mode ou du contenu binaire.');
  }
  if (!patch.length) {
    sameFiles([], candidate.changedFiles);
    output({ changed: 'false', base_sha: head });
    console.log('Aucune modification à appliquer.');
    return;
  }
  if (!candidate.changedFiles.length) throw new Error('Le patch ne peut pas être non vide sans fichiers déclarés.');

  const temporary = mkdtempSync(join(tmpdir(), 'mestier-apply-'));
  const stagedIndex = join(temporary, 'index');
  const safePatch = join(temporary, 'candidate.patch');
  const original = new Map<string, { bytes: Buffer; mode: number } | null>();
  let applicationStarted = false;
  try {
    writeFileSync(safePatch, patch, { mode: 0o600 });
    const indexPath = text(git(root, ['rev-parse', '--git-path', 'index'])).trim();
    copyFileSync(resolve(root, indexPath), stagedIndex);
    const stats = text(git(root, ['apply', '--numstat', '-z', safePatch])).split('\0').filter(Boolean);
    const patchFiles = stats.map(entry => {
      const match = /^(\d+)\t(\d+)\t([\s\S]+)$/.exec(entry);
      if (!match) throw new Error('Patch non textuel ou chemin non pris en charge.');
      return validateEditablePath(match[3]);
    });
    if (new Set(patchFiles).size !== patchFiles.length) throw new Error('Un même fichier apparaît plusieurs fois dans le patch.');
    sameFiles(patchFiles, candidate.changedFiles);
    for (const path of patchFiles) {
      ensureRegularPath(root, path);
      const absolute = join(root, path);
      original.set(path, existsSync(absolute) ? { bytes: readFileSync(absolute), mode: lstatSync(absolute).mode } : null);
    }
    // Validate the complete resulting Git tree in a disposable index first.
    git(root, ['apply', '--cached', '--check', '--whitespace=error-all', safePatch], stagedIndex);
    git(root, ['apply', '--cached', '--whitespace=error-all', safePatch], stagedIndex);
    const changes = text(git(root, ['diff', '--cached', '--name-status', '--no-renames', '-z', head], stagedIndex)).split('\0').filter(Boolean);
    const stagedFiles: string[] = [];
    for (let i = 0; i < changes.length; i += 2) {
      const status = changes[i];
      const path = validateEditablePath(changes[i + 1]);
      if (!['A', 'M'].includes(status)) throw new Error('Seuls les ajouts et modifications sont autorisés.');
      stagedFiles.push(path);
      const stage = text(git(root, ['ls-files', '--stage', '-z', '--', path], stagedIndex));
      if (!/^100644 [a-f0-9]+ 0\t/.test(stage)) throw new Error('Le candidat contient un lien, un fichier exécutable ou un sous-module.');
      const bytes = git(root, ['show', ':' + path], stagedIndex);
      if (bytes.length > MAX_FILE_BYTES || bytes.includes(0)) throw new Error('Fichier trop volumineux ou binaire : ' + path);
      text(bytes);
    }
    sameFiles(stagedFiles, candidate.changedFiles);
    git(root, ['apply', '--check', '--whitespace=error-all', safePatch]);
    applicationStarted = true;
    git(root, ['apply', '--whitespace=error-all', safePatch]);
    const status = text(git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all'])).split('\0').filter(Boolean);
    const actualFiles = status.map(entry => {
      if (![' M', '??'].includes(entry.slice(0, 2))) throw new Error('État Git inattendu après application.');
      return validateEditablePath(entry.slice(3));
    });
    sameFiles(actualFiles, candidate.changedFiles);
    for (const path of actualFiles) {
      ensureRegularPath(root, path, true);
      const actual = readFileSync(join(root, path));
      const expected = git(root, ['show', ':' + path], stagedIndex);
      if (!actual.equals(expected)) throw new Error('Le contenu appliqué ne correspond pas au candidat validé : ' + path);
    }
    git(root, ['diff', '--check']);
    output({ changed: 'true', base_sha: head });
    console.log('Candidat vérifié et appliqué : ' + actualFiles.length + ' fichier(s). Aucun commit créé par ce script.');
  } catch (error) {
    if (applicationStarted) {
      // Only restore files owned by this patch; never reset or clean the repository.
      for (const [path, snapshot] of original) {
        const absolute = join(root, path);
        if (snapshot) {
          writeFileSync(absolute, snapshot.bytes);
          chmodSync(absolute, snapshot.mode);
        } else if (existsSync(absolute) && lstatSync(absolute).isFile()) {
          rmSync(absolute);
        }
      }
    }
    throw error;
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv[2] === '--verify-source') await verifySourceRun();
    else if (process.argv.length === 2) applyCandidate();
    else throw new Error('Argument inconnu.');
  } catch (error) {
    console.error('Application interrompue : ' + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  }
}
