import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertNoSecrets, candidatePatch, git, readText, safePath, validateCandidateChanges, validateEditablePath } from './policy.mts';

type CheckpointFile = { path: string; beforeSha256: string; content: string };
export type RestoredCheckpoint = { sourceRunId: string; plan: string; review: string; changedFiles: string[] };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Restore only candidate source files. This never constitutes approval or runs project code. */
export function restoreCheckpoint(repo: string, checkpointPath: string): RestoredCheckpoint {
  if (typeof checkpointPath !== 'string' || !/^docs\/atelier\/checkpoints\/[a-z0-9-]+\.json$/u.test(checkpointPath)) {
    throw new Error('Chemin de checkpoint non autorisé.');
  }
  const source = safePath(repo, checkpointPath);
  const stat = lstatSync(source);
  if (!stat.isFile() || stat.size > 800_000) throw new Error('Checkpoint trop grand ou non régulier.');
  const sourceBytes = readFileSync(source);
  if (sourceBytes.length > 800_000) throw new Error('Checkpoint trop grand.');
  let data: unknown;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(sourceBytes)); }
  catch { throw new Error('JSON de checkpoint invalide.'); }
  if (!record(data) || data.version !== 1 || typeof data.sourceRunId !== 'string' || !/^[0-9]+$/u.test(data.sourceRunId)
    || typeof data.plan !== 'string' || data.plan.length > 12_000 || typeof data.review !== 'string' || data.review.length > 12_000
    || !Array.isArray(data.files) || data.files.length < 1 || data.files.length > 12) {
    throw new Error('Format de checkpoint invalide.');
  }
  assertNoSecrets(data.plan);
  assertNoSecrets(data.review);
  const seen = new Set<string>();
  let total = 0;
  const prepared: Array<CheckpointFile & { full: string; original: Buffer }> = [];
  // Complete validation, including every base hash, precedes the first write.
  for (const entry of data.files) {
    if (!record(entry) || typeof entry.path !== 'string' || typeof entry.beforeSha256 !== 'string'
      || !/^[a-f0-9]{64}$/iu.test(entry.beforeSha256) || typeof entry.content !== 'string') {
      throw new Error('Entrée de checkpoint invalide.');
    }
    const path = validateEditablePath(entry.path);
    if (seen.has(path)) throw new Error('Fichier dupliqué dans le checkpoint.');
    seen.add(path);
    const bytes = Buffer.byteLength(entry.content);
    if (bytes > 200_000 || entry.content.includes('\0')) throw new Error('Contenu du checkpoint trop grand ou binaire.');
    total += bytes;
    if (total > 350_000) throw new Error('Le checkpoint dépasse la limite totale de la mission.');
    assertNoSecrets(entry.content);
    const full = safePath(repo, path);
    const current = readText(repo, path);
    if (createHash('sha256').update(current, 'utf8').digest('hex') !== entry.beforeSha256.toLowerCase()) {
      throw new Error('Le contenu de base ne correspond pas au checkpoint.');
    }
    prepared.push({ path, beforeSha256: entry.beforeSha256, content: entry.content, full, original: readFileSync(full) });
  }
  // candidatePatch stages files; preserve that state too if any final guard fails.
  const indexPath = resolve(repo, git(repo, ['rev-parse', '--git-path', 'index']).trim());
  const originalIndex = existsSync(indexPath) ? readFileSync(indexPath) : null;
  try {
    for (const file of prepared) writeFileSync(file.full, file.content, 'utf8');
    const changedFiles = validateCandidateChanges(repo);
    if (Buffer.byteLength(candidatePatch(repo)) > 150_000) throw new Error('Le patch du checkpoint dépasse la limite de 150000 octets.');
    return { sourceRunId: data.sourceRunId, plan: data.plan, review: data.review, changedFiles };
  } catch (error) {
    const rollbackErrors: unknown[] = [];
    for (const file of prepared) {
      try { writeFileSync(file.full, file.original); } catch (restoreError) { rollbackErrors.push(restoreError); }
    }
    try {
      if (originalIndex) writeFileSync(indexPath, originalIndex);
      else if (existsSync(indexPath)) unlinkSync(indexPath);
    } catch (restoreError) { rollbackErrors.push(restoreError); }
    if (rollbackErrors.length) throw new Error('Restauration du checkpoint échouée et rollback incomplet.');
    throw error;
  }
}
