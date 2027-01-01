// Lot C (M11-M13): what the documents promise about kitchen printing is what the kiosk does.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KioskReceipt } from '@/components/Kiosk';
import { Panel } from '@/components/Panel';
import { hooks } from '@/lib/domain';
import { placeOrder, recentOrders } from '@/lib/domain/kiosk';
import type { PageCtx } from '@/lib/core/page';
import { connect, fakeClover, json, MID } from './helpers';

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const readme = read('README.md');
const deploy = read('DEPLOY.md');
type Printing = 'accepted' | 'refused' | 'interrupted';
let printing: Printing = 'accepted';
let calls: ReturnType<typeof fakeClover>;
const sent = (suffix: string) => calls.filter((c) => c.path.endsWith(suffix)).length;

beforeEach(async () => {
  calls = fakeClover([(u) => {
    if (u.pathname.endsWith('/items')) return { elements: [{ id: 'ITEMSODA0001', name: 'Soda', price: 250, priceType: 'FIXED', categories: { elements: [{ id: 'CATMAIN00001' }] } }] };
    if (u.pathname.endsWith('/categories')) return { elements: [{ id: 'CATMAIN00001', name: 'Boissons' }] };
    if (u.pathname.endsWith('/atomic_order/orders')) return { id: 'ORDER0000001', total: 250 };
    if (u.pathname.endsWith('/print_event')) {
      if (printing === 'interrupted') throw new TypeError('connection lost');
      return printing === 'accepted' ? { id: 'PRINT' } : json({ error: 'printer offline' }, 503);
    }
    return undefined;
  }]);
  await connect();
});
afterEach(() => { vi.unstubAllGlobals(); });

const cases = (['fr', 'en'] as const).flatMap((lang) => (['accepted', 'refused', 'interrupted'] as const).map((mode) => [lang, mode] as const));

describe('lot C, kitchen printing', () => {
  it('M11: the description says the order is kept, not reordered, and that acceptance is not paper', () => {
    expect(readme).toContain('demande l\'impression en cuisine; si la demande échoue, la commande est conservée');
    expect(readme).toContain('sans repasser la commande. Une demande acceptée ne prouve pas la sortie papier.');
    expect(readme).not.toContain('crée la commande dans Clover et l\'envoie à l\'impression cuisine');
  });

  it('M12: the feature list says a failure is flagged without automatic reprint', () => {
    expect(readme).toContain('demande d\'impression cuisine; échec signalé à la borne et au tableau de bord, sans réimpression automatique.');
  });

  it('M13: staff instructions quote the dashboard flag word for word', () => {
    const line = deploy.split('\n').find((l) => l.startsWith('- Impression cuisine :'))!;
    expect(line).toContain('« Impression cuisine à vérifier »');
    expect(line).toContain('ne pas repasser la commande');
    expect(line).toContain('acceptée, refusée et interrompue');
    expect(read('components/Panel.tsx')).toContain('Impression cuisine à vérifier');
  });

  it.each(cases)('M11-M13 (%s, %s): one order, one print request, flags only on failure', async (lang, mode) => {
    printing = mode;
    const placed = await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMSODA0001', quantity: 1 }]);
    expect(placed).toMatchObject({ ok: true, order: { number: 1, printAccepted: mode === 'accepted' } });
    const [receipt] = await recentOrders(MID);
    const screen = renderToStaticMarkup(createElement(KioskReceipt, { receipt, lang, onDismiss: vi.fn() }));
    const panel = renderToStaticMarkup(await Panel({ ctx: { merchantId: MID, lang } as PageCtx, section: 'orders' }));
    const failed = mode !== 'accepted';
    expect(screen.includes('role="alert"')).toBe(failed);
    expect(panel.includes(lang === 'fr' ? 'Impression cuisine à vérifier' : 'Check kitchen ticket')).toBe(failed);

    // Reading the screens and a later "ready" event must neither reorder nor reprint.
    await hooks.onSuiteEvent!({ id: 'e', type: 'order.status_changed', createdAt: '', source: 'foodhub', data: { order: { cloverOrderId: 'ORDER0000001', cloverMerchantId: MID, status: 'ready' } } });
    await hooks.tick?.();
    expect(sent('/atomic_order/orders')).toBe(1);
    expect(sent('/print_event')).toBe(1);
    expect(await recentOrders(MID)).toMatchObject([{ number: 1, ready: true, printAccepted: !failed }]);
  });
});
