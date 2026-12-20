import { NextResponse } from 'next/server';
import { APP } from '@/lib/app';
import { cloverConfig, cloverMissing } from '@/lib/clover/config';
import { getStore } from '@/lib/core/store';

export const dynamic = 'force-dynamic';

/**
 * T4CTILE release-readiness gate.
 * /api/health remains a process/storage liveness probe shared by the suite.
 * This app-specific endpoint fails closed unless PostgreSQL, Clover runtime
 * configuration, HTTPS public origin, and an exact source commit are present.
 * It never returns credential values.
 */
export async function GET() {
  const store = getStore();
  let storage: 'ok' | 'down' = 'ok';
  try {
    await store.getKv('t4ctile:readiness');
  } catch {
    storage = 'down';
  }

  const missing = [...cloverMissing()];
  if (store.mode !== 'postgres') missing.push('DATABASE_URL');

  const appBaseUrl = cloverConfig.appBaseUrl;
  if (appBaseUrl) {
    try {
      const origin = new URL(appBaseUrl);
      // URL normalizes dot segments and empty query/fragment delimiters.
      // Check the original authority too, before trusting the parsed origin.
      if (!/^https:\/\/[^/\\@?#\s]+$/i.test(appBaseUrl) ||
          origin.protocol !== 'https:' || origin.username || origin.password) {
        missing.push('APP_BASE_URL_HTTPS_ORIGIN');
      }
    } catch {
      missing.push('APP_BASE_URL_HTTPS_ORIGIN');
    }
  }

  const commit = (process.env.SOURCE_COMMIT ?? '').trim();
  if (!/^[0-9a-f]{40}$/i.test(commit)) missing.push('SOURCE_COMMIT');

  const uniqueMissing = [...new Set(missing)];
  const ready = storage === 'ok' && store.mode === 'postgres' && uniqueMissing.length === 0;

  return NextResponse.json({
    ok: ready,
    ready,
    app: APP.key,
    storage,
    storageMode: store.mode,
    missing: uniqueMissing,
    commit: /^[0-9a-f]{40}$/i.test(commit) ? commit : null,
  }, {
    status: ready ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
