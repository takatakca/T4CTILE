// Run only in an ephemeral CI job. No ports, registry pushes, real credentials or merchant traffic.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';

const platform = 'linux/amd64';
const revisionKeys = ['SOURCE_COMMIT', 'T4CTILE_BUILD_COMMIT'] as const;
const paths = [
  'Dockerfile', 'package.json', 'package-lock.json', 'tsconfig.json', 'vitest.config.mts',
  'next.config.mjs', 'app', 'components', 'config', 'lib', 'public', 'docs/legal',
  'scripts', 'tests', 'README.md', 'DEPLOY.md', '.env.example',
];

export function proofPlan(sha: string) {
  if (!/^[0-9a-f]{40}$/.test(sha) || /^0+$/.test(sha)) throw new Error('Expected a full non-zero PR head SHA');
  return {
    builds: [
      { name: 'A', args: ['--build-arg', 'SOURCE_COMMIT=' + sha], revision: sha },
      { name: 'B', args: [], revision: '' },
    ],
    probes: [
      { name: 'A', image: 'A', args: [], expected: sha },
      { name: 'B', image: 'B', args: [], expected: null },
      { name: 'B-bis', image: 'B', args: ['--env', 'SOURCE_COMMIT=' + sha], expected: null },
    ],
  };
}

// Omission and the empty string are intentionally different for the embedded revision.
export function checkImage(env: string[], expected: string) {
  for (const key of revisionKeys) {
    const matches = env.filter(entry => entry.startsWith(key + '='));
    if (matches.length !== 1 || matches[0] !== key + '=' + expected) {
      throw new Error('Missing, duplicate or incorrect image field: ' + key);
    }
  }
  return { SOURCE_COMMIT: expected, T4CTILE_BUILD_COMMIT: expected };
}

export function checkReadiness(observed: unknown, commit: string | null) {
  const ready = commit !== null;
  const expected = {
    status: ready ? 200 : 503,
    cacheControl: 'no-store',
    body: {
      app: 't4ctile', ok: ready, ready, storage: 'ok', storageMode: 'postgres',
      commit, missing: ready ? [] : ['SOURCE_COMMIT'],
    },
  };
  // Never print a response that could contain an unexpected, sensitive field.
  if (!isDeepStrictEqual(observed, expected)) throw new Error('Unexpected readiness status, headers or body');
  return expected;
}

// Only connection refusal during process startup is retryable. A 503 is a result, not a retry signal.
const probe = `
  const url = 'http://127.0.0.1:3000/api/readiness';
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000) });
      const body = await r.json();
      console.log(JSON.stringify({ status: r.status, cacheControl: r.headers.get('cache-control'), body }));
      break;
    } catch (e) {
      if (e.cause?.code !== 'ECONNREFUSED' || i === 29) process.exit(1);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
`;

function docker(args: string[], variables: Record<string, string> = {}, input?: Buffer) {
  try {
    return execFileSync('docker', args, {
      encoding: 'utf8', input, env: { ...process.env, ...variables }, stdio: 'pipe',
      timeout: 360_000, maxBuffer: 8 * 1024 * 1024,
    }).trim();
  } catch {
    throw new Error('Docker ' + args[0] + ' failed');
  }
}

function pullPinned(tag: string) {
  docker(['pull', '--platform', platform, tag]);
  const ref = docker(['image', 'inspect', '--format', '{{index .RepoDigests 0}}', tag]);
  if (!/@sha256:[0-9a-f]{64}$/.test(ref)) throw new Error('No immutable digest for ' + tag);
  return ref;
}

const record = (event: string, data: object) => console.log(JSON.stringify({ at: new Date().toISOString(), event, ...data }));

async function main() {
  if (process.env.GITHUB_ACTIONS !== 'true' || process.env.GITHUB_EVENT_NAME !== 'pull_request' ||
      process.env.RUNNER_ENVIRONMENT !== 'github-hosted') throw new Error('Requires a GitHub-hosted PR job');
  const sha = process.env.PROOF_HEAD_SHA ?? '';
  const plan = proofPlan(sha);
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  if (git('rev-parse', 'HEAD^2') !== sha) throw new Error('The checkout does not match the PR head');

  // Use the exact Git objects, not the merge checkout, node_modules, .next or local environment files.
  const context = execFileSync('git', ['archive', '--format=tar', sha, '--', ...paths], { maxBuffer: 32 * 1024 * 1024 });
  const label = 't4ctile.proof=' + process.env.GITHUB_RUN_ID + '-' + process.env.GITHUB_RUN_ATTEMPT;
  const node = pullPinned('node:22-alpine');
  record('source', { sha, tree: git('rev-parse', sha + '^{tree}'), lock: git('rev-parse', sha + ':package-lock.json'), platform, node });
  const images = new Map<string, string>();
  for (const build of plan.builds) {
    record('building', { name: build.name });
    const id = docker(['build', '--quiet', '--no-cache', '--platform', platform, '--label', label,
      '--build-arg', 'NODE_IMAGE=' + node, ...build.args, '-'], {}, context);
    if (!/^sha256:[0-9a-f]{64}$/.test(id) || [...images.values()].includes(id)) throw new Error('Expected distinct image IDs');
    const env = JSON.parse(docker(['image', 'inspect', '--format', '{{json .Config.Env}}', id]));
    const revision = checkImage(env, build.revision);
    images.set(build.name, id);
    record('built', { name: build.name, id, revision, steps: ['npm ci', 'npm test', 'npm run build'] });
  }

  const postgres = pullPinned('postgres:16-alpine');
  const network = docker(['network', 'create', '--internal', '--label', label, 'proof-' + randomBytes(8).toString('hex')]);
  const run = ['run', '--detach', '--network', network, '--label', label, '--platform', platform];
  const password = randomBytes(24).toString('hex');
  const db = docker([...run, '--network-alias', 'db', '--tmpfs', '/var/lib/postgresql/data',
    '--env', 'POSTGRES_PASSWORD', postgres], { POSTGRES_PASSWORD: password });
  for (let attempt = 1; ; attempt++) {
    try {
      docker(['exec', db, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']);
      break;
    } catch {
      if (attempt === 30) throw new Error('Isolated PostgreSQL did not start');
      await delay(1000);
    }
  }
  record('database', { postgres, db, network });
  const key = () => randomBytes(32).toString('hex');
  const runtime = {
    HOSTNAME: '127.0.0.1', DATABASE_URL: 'postgresql://postgres:' + password + '@db:5432/postgres',
    APP_BASE_URL: 'https://t4ctile.example.invalid', CLOVER_CLIENT_SECRET: key(), CLOVER_WEBHOOK_AUTH: key(),
    TOKEN_ENCRYPTION_KEY: key(), SESSION_SECRET: key(), ADMIN_TOKEN: key(),
  };
  const settings = Object.keys(runtime).flatMap(k => ['--env', k]);
  for (const test of plan.probes) {
    const image = images.get(test.image)!;
    const container = docker([...run, '--no-healthcheck', ...settings, ...test.args, image], runtime);
    record('probing', { name: test.name, image, container });
    const actual = docker(['exec', container, 'node', '-p',
      'JSON.stringify([process.env.SOURCE_COMMIT, process.env.T4CTILE_BUILD_COMMIT])']);
    const runtimeSource = test.name === 'B-bis' ? sha : test.expected ?? '';
    if (actual !== JSON.stringify([runtimeSource, test.expected ?? ''])) throw new Error('Unexpected runtime revision fields');
    const raw = docker(['exec', container, 'node', '--input-type=module', '-e', probe]);
    let observed: unknown;
    try { observed = JSON.parse(raw); } catch { throw new Error('Invalid probe output'); }
    record('readiness', { name: test.name, image, container, runtimeSource, ...checkReadiness(observed, test.expected) });
  }
  record('passed', { sha, builds: plan.builds.length, probes: plan.probes.length });
}

if (import.meta.main) await main();
