# Roadmap Pembangunan Bertahap — Sandira (Sanding & Suara)

Dokumen ini membagi seluruh kebutuhan fungsional (SKPL-F-01 s/d SKPL-F-20 & FR-01 s/d FR-50) serta kebutuhan non-fungsional (NFR-01 s/d NFR-12) Sandira menjadi **5 Fase Terukur** dengan commit bertahap berformat Conventional Commits.

---

## Fase 1 — Fondasi Monorepo, Tipe Domain & Mesin Audit Deterministik (`@sandira/shared` + `@sandira/engine`) ✅
- Monorepo `pnpm workspaces` + `Turborepo`, TypeScript strict, ESLint, Prettier, `.env.example`, dan GitHub Actions CI (`.github/workflows/ci.yml`).
- `@sandira/shared`: Konstanta domain (`CREDIT_QUOTA=100`, `BUDGET_TOLERANCE=0.20`, `AUTO_MATCH_THRESHOLD=0.80`, `REVIEW_MATCH_THRESHOLD=0.55`, `LOCATION_MISMATCH_CAP=0.54`, `MODIFIED_WEIGHT=0.5`, `GENESIS_HASH`), enum domain beserta label bahasa warga, kode galat terstandar Bahasa Indonesia, tipe domain, dan skema Zod.
- `@sandira/engine`:
  - Quadratic Voting (`qv.ts`): biaya $v^2$, biaya marginal $\Delta(k)=2k-1$, validasi surat suara, peringkat tie-break deterministik.
  - Normalisasi teks, lokasi, & kategori Siskeudes (`normalize.ts`) + Sørensen–Dice token & multiset bigram karakter (`similarity.ts`).
  - Hybrid Semantic Matching 3 Lapis (`match.ts`) dengan pra-komputasi profil O(N+M) (500×500 selesai < 250 ms).
  - Klasifikasi Policy Diff 5 status & aksi Auditor (`diff.ts`) serta Skor Kepatuhan Aspirasi (`score.ts`).
  - JSON kanonis, SHA-256 Commit V1/V2/Receipt/Report, dan verifikasi rantai hash `audit_log` (`hash.ts`).
  - Pembangkit token pemilih kriptografis 12 karakter tanpa huruf ambigu + HMAC-SHA256 (`token.ts`).
  - Parser CSV (`Papa Parse` `,`/`;`) & Excel (`ExcelJS`) + proteksi CSV formula injection (`parser.ts`).
- Pengujian Vitest (`packages/engine/test`): 24 kasus uji lulus, cakupan > 86%, snapshot Sukamaju presisi (**62,31%** & **Rp380.000.000**).

## Fase 2 — Lapisan Database PostgreSQL, Trigger Integritas & Tiga Studi Kasus (`@sandira/db` + `@sandira/seed-data`) ✅
- `@sandira/db`:
  - 11 enum PostgreSQL & 15 tabel Drizzle ORM (`regions`, `budget_cycles`, `proposals_v1`, `qv_ballots`, `budget_items_v2`, `diff_results`, `users`, `voter_tokens`, `ballot_submissions`, `v2_imports`, `audit_log`, `clarifications`, `reports`, `sandbox_sessions`, `login_attempts`).
  - Migrasi SQL Drizzle + trigger integritas PostgreSQL (`audit_log` append-only, `v1_hash` immutable, status siklus satu arah, pembekuan `proposals_v1` & `qv_ballots`, RLS deny-all).
  - Koneksi ganda: `postgres.js` untuk Supabase Pooler (`DATABASE_URL`) dan fallback otomatis `@electric-sql/pglite` (`.data/pglite`) untuk pengembangan lokal tanpa konfigurasi tambahan.
- `@sandira/seed-data`:
  - Tiga studi kasus lengkap (`sukamaju-2026`, `tembalang-2026`, `wanasari-2026`), akun demo (`ADMIN`, `PERANGKAT`, `AUDITOR`), token warga demo, pembangkit sampel CSV/XLSX, dan mesin kloning sesi sandbox 1-klik (`instantiateCaseStudy`).

## Fase 3 — Layanan Backend, Autentikasi RBAC, Sandbox 1-Klik & Route Handlers API (`apps/web/lib` + `apps/web/app/api`) ✅
- Inisialisasi aplikasi Next.js App Router (`apps/web`) dengan Tailwind CSS v4, font `Plus Jakarta Sans` + `JetBrains Mono`, dan Security Headers (`next.config.ts`).
- Sesi JWT `jose` di cookie `httpOnly` (`SameSite=Lax`), pemeriksa peran `requireRole()`, proteksi CSRF `Origin`, dan pembatasan percobaan login (`login_attempts`).
- Service layer transaksional dengan pencatatan `audit_log` berantai hash atomik.
- Seluruh 40 rute `/api/**` sesuai Bagian 10 (autentikasi staf & token warga, sandbox 1-klik & role switcher, cron cleanup > 24 jam, wilayah & siklus, usulan & impor CSV, voting QV & leaderboard, kunci Commit V1 & ekspor JSON/CSV/receipt-check, pratinjau & konfirmasi unggah V2, diff + ekspor CSV + konfirmasi/tolak/manual-match Auditor + alasan resmi berversi + klarifikasi, jejak audit & verifikasi rantai, penerbitan laporan & halaman verifikasi).

## Fase 4 — Antarmuka Civic Code-Review Dashboard Bagian 1 (`apps/web`: Beranda, Sandbox, Siklus, Usulan, Ruang QV & Commit V1) ✅
- Sistem desain *Civic Code-Review Dashboard* dengan Tailwind CSS v4 & komponen UI (mendukung Radix UI / `shadcn/ui` dan library pendukung lainnya; `--color-cloud #F8FAFC`, `--color-sky #2C99D6`, `--color-scarlet #EB2F33`, token warna status diff, `tabular-nums`).
- Komponen tata letak: menu situs, `CycleShell` (tab halaman desa), `RoleSwitcher` (3 peran sandbox + banner panduan peran), `HashBadge`, `SiteFooter`.
- Halaman `/` (Beranda + 3 kartu studi kasus 1-klik + alur 5 tahap + video demo), `/masuk` (tab "Saya warga" & "Saya petugas"), `/c/[id]` (ringkasan, stepper 5 tahap, & urutan suara yang diperbarui tiap 10 detik saat VOTING), `/c/[id]/usulan` (pencarian, filter, tambah/ubah/hapus saat DRAFT), `/c/[id]/voting` (sisa 100 poin, pilihan jumlah suara dengan pratinjau biaya, tombol "Simpan pilihan saya" + konfirmasi, bukti suara), serta `/c/[id]/v1` (snapshot terkunci, unduh JSON/CSV kanonis, cek `ballot_receipt`).

## Fase 5 — Split-Screen Policy Diff Viewer, Commit Drawer, Jejak Audit, Berita Acara PDF Ber-QR, & Panel Admin (`apps/web`) ✅
- Halaman `/c/[id]/v2/unggah`: Wizard 3 langkah (pilih file atau "Pakai contoh anggaran" → pasangkan judul kolom otomatis → periksa & simpan) & unduhan template `/templates/v2-template.csv` / `.xlsx`.
- Halaman `/c/[id]/diff`: skor kesesuaian, grafik dana per bidang, saringan status, baris perbandingan (2 kolom sejajar di desktop, bertumpuk di < 768 px), dan panel samping (form alasan wajib 20–1.000 karakter + riwayat versi, konfirmasi/tolak & pemasangan manual Auditor, utas klarifikasi).
- Halaman `/c/[id]/audit` (daftar catatan berantai + pemeriksaan segel di browser & server + simulasi uji manipulasi), `/c/[id]/laporan` + `@react-pdf/renderer` `BeritaAcaraPdf` A4 ber-QR (`qrcode`), `/verifikasi/laporan/[rid]` (asli dan belum berubah / asli tetapi ada catatan baru / tidak cocok), serta `/admin` (wilayah, tahun anggaran, kartu suara keluarga PDF ber-QR).
- Dokumentasi `README.md` final untuk penjurian.

## Rencana Lanjutan
- Skenario uji peramban otomatis dengan Playwright (desktop 1440 px & ponsel 390 px).
- Tombol impor usulan CSV dan pengelolaan akun petugas di layar (API-nya sudah tersedia).
- *Blind signature* untuk surat suara dan pencabutan sesi seketika.
