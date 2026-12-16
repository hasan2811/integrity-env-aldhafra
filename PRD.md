# PRD.md — IntegrityEnv (Al Dhafra Cryptographic Environmental Inspection Platform)

**Product Name:** EcoProof (IntegrityEnv Architecture, powered by `IntegrityCore` v1.2.0 SDK)  
**Track:** Track 1: Environment — Tatweer Hackathon (Edition 2, Al Dhafra, UAE)  
**Target Region:** Al Dhafra Region, Emirate of Abu Dhabi, UAE  
**Design System Reference:** `UIUX.md` (Mobile-First 430px Frame, Strict Light-Mode, Emerald `#059669` + Slate `#f8fafc`)  
**Version:** 1.2.0 (Production-Ready MVP — Build 2026.12)

---

## 1. Executive Summary & Vision
**IntegrityEnv** adalah platform inspeksi kepatuhan lingkungan berbasis *mobile-first* yang menerapkan arsitektur **Integrity-by-Design** untuk membangun **Tamper-Evident Audit Trail** dan **Data Immutability** menggunakan teknologi kriptografi native **SHA-256** (tanpa biaya maupun kompleksitas *blockchain* berat).

Aplikasi ini dirancang untuk kawasan industri, energi, dan infrastruktur di Al Dhafra dengan menyelaraskan 12 kriteria inspeksi terhadap regulasi **EAD** (termasuk perizinan transporter limbah sejak Mei 2024), **DMT (Al Dhafra Region Municipality)**, **Tadweer Group** (manifest elektronik **Bolisaty**), **ADPHC (ADOSH-SF v4.0, Juli 2024)**, dan **ISO 37001:2025 (Klausul 9.2.4)**. Sistem melindungi tiga pihak sekaligus:
1. **Ekosistem Al Dhafra:** Memastikan pelanggaran limbah, tumpahan kimia, emisi, dan air tercatat akurat tanpa manipulasi.
2. **Inspektor yang Jujur:** Melindungi inspektor dari bias kedekatan (*familiarity bias*), konflik kepentingan, dan tekanan eksternal melalui penugasan acak matematis.
3. **Operator & Regulator:** Menyediakan bukti kepatuhan (*Digital Compliance Certificate* / *Digital Violation Notice*) ber-QR Code yang dapat diverifikasi secara matematis dalam hitungan milidetik.

---

## 2. Target Pengguna & Peran (RBAC)
| Peran | Tujuan Utama | Hak Akses |
| :--- | :--- | :--- |
| **Field Environmental Inspector** | Menerima penugasan acak (*Blind Dispatch*), melakukan *Geofenced Check-In*, mengisi 12 item checklist, mengambil foto bukti langsung (*live-only*), dan mengunci laporan. | Dispatch (View assigned), Inspect (Create & Seal), Ledger (Read & Verify). |
| **Site Representative / Contractor** | Meninjau hasil inspeksi di lapangan, menandatangani berita acara (*Dual Digital Sign-Off*), dan mengunduh sertifikat/notis ber-QR. | Sign-Off pada modal inspeksi, View QR Certificate/Violation Notice. |
| **Compliance Auditor / Judge / Regulator** | Memverifikasi keutuhan rantai hash SHA-256 secara independen (*Verify Chain Integrity*), mengecek keabsahan pengacakan inspektor, dan menguji simulasi *Tamper Detection*. | Full Read Ledger, Run `verifyChain()`, Run `verifyAssignment()`, Judge Demo Controls. |
| **System Coordinator (Admin)** | Mengatur parameter *cooldown* rotasi (mis. 14, 30, atau 90 hari), mengelola daftar zona & inspektor aktif. | Konfigurasi parameter cooldown & master data (tidak dapat mengubah/menghapus blok ledger tanpa terdeteksi). |

---

## 3. Ruang Lingkup Fitur (Core Modules)

### Modul 1: Cryptographic Dispatch (`View: Dispatch`)
* **Deterministic Randomizer:** Menghasilkan penugasan inspektor menggunakan `Seed_t = SHA-256(Date_t || H_(n-1) || Zone_ID)`.
* **Configurable Cooldown Rule:** Administrator dapat mengatur durasi jeda rotasi (default **90 hari**, dapat diubah ke **14 hari** atau **30 hari** sesuai jumlah tim). Dilengkapi *automatic fallback* (memilih inspektor yang paling lama belum mengunjungi zona tersebut) agar operasional tidak pernah terhenti.
* **Blind Dispatch Window:** Detail zona disamarkan hingga 30–60 menit sebelum jadwal inspeksi (disertai tombol simulasi *Reveal Blind Window* untuk demo).
* **UI Binding (`UIUX.md`):** Menggunakan kartu `rounded-2xl bg-white border-slate-200/80`, badge cooldown `bg-emerald-50 text-emerald-700`, dan tombol utama `bg-emerald-600 active:scale-95`.

### Modul 2: Geofenced Field Inspection (`View: Inspect` & `Form Modal z-80`)
* **Geofenced Check-In:** Membuka checklist hanya jika koordinat GPS berada dalam radius 50–100m dari koordinat zona target (tersedia tombol *Simulate Al Dhafra GPS Lock* untuk pengujian jarak jauh/demo juri).
* **12-Item Regulatory Checklist:** Dikelompokkan menjadi 4 domain (*Waste Management*, *Spill & Chemical Control*, *Air/Dust/Noise*, *Water & Site Hygiene*) dengan *Status Filter Pills* horizontal (`.no-scrollbar`).
* **Strict 3-State Segmented Control:** Setiap item wajib dipilih `PASS`, `FAIL` (Minor/Major), atau `N/A` (wajib alasan).
* **Live-Only Camera & Evidence Hashing (`H_img`):** Galeri dinonaktifkan (`capture="environment"`), gambar dikompresi via Canvas, diberi stempel koordinat + UTC timestamp, lalu langsung di-hash menjadi `H_img = SHA-256(Image_Binary || GPS_Coords || Timestamp)`.
* **Dual Digital Sign-Off:** Dua kanvas tanda tangan sentuh (Inspektor & Perwakilan Lokasi) + opsi **"Refused to Sign"** yang mencatat stempel waktu penolakan agar penegakan aturan tidak terhambat.
* **Quick Demo Preset:** Tombol *"Fill Sample Audit (with ENV-06 Major Fail)"* untuk mempercepat presentasi 3 menit.

### Modul 3: Tamper-Evident Ledger & Verifier (`View: Ledger` & `Detail Layer z-60`)
* **Feed Kartu Ledger (`UIUX.md` Standard):**
  * Border kiri tebal `4px`: `border-l-emerald-500` (Verified/Pass), `border-l-amber-500` (Minor Fail), `border-l-rose-500` (Major Fail / Tampered).
  * Menampilkan `Record ID` (`font-mono`), Zona, Inspektor, ringkasan skor, *truncated* SHA-256 hash, dan tombol `Verify`.
* **One-Click Chain Verifier:** Menjalankan `IntegrityCore.verifyChain(records)` di sisi klien dalam milidetik, menampilkan durasi (`ms`) dan status global (`VERIFIED` atau `TAMPERED`).
* **Judge Live Demo Controls:**
  1. `Simulate Unauthorized DB Edit`: Mengubah `ENV-06` dari `FAIL` ke `PASS` pada salah satu catatan historis tanpa memperbarui hash.
  2. `Verify Chain Integrity`: Langsung memicu banner merah `bg-rose-50 border-rose-200` (`TAMPER DETECTED — Hash Mismatch`).
  3. `Restore Authentic Record`: Mengembalikan data asli agar rantai kembali `VERIFIED`.
* **Digital Violation Notice / Compliance Certificate (`Bottom Sheet z-90`):** Modal membulat `rounded-t-[32px]` berisi QR Code deterministik, hash 64 karakter, detail temuan, dan tombol `Print / Save PDF`.

### Modul 4: Architecture & Governance Guide (`View: Guide`)
* Ringkasan interaktif 3 Pilar Perlindungan (*Ecosystem, Inspectors, Operators*), pemetaan regulasi Abu Dhabi, dan penjelasan rumus SHA-256 untuk juri non-teknis.

---

## 4. Arsitektur Navigasi & Lapisan UI (Sesuai `UIUX.md`)
* **Mobile-First Frame:** `max-width: 430px`, `height: 100dvh` di tengah layar desktop (`bg-slate-200`), penuh di perangkat mobile. Opsional tombol *Wide View* untuk proyektor.
* **Z-Index Hierarchy:**
  * `z-20`: Base View (Feed / Dispatch / Ledger / Guide)
  * `z-30`: Sticky Header (`IntegrityEnv` logo + Global Status Pill + `#bgSyncIndicator`)
  * `z-40`: Bottom Navigation Bar (4 tab ramah jempol) / FAB
  * `z-60`: Detail Record Layer (`slide-in-right`)
  * `z-75`: Photo Evidence Preview Modal (backdrop blur)
  * `z-80`: Field Inspection Form Modal (`slide-up`)
  * `z-90`: Action Bottom Sheet (`rounded-t-[32px]` untuk QR Certificate & Judge Demo)
  * `z-200`: Global Loader (`#globalLoader`)
  * `z-9999`: Floating Toast (`#toastContainer` dengan `showToast(msg, type)`)

---

## 5. Non-Functional Requirements (NFR)
1. **Zero-Latency Optimistic UI:** Menggunakan `localStorage` double-layer cache sehingga aplikasi tetap berjalan penuh saat koneksi lapangan di gurun Al Dhafra tidak stabil, dengan indikator `#bgSyncIndicator` saat sinkronisasi ke cloud.
2. **iOS Safari Compatibility:** Semua `<input>` dan `<select>` wajib `font-size: 16px !important; min-height: 52px;`.
3. **Security & Sanitization:** Seluruh input teks wajib melewati `escapeHTML()` untuk mencegah XSS dan sanitasi karakter formula (`=`, `+`, `-`, `@`) sebelum disimpan ke Google Sheets.
4. **Performance:** Verifikasi 100+ blok SHA-256 harus selesai dalam `< 50 ms` di browser mobile standar.

---

## 6. Roadmap Milestone Hackathon
* **Milestone 1 (5 Des):** Konfirmasi solo, Track 1: Environment, & Problem Statement *(Selesai)*.
* **Check-in 2 (10 Des):** Solution plan, GitHub repository, `integrity-core.js`, & prototipe awal *(Aktif)*.
* **Milestone 3 (15 Des — Pass/Fail):** Working core ter-deploy + hasil uji coba nyata dari minimal 2 praktisi lingkungan.
* **Final Submission (19 Des — Pass/Fail):** MVP final, video demo maks. 3 menit, link/repo aktif, & pitch deck maks. 8 slide.
* **Demo Day (27 Des):** Presentasi langsung di Wedding Hall, Mezaira'a, Liwa, Al Dhafra.
