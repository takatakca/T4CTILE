import { tierAtLeast } from '@/lib/app';
import { isCtx, requireMerchant } from '@/lib/core/guard';
import { fail, ok, readJson } from '@/lib/core/http';
import { saveSettings, type KioskSettings } from '@/lib/domain/kiosk';

export const dynamic = 'force-dynamic';

// { welcomeFr?, welcomeEn?, idleSeconds?, photoBaseUrl? (Premium) } — kiosk.settings (manager by default).
export async function PUT(req: Request) {
  const c = await requireMerchant(req, 'base', { action: 'kiosk.settings' });
  if (!isCtx(c)) return c;
  const b = await readJson(req);
  if (!b) return fail('JSON body required');
  const patch: Partial<KioskSettings> = {};
  for (const k of ['welcomeFr', 'welcomeEn', 'photoBaseUrl'] as const) if (b[k] !== undefined) patch[k] = String(b[k]);
  if (b.suggestedItemIds !== undefined) patch.suggestedItemIds = String(b.suggestedItemIds).split(',').map((id) => id.trim()).filter(Boolean);
  if (b.idleSeconds !== undefined) patch.idleSeconds = Number(b.idleSeconds);
  const r = await saveSettings(c.merchantId, patch, tierAtLeast(c.tier, 'premium'));
  return r.ok ? ok({ settings: r.settings }) : fail(r.error);
}
