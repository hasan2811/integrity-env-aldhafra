# UIUX.md — EcoProof Mobile-First Design System (Field Compliance Standard)

Dokumen ini adalah panduan standar desain UI/UX untuk aplikasi web *mobile-first* berbasis **Single-File HTML + Tailwind CSS**. Dirancang khusus untuk aplikasi operasional lapangan (Environmental Compliance, Inspeksi, Tracker, & Dashboard) dengan fokus pada kecepatan akses, keterbacaan tinggi di bawah sinar matahari (*light-mode*), dan *feedback* visual yang instan.

---

## 1. Filosofi Desain & Arsitektur Layout

* **Strict Light-Mode:** Menghindari tema gelap (*dark mode*). Menggunakan latar belakang `#f8fafc` (`bg-slate-50`) dan kartu putih bersih `#ffffff` (`bg-white`) untuk kontras maksimal di lapangan.
* **Mobile-First Frame:** Di layar desktop, aplikasi dibingkai menyerupai layar ponsel modern (`max-width: 430px`, `height: 100dvh`) di tengah layar dengan latar belakang luar `#e2e8f0` (`bg-slate-200`) dan bayangan lembut.
* **Zero-Latency Feel:** Menggunakan *skeleton loader*, *optimistic UI*, dan indikator *background sync* agar pengguna tidak pernah merasa aplikasi "macet".
* **Navigasi Berlapis (Layered Views):**
  * **Base Layer (`z-20`):** Feed utama dengan *sticky header* (`z-30`) dan *Floating Action Button* (`z-40`).
  * **Detail Layer (`z-60`):** Slide-in dari kanan (`slide-in-right`).
  * **Photo Preview Modal (`z-75`):** Overlay gelap dengan *backdrop blur*.
  * **Form Modal (`z-80`):** Full-screen *slide-up* dari bawah.
  * **Action Bottom Sheet (`z-90`):** Modal setengah layar membulat di atas (`rounded-t-[32px]`).
  * **Login / Auth Gate (`z-100`):** Full-screen overlay.
  * **Global Loader (`z-200`):** Full-screen blur overlay.
  * **Toast Notification (`z-9999`):** Selalu berada di lapisan paling atas.

---

## 2. Sistem Warna & Token Semantik

### A. Warna Merek & Permukaan (Brand & Surface)

| Peran | Hex / Tailwind Class | Penggunaan |
| :--- | :--- | :--- |
| **Primary Brand** | `#059669` (`emerald-600`) | Tombol utama, FAB, ikon aktif, aksen brand |
| **Primary Soft** | `#ecfdf5` (`emerald-50`) | Badge, latar ikon, banner PIC/Assigned To |
| **Outer Canvas** | `#e2e8f0` (`slate-200`) | Latar belakang luar frame mobile di desktop |
| **App Surface** | `#f8fafc` (`slate-50`) | Latar belakang utama di dalam aplikasi |
| **Card Surface** | `#ffffff` (`white`) | Kartu konten, header, modal, input login |
| **Primary Text** | `#0f172a` (`slate-900`) | Judul, nama user, angka penting |
| **Secondary Text** | `#64748b` (`slate-500`) | Label metadata, tanggal, deskripsi singkat |
| **Border Subtle** | `#e2e8f0` (`slate-200/80`) | Garis pemisah kartu, header, dan input |

### B. Warna Semantik Status & Safety

| Status / Kondisi | Warna Utama | Dot Indicator | Badge / Banner Style |
| :--- | :--- | :--- | :--- |
| **Open / Unsafe Act / Error / Danger** | Rose / Red (`#ef4444`) | `.dot-red` (`bg-rose-500`) | `bg-rose-50 text-rose-700 border-rose-200` |
| **Pending / Unsafe Condition / Warning** | Amber (`#f59e0b`) | `.dot-yellow` (`bg-amber-500`) | `bg-amber-50 text-amber-800 border-amber-200` |
| **Closed / Positive / Success** | Emerald (`#10b981`) | `.dot-green` (`bg-emerald-500`) | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| **Info / Latest Update** | Sky / Blue (`#0284c7`) | - | `bg-sky-50/40 border-dashed border-sky-200 text-blue-600` |

---

## 3. Tipografi & Bentuk (Typography & Radius)

* **Heading Font:** `'Poppins', sans-serif` (untuk Judul Aplikasi, Modal Title, Section Header).
* **Body & UI Font:** `'Inter', sans-serif` (untuk teks konten, tombol, label, metadata).
* **Monospace:** `font-mono` (untuk ID Dokumen `#OBS-123`, *countdown timer*, dan indikator halaman).
* **Aturan Input Anti-Zoom iOS:** Semua `input` dan `select` wajib `font-size: 16px !important; min-height: 52px;` agar Safari iOS tidak melakukan *auto-zoom* saat mengetik.
* **Standar Sudut Membulat (Border Radius):**
  * Kartu Feed & Modal kecil: `rounded-2xl` (16px)
  * Kartu Form Section: `rounded-3xl` (24px)
  * Bottom Sheet: `rounded-t-[32px]`
  * Tombol Utama & Input: `rounded-xl` (12px) atau `rounded-2xl`
  * Filter Pills & Badges: `rounded-full`

---

## 4. Sistem Ikonografi (Icons Standard)

Menggunakan kombinasi **Lucide Icons** (utama untuk UI modern yang bersih) dan **FontAwesome 6** (untuk ikon *solid* seperti bintang rating, *lock*, dan *toast*).

### CDN Wajib:

```html
<script src="https://unpkg.com/lucide@latest"></script>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
```

**Peta Penggunaan Ikon Standar:**
* **Navigasi & Header:** `arrow-left`, `refresh-cw`, `power` (logout), `plus` (FAB), `more-vertical` (menu kartu), `x` (tutup modal).
* **Status & Indikator:**
  * Open: `alert-circle` (`text-rose-500`)
  * Pending: `clock` (`text-amber-500`)
  * Closed: `check-circle-2` (`text-emerald-600`)
  * Syncing: `cloud-upload` (`text-amber-700`)
* **Menu Aksi Kartu (Dropdown):**
  * Detail: `file-text` (`text-slate-500`)
  * Edit: `pencil` (`text-blue-600`)
  * Reminder: `bell-ring` (`text-amber-500`)
  * Print PDF: `printer` (`text-emerald-600`)
  * Delete: `trash-2` (`text-rose-500`)
* **Metadata:** `map-pin` (lokasi), `building-2` (perusahaan/kontraktor), `calendar` (tanggal), `user-check` (PIC/responsibility), `globe` (semua data), `history` (log update).
* **Fallback Ikon Kategori (Saat Foto Tidak Ada / Error):**
  * PPE: `hard-hat` | Chemical/Waste: `flask-conical` | Electrical: `zap` | Hot Work: `flame` | Working at Height: `arrow-up-from-line` | Lifting/Traffic: `truck` | Tools: `wrench` | Housekeeping: `sparkles` | Confined Space: `door-closed` | Default: `shield-alert`.

---

## 5. Sistem Toast, Error Messages & Notifikasi

### A. Floating Toast Notification (`#toastContainer`)
Muncul dari bagian atas tengah layar, otomatis hilang setelah 3 detik, dan aman dari XSS (`escapeHTML`).

* **Posisi & CSS:**
```css
.toast-container {
  position: absolute; top: 20px; left: 50%; transform: translateX(-50%);
  z-index: 9999; width: 90%; display: flex; flex-direction: column; gap: 8px;
}
.toast-enter { animation: toastFadeIn 0.3s forwards; }
.toast-exit { animation: toastFadeOut 0.3s forwards; }
@keyframes toastFadeIn { from { opacity: 0; transform: translateY(-20px); } to { opacity: 1; transform: translateY(0); } }
@keyframes toastFadeOut { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(-20px); } }
```

* **Varian Visual Toast:**
  * Success (`type = 'success'`): Latar `bg-gray-900 text-white`, ikon `fa-solid fa-check text-emerald-400`.
  * Error (`type = 'error'`): Latar `bg-red-600 text-white`, ikon `fa-solid fa-triangle-exclamation text-white`.

* **Fungsi JS Reusable:**
```javascript
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  const bgColor = type === 'success' ? 'bg-gray-900' : 'bg-red-600';
  const icon = type === 'success' ? 'fa-check text-emerald-400' : 'fa-triangle-exclamation text-white';
  toast.className = `toast-enter flex items-center gap-3 ${bgColor} text-white px-5 py-3.5 rounded-2xl shadow-2xl font-medium text-sm`;
  toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.replace('toast-enter', 'toast-exit');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
```

### B. Background Sync Indicator (Notifikasi Pasif di Header)
Digunakan saat pengiriman data berjalan di latar belakang (*optimistic update*) agar user tahu data sedang disinkronkan tanpa memblokir layar.

```html
<div id="bgSyncIndicator" class="hidden items-center gap-1 bg-amber-50 border border-amber-200 text-amber-700 px-2 py-1 rounded-full text-[10px] font-bold animate-pulse">
  <i data-lucide="cloud-upload" class="w-3 h-3"></i> Syncing...
</div>
```

### C. Global Loader Overlay (Notifikasi Proses Blocking)
Digunakan hanya untuk proses kritis yang tidak boleh diinterupsi.

```html
<div id="globalLoader" class="absolute inset-0 bg-white/80 backdrop-blur-md z-[200] hidden flex-col items-center justify-center">
  <div class="spinner border-t-emerald-600 mb-4 scale-125"></div>
  <p class="font-bold text-gray-800 font-poppins mt-2" id="loaderText">Processing...</p>
</div>
```

### D. Error Banner & Security Lockout (Inline Alert)
Untuk peringatan kritis (misalnya *brute-force lockout* atau kegagalan koneksi permanen):

```html
<div class="w-full max-w-sm bg-rose-50 border border-rose-200 rounded-2xl p-4 text-center shadow-xs">
  <div class="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-2">
    <i class="fa-solid fa-user-lock text-lg"></i>
  </div>
  <p class="text-xs font-bold text-rose-800 uppercase tracking-wide mb-1">Security Lockout Active</p>
  <p class="text-xs text-rose-700 font-medium leading-relaxed">Terdeteksi percobaan login gagal berulang.</p>
  <div class="mt-2.5 inline-block bg-rose-600 text-white font-mono text-xs font-bold px-3 py-1 rounded-full">00:59:59</div>
</div>
```

### E. Empty State & Network Error Fallback
* **Empty State:** Kartu putih `rounded-2xl border-slate-200 p-7 text-center`, ikon lingkaran `bg-slate-100 text-slate-400` (`inbox`), judul `text-xs font-bold text-slate-700`, subteks `text-[11px] text-slate-500`.
* **Role-Locked Banner (Info di Footer Detail):**
  * Menunggu PIC: `bg-gray-100 text-gray-500 border-gray-200` + ikon `fa-lock`.
  * Menunggu Verifikasi: `bg-amber-50 text-amber-800 border-amber-200` + ikon `fa-hourglass-half`.
* **Standar Copywriting Pesan Error & Notifikasi:**
  * Validasi Form: `"Please select a [Field]!"`, `"[Field] cannot be empty!"`, `"Evidence Photo is required!"`
  * Ukuran File: `"Max file size is 10MB"`
  * Optimistic Sync: `"Observation added! Syncing to cloud..."` -> `"Synced! ID: #XXX"`
  * Network Fallback: `"Network unstable: Changes kept locally."` / `"Offline: Showing cached data"`
  * Server Rollback: `"Update rejected by server"`

---

## 6. Pola Komponen Utama

1. **Data Card (Feed Item):**
   * Border kiri tebal `4px` sebagai indikator status instan (`border-l-4 border-l-rose-500` / `amber-500` / `emerald-500`).
   * Header Kartu: Pill kategori di kiri + ikon status & tombol titik tiga (`more-vertical`) di kanan.
   * Body Kartu: Thumbnail foto `w-16 h-16 rounded-xl` (klik untuk zoom modal) + judul deskripsi (`line-clamp-2`) + lokasi (`map-pin`).
   * Latest Update Box: Kotak aksen putus-putus (`border-dashed border-sky-200 bg-sky-50/40 rounded-xl`) menampilkan log terakhir.
   * Footer Kartu: Latar `bg-slate-50/70` berisi `By` (Observer), badge tipe (`UA`/`UC`/`PO`), `To` (PIC), nama kontraktor, dan tanggal.
2. **Scope Switcher (Segmented Control):**
   * Kontainer `bg-slate-200/80 p-1 rounded-xl grid grid-cols-2 gap-1`.
   * Tab aktif: `bg-white text-slate-900 shadow-sm`. Tab non-aktif: `text-slate-600`.
3. **Status Filter Pills:**
   * Horizontal scroll tanpa scrollbar (`.no-scrollbar`).
   * Pill aktif: `bg-slate-900 text-white shadow-sm`. Pill non-aktif: `bg-white text-slate-600 border border-slate-200` + dot warna.
4. **Dropzone Upload Foto:**
   * Garis putus-putus `2px dashed #cbd5e1`, `rounded-2xl`, otomatis berubah padding dan menampilkan pratinjau gambar (`h-48 object-cover rounded-xl`) saat file dipilih.

---

## 7. Animasi & Micro-Interactions (CSS)

```css
/* Transisi Halaman & Modal */
.fade-in { animation: fadeIn 0.3s ease-out forwards; }
.slide-up { animation: slideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
.slide-down { animation: slideDown 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
.slide-in-right { animation: slideInRight 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
.slide-out-right { animation: slideOutRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }

/* Skeleton Shimmer */
.skeleton-img {
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 400% 100%;
  animation: loadingSkeleton 1.5s infinite;
}

/* Tactile Feedback pada Tombol & Kartu */
/* Gunakan class Tailwind: active:scale-95 (tombol) dan active:scale-[0.99] (kartu) */
```

---

## 8. Cara Menggunakan File Ini di Proyek Baru

Saat memulai proyek baru dengan AI (Gemini / Antigravity / Cursor), lampirkan file `UIUX.md` ini dan gunakan prompt:

> "Bangun aplikasi [Nama Proyek] menggunakan standar desain di UIUX.md. Terapkan frame mobile 430px, palet warna Emerald + Slate light-mode, sistem ikon Lucide + FontAwesome, kartu dengan border status kiri, sistem showToast(), indikator bgSyncIndicator, serta pola pesan error dan animasi yang tertera."
