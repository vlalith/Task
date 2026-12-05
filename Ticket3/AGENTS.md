# AGENTS.md

## Project Overview
ShopLedger is a Node.js / Express internal POS billing, inventory tracking, Khata credit ledger, and GST invoicing web application backed by a local JSON file (`data/db.json`) and a vanilla HTML/CSS/JS frontend (`public/`).

## Setup & Run Commands
- Install dependencies: `npm install`
- Start server: `npm start` (runs `node server.js`, listens on `process.env.PORT || 3000`)
- App UI: `http://localhost:3000`
- Printable GST invoice: `GET /orders/:id/invoice`
- Tests: Run `node --test` (`npm test` is a placeholder that exits 1). Use in-memory fixtures in unit tests; never mutate `data/db.json` during test runs.

## Repository Map
- `server.js` — Express setup, static serving (`public/`), `/api` router mounts, and `GET /orders/:id/invoice`.
- `config.js` — Port, `adminKey`, shop metadata/GSTIN, `tax` (`defaultRate`, `hsnSlabs`), `inventory` defaults, and `coupons`.
- `routes/` — Express routers (`products.js`, `orders.js`, `customers.js`, `reports.js`).
- `lib/` — Domain and utility modules:
  - `store.js` — Synchronous `read()`, `write()`, and `appendAudit()` (capped at 100 entries) on `data/db.json`.
  - `inventory.js` — Stock lookup (`find`), `getSellableStock()`, `check()`, `reserve()`, `release()`, and `summarize()`.
  - `orders.js` & `dates.js` — Order creation (`add`), lookup (`get`), cancellation (`cancel`), filtering (`list`), and `DD/MM/YYYY` date helpers.
  - `ledger.js` — Customer Khata credit limit enforcement (`chargeOrderToKhata`), reversal (`reverseOrderDebit`), and settlements (`recordSettlement`).
  - `pricing.js`, `tax.js`, `coupons.js` — Cart subtotal, coupon validation/caps, HSN GST slab lookup (`5%`, `12%`, `18%`), and CGST/SGST split.
  - `invoice.js` & `reports.js` — HTML tax invoice rendering and dashboard/GST reconciliation summaries.
- `public/` — 4-tab SPA (`index.html`, `js/app.js`, `css/style.css`).
- `data/db.json` — Persistent JSON database (`products`, `orders`, `customers`, `settlements`, `auditLog`, `nextOrderId`, `nextSettlementId`).
- `docs/architecture.svg` — Architecture and `POST /api/orders` flow diagram.

## Code Conventions
- Use CommonJS (`require` / `module.exports`) and ES5 syntax (`var`, `function`) to match the existing codebase.
- Keep domain logic in `lib/` and keep `routes/` focused on request parsing, validation, and calling `store.write(db)`.
- Do not modify `data/db.json` or add new npm dependencies unless explicitly requested.

## Domain & Codebase Pitfalls
- **Inventory fields & stock math (`lib/inventory.js`, `lib/orders.js`)**:
  - `routes/orders.js` stores line items with `id` (not `productId`), and `inventory.reserve()` decrements `p.stock` (leaving `p.reserved` untouched for pre-existing wholesale holds).
  - `getSellableStock(p)` is `Math.max(0, p.stock - (p.reserved || 0))`. `inventory.check()` must allow buying up to `sellable` (`qty <= sellable`) and reject exceeding it across all lines, while `inventory.release()` on `orders.cancel()` must restore `p.stock` via `items[i].id` exactly once.
- **Checkout vs. Invoice math (`lib/pricing.js` vs. `lib/invoice.js`)**: `lib/invoice.js` uses `config.tax.defaultRate` and post-tax coupons when `gstRate` is omitted; keep out of unrelated tickets.
- **Order dates & Khata settlements (`lib/orders.js`, `lib/dates.js`, `lib/ledger.js`)**: Order dates use `DD/MM/YYYY` strings; Khata settlement amounts from UI inputs arrive as strings. Keep unrelated modules unchanged unless part of the active ticket.
