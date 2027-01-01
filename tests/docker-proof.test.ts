import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkImage, checkReadiness, proofPlan } from '../scripts/docker-proof';

const head = 'a'.repeat(40);
const valid = {
  status: 200, cacheControl: 'no-store',
  body: { app: 't4ctile', ok: true, ready: true, storage: 'ok', storageMode: 'postgres', missing: [], commit: head },
};
const refused = {
  status: 503, cacheControl: 'no-store',
  body: { ...valid.body, ok: false, ready: false, missing: ['SOURCE_COMMIT'], commit: null },
};

describe('Docker revision proof', () => {
  it('uses the same pinned base for every stage and fails if the locked install fails', () => {
    const file = readFileSync('Dockerfile', 'utf8');
    expect(file.match(/^FROM .+$/gm)).toEqual([
      'FROM ${NODE_IMAGE} AS deps', 'FROM ${NODE_IMAGE} AS build', 'FROM ${NODE_IMAGE} AS run',
    ]);
    expect(file).toMatch(/^COPY package\.json package-lock\.json \.\/$/m);
    expect(file).toMatch(/^RUN npm ci --legacy-peer-deps --no-audit --no-fund$/m);
    expect(file).not.toMatch(/npm (install|i)\b/);
    expect(file).toContain('RUN --network=none npm test && npm run build');
  });

  it('omits the second build argument entirely and reuses B for a source-only runtime override', () => {
    const { builds, probes } = proofPlan(head);
    expect(builds).toEqual([
      { name: 'A', args: ['--build-arg', 'SOURCE_COMMIT=' + head], revision: head },
      { name: 'B', args: [], revision: '' },
    ]);
    expect(probes).toEqual([
      { name: 'A', image: 'A', args: [], expected: head },
      { name: 'B', image: 'B', args: [], expected: null },
      { name: 'B-bis', image: 'B', args: ['--env', 'SOURCE_COMMIT=' + head], expected: null },
    ]);
  });

  it.each(['', '2e73409c', '0'.repeat(40), 'g'.repeat(40)])('rejects an invalid proof SHA (case %#)', sha => {
    expect(() => proofPlan(sha)).toThrow();
  });

  it('checks both image fields and reports only the two revision keys', () => {
    for (const sha of [head, '']) {
      const env = ['SOURCE_COMMIT=' + sha, 'T4CTILE_BUILD_COMMIT=' + sha, 'UNRELATED=private'];
      expect(checkImage(env, sha)).toEqual({ SOURCE_COMMIT: sha, T4CTILE_BUILD_COMMIT: sha });
    }
  });

  it('distinguishes empty image fields from absent, duplicated and conflicting ones', () => {
    expect(() => checkImage(['SOURCE_COMMIT='], '')).toThrow();
    expect(() => checkImage(['T4CTILE_BUILD_COMMIT='], '')).toThrow();
    expect(() => checkImage(['SOURCE_COMMIT=', 'T4CTILE_BUILD_COMMIT=', 'SOURCE_COMMIT='], '')).toThrow();
    expect(() => checkImage(['SOURCE_COMMIT=' + head, 'T4CTILE_BUILD_COMMIT='], head)).toThrow();
  });

  it('accepts the exact success and refusal contracts and rejects a runtime-only success', () => {
    expect(checkReadiness(valid, head)).toEqual(valid);
    expect(checkReadiness(refused, null)).toEqual(refused);
    expect(() => checkReadiness(valid, null)).toThrow();
    expect(() => checkReadiness(refused, head)).toThrow();
    expect(() => checkReadiness(valid, 'b'.repeat(40))).toThrow();
  });

  it.each([
    { storage: 'down' }, { storageMode: 'memory' }, { app: 'other' }, { ok: true }, { ready: true },
    { commit: head }, { missing: [] }, { missing: ['SOURCE_COMMIT', 'DATABASE_URL'] },
    { missing: ['CLOVER_WEBHOOK_AUTH'] }, { unexpected: 'private' },
  ])('does not count an unrelated 503 as proof (case %#)', change => {
    const response = { ...refused, body: { ...refused.body, ...change } };
    expect(() => checkReadiness(response, null)).toThrow(/^Unexpected readiness status, headers or body$/);
  });

  it('requires the exact HTTP status and no-store header on both paths', () => {
    expect(() => checkReadiness({ ...valid, status: 503 }, head)).toThrow();
    expect(() => checkReadiness({ ...refused, status: 200 }, null)).toThrow();
    expect(() => checkReadiness({ ...valid, cacheControl: null }, head)).toThrow();
    expect(() => checkReadiness({ ...refused, cacheControl: 'public' }, null)).toThrow();
  });
});
