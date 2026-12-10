# methodology.md — Metodologi Pengembangan, Validasi Lapangan & Demo Juri

Dokumen ini menjelaskan metodologi rekayasa perangkat lunak, rencana validasi pengguna nyata (syarat **Pass/Fail Milestone 3**), serta skenario pengujian & presentasi untuk **Tatweer Hackathon Al Dhafra**.

---

## 1. Metodologi Pengembangan (Iterative Rapid Prototyping)
Pengembangan dilakukan secara iteratif dalam 3 siklus pendek mengikuti jadwal resmi hackathon:

1. **Siklus 1 — Architecture & Cryptographic Core (1–10 Desember):**
   * Penyusunan *Technical Whitepaper* & pemetaan 12 item checklist ke regulasi Abu Dhabi.
   * Ekstraksi logika inti menjadi `integrity-core.js` (zero-dependency SDK).
   * Pembuatan prototipe *mobile-first* (`index.html`) sesuai standar `UIUX.md` (frame 430px, Emerald + Slate light-mode).
2. **Siklus 2 — Working Core & Field Validation (11–15 Desember — Milestone 3 Pass/Fail):**
   * Deployment ke HTTPS publik (Cloudflare Pages / GitHub Pages).
   * Koneksi penyimpanan persisten (*append-only ledger* via Google Apps Script / localStorage fallback).
   * Uji coba langsung bersama minimal **2 praktisi kepatuhan lingkungan nyata** untuk mengukur kecepatan input, kejelasan aturan cooldown, dan tingkat kepercayaan audit.
3. **Siklus 3 — MVP Polish, Video Demo & Pitch Deck (16–19 Desember — Final Submission Pass/Fail):**
   * Perbaikan UX berdasarkan umpan balik lapangan Milestone 3.
   * Perekaman video demo maksimal 3 menit (*end-to-end flow* + *live tamper test*).
   * Finalisasi *Pitch Deck* 8 slide dan persiapan presentasi *offline* di Liwa (27 Desember).

---

## 2. Metodologi Validasi Lapangan (Milestone 3 — Minimal 2 Pengguna Nyata)

### Profil Penguji Target
Minimal 2 praktisi dengan pengalaman langsung dalam inspeksi kepatuhan lingkungan / operasional proyek di UEA atau industri EPC.

### Protokol Pengujian (15 Menit per Penguji)
1. **Tugas 1 (Cryptographic Dispatch):** Penguji memilih zona proyek, mengatur *cooldown* (mis. 30 atau 90 hari), dan menjalankan *Generate Dispatch*.
2. **Tugas 2 (Field Inspection):** Penguji melakukan *Check-In*, mengisi 12 item checklist (termasuk minimal 1 temuan `FAIL_MAJOR` dengan foto), dan menyelesaikan *Dual Digital Sign-Off*.
3. **Tugas 3 (Tamper Verification):** Penguji membuka tab Ledger, menjalankan simulasi manipulasi database, lalu mengklik *Verify Chain Integrity*.

### Metrik Evaluasi
| Metrik | Target Keberhasilan | Cara Pengukuran |
| :--- | :--- | :--- |
| **Kecepatan Inspeksi (Operational Friction)** | `< 5 menit` per zona | Stopwatch dari Check-In hingga Seal Record. |
| **Keterbacaan di Lapangan (Outdoor Usability)** | Skor `>= 4 / 5` | Evaluasi kontras light-mode (`#f8fafc` + `#ffffff`) & ukuran tombol jempol (`>= 44px`). |
| **Keadilan Penugasan (Assignment Neutrality)** | Skor `>= 4 / 5` | Umpan balik atas transparansi *Seed SHA-256* dan fleksibilitas *cooldown*. |
| **Kepercayaan Audit (Audit Confidence)** | Skor `>= 4.5 / 5` | Evaluasi efektivitas deteksi `HASH_MISMATCH` dan *QR Violation Notice*. |

---

## 3. Protokol Pengujian Kriptografi (Unit & Integrity Testing)
Sebelum *Final Submission*, seluruh skenario berikut wajib lulus 100%:
1. **Determinism Test:** Input `(date, lastHash, zoneId)` yang sama dijalankan di Chrome (Desktop), Safari (iOS), dan Chrome (Android) harus menghasilkan `seed` dan `assignedInspectorId` yang identik.
2. **Cooldown & Fallback Test:**
   * Inspektor yang mengunjungi `ZONE-AD-04` 10 hari lalu wajib dikecualikan saat `cooldownDays = 30`.
   * Jika semua inspektor masih dalam masa cooldown, `fallbackUsed` harus bernilai `true` dan memilih inspektor dengan kunjungan paling lama.
3. **Single-Character Tamper Test:** Mengubah 1 huruf pada `remarks` atau status item di blok tengah wajib memicu `valid: false` dan `firstTamperedRecordId` menunjuk tepat ke blok yang diubah.
4. **Canonical Order Test:** Mengubah urutan *key* JSON di dalam `payload` tidak boleh memicu *false positive* (`verifyChain` tetap `VERIFIED`).

---

## 4. Skenario Live Demo 3 Menit di Depan Juri (Liwa Demo Day)
Gunakan narasi netral **Integrity-by-Design** (melindungi ekosistem, inspektor jujur, dan operator):
* **0:00 – 0:45 (Dispatch):** Jalankan *Cryptographic Dispatch*. Tunjukkan bagaimana *cooldown* otomatis memblokir inspektor yang baru mengunjungi zona tersebut, dan *Seed SHA-256* memilih inspektor secara matematis.
* **0:45 – 1:45 (Inspect & Seal):** Klik *Fill Sample Audit (ENV-06 Major Fail)*, tunjukkan *live image hash* (`H_img`), lakukan *Dual Sign-Off*, lalu klik **Seal Record**. Tunjukkan *Digital Violation Notice* ber-QR Code yang langsung terbit.
* **1:45 – 2:45 (The Wow Moment — Tamper Test):** Buka tab **Ledger**. Klik **Simulate Unauthorized DB Edit** (ubah `ENV-06` dari `FAIL` ke `PASS`). Klik **Verify Chain Integrity** → layar langsung menyala merah (`TAMPER DETECTED — Record #14: SHA-256 Hash Mismatch`) dalam `< 10 ms`.
* **2:45 – 3:00 (Closing & SDK Reusability):** Tunjukkan bahwa seluruh mesin ini dibungkus dalam `integrity-core.js` (*zero-dependency*) yang siap diintegrasikan langsung ke sistem eksisting EAD, DMT, Tadweer, dan ADPHC.
