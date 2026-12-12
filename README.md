# isell
iSell website (Lusaka) - phones, computers, gaming ad audio. Built by M&amp;P Developers.


Live at https://isellzm.com

## Reliability notes (system design check, 10 Dec 2026)
- **Admin reads lists 1,000 rows at a time** (`apiAll` in admin.html). Supabase returns at most 1,000 rows per request, so orders, payments, customers and rewards past 1,000 used to be cut off silently.
- **Slow connections:** the shop waits 2.5 s for live prices, then shows the last prices the phone saw (`isellweb2.live`, max 30 days old) and offers "Refresh" when newer prices arrive.
- **Failures stay contained:** each page section and each start-up step runs on its own; a failing one shows a short notice and is reported.
- **Problem reports:** errors and slow loads go to the `site_errors` table via `log_site_error` (run `supabase/setup-site-errors.sql` once). Staff see them in admin → Settings → Website problems. Nothing is sent until the SQL is run.
- **Backups:** admin → Settings → Download full backup (owner only) saves every table as one JSON file. Uploaded product photos in Supabase Storage are not in that file.
- **Watch:** past about 10,000 orders or payments, admin will start to load slowly (a "slow" problem report appears over 8 s); then move report totals into a database function.

## Offer emails (12 Dec 2026)
- Customers tick **“Send me iSell offers by email”** at sign-up or in My account (separate from the WhatsApp offers box). Choices live in `email_optins`.
- The owner writes an email in admin → **Email offers**, sends a test to their own staff email, then sends to everyone who said yes. Staff can preview but not send.
- Sending runs inside the database (`supabase/setup-email-offers.sql`, pg_net) through **Brevo's free plan**, from support@isellzm.com. The Brevo key is in Supabase **Vault** as `brevo_api_key`; it is never in this repo or the browser.
- At most **280 emails per 24 hours** (Brevo free: 300). Bigger lists wait; press “Send the next part” the next day.
- Every email ends with an Unsubscribe link: `isellzm.com/?unsubscribe=<token>` asks once, then stops offer emails. No sign-in needed.
