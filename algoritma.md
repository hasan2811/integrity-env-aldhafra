# algoritma.md — Spesifikasi Algoritma Inti (IntegrityCore Engine)

Dokumen ini merinci seluruh logika algoritmik di dalam `integrity-core.js` untuk memastikan hasil yang **deterministik, dapat diaudit ulang secara independen, dan tahan terhadap rekayasa manual**.

---

## 1. Algoritma Verifiable Random Inspector Assignment

### Masalah pada Pengacakan Konvensional
Fungsi `Math.random()` tidak dapat diaudit. Seorang koordinator dapat menekan tombol "Acak Ulang" berkali-kali hingga mendapatkan inspektor tertentu (bias kedekatan / konflik kepentingan).

### Solusi: Deterministic Cryptographic Seed + Configurable Cooldown
Pemilihan inspektor ditentukan murni oleh fungsi matematika satu arah berdasarkan entropi publik dari ledger:

#### Langkah 1: Filter Cooldown Rotasi
* **Input:** Daftar inspektor aktif $I_{\text{active}}$, riwayat inspeksi $H_{\text{history}}$, target `zoneId`, tanggal `date` (UTC), dan durasi jeda `cooldownDays` (dapat dikonfigurasi: misal **14, 30, atau 90 hari**).
* **Logika:**
  1. Cari tanggal kunjungan terakhir tiap inspektor ke `zoneId`.
  2. Hitung selisih hari: $\Delta d = \text{daysBetween}(\text{lastVisit}, \text{date})$.
  3. Jika $0 \le \Delta d < \text{cooldownDays}$, masukkan inspektor ke daftar `excludedInspectors` (beserta sisa hari cooldown).
  4. Sisanya masuk ke `eligiblePool`.

#### Langkah 2: Automatic Fallback (Anti-Deadlock)
* **Kasus Tepi:** Jika jumlah inspektor sangat sedikit sehingga **semua** inspektor masih berada di dalam masa `cooldownDays` (`eligiblePool.length === 0`), sistem tidak boleh error atau macet.
* **Logika Fallback:** Sistem mengaktifkan flag `fallbackUsed = true` dan mengurutkan seluruh inspektor berdasarkan tanggal kunjungan paling lama (*least-recent visit*) agar rotasi tetap paling adil.

#### Langkah 3: Pengurutan Deterministik & Kalkulasi Seed
1. Urutkan `activePool` secara alfabetis berdasarkan `inspectorId` (`a.id.localeCompare(b.id)`) agar urutan indeks identik di semua perangkat/browser.
2. Bentuk *seed input*:
   ```text
   seedInput = Date_t + "||" + H_(n-1) + "||" + Zone_ID
   ```
3. Hitung hash:
   ```text
   Seed_t = SHA-256(seedInput)
   ```
4. Ambil 16 karakter hex pertama (64-bit unsigned integer) menggunakan `BigInt` untuk menghindari kesalahan presisi floating-point JavaScript:
   ```javascript
   const seedInt = BigInt('0x' + seed.slice(0, 16));
   const assignedIndex = Number(seedInt % BigInt(sortedPool.length));
   const assignedInspector = sortedPool[assignedIndex];
   ```

### Kompleksitas Algoritma
* **Waktu:** $O(M + I \log I)$ di mana $M$ adalah jumlah catatan riwayat dan $I$ adalah jumlah inspektor aktif. Eksekusi rata-rata `< 2 ms`.

---

## 2. Algoritma Canonical JSON Serialization
Database dan parser JSON yang berbeda kadang mengacak urutan *key* dalam objek (`{"b":1,"a":2}` vs `{"a":2,"b":1}`), yang akan menyebabkan hash SHA-256 berbeda meskipun isinya identik.

**Algoritma `canonicalStringify(value)`:**
1. Jika primitif (`null`, `string`, `number`, `boolean`) → kembalikan `JSON.stringify(value)`.
2. Jika Array → petakan setiap elemen secara rekursif dan gabungkan dengan koma di dalam `[...]`.
3. Jika Object → ambil `Object.keys(value).sort()`, abaikan properti `undefined`, serialisasikan setiap pasang `"key":canonicalStringify(val)` secara rekursif, lalu gabungkan dalam `{...}`.

---

## 3. Algoritma Geofence Distance Check (Haversine)
Untuk mengunci *Check-In* lapangan dalam radius $R$ (default 50–100 meter) dari titik koordinat zona Al Dhafra:

$$a = \sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)$$
$$d = 2 r \cdot \text{atan2}(\sqrt{a}, \sqrt{1-a})$$

Di mana $r = 6{,}371{,}000\text{ m}$ (radius bumi). Jika $d \le R$, tombol *Unlock Checklist* aktif; jika $d > R$, aplikasi menampilkan jarak aktual dan memblokir pengisian (kecuali mode simulasi demo aktif).

---

## 4. Algoritma Chain Verification & Cascading Tamper Detection

**Fungsi `verifyChain(records, genesisHash)`:**
1. Inisialisasi `expectedPrevHash = genesisHash` (`64 karakter nol`) dan `issues = []`.
2. Iterasi setiap blok `rec` pada indeks `i = 0 .. N-1`:
   * **Cek 1 — Kontinuitas Rantai (`LINK_MISMATCH`):** Jika `rec.prevHash !== expectedPrevHash`, catat pelanggaran rantai putus pada indeks `i`.
   * **Cek 2 — Keutuhan Payload (`HASH_MISMATCH`):** Hitung ulang `recomputedHash = computeRecordHash(rec)`. Jika `recomputedHash !== rec.hash`, catat **`TAMPER DETECTED`** pada indeks `i` lengkap dengan `expectedHash` dan `recomputedHash`.
   * Perbarui `expectedPrevHash = rec.hash` untuk iterasi berikutnya.
3. Kembalikan laporan audit lengkap:
   * `valid` (`true`/`false`), `status` (`"VERIFIED"` / `"TAMPERED"`), `firstTamperedIndex`, `firstTamperedRecordId`, daftar `issues`, dan `durationMs`.

---

## 5. Algoritma Audit Penugasan (`verifyAssignment`)
Auditor dapat memverifikasi apakah penugasan masa lalu benar-benar dihasilkan oleh algoritma atau diubah secara manual oleh admin:
1. Jalankan ulang `assignInspector()` dengan input historis (`date`, `lastHash`, `zoneId`, `inspectors`, `history`, `cooldownDays`).
2. Bandingkan `recomputed.seed === claimed.seed` dan `recomputed.assignedInspectorId === claimed.assignedInspectorId`.
3. Jika tidak cocok → terindikasi **Manual Override Detected**.
