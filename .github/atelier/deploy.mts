import { appendFileSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

function checkStaticTree(root: string): void {
  const current = lstatSync(root);
  if (!current.isDirectory() || current.isSymbolicLink()) throw new Error('L’export doit être un répertoire régulier.');
  for (const item of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, item.name);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink() || (!stat.isFile() && !stat.isDirectory())) throw new Error('Liens et fichiers spéciaux interdits dans l’export.');
    if (item.name.startsWith('.') || /^(?:credentials?|secrets?)$/iu.test(item.name)) throw new Error('Fichier masqué ou sensible dans l’export.');
    if (stat.isDirectory()) checkStaticTree(path);
  }
}

export function prepareStaticPreview(source: string, destination: string, orgId: string, projectId: string): void {
  if (!/^team_[A-Za-z0-9]+$/u.test(orgId) || !/^prj_[A-Za-z0-9]+$/u.test(projectId)) throw new Error('Identifiants Vercel invalides.');
  checkStaticTree(source);
  const output = join(destination, '.vercel/output');
  mkdirSync(output, { recursive: true });
  cpSync(source, join(output, 'static'), { recursive: true, dereference: false });
  writeFileSync(join(destination, '.vercel/project.json'), JSON.stringify({ orgId, projectId }, null, 2));
  writeFileSync(join(output, 'config.json'), JSON.stringify({
    version: 3,
    routes: [
      { src: '/(.*)', headers: { 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' }, continue: true },
      { handle: 'filesystem' },
      { src: '/(.*)', dest: '/404.html', status: 404 },
    ],
  }, null, 2));
}

export async function deploy(env: Record<string, string | undefined> = process.env): Promise<string> {
  const output = resolve(env.ATELIER_OUTPUT || '/tmp/mestier-result');
  const candidate = JSON.parse(readFileSync(join(output, 'candidate.json'), 'utf8'));
  if (candidate.mode === 'diagnostic' || candidate.checksPassed !== true || !['approved', 'audited', 'no_changes'].includes(candidate.verdict)) throw new Error('Cette proposition n’est pas éligible à un aperçu.');
  const token = env.VERCEL_TOKEN;
  if (!token || !env.ATELIER_VERCEL_CLI) throw new Error('Le secret VERCEL_TOKEN et la CLI sont nécessaires pour l’aperçu facultatif.');
  const stage = mkdtempSync(join(tmpdir(), 'mestier-preview-'));
  const redact = (value: string) => value.split(token).join('[secret masqué]');
  try {
    prepareStaticPreview(join(output, 'out'), stage, env.VERCEL_ORG_ID || '', env.VERCEL_PROJECT_ID || '');
    const result = spawnSync(process.execPath, [env.ATELIER_VERCEL_CLI, 'deploy', '--prebuilt', '--target=preview', '--archive=tgz', '--yes', '--token', token], {
      cwd: stage, encoding: 'utf8', timeout: 10 * 60_000, maxBuffer: 2_000_000,
      env: { PATH: env.PATH, HOME: stage, CI: 'true', VERCEL_TELEMETRY_DISABLED: '1', VERCEL_ORG_ID: env.VERCEL_ORG_ID, VERCEL_PROJECT_ID: env.VERCEL_PROJECT_ID },
    });
    if (result.error || result.status !== 0) {
      console.error(redact(String(result.stderr || 'Le déploiement facultatif a échoué.')).slice(-8_000));
      throw new Error('Vercel n’a pas confirmé la création de l’aperçu.');
    }
    const urls = String(result.stdout || '').match(/https:\/\/[a-z0-9-]+\.vercel\.app\b/gu);
    const url = urls?.at(-1);
    if (!url) throw new Error('Vercel n’a pas retourné d’URL d’aperçu vérifiable.');
    writeFileSync(join(output, 'preview.json'), JSON.stringify({ url, projectId: env.VERCEL_PROJECT_ID, target: 'preview' }, null, 2));
    appendFileSync(join(output, 'report.md'), `\n\n## Aperçu Vercel\n\n[Ouvrir la proposition](${url})\n\nCet aperçu est séparé du domaine de production.\n`);
    console.log(`Aperçu prêt : ${url}`);
    return url;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { await deploy(); } catch (error) { console.error(error instanceof Error ? error.message : 'Aperçu indisponible.'); process.exitCode = 1; }
}
