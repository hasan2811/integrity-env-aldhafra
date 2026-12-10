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

## Safe Deployment & Account Security Guide (Cloudflare)

### 1. Create & Harden Your Cloudflare Account
1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com) using a dedicated corporate/project email.
2. **Enable 2FA (Mandatory):** Go to **My Profile → Authentication → Two-Factor Authentication** and enable an Authenticator App (TOTP) or Hardware Key.
3. **Never share your Global API Key.** Create a scoped API Token under **My Profile → API Tokens → Create Token** with least-privilege permissions only:
   - `Account: Cloudflare Pages (Edit)`
   - `Account: D1 (Edit)`
   - `Account: Workers R2 Storage (Edit)`
4. Store secrets only via Cloudflare Secrets (`wrangler pages secret put`), never in `wrangler.toml` or Git.

### 2. Provision D1, R2 & Auth Secret
1. **Login via Wrangler CLI:**
   ```bash
   npx wrangler login
   ```
2. **Create D1 Database & update `database_id` in `wrangler.toml`:**
   ```bash
   npx wrangler d1 create integrity-env-db
   ```
3. **Apply D1 schema (local & remote):**
   ```bash
   npx wrangler d1 execute integrity-env-db --local --file=./schema.sql
   npx wrangler d1 execute integrity-env-db --remote --file=./schema.sql
   ```
4. **Create R2 Bucket:**
   ```bash
   npx wrangler r2 bucket create integrity-env-evidence
   ```
5. **Set Production Auth Secret (random 32+ char string):**
   ```bash
   npx wrangler pages secret put AUTH_SECRET --project-name=integrity-env-aldhafra
   ```
6. **Deploy to Cloudflare Pages (or connect GitHub repo `hasan2811/integrity-env-aldhafra`):**
   ```bash
   npx wrangler pages deploy public --project-name=integrity-env-aldhafra
   ```

### 3. Seeded Demo Accounts (Change Passwords Before Public Launch)
- `tariq@ecoproof.ae` / `EcoProof@2026` (`INS-01` — Lead Environmental Inspector)
- `noura@ecoproof.ae` / `EcoProof@2026` (`INS-02` — Municipal Compliance Officer)

### 4. Local Development
```bash
npx wrangler pages dev public --port 8788
```
