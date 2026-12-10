# IntegrityEnv — Al Dhafra Cryptographic Environmental Inspection Platform

Full Cloudflare architecture (**Cloudflare Pages + Pages Functions + D1 + R2**) powered by the zero-dependency `IntegrityCore` SHA-256 SDK.

## Project Structure

- `public/index.html` — Mobile-first PWA (430px frame, strict light-mode, Emerald `#059669` + Slate `#f8fafc`).
- `public/integrity-core.js` — Shared ES Module SHA-256 SDK (`crypto.subtle`) used identically by browser & edge functions.
- `functions/api/ledger.js` — `GET /api/ledger`: returns `ledger_records`, `inspectors`, `zones`, and `cooldownDays`.
- `functions/api/dispatch.js` — `POST /api/dispatch`: computes & logs deterministic SHA-256 inspector rotation.
- `functions/api/seal.js` — `POST /api/seal`: verifies `H_img` & record hash at the edge, uploads photo to R2, and appends to D1 (`UNIQUE` `prev_hash`).
- `functions/api/evidence/[key].js` — `GET /api/evidence/:key`: serves evidence photos from R2 with immutable cache headers.
- `functions/api/demo-tamper.js` — `POST /api/demo-tamper`: Judge Demo endpoint to simulate unauthorized DB edit & restore.
- `schema.sql` — Cloudflare D1 SQLite schema + Al Dhafra master data seed.
- `wrangler.toml` — Cloudflare Pages, D1, and R2 bindings.

## Safe Deployment (Cloudflare)

1. **Create D1 Database & update `database_id` in `wrangler.toml`:**
   ```bash
   npx wrangler d1 create integrity-env-db
   ```
2. **Apply D1 schema (local & remote):**
   ```bash
   npx wrangler d1 execute integrity-env-db --local --file=./schema.sql
   npx wrangler d1 execute integrity-env-db --remote --file=./schema.sql
   ```
3. **Create R2 Bucket:**
   ```bash
   npx wrangler r2 bucket create integrity-env-evidence
   ```
4. **Run local full-stack simulation:**
   ```bash
   npx wrangler pages dev public
   ```
5. **Deploy to Cloudflare Pages:**
   ```bash
   npx wrangler pages deploy public
   ```
