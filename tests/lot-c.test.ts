// Lot C (M1-M9): the release documents and configuration lists must say what the code does.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ mode: 'postgres' as const, getKv: vi.fn(async () => null) }));
vi.mock('@/lib/core/store', () => ({ getStore: () => store }));

import { GET as readiness } from '@/app/api/readiness/route';
import { GET as verification } from '@/app/api/clover/webhooks/route';
import { readOnlyMerchants } from '@/lib/app';
import { cloverConfig } from '@/lib/clover/config';
import { appTimeZone } from '@/lib/core/time';
import app from '@/config/app.config.json';

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const deploy = read('DEPLOY.md');
const readme = read('README.md');
const example = read('.env.example');
const BASE = 'ea51541da6a20fe449c0b25982eb8ccddc9c4a82';
/** Text between two markers; fails if either is missing. */
const between = (doc: string, from: string, to: string) => {
  const a = doc.indexOf(from);
  const b = doc.indexOf(to, a + from.length);
  expect([a >= 0, b > a]).toEqual([true, true]);
  return doc.slice(a, b);
};
const activeNames = [...example.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]);
const READY = {
  APP_BASE_URL: 'https://example.invalid', CLOVER_CLIENT_SECRET: 'synthetic', CLOVER_WEBHOOK_AUTH: 'synthetic',
  TOKEN_ENCRYPTION_KEY: 'ab'.repeat(32), SESSION_SECRET: 's'.repeat(32), ADMIN_TOKEN: 't'.repeat(24),
  SOURCE_COMMIT: 'a'.repeat(40), T4CTILE_BUILD_COMMIT: 'a'.repeat(40),
};
async function check(over: Record<string, string> = {}) {
  for (const [k, v] of Object.entries({ ...READY, ...over })) vi.stubEnv(k, v);
  const res = await readiness();
  return { status: res.status, body: (await res.json()) as { missing: string[] } };
}
afterEach(() => { vi.unstubAllEnvs(); });

describe('lot C', () => {
  it('M1: DEPLOY states a dated source reference, without the stale SHA or an unmerged PR', () => {
    const s = between(deploy, '## État vérifié', '- Plans déjà configurés');
    expect(s).toContain('2027-01-01');
    expect(s).toContain(BASE);
    expect(s).toContain('Le SHA à déployer se lit sur `main`');
    expect(s).not.toContain('b53efcb');
    expect(s).not.toContain('#12');
  });

  it('M2: DNS facts are dated, the reported one is labelled, and the verdict stays NO-GO', () => {
    const s = between(deploy, '- `t4ctile.on2go.ca` :', '## 1. Developer Dashboard');
    expect(s).toContain('2026-12-14');
    expect(s).toContain('NXDOMAIN rapporté le 2026-12-31');
    expect(s).toContain('**Verdict : NO-GO LIVE.**');
  });

  it('M3: every required name is documented and enforced; documented limits are the real ones', async () => {
    const s = between(deploy, '## 2. Variables', '## 3. Vérification');
    for (const name of ['APP_BASE_URL', 'DATABASE_URL', 'CLOVER_CLIENT_SECRET', 'CLOVER_WEBHOOK_AUTH', 'TOKEN_ENCRYPTION_KEY', 'SESSION_SECRET', 'ADMIN_TOKEN', 'SOURCE_COMMIT']) expect(s).toContain(`\`${name}\``);
    expect(s.match(/Ne jamais copier de valeur secrète/g)).toHaveLength(1);
    expect((await check()).status).toBe(200);
    const bad = await check({ TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 255).toString('base64url'), SESSION_SECRET: 's'.repeat(31), ADMIN_TOKEN: 't'.repeat(23) });
    expect(bad.body.missing).toEqual(['TOKEN_ENCRYPTION_KEY', 'SESSION_SECRET', 'ADMIN_TOKEN']);
  });

  it('M3: a set NEVER_WRITE_MERCHANTS replaces the default, as DEPLOY warns', () => {
    vi.stubEnv('NEVER_WRITE_MERCHANTS', 'OTHERMERCHANT');
    expect([...readOnlyMerchants()]).toEqual(['OTHERMERCHANT']);
    expect(deploy).toContain('elle REMPLACE ce défaut');
  });

  it('M4: first deployment stops at 503 on the webhook code only, and its cron command exists in the image', async () => {
    const s = between(deploy, '### 5.1 Premier déploiement', '### 5.2');
    expect(s).toContain('missing: ["CLOVER_WEBHOOK_AUTH"]');
    expect(s).toContain('--build-arg SOURCE_COMMIT=<SHA>');
    expect(s).toContain('wget -qO- --header="Authorization: Bearer $ADMIN_TOKEN"');
    expect(s).not.toContain('curl ');
    const dockerfile = read('Dockerfile');
    expect(dockerfile).toMatch(/^ARG NODE_IMAGE=node:22-alpine$/m);
    expect(dockerfile).toContain('FROM ${NODE_IMAGE} AS run');
    expect(await check({ CLOVER_WEBHOOK_AUTH: '' })).toMatchObject({ status: 503, body: { missing: ['CLOVER_WEBHOOK_AUTH'] } });
  });

  it('M4: reading the webhook verification code requires the admin token', async () => {
    vi.stubEnv('ADMIN_TOKEN', 't'.repeat(24));
    const req = (token: string) => new Request('https://example.invalid/api/clover/webhooks', { headers: { authorization: `Bearer ${token}` } });
    expect((await verification(req('wrong') as never)).status).toBe(401);
    expect((await verification(req('t'.repeat(24)) as never)).status).toBe(200);
  });

  it('M5: the webhook line points to steps 7 and 8, which exist', () => {
    expect(between(deploy, '### 5.2', '### 5.3')).toContain('Suivre les étapes 7 et 8 de la section 5.1');
    const s = between(deploy, '### 5.1', '### 5.2');
    expect(s).toMatch(/^7\. .*webhook/m);
    expect(s).toMatch(/^8\. Saisir `CLOVER_WEBHOOK_AUTH`/m);
  });

  it('M6: the README header is dated and keeps the last recorded 503', () => {
    const s = between(readme, '**Production non certifiée', '## Ce que fait');
    expect(s).toContain('1er janvier 2027');
    expect(s).toContain('HTTP 503 le 20 décembre 2026');
    expect(s).toContain(BASE);
    expect(s).not.toContain('b53efcb');
  });

  it('M7: the code status names the three keys and claims no unmerged PR', () => {
    const s = between(readme, '## État du code', '**Ce qui marche');
    expect(s).toContain('les trois clés (chiffrement, session, administration)');
    expect(s).toContain('Les PR #6 à #10 sont fusionnées');
    expect(s).not.toContain('#12');
    expect(readme).not.toContain('b53efcb');
  });

  it('M8: .env.example adds the three names without values and keeps SOURCE_COMMIT commented', async () => {
    expect(activeNames).toContain('APP_TIMEZONE');
    expect(activeNames).toContain('SUPPORT_URL');
    expect(activeNames).not.toContain('SOURCE_COMMIT');
    expect(example).toMatch(/^# SOURCE_COMMIT=$/m);
    expect(example).toMatch(/^APP_TIMEZONE=$/m);
    expect(example).toMatch(/^SUPPORT_URL=$/m);
    // Why it stays commented: an empty run-time value would override the image's revision.
    expect((await check({ SOURCE_COMMIT: '' })).body.missing).toEqual(['SOURCE_COMMIT']);
  });

  it('M8: an empty APP_TIMEZONE or CLOVER_API_BASE copied from the example falls back to the default', () => {
    vi.stubEnv('APP_TIMEZONE', '');
    vi.stubEnv('CLOVER_API_BASE', '');
    expect(appTimeZone()).toBe('America/Toronto');
    expect(cloverConfig.apiBase).toBe('https://api.clover.com');
  });

  it('M9: envVars lists the required names once, each documented, without the internal one', async () => {
    for (const name of ['TOKEN_ENCRYPTION_KEY', 'SESSION_SECRET', 'ADMIN_TOKEN', 'SOURCE_COMMIT']) expect(app.envVars).toContain(name);
    expect(new Set(app.envVars).size).toBe(app.envVars.length);
    expect(app.envVars).not.toContain('T4CTILE_BUILD_COMMIT');
    for (const name of app.envVars) {
      expect(deploy).toContain(name);
      expect(example).toContain(`${name}=`);
    }
    const empty = await check(Object.fromEntries(Object.keys(READY).map((k) => [k, ''])));
    for (const name of empty.body.missing) expect(app.envVars).toContain(name);
    expect(app.portalStatus).toBe('draft'); // M10 is not part of this change
  });
});
