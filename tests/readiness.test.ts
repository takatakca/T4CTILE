import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockStore = vi.hoisted(() => ({
  mode: 'postgres' as 'postgres' | 'memory',
  getKv: vi.fn(),
}));

vi.mock('@/lib/core/store', () => ({
  getStore: () => mockStore,
}));

import { GET } from '@/app/api/readiness/route';

beforeEach(() => {
  mockStore.mode = 'postgres';
  mockStore.getKv.mockReset();
  mockStore.getKv.mockResolvedValue(null);
  process.env.CLOVER_CLIENT_SECRET = 'synthetic-test-secret';
  process.env.APP_BASE_URL = 'https://t4ctile.on2go.ca';
  process.env.CLOVER_WEBHOOK_AUTH = 'synthetic-test-webhook-auth';
  process.env.SOURCE_COMMIT = 'a'.repeat(40);
  delete process.env.T4CTILE_BUILD_COMMIT;
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('hex');
  process.env.SESSION_SECRET = 's'.repeat(32);
  process.env.ADMIN_TOKEN = 't'.repeat(24);
  delete process.env.CLOVER_CLIENT_ID;
});

describe('T4CTILE production readiness', () => {
  it.each(['hex', 'base64'] as const)('accepts a 32-byte %s key and matching build revision', async (encoding) => {
    process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 253).toString(encoding);
    process.env.T4CTILE_BUILD_COMMIT = process.env.SOURCE_COMMIT;
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.commit).toBe('a'.repeat(40));
    for (const name of ['TOKEN_ENCRYPTION_KEY', 'SESSION_SECRET', 'ADMIN_TOKEN']) {
      expect(JSON.stringify(body).includes(process.env[name]!)).toBe(false);
    }
  });

  it.each([
    ['TOKEN_ENCRYPTION_KEY', ''],
    ['TOKEN_ENCRYPTION_KEY', Buffer.alloc(31, 1).toString('hex')],
    ['TOKEN_ENCRYPTION_KEY', Buffer.alloc(33, 1).toString('base64')],
    ['TOKEN_ENCRYPTION_KEY', Buffer.alloc(32, 1).toString('base64') + '!'],
    ['SESSION_SECRET', ''],
    ['SESSION_SECRET', ' ' + 's'.repeat(31)],
    ['ADMIN_TOKEN', ''],
    ['ADMIN_TOKEN', 't'.repeat(23) + ' '],
    ['SOURCE_COMMIT', ''],
    ['SOURCE_COMMIT', '0'.repeat(40)],
  ])('fails closed for missing or invalid %s (case %#)', async (name, value) => {
    if (value) process.env[name] = value;
    else delete process.env[name];
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toMatchObject({ ok: false, ready: false, missing: [name] });
    if (value) expect(JSON.stringify(body).includes(value.trim())).toBe(false);
  });

  it.each(['', 'b'.repeat(40)])('rejects an empty or conflicting image revision (case %#)', async (build) => {
    process.env.T4CTILE_BUILD_COMMIT = build;
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      ok: false, ready: false, commit: null, missing: ['SOURCE_COMMIT'],
    });
  });

  it('passes only with responsive PostgreSQL, required Clover config, HTTPS origin and exact source SHA', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      ready: true,
      storage: 'ok',
      storageMode: 'postgres',
      missing: [],
      commit: 'a'.repeat(40),
    });
  });

  it('fails closed when the app falls back to in-memory storage', async () => {
    mockStore.mode = 'memory';
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      ready: false,
      storageMode: 'memory',
      missing: ['DATABASE_URL'],
    });
  });

  it('lists missing Clover configuration without exposing any values', async () => {
    delete process.env.CLOVER_WEBHOOK_AUTH;
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.missing).toContain('CLOVER_WEBHOOK_AUTH');
    expect(JSON.stringify(body)).not.toContain('synthetic-test-secret');
    expect(JSON.stringify(body)).not.toContain('synthetic-test-webhook-auth');
  });

  it('fails closed when the PostgreSQL probe errors', async () => {
    mockStore.getKv.mockRejectedValue(new Error('synthetic database failure'));
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      storage: 'down',
      storageMode: 'postgres',
    });
  });

  it('requires an HTTPS origin and a full 40-character source SHA', async () => {
    process.env.APP_BASE_URL = 'http://t4ctile.on2go.ca';
    process.env.SOURCE_COMMIT = 'abc123';
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      commit: null,
      missing: expect.arrayContaining(['APP_BASE_URL_HTTPS_ORIGIN', 'SOURCE_COMMIT']),
    });
  });

  it.each([
    'https://fixture:private@example.invalid',
    'https://example.invalid/path/..',
    'https://example.invalid?',
    'https://example.invalid#',
  ])('rejects a non-origin URL without echoing its value (%#)', async (url) => {
    process.env.APP_BASE_URL = url;
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.missing).toContain('APP_BASE_URL_HTTPS_ORIGIN');
    expect(JSON.stringify(body)).not.toContain('example.invalid');
  });
});
