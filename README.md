# isell
iSell website (Lusaka) - phones, computers, gaming ad audio. Built by M&amp;P Developers.


Live at https://isellzm.com

## Reliability notes (system design check, 10 Dec 2026)
- **Admin reads lists 1,000 rows at a time** (`apiAll` in admin.html). Supabase returns at most 1,000 rows per request, so orders, payments, customers and rewards past 1,000 used to be cut off silently.
- **Slow connections:** the shop waits 2.5 s for live prices, then shows the last prices the phone saw (`isellweb2.live`, max 30 days old) and offers "Refresh" when newer prices arrive.
- **Failures stay contained:** each page section and each start-up step runs on its own; a failing one shows a short notice and is reported.
- **Problem reports:** errors and slow loads go to the `site_errors` table via `log_site_error` (run the setup-site-errors.sql script, kept privately, once). Staff see them in admin → Settings → Website problems. Nothing is sent until the SQL is run.
- **Backups:** admin → Settings → Download full backup (owner only) saves every table as one JSON file. Uploaded product photos in Supabase Storage are not in that file.
- **Watch:** past about 10,000 orders or payments, admin will start to load slowly (a "slow" problem report appears over 8 s); then move report totals into a database function.
- **Staff-page craft layer (13 Dec 2026):** `craft.css` / `craft.js` on admin and accessories. Buttons squish when pressed, fields that fail a check shake and turn red until fixed, and buttons are at least 44 px tall on touch screens. Motion is off for reduced-motion users. The shop page (`index.html`) already had its own motion and is unchanged.


## Where things are
- `index.html`: the shop (isellzm.com). `admin.html`: staff admin. `accessories.html`: staff accessories stock.
- **Till page** (`till/`, isellzm.com/till): a separate page for shop employees, with its own sign-in and no access to the admin accessory system. Staff scan barcodes (phone or PC camera, a USB/Bluetooth scanner, or typed), build a basket, set how many, and mark it sold; stock drops at once and new products show within about 10 seconds. It talks to the database only through the `till_*` functions (prices come from the catalogue, cost is never sent). The owner adds employees under **Till staff** in the accessory system after making their sign-in in Supabase. Phones without the browser's built-in barcode reader use `assets/staff/zxing-0.21.3.min.js` (ZXing, Apache-2.0, see `zxing-LICENSE.txt`). The database setup for it is kept privately, off this site.
- `joshua-sasiyana-makasa/`: the founder's profile page.
- `img/`: shop pictures and video. `assets/staff/`: files only the staff pages use (logo, spreadsheet reader).
- `craft.css`, `craft.js`: small motion layer for the staff pages.
- `sw.js`: offline helper for the shop. `robots.txt`, `sitemap.xml`, `CNAME`: search engines and the domain.
- Database setup scripts are kept privately, not in this repository.
