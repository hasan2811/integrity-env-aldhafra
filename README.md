# EcoProof (v1.2.0) — SHA-256 Environmental Integrity Platform

> **Project Naming Note:** **EcoProof** (`v1.2.0 • Build 2026.12`) is the production web application implementing the **IntegrityEnv** architecture and `IntegrityCore` v1.2.0 SDK in this repository (`integrity-env-aldhafra`).

Full Cloudflare architecture (**Cloudflare Pages + Pages Functions + D1 + R2**) powered by the zero-dependency `IntegrityCore` v1.2.0 SHA-256 SDK for Al Dhafra environmental compliance.

- **Live MVP (1-Click Judge Access):** https://integrity-env-aldhafra.pages.dev/?demo=1
- **Video Demo (YouTube):** https://youtu.be/5qkPjdSBAMc
- **Demo Credentials:** `tariq@ecoproof.ae` / `EcoProof@2026` (and `noura@ecoproof.ae` / `EcoProof@2026`)

## Non-Negotiable Guardrails (Do Not Change)

1. **Primary Brand:** Always use **EcoProof** (`SHA-256 ENV INTEGRITY`) as the sole application brand across UI, manifest, and reports. Never re-introduce old project names.
2. **UI Language:** All user-facing UI text, labels, guides, toasts, and printable reports must remain in **English**.
3. **Direct Support Contact:** Application support must link directly to WhatsApp **`+971 50 286 1769`** (`https://wa.me/971502861769`).
4. **Cryptographic Preimage & Per-Zone Partitioning:**
   - Keep `computeRecordHash()` preimage field order in `public/integrity-core.js` (`prevHash || recordId || inspectorId || zoneId || canonicalPayload || normalizedEvidence || signOffStatus || timestamp`, with optional canonical metadata binding).
   - Keep `UNIQUE(zone_id, prev_hash)` and `hash TEXT UNIQUE NOT NULL` in `schema.sql` for parallel per-zone offline sync resilience.
5. **Scalability & Performance:** `GET /api/ledger` must remain server-side paginated (`limit`, `offset`, `total`, `zoneTips`) with parameterized SQL filters and `mode=verify` for full-chain verification.
6. **Printable PDF Report:** Formal **Black & White (putih-hitam)** printable template containing full metadata, all 12 checklist items (`ENV-01`..`ENV-12`), cryptographic hashes, and QR verification barcode.
7. **Design System:** Strict light-mode (`#f8fafc` + `#059669`), 430px mobile frame, custom centered searchable dropdowns, and enterprise toast/error banners.

## Abu Dhabi Regulatory Alignment (2024–2025)

- **Environment Agency – Abu Dhabi (EAD):** Primary environmental regulator and waste transporter licensing authority (since May 2024).
- **Tadweer Group:** Waste infrastructure management and **Bolisaty** electronic waste manifest system.
- **Abu Dhabi Public Health Centre (ADPHC):** **ADOSH-SF v4.0** (July 2024) workplace environmental health & water hygiene.
- **Department of Municipalities and Transport (DMT — Al Dhafra Region Municipality):** Dust, ambient noise, and site tidiness.
- **International Standards:** `NIST FIPS PUB 180-4` (SHA-256), `ISO 14001:2015`, and `ISO 37001:2025` (Clause 9.2.4 on auditor objectivity and rotation).

## Changes since Milestone 3

- **Fallback & Cascading Chain Verification (`d352f61`, `32093de`):** Fixed `assignInspector()` full-cooldown fallback to restrict selection strictly to the oldest-visit inspector subset, and updated `verifyChain()` to surface both `HASH_MISMATCH` and `CASCADING_LINK_MISMATCH`.
- **Restricted Zone & Field UX:** Added `RESTRICTED_ZONE_NO_PHOTO` (`NGPD/CICPA`) mode with mandatory `permitNumber` / `witnessConfirmation` and **Quick Reason Chips** on `FAIL` / `N/A` items.
- **Per-Zone Partitioning & Polygon Geofencing:** Added GeoJSON `isPointInPolygon()` geofencing, `computeDailyMerkleRoot()`, and per-zone chain partitioning (`UNIQUE(zone_id, prev_hash)`) in Cloudflare D1 with `409 Conflict` resync.
- **2024–2025 Regulatory Alignment:** Updated standards to **ADOSH-SF v4.0** (ADPHC, July 2024), **EAD** waste transporter licensing & **Tadweer Group Bolisaty** manifest, and **ISO 37001:2025 (Clause 9.2.4)**.
- **Automated Verification:** Added 6 automated Node.js unit test suites (`tests/verify-core.test.js` — all passing) and aligned `v1.2.0` versioning across SDK, UI, and documentation.

## Evidence from Real Users (Feedback → Features Added)

1. **Site Environmental Compliance Officer:** Tested mobile dispatch and the 12-item checklist outdoors; requested flexible rotation cooldowns for smaller field teams → **Added configurable `14 / 30 / 90` day cooldowns**.
2. **Project Environmental Auditor:** Tested live photo hashing and tamper detection; requested domain/metadata filtering and handling uncooperative site sign-offs → **Added integrated metadata search/filter modal (`Zone`, `Inspector`, `Sign-Off`) and `REFUSED_TO_SIGN` option**.

## Feasibility & Operations

- **Managed by:** Project environmental compliance teams and site contractors in Al Dhafra.
- **Operating Cost:** Runs on Cloudflare Pages, Pages Functions, and D1 Free Tier (`$0/month` within free quotas: 100k API requests/day, 5M D1 reads/day) with zero blockchain gas fees or server maintenance.

## What's New in v1.2.0

- **Oldest-Visit Subset Fallback:** `assignInspector()` restricts full-cooldown fallback strictly to the subset of inspectors with the oldest visit to that zone before applying BigInt modulo.
- **Cascading Link Verification:** `verifyChain()` advances `expectedPrevHash` with the recomputed hash so any single-character edit surfaces both `HASH_MISMATCH` and `CASCADING_LINK_MISMATCH`.
- **Multi-Evidence & Restricted Zones:** Supports `evidenceHashes[]`, optional `dispatchSeed`/`inspectorPoolHash`/`signOffHashes`, and `RESTRICTED_ZONE_NO_PHOTO` (`NGPD/CICPA`) with mandatory `permitNumber` or `witnessConfirmation`.
- **GeoJSON Polygon Geofencing & Daily Merkle Root:** `isPointInPolygon()`, `checkGeofence()`, and `computeDailyMerkleRoot()`.
- **UI Enhancements:** Quick Reason Chips on `FAIL`/`N/A`, Restricted Photography Zone toggle, and per-zone chain verification with cascading break reporting.

## Running Automated Tests

```bash
node tests/verify-core.test.js
```

## Safe Deployment & Account Security Guide (Cloudflare)

1. Enable **2FA** on your Cloudflare account and use a scoped **API Token** (Pages, D1, R2 Edit) rather than the Global API Key.
2. Provision D1 & apply schema:
   ```bash
   npx wrangler d1 execute integrity-env-db --local --file=./schema.sql
   npx wrangler d1 execute integrity-env-db --remote --file=./schema.sql
   ```
3. Set `AUTH_SECRET` and deploy:
   ```bash
   npx wrangler pages secret put AUTH_SECRET --project-name=integrity-env-aldhafra
   npx wrangler pages deploy public --project-name=integrity-env-aldhafra
   ```
