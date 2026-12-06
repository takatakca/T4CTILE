# T4CTILE — direct competitor review (2026-12-06)

## Competitor selected

**Clover Kiosk (official Clover Canada product)** — https://www.clover.com/ca/kiosk

This is the closest direct competitor because it sells the same restaurant self-ordering workflow on the Clover POS ecosystem.

## Directly verified competitor capabilities

Read from Clover Canada's public product page on 2026-12-06:

- All-in-one 24-inch ordering touchscreen, separate 8-inch payment touchscreen, and built-in thermal printer.
- Accepts contactless, chip, swipe and debit PIN payments.
- Wi-Fi, Ethernet and LTE connectivity.
- Menu is pulled from Clover POS; orders route to the Kitchen Display System or kitchen printer.
- Guided setup includes checking item images, tipping and printer setup.
- Promotes cross-selling and upselling.
- Optional wall mounting and 100mm VESA mounting.
- **Important Québec gap:** Clover explicitly says Clover Kiosk is English-only and not offered in Québec.

Source: https://www.clover.com/ca/kiosk (accessed 2026-12-06).

## T4CTILE comparison against current repository source

| Capability | Clover Kiosk | T4CTILE source verified |
|---|---|---|
| Live Clover menu | Yes | Yes, menu endpoint reads Clover |
| Create Clover order | Yes | Yes, order route |
| Kitchen printing | Yes | Yes, print event attempted after order |
| Payment on device | Yes | No; web kiosk says pay at counter |
| Separate payment screen | 8-inch | Not implemented |
| Built-in printer hardware | Yes | Depends on browser/device and Clover printer routing; no kiosk hardware acceptance evidence |
| LTE connectivity | Yes | Browser network only; no LTE/device control |
| Guided setup | Yes | Basic pairing/settings checklist only |
| Upsell | Yes | Added in this branch: merchant-configurable live-menu suggestions shown in cart |
| Quebec French | No | FR/EN interface in source |

## Implemented parity improvement in this branch

- Premium merchants can configure up to 10 suggested Clover item IDs in the kiosk screen settings.
- The kiosk menu API filters those suggestions against the current Clover menu snapshot and excludes unavailable or variable-price items.
- Suggested items appear as one-tap additions in the cart for Premium kiosks; items with modifier groups still open the normal required-options dialog.
- Duplicate IDs are removed; malformed IDs and more than 10 suggestions are rejected. Enter `none` to clear the list.
- No third-party service, subscription, external send or new permission is introduced.

## Remaining gaps — not claimed as delivered

1. Native Clover Payments / Android kiosk integration and separate payment display.
2. Hardware-specific printer status, guided printer pairing, LTE/device health and kiosk device management.
3. Full Clover-supported tipping flow and payment acceptance.
4. Physical accessibility/height validation and actual store acceptance.
5. Advanced AI or campaign-driven recommendations through M4RKETING.

The web kiosk must not claim device payment or hardware capabilities until the corresponding Clover integration and real device acceptance are complete.

Signed: Taktak — 2026-12-06
