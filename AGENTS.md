# AGENTS.md — Panduan Teknis Agen & Kontributor Sandira

Dokumen ini menjadi acuan wajib bagi setiap agen pengodean AI maupun anggota tim manusia yang menulis, mengubah, atau menguji kode di repositori monorepo **Sandira (Sanding & Suara)**.

---

## 1. Batasan Utama & Aturan Lomba (Wajib Dipatuhi)

1. **Tanpa Website Builder atau Template Halaman Jadi (Library UI Diperbolehkan):**
   - Sesuai ketentuan lomba, aplikasi tidak boleh dibuat dengan *website builder* (WordPress, Wix, Webflow, dll.) atau template halaman jadi utuh.
   - Penggunaan **library komponen maupun UI seperti `shadcn/ui`, Radix UI, Tailwind CSS, Lucide, Recharts, atau library pihak ketiga lainnya diperbolehkan sepenuhnya**, selama gaya dan token visualnya selaras dengan sistem desain Sandira (*Civic Code-Review Dashboard*).
2. **Tanpa AI Eksternal di Jalur Data:**
   - Dilarang memanggil OpenAI, Gemini, Anthropic, atau API eksternal apa pun untuk pencocokan teks, penilaian diff, ringkasan alasan, maupun pemrosesan suara.
   - Semua logika berjalan deterministik di `@sandira/engine` dan dapat dijelaskan baris demi baris saat verifikasi kode.
3. **Privasi Pemilih & Anti-Sybil:**
   - Aplikasi **tidak boleh** meminta, menerima, atau menyimpan Nomor KK maupun NIK.
   - Token pemilih berformat 12 karakter (`XXXX-XXXX-XXXX`, alfabet 31 karakter `23456789ABCDEFGHJKMNPQRSTUVWXYZ` tanpa `0/O/1/I/L`) hanya boleh disimpan sebagai `HMAC-SHA256(token_bersih, VOTER_TOKEN_PEPPER)`.
   - Entri `audit_log` untuk `BALLOT_SUBMITTED` **hanya** boleh menyimpan `{ receiptHash }` pada `payload` (dilarang mencatat rincian alokasi suara agar pilihan warga tetap anonim).
4. **Bahasa & Lokalisasi:**
   - Seluruh antarmuka, pesan galat API, label tombol, dan isi laporan PDF wajib menggunakan **Bahasa Indonesia** yang jelas, sopan, tidak menyalahkan pengguna, serta menyebutkan langkah perbaikan.
   - Format mata uang memakai bilangan bulat Rupiah (`Rp1.250.000` dengan `font-variant-numeric: tabular-nums`), zona waktu tampilan **WIB (`Asia/Jakarta`)**, dan penyimpanan database `TIMESTAMPTZ` (UTC).

---

## 2. Arsitektur Monorepo & Aturan Dependensi

```text
apps/web            -> boleh mengimpor @sandira/shared, @sandira/engine, @sandira/db, @sandira/seed-data
packages/seed-data  -> boleh mengimpor @sandira/shared, @sandira/engine, @sandira/db
packages/db         -> hanya boleh mengimpor @sandira/shared (dilarang mengimpor engine atau Next.js)
packages/engine     -> hanya boleh mengimpor @sandira/shared (MURNI TypeScript tanpa DB, HTTP, React, atau Next.js)
packages/shared     -> nol dependensi internal (hanya zod)
```

- **Jangan pernah** menghitung biaya kuadratik final, skor kemiripan, klasifikasi diff, atau hash resmi hanya di sisi klien. UI boleh menghitung pratinjau biaya marginal untuk responsivitas, tetapi setiap mutasi wajib melewati Route Handler/Service yang memanggil `@sandira/engine` di dalam transaksi database.

---

## 3. Perintah Kerja Monorepo

Jalankan perintah dari root repositori:

- `pnpm install` — Memasang dependensi seluruh paket workspace.
- `pnpm typecheck` — Menjalankan `tsc --noEmit` di seluruh paket melalui Turborepo.
- `pnpm lint` — Menjalankan ESLint flat config di seluruh paket.
- `pnpm test` — Menjalankan seluruh pengujian Vitest (`engine`, `db`, `seed-data`, dll.).
- `pnpm test:coverage` — Menjalankan Vitest dengan laporan cakupan V8 (ambang wajib `@sandira/engine` ≥ 80%).
- `pnpm db:generate` — Menghasilkan berkas migrasi SQL Drizzle dari `packages/db/src/schema.ts`.
- `pnpm db:migrate` — Menerapkan migrasi Drizzle beserta trigger PL/pgSQL & kebijakan RLS (`packages/db/src/triggers.ts`).
- `pnpm db:seed` — Mengisi akun staf demo, 3 studi kasus, token warga, dan menghasilkan berkas sampel `.csv`/`.xlsx`.
- `pnpm dev` — Menjalankan aplikasi pengembangan (variabel lingkungan dibaca dari `apps/web/.env`, bukan `.env` di root).
- `pnpm build` — Membangun seluruh paket dan aplikasi produksi.

### Catatan Koneksi Database (`@sandira/db`)
- `pnpm db:migrate` dan `pnpm db:seed` tidak membaca berkas `.env`. Untuk database eksternal, pakai perintah `tsx --env-file` di bagian Konfigurasi Lengkap pada `README.md`.
- Apabila `DATABASE_URL` disetel ke URL PostgreSQL/Supabase nyata (bukan placeholder `projectref`), `getDb()` memakai `postgres.js` dengan `prepare: false` (aman untuk Supabase Transaction Pooler port `6543`).
- Apabila `DATABASE_URL` kosong di lingkungan pengembangan lokal, `getDb()` otomatis memakai PostgreSQL lokal berbasis `@electric-sql/pglite` di `.data/pglite` serta menerapkan migrasi dan trigger secara otomatis.
- Saat mengonfigurasi `apps/web/next.config.ts`, cantumkan `@electric-sql/pglite`, `postgres`, `exceljs`, dan `@react-pdf/renderer` pada `serverExternalPackages` agar bundler tidak merusak pemuatan modul Node/WASM.

---

## 4. Invarian Mesin Audit & Trigger PostgreSQL

Database memiliki 4 trigger aktif (`packages/db/src/triggers.ts`) yang akan melempar exception jika urutan operasi di service layer salah:

1. **Status Siklus Satu Arah (`trg_protect_budget_cycle`):**
   - Urutan sah: `DRAFT` → `VOTING` → `LOCKED` → `DIFFED` → `PUBLISHED`. Transisi mundur selalu ditolak.
   - Kolom `v1_hash` pada `budget_cycles` tidak pernah bisa diubah setelah terisi (`IS NOT NULL`).
2. **Pembekuan Usulan V1 (`trg_protect_proposals_v1`):**
   - `INSERT` dan `DELETE` pada `proposals_v1` **hanya** diizinkan saat siklus berstatus `DRAFT`.
   - Saat siklus berstatus `VOTING`, hanya kolom agregat (`qv_total_votes`, `qv_voter_count`, `rank_order`, `updated_at`) yang boleh di-`UPDATE`; perubahan judul, kode, kategori, lokasi, atau estimasi biaya akan ditolak trigger.
   - **Urutan wajib saat mengunci V1 (`lock-v1`):** Di dalam satu transaksi, hitung peringkat dan perbarui `proposals_v1.rank_order` **sebelum** mengubah `budget_cycles.status` menjadi `'LOCKED'` dan mengisi `v1_hash`. Setelah `status = 'LOCKED'`, `proposals_v1` beku sepenuhnya.
3. **Pembekuan Surat Suara (`trg_protect_qv_ballots`):**
   - `INSERT`, `UPDATE`, dan `DELETE` pada `qv_ballots` **hanya** diizinkan saat siklus berstatus `VOTING`.
4. **Log Audit Rantai Hash Append-Only (`trg_protect_audit_log`):**
   - `audit_log` menolak setiap `UPDATE` dan `DELETE`.
   - Setiap penambahan entri `audit_log` wajib mengunci baris siklus (`SELECT ... FOR UPDATE`) agar nomor urut `seq` rapat tanpa celah (`1..N`) dan `prev_hash` akurat.
   - Pembersihan sesi sandbox yang kedaluwarsa (> 24 jam) wajib memanggil helper `purgeExpiredSandboxSessions(db)` dari `@sandira/db` (yang menyetel `SET LOCAL sandira.purging_sandbox = 'on'` hanya untuk siklus dengan `sandbox_session_id IS NOT NULL`).

### Invarian Snapshot Pengujian (Dilarang Bergeser)
- Perubahan apa pun pada `@sandira/engine` **tidak boleh** menggeser hasil snapshot `sukamaju-2026`:
  - `Perbaikan Drainase RW 03` ↔ `Normalisasi Saluran Drainase RW 03` = **`1.00`** (`MATCHED`)
  - `Bantuan Alat Permainan Edukatif PAUD` ↔ `Pengadaan APE untuk PAUD Desa` = **`0.92`** (`MATCHED`)
  - `Sumur Bor Air Bersih RW 01` ↔ `Pembangunan Sarana Air Bersih Perpipaan RW 01` = **`0.72`** (`MATCHED`, `PENDING`)
  - Ringkasan diff: `MATCHED: 7`, `MODIFIED: 1`, `DROPPED: 2`, `INJECTED: 2`, `OUT_OF_SCOPE: 3`
  - Skor Kepatuhan Aspirasi = **`62.31`**, Total Proyek Sisipan = **`380_000_000`**
  - Benchmark 500 baris V1 × 500 baris V2 wajib selesai **≤ 1.000 ms**.

---

## 5. Konvensi API, RBAC & Keamanan (`apps/web`)

- **Pemisahan Peran Ketat:** `PERANGKAT` adalah pihak yang diaudit sehingga **dilarang** mengonfirmasi/menolak pasangan diff (`review` & `manual-match` hanya untuk `AUDITOR` dan `ADMIN`). Sebaliknya, pengisian alasan resmi (`reason`) dan unggah V2 hanya untuk `PERANGKAT` dan `ADMIN`. Pemungutan suara QV hanya untuk `WARGA`.
- **Pemeriksaan Server-Side:** Gunakan `requireRole()` di setiap Route Handler / Server Action; `apps/web/proxy.ts` hanya untuk pengalihan navigasi `/admin` (header keamanan diatur di `next.config.ts`), bukan satu-satunya penjaga otorisasi.
- **Format Respons JSON Standar:**
  - Sukses: `{ "data": ... }` (HTTP `200`/`201`)
  - Galat: `{ "error": { "code": "KODE_GALAT", "message": "Pesan Bahasa Indonesia...", "details": { ... } } }` menggunakan `SandiraError.toResponseBody()` dari `@sandira/shared`.
- **Keamanan Input & Ekspor:**
  - Validasi semua body/query dengan skema Zod dari `@sandira/shared`.
  - Hanya terima `reason_link` berprotokol `https://` dan render dengan `rel="noopener noreferrer"`.
  - Gunakan `serializeSafeCsv()` dari `@sandira/engine` untuk semua unduhan CSV agar aman dari *formula injection*.
  - Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `VOTER_TOKEN_PEPPER`, atau `CRON_SECRET` pada variabel berprefiks `NEXT_PUBLIC_`.

---

## 6. Pedoman Visual & UI/UX (*Civic Code-Review Dashboard*)

- **Palet Token CSS Wajib** (didefinisikan di `apps/web/app/globals.css` lewat `@theme` Tailwind v4; pakai kelas utilitasnya, jangan menulis hex langsung di komponen):
  - Aksen utama **Sky** `--color-sky: #2C99D6` (gradasi `sky-50` … `sky-900` untuk latar lembut & teks tautan), latar halaman **Cloud** `--color-cloud: #F8FAFC`, permukaan kartu/panel `#FFFFFF`, aksen peringatan **Scarlet** `--color-scarlet: #EB2F33`
  - Teks utama `--color-ink: #0B1F33`, teks sekunder `--color-muted: #5F7186`, garis 1 px `--color-line: #E3E9F0` (`--color-line-strong: #CFD8E3`)
  - Semantik status diff (hanya dipakai untuk makna status, bukan dekorasi; peta lengkap di `DIFF_STYLE` pada `apps/web/components/ui.tsx`, label layar di `DIFF_STATUS_LABELS` pada `packages/shared/src/enums.ts`):
    - `MATCHED` (*Disetujui*): `--color-ok: #0E8A5F` / latar `#E8F6EF` + ikon centang
    - `MODIFIED` (*Berubah Biaya*): `--color-warn: #B45309` / latar `#FDF3E4` + ikon tren naik/turun
    - `DROPPED` (*Dicoret*): Scarlet `#B0191D` / latar `#FDEEEE` + ikon silang
    - `INJECTED` (*Kegiatan Baru*): `--color-inject: #6D3FD1` / latar `#F1ECFD` + ikon tambah
    - `OUT_OF_SCOPE` (*Rutin Desa*): `--color-scope: #64748B` / latar `#F1F5F9` + ikon minus
- **Tipografi:** `Plus Jakarta Sans` untuk teks antarmuka; `JetBrains Mono` dengan `tabular-nums` untuk nominal Rupiah, persentase selisih, kode usulan (`USL-2026-001`), dan hash SHA-256.
- **Aksesibilitas & Responsivitas:**
  - Status tidak pernah dibedakan dengan warna saja (selalu sertakan **ikon + label teks**).
  - Rapi tanpa *horizontal scroll* pada lebar layar `375px` hingga `1440px`; baris perbandingan (`components/app/views/diff.tsx`) berubah dari 2 kolom berdampingan menjadi bertumpuk (usulan warga di atas, anggaran akhir di bawah) pada layar `< 768px`.
  - Hormati `prefers-reduced-motion` dan pastikan fokus keyboard (outline `2px` Sky) terlihat jelas serta panel samping (`Drawer` di `components/app/kit.tsx`) dapat ditutup dengan `Esc`.

---

## 7. Standar Git & Tahapan Pengerjaan

- Kerjakan secara bertahap sesuai [`docs/ROADMAP-FASE.md`](./docs/ROADMAP-FASE.md):
  - **Fase 1 & Fase 2:** Selesai (`@sandira/shared`, `@sandira/engine`, `@sandira/db`, `@sandira/seed-data`).
  - **Fase 3:** Backend Services, Auth JWT RBAC, Sandbox 1-Klik, & Route Handlers API di `apps/web`.
  - **Fase 4:** UI Bagian 1 (Design System, Beranda, Masuk, Siklus, Usulan, Ruang QV, Commit V1).
  - **Fase 5:** UI Bagian 2 (Wizard Unggah V2, Split-Screen Diff Viewer, Commit Drawer, Jejak Audit, Berita Acara PDF Ber-QR, Panel Admin, Playwright E2E).
- Gunakan **Conventional Commits** (`feat(scope): ...`, `fix(scope): ...`, `test(scope): ...`, `docs: ...`, `chore: ...`) secara atomik per langkah/sub-fitur.
- Selalu jalankan `pnpm typecheck`, `pnpm lint`, dan `pnpm test` hingga lulus bersih sebelum membuat commit.
