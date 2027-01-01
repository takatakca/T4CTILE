import { NextResponse } from 'next/server';
import { APP } from '@/lib/app';
import { cloverConfig, cloverMissing } from '@/lib/clover/config';
import { getStore } from '@/lib/core/store';

export const dynamic = 'force-dynamic';

function validEncryptionKey(raw: string): boolean {
  if (/^[a-f0-9]{64}$/i.test(raw)) return true;
  // Buffer.from alone silently skips invalid base64 characters.
  if (!/^[A-Za-z0-9+/]{43}=?$/.test(raw)) return false;
  const bytes = Buffer.from(raw, 'base64');
  return bytes.length === 32 && bytes.toString('base64').slice(0, -1) === raw.slice(0, 43);
}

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
  if (!validEncryptionKey((process.env.TOKEN_ENCRYPTION_KEY ?? '').trim())) missing.push('TOKEN_ENCRYPTION_KEY');
  if ((process.env.SESSION_SECRET ?? '').trim().length < 32) missing.push('SESSION_SECRET');
  if ((process.env.ADMIN_TOKEN ?? '').trim().length < 24) missing.push('ADMIN_TOKEN');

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

  const source = (process.env.SOURCE_COMMIT ?? '').trim().toLowerCase();
  const image = process.env.T4CTILE_BUILD_COMMIT?.trim().toLowerCase();
  // Non-container hosts can supply SOURCE_COMMIT alone. An explicitly empty
  // image revision must not be silently replaced by a runtime override.
  const commit = /^[0-9a-f]{40}$/.test(source) && !/^0{40}$/.test(source)
    && (image === undefined || image === source) ? source : null;
  if (!commit) missing.push('SOURCE_COMMIT');

  const uniqueMissing = [...new Set(missing)];
  const ready = storage === 'ok' && store.mode === 'postgres' && uniqueMissing.length === 0;

  return NextResponse.json({
    ok: ready,
    ready,
    app: APP.key,
    storage,
    storageMode: store.mode,
    missing: uniqueMissing,
    commit,
  }, {
    status: ready ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
