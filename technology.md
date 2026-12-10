# technology.md — Technical Stack & System Architecture

Dokumen ini mendefinisikan arsitektur teknis, stack teknologi, struktur file, skema data, dan pola sinkronisasi untuk **IntegrityEnv** dan **IntegrityCore SDK**.

---

## 1. Filosofi Arsitektur
* **Lightweight Cryptographic Layer (No Heavy Blockchain):** Menghadirkan jaminan matematis *Data Immutability* setara blockchain menggunakan native **Web Crypto API (SHA-256)** tanpa biaya gas, tanpa node mining, dan tanpa latensi konsensus.
* **Modular Engine + Single-File PWA:** Memisahkan logika kriptografi ke dalam module mandiri (`integrity-core.js`) agar bisa dipakai ulang (*plug-and-play*) di aplikasi pihak ketiga, sementara antarmuka lapangan dibangun sebagai Single-File HTML PWA yang ultra-ringan.
* **Offline-First & Zero-Latency:** Memanfaatkan `localStorage` cache + *optimistic UI* agar inspektor di area terpencil Al Dhafra tetap dapat bekerja tanpa hambatan jaringan.

---

## 2. Technology Stack

| Lapisan | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Core Crypto SDK** | Vanilla JS ES Module (`integrity-core.js`) + **Web Crypto API** (`crypto.subtle.digest`) | Zero-dependency, standar NIST FIPS 180-4, berjalan di Browser, Cloudflare Workers, & Node.js 18+. |
| **Frontend UI** | Single-File HTML5 + **Tailwind CSS (CDN)** + Vanilla JavaScript | Kecepatan pengembangan tinggi (*vibe coding*), nol build step wajib, mudah di-embed atau di-host di mana saja. |
| **Typography & Icons** | Google Fonts (`Poppins`, `Inter`, `JetBrains Mono`) + **Lucide Icons** + **FontAwesome 6** | 100% mematuhi sistem desain `UIUX.md` (Light-mode, kontras tinggi di bawah sinar matahari). |
| **Device APIs** | HTML5 Geolocation API, Media Capture (`capture="environment"`), HTML5 Canvas API | Geofencing radius 50–100m, kompresi foto lapangan, & *dual digital signature pad*. |
| **Persistent Cloud Ledger (Phase 2)** | **Google Apps Script (`Code.gs`) + Google Sheets** *atau* **Cloudflare Workers + KV / D1** | Gratis, tanpa manajemen server, cocok untuk *append-only ledger* dan cepat diintegrasikan dengan ekosistem operasional. |
| **Hosting & Edge Delivery** | **Cloudflare Pages** / **GitHub Pages** / **Netlify** | HTTPS wajib (syarat `crypto.subtle` & Geolocation API), latensi rendah secara global. |

---

## 3. Struktur Direktori Proyek (Antigravity Workspace)

```text
integrity-env-aldhafra/
├── index.html                 # Aplikasi Mobile-First PWA (mengikuti UIUX.md)
├── integrity-core.js          # Standalone Zero-Dependency SHA-256 SDK
├── backend/
│   └── Code.gs                # (Opsional Fase 2) Google Apps Script Append-Only Ledger API
├── docs/
│   ├── PRD.md                 # Product Requirements Document
│   ├── UIUX.md                # Design System (Emerald + Slate 430px Mobile Frame)
│   ├── technology.md          # Arsitektur & Stack Teknis (file ini)
│   ├── algoritma.md           # Spesifikasi Algoritma Randomizer, Cooldown, & Verifier
│   ├── sha256.md              # Spesifikasi Kriptografi, Preimage, & Hash Chaining
│   ├── methodology.md         # Metodologi Pengujian, Validasi Lapangan, & Demo Juri
│   └── standard.md            # Standar Regulasi Abu Dhabi (EAD/DMT/Tadweer/ADPHC) & ISO
└── README.md                  # Dokumentasi repositori GitHub untuk juri
```

---

## 4. Skema Data (Ledger & Master Data)

### A. Sealed Ledger Block (`Ledger_Records`)
Setiap blok yang dikunci oleh `IntegrityCore.sealRecord()` memiliki struktur kanonis berikut:
```json
{
  "recordId": "ENV-2026-0014",
  "inspectorId": "INS-03",
  "zoneId": "ZONE-AD-04",
  "payload": {
    "domainSummary": { "pass": 11, "failMajor": 1, "failMinor": 0, "na": 0 },
    "items": {
      "ENV-01": { "status": "PASS", "remarks": "" },
      "ENV-06": { "status": "FAIL_MAJOR", "remarks": "Oil drip beneath generator base" }
    },
    "gpsCheckIn": "23.651204,53.702119"
  },
  "evidenceHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "signOffStatus": "DUAL_SIGNED",
  "timestamp": "2026-12-10T08:15:00.000Z",
  "prevHash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "hash": "4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce"
}
```

### B. Master Tables (Untuk Google Sheets / Local State)
1. **`Inspectors`:** `id`, `name`, `agency` (EAD/DMT/Tadweer/ADPHC/Internal), `active`, `integrityScore`.
2. **`Zones`:** `zoneId`, `name`, `sector`, `lat`, `lng`, `radiusMeters`.
3. **`Dispatch_Log`:** `date`, `zoneId`, `assignedInspectorId`, `seed`, `lastHashUsed`, `cooldownDays`.
4. **`Ledger_Records`:** Kolom sesuai struktur *Sealed Ledger Block* di atas (bersifat *append-only*).

---

## 5. Pola Sinkronisasi & Keamanan (Anti-Abuse)
1. **Optimistic Local Write + Background Sync:** Saat tombol **Seal & Submit** ditekan:
   * Hash SHA-256 dihitung langsung di perangkat klien (`< 5 ms`).
   * Record langsung disimpan ke `localStorage` dan dirender di tab Ledger.
   * `#bgSyncIndicator` aktif (`Syncing...`) saat mengirim `POST` ke `Code.gs` / Cloudflare Worker.
   * Jika offline, data tetap aman di antrean lokal dengan toast: `"Network unstable: Changes kept locally."`
2. **XSS & Formula Injection Protection:**
   * Semua output string ke DOM wajib menggunakan `escapeHTML(str)`.
   * Semua input teks yang dikirim ke Google Sheets wajib diawali apostrof (`'`) jika dimulai dengan `=`, `+`, `-`, atau `@`.
3. **HTTPS Enforcement:** `crypto.subtle` hanya berjalan pada *Secure Context* (`https://` atau `localhost`). Pengujian lokal di Antigravity wajib menggunakan `localhost` / local dev server.
