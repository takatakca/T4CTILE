// T4CTILE: kiosk order → checked → Clover order + kitchen print, numbers per day, rate limit, ready from Food Hub.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kioskMenu, liveSuggestedItemIds, placeOrder, recentOrders, saveSettings, type KioskSettings } from '@/lib/domain/kiosk';
import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { KioskReceipt } from '@/components/Kiosk';
import { Panel } from '@/components/Panel';
import type { PageCtx } from '@/lib/core/page';
import * as menu from '@/lib/clover/menu';
import { createDeviceKey } from '@/lib/core/devices';
import { POST } from '@/app/api/kiosk/orders/route';
import { hooks } from '@/lib/domain';
import { connect, fakeClover, json, MID } from './helpers';

let calls: ReturnType<typeof fakeClover>;
let n = 0;
let printerOnline = true;
beforeEach(async () => {
  n = 0;
  printerOnline = true;
  calls = fakeClover([(u) => u.pathname.endsWith('/items') ? { elements: [{ id: 'ITEMSODA0001', name: 'Soda', price: 250, priceType: 'FIXED', categories: { elements: [{ id: 'CATMAIN00001' }] }, taxRates: { elements: [{ rate: 500000 }, { rate: 997500 }] } }, { id: 'ITEMOFF00001', name: 'Off', price: 100, available: false, categories: { elements: [{ id: 'CATMAIN00001' }] } }] }
    : u.pathname.endsWith('/categories') ? { elements: [{ id: 'CATMAIN00001', name: 'Boissons' }] }
      : u.pathname.endsWith('/atomic_order/orders') ? { id: `ORDER000000${++n}`, total: 575 }
        : u.pathname.endsWith('/print_event') ? (printerOnline ? { id: 'PRINT' } : json({ error: 'private printer detail' }, 503)) : undefined]);
  await connect();
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

type El = ReactElement<{ children?: ReactNode; onClick?: () => void }>;
function findButtons(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(findButtons);
  if (!isValidElement(node)) return [];
  const el = node as El;
  return el.type === 'button' ? [el] : findButtons(el.props.children);
}

describe('kiosk', () => {
  it.each(['fr', 'en'] as const)('warns the guest and staff about unconfirmed printing in %s', async (lang) => {
    printerOnline = false;
    await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMSODA0001', quantity: 1 }]);
    const [receipt] = await recentOrders(MID);
    const screen = renderToStaticMarkup(createElement(KioskReceipt, { receipt, lang, onDismiss: vi.fn() }));
    expect(screen).toContain('role="alert"');
    expect(screen).toContain('>1</p>');
    expect(screen).toContain(lang === 'fr' ? 'Montrez ce numéro' : 'Show this number');
    expect(screen).toContain(lang === 'fr' ? 'J’ai noté mon numéro</button>' : 'I noted my number</button>');
    const panel = await Panel({ ctx: { merchantId: MID, lang } as PageCtx, section: 'orders' });
    expect(renderToStaticMarkup(panel)).toContain(lang === 'fr' ? 'Impression cuisine à vérifier' : 'Check kitchen ticket');
  });

  it('closes the print warning with its button only, without a new order or reprint', async () => {
    printerOnline = false;
    await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMSODA0001', quantity: 1 }]);
    const [receipt] = await recentOrders(MID);
    const sent = calls.length;
    const onDismiss = vi.fn();
    const root = KioskReceipt({ receipt, lang: 'fr', onDismiss }) as El;
    expect(root.props.onClick).toBeUndefined();
    const buttons = findButtons(root);
    expect(buttons).toHaveLength(1);
    buttons[0].props.onClick!();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(sent);
    expect(calls.filter((c) => c.path.endsWith('/atomic_order/orders'))).toHaveLength(1);
    expect(calls.filter((c) => c.path.endsWith('/print_event'))).toHaveLength(1);
    expect(await recentOrders(MID)).toMatchObject([{ number: 1, printAccepted: false }]);
  });

  it.each([true, undefined])('keeps the usual confirmation for accepted or legacy orders (%s)', (printAccepted) => {
    const screen = renderToStaticMarkup(createElement(KioskReceipt, {
      receipt: { number: 12, printAccepted }, lang: 'fr', onDismiss: vi.fn(),
    }));
    expect(screen).toContain('Payez au comptoir');
    expect(screen).not.toContain('role="alert"');
    expect(screen).not.toContain('<button');
    const onDismiss = vi.fn();
    (KioskReceipt({ receipt: { number: 12, printAccepted }, lang: 'fr', onDismiss }) as El).props.onClick!();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])('keeps one order and reports print acceptance (%s) through the API', async (accepted) => {
    printerOnline = accepted;
    const { key } = await createDeviceKey(MID, 'Entrée', 'kiosk');
    const response = await POST(new Request('https://example.invalid/api/kiosk/orders', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ lines: [{ itemId: 'ITEMSODA0001', quantity: 2 }] }),
    }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true, number: 1, totalCents: 575, printAccepted: accepted,
    });
    expect(calls.filter(c => c.path.endsWith('/atomic_order/orders'))).toHaveLength(1);
    expect(calls.filter(c => c.path.endsWith('/print_event'))).toHaveLength(1);
    const orders = await recentOrders(MID);
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ number: 1, ready: false, printAccepted: accepted });
  });

  it('preserves a rejected print request when the kitchen later marks the order ready', async () => {
    vi.spyOn(menu, 'printOrder').mockRejectedValueOnce(new Error('printer unavailable'));
    const result = await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMSODA0001', quantity: 1 }]);
    expect(result).toMatchObject({ ok: true, order: { number: 1, printAccepted: false } });
    expect(menu.printOrder).toHaveBeenCalledTimes(1);
    expect(n).toBe(1);
    await hooks.onSuiteEvent!({ id: 'e', type: 'order.status_changed', createdAt: '', source: 'foodhub', data: { order: { cloverOrderId: 'ORDER0000001', cloverMerchantId: MID, status: 'ready' } } });
    expect(await recentOrders(MID)).toMatchObject([{ number: 1, ready: true, printAccepted: false }]);
  });

  it('shows only orderable items; photos only with a photo address', async () => {
    const m = await menu.readMenu(MID);
    if (!m.ok) throw new Error(m.error);
    const k = kioskMenu(m.menu, 'https://cdn.example.ca/p');
    expect(Object.keys(k.items)).toEqual(['ITEMSODA0001']);
    expect(k.items.ITEMSODA0001.photo).toBe('https://cdn.example.ca/p/ITEMSODA0001.jpg');
    expect(liveSuggestedItemIds(m.menu, ['ITEMSODA0001', 'ITEMOFF00001', 'ITEMSODA0001', 'MISSINGITEM'])).toEqual(['ITEMSODA0001']);
  });

  it('creates the Clover order, prints it, numbers it, and lights it when Food Hub says ready', async () => {
    const a = await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMSODA0001', quantity: 2 }]);
    const b = await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMSODA0001', quantity: 1 }]);
    expect(a).toMatchObject({ ok: true, order: { number: 1, cloverOrderId: 'ORDER0000001' } });
    expect(b).toMatchObject({ ok: true, order: { number: 2 } });
    const order = calls.find((c) => c.path.endsWith('/atomic_order/orders'))!.body;
    expect(order.orderCart.title).toBe('Borne Entrée · #1');
    expect(calls.filter((c) => c.path.endsWith('/print_event'))).toHaveLength(2);
    expect(await placeOrder(MID, 'Entrée', [{ itemId: 'ITEMOFF00001', quantity: 1 }])).toMatchObject({ ok: false, status: 422 });
    await hooks.onSuiteEvent!({ id: 'e', type: 'order.status_changed', createdAt: '', source: 'foodhub', data: { order: { cloverOrderId: 'ORDER0000001', cloverMerchantId: MID, status: 'ready' } } });
    const recent = await recentOrders(MID);
    expect(recent.find((o) => o.number === 1)?.ready).toBe(true);
    expect(recent.find((o) => o.number === 2)?.ready).toBe(false);
  });

  it('limits a kiosk to 20 orders per 10 minutes', async () => {
    for (let i = 0; i < 20; i++) expect((await placeOrder(MID, 'K', [{ itemId: 'ITEMSODA0001', quantity: 1 }])).ok).toBe(true);
    expect(await placeOrder(MID, 'K', [{ itemId: 'ITEMSODA0001', quantity: 1 }])).toMatchObject({ ok: false, status: 429 });
  });

  it('validates screen settings; photos are Premium', async () => {
    expect(await saveSettings(MID, { idleSeconds: 5 }, true)).toMatchObject({ ok: false });
    expect(await saveSettings(MID, { photoBaseUrl: 'https://cdn.example.ca/p/' }, false)).toMatchObject({ ok: false });
    expect(await saveSettings(MID, { photoBaseUrl: 'https://cdn.example.ca/p/' }, true)).toMatchObject({ ok: true, settings: { photoBaseUrl: 'https://cdn.example.ca/p' } });
    expect(await saveSettings(MID, { suggestedItemIds: 'ITEMSODA0001, ITEMOFF00001, ITEMSODA0001' } as unknown as Partial<KioskSettings>, true)).toMatchObject({ ok: true, settings: { suggestedItemIds: ['ITEMSODA0001', 'ITEMOFF00001'] } });
    expect(await saveSettings(MID, { suggestedItemIds: 'none' } as unknown as Partial<KioskSettings>, true)).toMatchObject({ ok: true, settings: { suggestedItemIds: [] } });
    expect(await saveSettings(MID, { suggestedItemIds: 'ITEMSODA0001' } as unknown as Partial<KioskSettings>, false)).toMatchObject({ ok: false });
    expect(await saveSettings(MID, { suggestedItemIds: 'bad id' } as unknown as Partial<KioskSettings>, true)).toMatchObject({ ok: false });
    expect(await saveSettings(MID, { suggestedItemIds: Array.from({ length: 11 }, (_, i) => `ITEM${i}000`) } as unknown as Partial<KioskSettings>, true)).toMatchObject({ ok: false });
  });
});
