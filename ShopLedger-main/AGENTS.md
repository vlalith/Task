# AGENTS.md

## Project Overview
ShopLedger is a Node.js / Express internal POS billing, inventory tracking, Khata credit ledger, and GST invoicing web application backed by a local JSON file (`data/db.json`) and a vanilla HTML/CSS/JS frontend (`public/`).

## Setup & Run Commands
- Install dependencies: `npm install`
- Start server: `npm start` (runs `node server.js`, listens on `process.env.PORT || 3000`)
- App UI: `http://localhost:3000`
- Printable GST invoice: `GET /orders/:id/invoice`
- Tests: No automated test suite is configured (`npm test` currently exits with `Error: no test specified`). Verify changes with targeted Node scripts or HTTP checks against a copy of `data/db.json`.

## Repository Map
- `server.js` — Express setup, static serving (`public/`), `/api` router mounts, and `GET /orders/:id/invoice`.
- `config.js` — Port, `adminKey`, shop metadata/GSTIN, `tax` (`defaultRate`, `hsnSlabs`), `inventory` defaults, and `coupons`.
- `routes/` — Express routers (`products.js`, `orders.js`, `customers.js`, `reports.js`).
- `lib/` — Domain and utility modules:
  - `store.js` — Synchronous `read()`, `write()`, and `appendAudit()` (capped at 100 entries) on `data/db.json`.
  - `pricing.js` & `tax.js` & `coupons.js` — Cart subtotal, coupon validation/caps, HSN GST slab lookup (`5%`, `12%`, `18%`), and CGST/SGST split.
  - `inventory.js` — Stock lookup, `getSellableStock()`, `check()`, `reserve()`, `release()`, `summarize()`.
  - `orders.js` & `dates.js` — Order creation, lookup, cancellation, filtering, and `DD/MM/YYYY` date helpers.
  - `ledger.js` — Customer Khata credit limit enforcement (`chargeOrderToKhata`), reversal (`reverseOrderDebit`), and settlements (`recordSettlement`).
  - `invoice.js` — HTML tax invoice computation (`computeInvoiceFigures`) and rendering (`render`).
  - `reports.js` — Dashboard summary (`getDashboardSummary`) and ledger-vs-invoice audit (`getGstReconciliation`).
- `public/` — 4-tab SPA (`index.html`, `js/app.js`, `css/style.css`).
- `data/db.json` — Persistent JSON database (`products`, `orders`, `customers`, `settlements`, `auditLog`, `nextOrderId`, `nextSettlementId`).
- `docs/architecture.svg` — Architecture and `POST /api/orders` flow diagram.

## Code Conventions
- Use CommonJS (`require` / `module.exports`) and ES5 syntax (`var`, `function`) to match the existing codebase unless explicitly refactoring.
- Keep business logic in `lib/` and keep `routes/` focused on request parsing, validation, and calling `store.write(db)`.
- Escape untrusted/dynamic text before inserting into HTML (see `esc()` in `lib/invoice.js`).
- Do not leave test mutations in `data/db.json` after verifying changes.

## Domain & Codebase Pitfalls
- **Checkout vs. Invoice math (`lib/pricing.js` vs. `lib/invoice.js`)**: `lib/pricing.js` resolves per-item HSN GST slabs via `lib/tax.js` on post-discount taxable value and enforces `lib/coupons.js` rules/caps. `lib/invoice.js` currently ignores `hsn` (falling back to `config.tax.defaultRate` = `18%`), calculates tax pre-discount, and reads `config.coupons` directly without caps or `minOrder`. `lib/reports.js` (`getGstReconciliation`) surfaces these mismatches.
- **Inventory checks & cancellation (`lib/inventory.js`)**: `check()` compares `qty >= sellable` (blocking the last unit), and `release()` reads `items[i].productId` and decrements `p.reserved` even though `routes/orders.js` stores `id` and `reserve()` decrements `p.stock`.
- **Khata settlements (`routes/customers.js`, `lib/ledger.js`)**: `body.amount` may arrive as a string from the UI; coerce numerically before arithmetic so `totalSettled` does not string-concatenate.
- **Dates (`lib/orders.js`, `lib/dates.js`)**: Order dates are stored as `DD/MM/YYYY` strings; string comparisons (`a.date < b.date`) sort lexicographically rather than chronologically.

