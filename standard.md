# standard.md — Standar Regulasi Lingkungan Abu Dhabi, Kriptografi & Tata Kelola

Dokumen ini menjadi acuan kepatuhan regulasi, matriks 12 item inspeksi, dan panduan bahasa tata kelola (*UAE-Friendly Governance Terminology*) untuk seluruh antarmuka UI, dokumentasi, dan presentasi **IntegrityEnv**.

---

## 1. Pemetaan Otoritas Lingkungan Abu Dhabi (Al Dhafra)
Sistem tidak menggantikan regulator, melainkan menyediakan **Cryptographic Integrity Layer** yang mendukung dua mode operasional:
* **Mode 1 — Pre-Compliance & Contractor Oversight:** Audit internal objektif oleh pemilik proyek/kontraktor sebelum sidak resmi.
* **Mode 2 — Multi-Agency Joint Inspection Ledger:** Buku besar bersama yang anti-manipulasi untuk inspeksi gabungan lintas instansi.

| Instansi Pemerintah Abu Dhabi | Mandat Pengawasan Utama | Domain Checklist Terkait |
| :--- | :--- | :--- |
| **Environment Agency – Abu Dhabi (EAD)** | Regulator lingkungan utama & otoritas perizinan transporter limbah (sejak Mei 2024), pencegahan tumpahan kimia/oli, emisi udara, kawasan lindung, & *Judicial Inspection Officers*. | Waste Management, Spill & Chemical Control, Air/Dust/Noise |
| **Department of Municipalities and Transport (DMT — Al Dhafra Region Municipality)** | Kebersihan area, pencegahan *illegal dumping*, batas kebisingan proyek/pemukiman, dan estetika lingkungan wilayah Al Dhafra. | Air/Dust/Noise, Water & Site Hygiene |
| **Tadweer Group (Abu Dhabi Waste Management)** | Pengelola infrastruktur limbah, pengawasan pemisahan limbah, dan sistem manifest elektronik **Bolisaty**. | Waste Management |
| **Abu Dhabi Public Health Centre (ADPHC)** | Standar kesehatan lingkungan kerja (kerangka **ADOSH-SF v4.0**, Juli 2024), kualitas air minum, sanitasi, dan pencegahan vektor penyakit di lokasi kerja. | Water & Site Hygiene |

---

## 2. Matriks Standar 12 Item Inspeksi Lingkungan (`Checklist_Payload`)

| Domain | Acuan Regulasi | Kode | Kriteria Inspeksi Lapangan | Bukti Foto Terkunci (`H_img`) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Waste Management** | EAD (Transporter License) & Tadweer Group (Bolisaty) | `ENV-01` | Pemisahan limbah domestik, konstruksi, dan B3 sesuai kode warna & label. | Foto langsung area *skip/bin* |
| | EAD & Tadweer Group (Bolisaty) | `ENV-02` | Manifest elektronik **Bolisaty** aktif & pengangkutan oleh transporter berizin **EAD** (sejak Mei 2024). | Foto dokumen manifest Bolisaty |
| | Tadweer & EAD | `ENV-03` | Tidak ada *illegal dumping*, penimbunan ilegal, atau pembakaran limbah terbuka. | Foto perimeter lokasi |
| **2. Spill & Chemical Control** | EAD | `ENV-04` | Bahan kimia, BBM, dan oli disimpan di atas *secondary containment* (bunding min. 110%). | Foto *bunding* / *drip tray* |
| | EAD | `ENV-05` | *Spill kit* tersedia lengkap dan mudah diakses di dekat area bahan berbahaya & pengisian BBM. | Foto isi *spill kit* |
| | EAD | `ENV-06` | Tidak ada kontaminasi tanah akibat tumpahan oli/BBM/kimia di bawah alat berat & generator. | Foto permukaan tanah / dasar alat |
| **3. Air, Dust & Noise** | EAD & DMT Al Dhafra | `ENV-07` | Pengendalian debu aktif (*water bowser*, penutup material, atau *wind barrier*). | Foto aktivitas kontrol debu |
| | EAD & DMT Al Dhafra | `ENV-08` | Tidak ada emisi asap hitam pekat dari alat berat, kendaraan, dan generator diesel. | Foto / log peralatan beroperasi |
| | EAD & DMT Al Dhafra | `ENV-09` | Tingkat kebisingan ambien dalam batas izin, khususnya dekat kamp atau area publik. | Foto pembacaan *noise meter* |
| **4. Water & Site Hygiene** | ADPHC & DMT | `ENV-10` | Pembuangan air *dewatering* / limbah cair berizin dan melalui *silt trap* / filter aktif. | Foto saluran pembuangan / *silt trap* |
| | ADPHC & DMT | `ENV-11` | Tangki air minum & tangki limbah domestik (*sewage*) tertutup rapat, berlabel, tanpa kebocoran. | Foto area tangki & sanitasi |
| | ADPHC & DMT | `ENV-12` | *Housekeeping* area kerja terjaga untuk mencegah genangan air, gangguan lingkungan, & hama. | Foto kondisi umum area kerja |

### Aturan Penilaian & Eskalasi Otomatis
* **`PASS` (Compliant):** Memenuhi standar regulasi.
* **`FAIL_MINOR` / `FAIL_MAJOR` (Non-Compliant):** Wajib melampirkan foto kamera langsung (`H_img`) dan catatan tindakan perbaikan sebelum blok bisa dikunci.
* **`N/A` (Not Applicable):** Wajib mengisi alasan teks yang ikut masuk ke dalam *hashed payload*.
* **Eskalasi Otomatis:** Jika item kritis (seperti `ENV-03` atau `ENV-06`) berstatus `FAIL_MAJOR`, sistem otomatis menerbitkan **Digital Violation Notice** dengan QR Code dan hash 64 karakter.

---

## 3. Standar Internasional & Teknis yang Diacu
1. **NIST FIPS PUB 180-4 (Secure Hash Standard):** Spesifikasi resmi algoritma SHA-256.
2. **ISO 14001:2015:** Sistem Manajemen Lingkungan (*Environmental Management Systems*).
3. **ISO 37001:2025 (Klausul 9.2.4):** Sistem Manajemen Anti-Penyuapan (*Auditor Objectivity & Rotation / Conflict-of-Interest Prevention*).
4. **ADOSH-SF v4.0 (ADPHC, Juli 2024):** Kerangka kerja Sistem Kesehatan Lingkungan & Keselamatan Kerja Abu Dhabi.

---

## 4. Standar Terminologi UI & Narasi (UAE-Friendly Governance)
Seluruh teks UI, label tombol, pesan error, dan slide presentasi **wajib** menggunakan bahasa tata kelola positif yang melindungi semua pihak:

| Hindari di UI / Pitch | Gunakan Istilah Standar Ini |
| :--- | :--- |
| *Anti-Bribery / Anti-Corruption* | **Integrity-by-Design Compliance Platform** |
| *Stop Corrupt Inspectors* | **Conflict-of-Interest Prevention & Objectivity** |
| *Catch Fake Reports* | **Tamper-Evident Audit Trail / Data Immutability** |
| *Cheating Contractor* | **Verifiable Environmental Accountability** |
| *Terminologi Non-Lingkungan* (di konteks Track 1 ini) | **Environmental Compliance / Environmental Inspection** |
