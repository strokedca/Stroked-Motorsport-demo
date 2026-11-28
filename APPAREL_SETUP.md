# Stroked Clothing & Apparel shop

**Status: not launched.** The shop page lists 19 shirts with prices, but every order button shows "Ordering opens soon" until a Stripe Payment Link is added for that shirt. This branch is a draft and must not be merged to `main` until the owner approves the launch.

## How it works

- `clothing-apparel.html` is static: photos, names, prices and an inactive order button per shirt.
- `assets/stroked-apparel-config.js` holds one Stripe Payment Link per shirt (empty = not for sale yet).
- `assets/stroked-apparel.js` turns a button into an order link only if the link passes the same check as the event checkout: exact `https://buy.stripe.com/` host, a plain path, no query string or fragment, and `test_` links only in the testing build.
- Payment, size choice and shipping address all happen on Stripe's hosted page. No card data, address or order record touches this site or Supabase. Nothing in Supabase was changed.
- Photos live in `assets/apparel/` and are served from the site itself, so the existing Content Security Policy is unchanged.

## Prices (starting point, owner will adjust)

| Shirts | Price (CAD) |
|---|---|
| Graphic compass tees (6) | $36.99 |
| Saying tees (13) | $32.99 |
| Shipping in Canada | $9.95 flat |

No GST/HST is added, as confirmed by the owner on 2026-11-12. Revisit once apparel sales approach the $30,000 small-supplier threshold.

Not yet handled: 2XL/3XL surcharges, free shipping over a threshold, a multi-shirt cart, and print/ship fulfilment (owner still deciding).

## Turning on a shirt (when ready)

1. In Stripe, create a Payment Link for the shirt's product and price.
2. Add a **dropdown custom field** "Size" with the sizes for that shirt (S–3XL, or S–2XL for women's).
3. Turn on **Collect customers' addresses → Shipping**, limited to Canada, and add a $9.95 shipping rate.
4. Allow quantity adjustment if wanted.
5. Paste the link into `assets/stroked-apparel-config.js` for that shirt's id, run `npm test`, then `npm run build:production` and copy `dist/release-manifest.json` to the root.
6. Stripe emails each order (size, address) to the account owner. Fulfil manually until a print partner is chosen.

## Tests

`tests/apparel.test.mjs` checks that every product has a local photo, alt text and price; that the config holds only empty or Stripe links; that look-alike, `javascript:`, query-string and wrong-mode links are refused; and that the production build ships every referenced file.
