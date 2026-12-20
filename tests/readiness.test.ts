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
  delete process.env.CLOVER_CLIENT_ID;
});

describe('T4CTILE production readiness', () => {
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
