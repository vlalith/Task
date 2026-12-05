# AGENTS.md

## Project Overview
ShopLedger is a Node.js / Express internal POS billing, inventory tracking, Khata credit ledger, and GST invoicing web application backed by a local JSON file (`data/db.json`) and a vanilla HTML/CSS/JS frontend (`public/`).

## Setup & Run Commands
- Install dependencies: `npm install`
- Start server: `npm start` (runs `node server.js`, listens on `process.env.PORT || 3000`)
- App UI: `http://localhost:3000`
- Printable GST invoice: `GET /orders/:id/invoice`
- Tests: Run `node --test` (no automated suite is pre-configured in `npm test`, which exits 1). Use in-memory data in unit tests; never mutate `data/db.json` during test runs.

## Repository Map
- `server.js` — Express setup, static serving (`public/`), `/api` router mounts, and `GET /orders/:id/invoice`.
- `config.js` — Port, `adminKey`, shop metadata/GSTIN, `tax` (`defaultRate`, `hsnSlabs`), `inventory` defaults, and `coupons`.
- `routes/` — Express routers (`products.js`, `orders.js`, `customers.js`, `reports.js`).
- `lib/` — Domain and utility modules:
  - `store.js` — Synchronous `read()`, `write()`, and `appendAudit()` (capped at 100 entries) on `data/db.json`.
  - `orders.js` & `dates.js` — Order creation, lookup, cancellation, filtering/sorting, and `DD/MM/YYYY` date helpers.
  - `ledger.js` — Customer Khata credit limit enforcement (`chargeOrderToKhata`), reversal (`reverseOrderDebit`), and settlements (`recordSettlement`).
  - `pricing.js`, `tax.js`, `coupons.js` — Cart subtotal, coupon validation/caps, HSN GST slab lookup (`5%`, `12%`, `18%`), and CGST/SGST split.
  - `inventory.js` — Stock lookup, `getSellableStock()`, `check()`, `reserve()`, `release()`, `summarize()`.
  - `invoice.js` & `reports.js` — HTML tax invoice rendering and dashboard/GST reconciliation summaries.
- `public/` — 4-tab SPA (`index.html`, `js/app.js`, `css/style.css`).
- `data/db.json` — Persistent JSON database (`products`, `orders`, `customers`, `settlements`, `auditLog`, `nextOrderId`, `nextSettlementId`).
- `docs/architecture.svg` — Architecture and `POST /api/orders` flow diagram.

## Code Conventions
- Use CommonJS (`require` / `module.exports`) and ES5 syntax (`var`, `function`) to match the existing codebase.
- Keep domain logic in `lib/` and keep `routes/` focused on request parsing, validation, and calling `store.write(db)`.
- Do not modify `data/db.json` or add new npm dependencies unless explicitly requested.

## Domain & Codebase Pitfalls
- **Order dates & filtering (`lib/orders.js`, `lib/dates.js`)**: Order dates in `data/db.json` are stored as `DD/MM/YYYY` strings, while `<input type="date">` sends `YYYY-MM-DD`. Converting to `DD/MM/YYYY` or comparing `DD/MM/YYYY` strings directly sorts/filters by day-of-month instead of chronologically; normalize to `YYYY-MM-DD` for comparison/sorting.
- **Khata settlements (`routes/customers.js`, `lib/ledger.js`)**: `public/js/app.js` sends `amount` as a string from the number input, so `recordSettlement()` must validate and coerce `amount` numerically (rejecting `0`, negatives, `NaN`, non-numeric strings, booleans) rather than performing `+ amount` string concatenation.
- **Checkout vs. Invoice math (`lib/pricing.js` vs. `lib/invoice.js`)**: `lib/invoice.js` uses `config.tax.defaultRate` and applies coupons post-tax when `gstRate` is absent; keep out of unrelated tickets unless modifying invoicing.
- **Inventory checks & cancellation (`lib/inventory.js`)**: `check()` uses `qty >= sellable` and `release()` references `items[i].productId` / `p.reserved` instead of `items[i].id` / `p.stock`.

