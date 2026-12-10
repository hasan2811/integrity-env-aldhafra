# EcoProof — SHA-256 Environmental Integrity Platform

Full Cloudflare architecture (**Cloudflare Pages + Pages Functions + D1 + R2**) powered by the zero-dependency `IntegrityCore` SHA-256 SDK for Al Dhafra environmental compliance.

## Non-Negotiable Guardrails (Do Not Change)

1. **Primary Brand:** Always use **EcoProof** (`SHA-256 ENV INTEGRITY`) as the sole application brand across UI, manifest, and reports. Never re-introduce old project names.
2. **UI Language:** All user-facing UI text, labels, guides, toasts, and printable reports must remain in **English**.
3. **Direct Support Contact:** Application support must link directly to WhatsApp **`+971 50 286 1769`** (`https://wa.me/971502861769`).
4. **Cryptographic Preimage & Schema Immutability:**
   - Do not alter `computeRecordHash()` preimage field order in `public/integrity-core.js` (`prevHash || recordId || inspectorId || zoneId || canonicalPayload || evidenceHash || signOffStatus || timestamp`).
   - Keep `prev_hash TEXT UNIQUE NOT NULL` and `hash TEXT UNIQUE NOT NULL` in `schema.sql` to prevent concurrent chain-tip collisions.
5. **Scalability & Performance:**
   - `GET /api/ledger` must remain server-side paginated (`limit`, `offset`, `total`) with parameterized SQL filters (`q`, `severity`, `zoneId`, `inspectorId`, `signOffStatus`), and `mode=verify` reserved for full-chain verification.
6. **Printable PDF Report:**
   - The inspection certificate / violation notice must render as a formal **Black & White (putih-hitam)** printable template containing full metadata, all 12 checklist items (`ENV-01`..`ENV-12`), cryptographic hashes, and the QR verification barcode.
7. **Design System:** Maintain strict light-mode (`#f8fafc` + `#059669`), 430px mobile frame, custom searchable dropdowns (no raw `<select>`), and enterprise toast/error banners.

## Project Structure

- `public/index.html` — Mobile-first PWA (430px frame, English UI, custom searchable dropdowns, infinite scroll, B&W PDF report).
- `public/integrity-core.js` — Shared ES Module SHA-256 SDK (`crypto.subtle`) used identically by browser & edge functions.
- `public/manifest.webmanifest` & `public/favicon.png` — EcoProof PWA manifest and icon.
- `functions/api/ledger.js` — `GET /api/ledger`: server-side paginated & filtered ledger + `mode=verify` full chain.
- `functions/api/dispatch.js` — `POST /api/dispatch`: computes & logs deterministic SHA-256 inspector rotation.
- `functions/api/seal.js` — `POST /api/seal`: verifies `H_img` & record hash at the edge, uploads photo to R2, and appends to D1.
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
   npx wrangler pages dev public --port 8788
   ```
5. **Deploy to Cloudflare Pages:**
   ```bash
   npx wrangler pages deploy public
   ```
