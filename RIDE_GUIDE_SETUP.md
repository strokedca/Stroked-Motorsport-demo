# Ride Guide sales

**Status: not launched.** `ride-guide.html` shows the Maritimes guide. Every button says "Coming soon" until a Stripe Payment Link is added in `assets/stroked-ride-guide-config.js`. Do not merge until the owner approves.

Suggested prices: digital $12.95, printed $24.95 plus mailing. The owner has not approved these yet.

## Turning on a guide

1. In Stripe, create a one-time Payment Link in CAD for that version. For printed copies, collect a Canadian shipping address and add a mailing rate.
2. For digital, use the confirmation message to say the guide is emailed by hand, and how soon.
3. Paste the link into the config, run `npm test` and `npm run build:production`, and copy `dist/release-manifest.json` to the root.
4. Stripe emails the owner about each sale. Send the PDF marked with the buyer's name.

These sales stay in Stripe. The booking webhook ignores payment links that are not in its catalog, so nothing in Supabase changes.
