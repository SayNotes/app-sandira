<div align="center">

<img src="apps/web/public/brand/logo-sandira.png" alt="Logo Sandira" width="128" height="128" />

# Sandira | Sanding & Suara

**Platform Web Pengawalan Usulan Warga & Transparansi Anggaran Desa/Kelurahan**

Mengawal hasil musyawarah warga agar tidak hilang diam-diam saat anggaran akhir desa (APBDes/APBD) disahkan — menggabungkan **pembagian 100 poin suara berkeadilan (*Quadratic Voting*)**, **perbandingan anggaran otomatis (*Policy Diff-Checker*)**, **segel keaslian berantai (*SHA-256 Hash Chain*)**, dan **bahasa antarmuka yang ramah bagi warga serta orang tua**.

[![Next.js 16](https://img.shields.io/badge/Next.js-16.5-0B1F33?logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-2C99D6?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-5.9_Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL & Drizzle](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM_%2B_PGlite-336791?logo=postgresql&logoColor=white)](https://orm.drizzle.team/)
[![SDG 16](https://img.shields.io/badge/UN_SDG_16-Institusi_Transparan_%26_Akuntabel-0E8A5F)](https://sdgs.un.org/goals/goal16)

[Mulai Cepat](#mulai-cepat-jalan-dalam-1-menit) · [Simulasi & Akun Demo](#simulasi-1-klik-contoh-desa--akun-demo) · [Cara Kerja 5 Tahap](#mengapa-sandira--cara-kerja-5-tahap) · [Arsitektur Sistem](#arsitektur-sistem) · [Mesin Audit](#algoritma-mesin-audit-sandiraengine)

</div>

---

## Sekilas Tentang Sandira

Dalam perencanaan pembangunan desa dan kelurahan, usulan prioritas hasil rembuk warga (Musrenbang) sering berubah nilai anggarannya, tertunda, atau tergantikan kegiatan baru saat dokumen akhir APBDes disahkan — tanpa catatan perbandingan yang mudah dipahami warga.

**Sandira (Sanding & Suara)** menghadirkan prinsip *kontrol versi kebijakan publik* ke tingkat desa dengan dua lapisan yang saling melengkapi:
- **Di layar warga:** menggunakan bahasa Indonesia sehari-hari yang jelas, ramah lansia, dilengkapi pengatur ukuran huruf (**Biasa · Besar · Sangat Besar**) dan simulasi langsung tanpa perlu daftar akun.
- **Di balik layar:** seluruh perhitungan poin suara, pencocokan nama kegiatan, perhitungan skor kesesuaian, rantai kode segel `SHA-256`, hingga penguncian data tingkat database (`PostgreSQL Triggers`) berjalan **100% deterministik tanpa ketergantungan AI eksternal**.

> [!TIP]
> Dikembangkan untuk **Web Application Competition Techcomfest 2027** — Sub-Tema *Smart Governance & Public Service* (mendukung **SDG 16**: Perdamaian, Keadilan, dan Kelembagaan yang Tangguh).

---

## Mengapa Sandira & Cara Kerja 5 Tahap

```mermaid
flowchart LR
    T1["1. Catat Usulan"] --> T2["2. Warga Memilih (100 Poin)"]
    T2 --> T3["3. Suara Dikunci & Disegel"]
    T3 --> T4["4. Bandingkan Anggaran Akhir"]
    T4 --> T5["5. Berita Acara Resmi Ber-QR"]
```

| Tahap | Nama di Layar Warga | Status Sistem | Apa yang Terjadi? |
| :---: | :--- | :---: | :--- |
| **01** | **Catat Usulan** | `DRAFT` | Perangkat desa mencatat daftar usulan hasil musyawarah warga beserta bidang, lokasi (`RT/RW/Dusun`), dan perkiraan biaya. |
| **02** | **Warga Memilih** | `VOTING` | Tiap keluarga (1 KK = 1 kartu kode acak, tanpa NIK/No. KK) membagikan **100 poin suara** ke usulan terpenting. Setiap pemilih menerima **kode tanda terima suara**. |
| **03** | **Suara Dikunci** | `LOCKED` | Pengurus desa mengunci hasil pemilihan menjadi **Hasil Suara Warga (Commit V1)** bersegel `SHA-256`. Trigger database membekukan urutan dan perolehan suara secara permanen. |
| **04** | **Cek Anggaran** | `DIFFED` | Perangkat desa mengunggah tabel **Anggaran Akhir Desa (`.csv` / `.xlsx`)**. Mesin pencocokan 3 lapis menyandingkannya dengan usulan warga, Pengawas BPD memeriksa kemiripan nama yang meragukan, dan perangkat desa wajib menulis penjelasan pada tiap perubahan. |
| **05** | **Laporan Resmi** | `PUBLISHED` | Sistem menerbitkan **Berita Acara PDF A4 ber-QR**. Warga cukup memindai QR dengan kamera HP untuk mengecek apakah cetakan laporan asli dan seluruh riwayatnya utuh. |

---

## Keunggulan Utama

- **Ramah Orang Tua & Warga Awam** — Bebas istilah kriptografi/teknis yang membingungkan di layar warga, dilengkapi fitur **Ukuran Huruf 3 Tingkat** (`Biasa`, `Besar`, `Sangat Besar`), pembeda status berbasis **warna + ikon + teks**, serta tata letak responsif dari layar HP `375px` hingga desktop `1440px`.
- **Privasi Keluarga Terjaga (Tanpa NIK / Nomor KK)** — Kartu Suara Keluarga memakai kode 12 karakter (`XXXX-XXXX-XXXX` tanpa huruf mirip `0/O/1/I/L`). Server hanya menyimpan sidik `HMAC-SHA256` dari kode kartu (bukan kodenya), dan catatan riwayat publik hanya memuat kode tanda terima tanpa rincian pilihan. Pilihan tersimpan secara *pseudonim* (terikat ke sidik kartu, bukan ke identitas keluarga) — lihat [Keterbatasan](#keterbatasan--rencana-pengembangan).
- **Pencocokan Cerdas 100% Deterministik (Tanpa AI Eksternal)** — Mengenali singkatan dan sinonim anggaran desa bahasa Indonesia (*saluran/selokan/got* → *drainase*, *rehab/normalisasi* → *perbaikan*, *pju*, *ape*, dll.) serta mencegah salah pasang antar-lokasi berbeda (`RW 03` vs `RW 05`) dalam waktu **< 250 ms** untuk 500×500 baris.
- **Catatan Saling Mengunci & Simulasi Uji Manipulasi** — Setiap perubahan mengikat kode segel catatan sebelumnya (*append-only hash chain*) yang dijaga trigger PostgreSQL. Pengunjung bahkan dapat menekan tombol **"Coba ubah satu catatan"** di halaman Riwayat untuk melihat browser mendeteksi perubahan secara langsung melalui Web Crypto API.
- **Mode Simulasi 1-Klik & Ganti Peran Instan** — Juri maupun warga dapat mencoba seluruh alur dari awal sampai terbit PDF Berita Acara dalam sesi latihan terisolasi dan berpindah peran (*Warga*, *Perangkat Desa*, *Pengawas BPD*) kapan saja tanpa keluar-masuk akun.

---

## Mulai Cepat (Jalan dalam 1 Menit)

Sandira dilengkapi database PostgreSQL lokal otomatis berbasis **PGlite** (`.data/pglite`). Anda **tidak wajib** menyiapkan server PostgreSQL atau akun Supabase terlebih dahulu untuk mencoba seluruh fitur secara lokal.

### Prasyarat
- **Node.js** `>= 22.0.0`
- **pnpm** (`npm install -g pnpm`)

### 1. Jalankan Langsung (Tanpa Konfigurasi Database Eksternal)

```bash
# 1. Pasang seluruh dependensi monorepo
pnpm install

# 2. Jalankan aplikasi web (otomatis membuat DB lokal, migrasi, trigger, & 3 contoh desa)
pnpm dev
```

Buka **[http://localhost:3000](http://localhost:3000)** di browser. Saat pertama kali dijalankan, Sandira otomatis menerapkan skema 15 tabel, memasang 4 trigger integritas PostgreSQL, serta mengisi 3 contoh desa lengkap beserta akun demo.

### 2. Konfigurasi Lengkap / Produksi (Opsional — Supabase PostgreSQL)

Jika ingin menghubungkan ke PostgreSQL eksternal atau Supabase:

```bash
# 1. Salin contoh variabel lingkungan ke apps/web (Next.js hanya membaca .env dari folder aplikasinya)
cp .env.example apps/web/.env

# 2. Sunting apps/web/.env: isi DATABASE_URL & DIRECT_URL, lalu ganti semua nilai "replace-with-..."
#    Buat nilai acak dengan: openssl rand -base64 48

# 3. Terapkan skema + trigger PL/pgSQL & kebijakan RLS ke database tersebut
pnpm --filter @sandira/db exec tsx --env-file=../../apps/web/.env src/migrate.ts

# 4. Isi 3 contoh desa, akun pengurus demo, & sampel CSV/XLSX
pnpm --filter @sandira/seed-data exec tsx --env-file=../../apps/web/.env src/seed.ts

# 5. Jalankan server pengembangan
pnpm dev
```

> [!IMPORTANT]
> `pnpm db:migrate` dan `pnpm db:seed` **tidak membaca berkas `.env`**. Tanpa `DATABASE_URL` di lingkungan terminal, keduanya memakai database lokal PGlite. Karena itu langkah 3 dan 4 memakai `--env-file`. Langkah 4 juga menolak berjalan selama `VOTER_TOKEN_PEPPER` masih berisi nilai contoh.

<details>
<summary><b>Daftar Variabel Lingkungan (<code>.env.example</code>)</b></summary>

| Variabel | Wajib di Produksi? | Fungsi |
| :--- | :---: | :--- |
| `DATABASE_URL` | Ya *(opsional di lokal)* | Koneksi PostgreSQL / Supabase Transaction Pooler (`:6543`). Kosongkan di lokal untuk memakai PGlite otomatis. |
| `DIRECT_URL` | Opsional | Koneksi langsung PostgreSQL (`:5432`) untuk menjalankan migrasi skema. |
| `SUPABASE_URL` | Opsional | URL proyek Supabase untuk penyimpanan berkas privat (`imports` & `reports`). Jika kosong, otomatis memakai penyimpanan lokal `.data/storage`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Opsional | Kunci *service role* Supabase (hanya di server, tidak pernah diekspos ke klien). |
| `SESSION_SECRET` | Ya | Kunci rahasia penandatangan JWT cookie sesi `httpOnly` (minimal 32 karakter). Di produksi server **menolak berjalan** bila kosong/placeholder. |
| `VOTER_TOKEN_PEPPER` | Ya | Kunci rahasia `HMAC-SHA256` untuk menyandikan kode Kartu Suara Keluarga (minimal 32 karakter). Mengganti nilainya membuat kartu lama tidak berlaku. |
| `CRON_SECRET` | Ya | Token otorisasi endpoint pembersih sesi simulasi kedaluwarsa (`/api/cron/cleanup`). Opsional di lokal. |
| `SANDBOX_ENABLED` | Tidak (`"true"`) | Mengaktifkan fitur Simulasi 1-Klik & pemindah peran instan (dibatasi 30 peluncuran/jam per IP). |
| `SEED_DEMO` | Tidak | Mengisi otomatis akun demo & 3 contoh desa saat database kosong. Aktif di lokal, **nonaktif di produksi** kecuali disetel `"true"` (misalnya server demo juri). |
| `NEXT_PUBLIC_APP_URL` | Tidak | Alamat dasar publik aplikasi yang dicetak pada kode QR Berita Acara & Kartu Suara. |

</details>

---

## Simulasi 1-Klik, Contoh Desa & Akun Demo

Anda dapat langsung menekan tombol **Coba Simulasi** (`/sandbox`) tanpa login, atau masuk melalui halaman **Masuk** (`/masuk`) memakai data demo bawaan berikut.

### Tiga Contoh Desa Bawaan (`@sandira/seed-data`)

| Kode Desa | Wilayah Contoh | Cerita & Skenario Pengujian | Hasil Terukur |
| :--- | :--- | :--- | :--- |
| `sukamaju-2026` | **Desa Sukamaju 2026** | Usulan warga prioritas atas dicoret (#2 Posyandu, #4 Talud), biaya jalan tani dipangkas 50%, masuk 2 kegiatan baru tanpa usulan warga, & 1 kegiatan mirip (72%) perlu dicek BPD. | Kesesuaian **62,31%** · Kegiatan Baru **Rp380.000.000** |
| `tembalang-2026` | **Kelurahan Tembalang 2026** | Pencocokan langsung lewat nomor usulan (`USL-2026-NNN`), hampir seluruh prioritas warga disetujui tanpa kegiatan tambahan baru di luar musyawarah. | Kesesuaian **96,32%** · Tanpa Kegiatan Baru |
| `wanasari-2026` | **Desa Wanasari 2026** | Penulisan nama kegiatan di anggaran sangat berbeda dari bahasa warga, uji beda lokasi (`RW 02` vs `RW 06`), serta ≥ 3 kegiatan menunggu pemeriksaan BPD & pemasangan manual. | Kesesuaian **74,54%** · ≥ 3 Perlu Dicek BPD |

### Akun Pengurus Desa Demo (`/masuk` → Tab "Saya petugas")

| Peran di Layar | Kode Peran | Email | Kata Sandi | Tugas Utama |
| :--- | :---: | :--- | :--- | :--- |
| **Pengurus Desa (Admin)** | `ADMIN` | `admin@sandira.id` | `Sandira2026!` | Membuka musyawarah baru, mencetak Kartu Suara Keluarga PDF, membuka/mengunci hasil suara warga, menerbitkan Berita Acara. |
| **Perangkat Desa** | `PERANGKAT` | `perangkat@sandira.id` | `Sandira2026!` | Mencatat daftar usulan awal, mengunggah tabel anggaran akhir (`.csv`/`.xlsx`), menulis penjelasan perubahan, menjawab pertanyaan warga. |
| **Pengawas Desa (BPD)** | `AUDITOR` | `auditor@sandira.id` | `Sandira2026!` | Memeriksa dan memastikan/memisahkan kegiatan yang namanya mirip (55%–79%) serta memasangkan kegiatan secara manual. |

### Kode Kartu Suara Keluarga Demo (`/masuk` → Tab "Saya warga")

- **Desa Sukamaju 2026:** `SKMJ-WRG2-QV26` · `SKMJ-WRG3-QV26` · `SKMJ-WRG4-QV26`
- **Kelurahan Tembalang 2026:** `TMBG-WRG2-QV26` · `TMBG-WRG3-QV26`
- **Desa Wanasari 2026:** `WNSR-WRG2-QV26` · `WNSR-WRG3-QV26`

> [!NOTE]
> Ketiga contoh desa bawaan sudah berada di tahap **Cek Anggaran**, jadi kode di atas bisa dipakai masuk dan melihat hasil, tetapi **tidak untuk memilih lagi**. Untuk mencoba membagikan 100 poin, buka **Coba Simulasi** (`/sandbox`) yang dimulai dari tahap pemilihan.

*(Catatan: Seluruh nama desa, tokoh, dan nilai anggaran pada contoh desa adalah data fiktif untuk keperluan simulasi.)*

---

## Peta Halaman Aplikasi

| Alamat Rute | Halaman | Kegunaan |
| :--- | :--- | :--- |
| `/` | **Beranda** | Penjelasan visual 5 tahap, latihan langsung pembagian 100 poin suara, cuplikan perbandingan anggaran, & 3 kartu contoh desa. |
| `/sandbox` | **Coba Simulasi** | Memulai ruang latihan terisolasi dalam 1 klik dengan pilihan contoh desa, tahap awal, dan peran. |
| `/masuk` | **Masuk** | Masuk bagi warga (memakai kode Kartu Suara Keluarga 12 karakter) maupun pengurus desa (email & kata sandi). |
| `/c/[id]` | **Ringkasan Desa** | Kemajuan 5 tahap, panduan langkah berikutnya sesuai peran aktif, urutan suara teratas, ringkasan perbandingan, & catatan terbaru. |
| `/c/[id]/usulan` | **Daftar Usulan** | Pencarian & penyaringan bidang kegiatan, tambah/ubah/hapus usulan sebelum pemilihan dibuka, serta perbandingan total biaya terhadap dana desa. |
| `/c/[id]/voting` | **Pilih Usulan** | Pembagian 100 poin suara keluarga dengan tampilan sisa poin visual, urutan suara langsung, dan penerbitan kode tanda terima suara. |
| `/c/[id]/v1` | **Hasil Suara** | Penguncian hasil suara warga, pengecekan ulang kode segel `SHA-256` langsung di browser, unduh JSON/CSV, & cek tanda terima suara keluarga. |
| `/c/[id]/v2/unggah` | **Unggah Anggaran** | Panduan 3 langkah unggah `.csv`/`.xlsx` APBDes: pilih file (atau muat contoh), pasangkan judul kolom otomatis, dan periksa baris bermasalah. |
| `/c/[id]/diff` | **Bandingkan** | Skor Kesesuaian Usulan Warga, grafik dana per bidang, tabel sanding berdampingan, panel pemeriksaan BPD, penjelasan resmi berversi, & tanya jawab warga. |
| `/c/[id]/audit` | **Riwayat Perubahan** | Daftar catatan berantai segel `SHA-256`, pemeriksa keutuhan di browser & server, serta tombol simulasi uji manipulasi data. |
| `/c/[id]/laporan` | **Berita Acara** | Pratinjau lembar A4 siap cetak, syarat penerbitan, dan unduhan PDF resmi lengkap dengan kode QR pengecekan. |
| `/verifikasi/laporan` | **Cek Keaslian** | Pemeriksaan mandiri keaslian Berita Acara dari tautan QR atau nomor laporan (`Laporan asli dan belum berubah`, `Laporan asli, tetapi ada catatan baru`, atau `Tidak cocok / perlu diwaspadai`). |
| `/admin` | **Pengurus Desa** | Pembuatan tahun anggaran desa/kelurahan baru dan pencetakan lembar Kartu Suara Keluarga (KK) ber-QR dalam format PDF. |

---

## Arsitektur Sistem

```mermaid
flowchart TD
    Users["Warga · Masyarakat Umum · Pengawas BPD · Perangkat & Admin Desa"]

    subgraph WebApp["apps/web — Next.js 16 App Router"]
        UI["Antarmuka Web Ramah Warga & Pengatur Ukuran Huruf"]
        API["Route Handlers API (/api/*) · Validasi Zod · Cookie JWT httpOnly"]
        PDF["Generator PDF A4 Ber-QR (@react-pdf/renderer & qrcode)"]
    end

    subgraph Packages["Paket Monorepo (TypeScript Strict)"]
        Shared["@sandira/shared — Konstanta · Enum & Label · Galat · Skema Zod"]
        Engine["@sandira/engine — Mesin Murni QV · Pencocokan 3 Lapis · Diff · SHA-256 · Parser CSV/XLSX"]
        DB["@sandira/db — Drizzle ORM (15 Tabel) · Migrasi SQL · 4 Trigger PL/pgSQL · RLS"]
        Seed["@sandira/seed-data — 3 Contoh Desa · Kloner Simulasi · Generator Sampel"]
    end

    subgraph Storage["Penyimpanan & Integritas Data"]
        PG["PostgreSQL 15+ (Supabase Pooler / PGlite Lokal Otomatis)"]
        Files["Penyimpanan Dokumen Privat (Supabase Storage / Lokal .data/storage)"]
    end

    Users -->|HTTPS + Cookie Sesi| UI
    UI --> API
    API --> PDF
    API --> Engine
    API --> DB
    API --> Seed
    Engine --> Shared
    DB --> Shared
    Seed --> Engine
    Seed --> DB
    DB --> PG
    API --> Files
    PDF --> Files
```

### Struktur Direktori Monorepo

```text
app-sandira/
├── apps/
│   └── web/                  # Aplikasi Next.js 16 App Router (UI, 40 rute API, & PDF Ber-QR)
│       ├── app/              # Halaman App Router & API Route Handlers (/api/**)
│       ├── components/       # Komponen Beranda, Ruang Musyawarah, Laporan PDF, & Ukuran Huruf
│       └── lib/              # Service layer transaksional, sesi JWT, verifikasi Web Crypto
├── packages/
│   ├── shared/               # Konstanta domain, enum + label bahasa warga, SandiraError, skema Zod
│   ├── engine/               # Mesin perhitungan murni tanpa I/O (cakupan unit test > 86%)
│   ├── db/                   # Skema Drizzle ORM 15 tabel, migrasi SQL, trigger integritas & RLS
│   └── seed-data/            # Definisi 3 contoh desa, kloner sesi simulasi, sampel CSV/XLSX
├── docs/
│   └── ROADMAP-FASE.md       # Rincian pembagian dan penyelesaian 5 fase pembangunan
├── .github/workflows/ci.yml  # Pipeline CI otomatis (lint, typecheck, test + coverage, build)
├── AGENTS.md                 # Panduan arsitektur, aturan domain, dan invarian teknis kontributor
├── .env.example              # Contoh variabel lingkungan
├── pnpm-workspace.yaml
└── turbo.json
```

---

## Algoritma Mesin Audit (`@sandira/engine`)

Seluruh logika inti berada di paket murni `@sandira/engine` (tanpa ketergantungan database, HTTP, maupun framework UI) sehingga mudah diaudit dan diuji secara independen.

### 1. Pembagian Poin Suara Berkeadilan (*Quadratic Voting*)
- Biaya poin untuk memberi `v` suara pada satu usulan adalah **`v²` poin** (`1 suara = 1 poin`, `2 suara = 4 poin`, `3 suara = 9 poin`, ..., maksimal `10 suara = 100 poin`), dengan total maksimal **100 poin per keluarga**.
- Biaya tambahan dari `v` ke `v + 1` suara adalah `2v + 1` poin — mendorong warga membagi dukungan ke beberapa kebutuhan nyata dibanding menumpuk semuanya di satu proyek.
- Urutan peringkat ditentukan secara deterministik: **total suara tertinggi → jumlah keluarga pemilih terbanyak → perkiraan biaya paling hemat → nomor kode usulan**.

### 2. Pencocokan Nama Kegiatan 3 Lapis (*Hybrid Semantic Matching*)
1. **Normalisasi Bahasa Anggaran Desa:** Pemisahan lokasi (`RW 03`, `DUSUN II`), perluasan singkatan umum (`jl`/`jln` → `jalan`, `pju` → `penerangan jalan umum`, `ape` → `alat permainan edukatif`), penyatuan sinonim (*saluran/selokan/got* → *drainase*, *rehab/renovasi/normalisasi* → *perbaikan*, *pavingisasi/konblok* → *paving*), dan pembersihan kata sambung birokratis.
2. **Lapis 1 — Nomor Usulan Sama (`CODE`):** Jika baris anggaran akhir mencantumkan kode usulan yang sama (`USL-YYYY-NNN`), langsung dipasangkan dengan tingkat kecocokan `100%`.
3. **Lapis 2 & 3 — Kemiripan Gabungan & Penugasan Satu-ke-Satu:**
   - Kemiripan teks dihitung dari gabungan koefisien *Sørensen–Dice* kata (`50%`) dan bigram karakter (`50%`).
   - Skor akhir menggabungkan **kemiripan teks (`60%`) + bidang kegiatan (`25%`) + lokasi (`15%`)**.
   - **Pengaman beda lokasi:** bila kedua kegiatan menyebut lokasi spesifik yang berbeda (misal `RW 03` dengan `RW 05`), skor otomatis dibatasi maksimal **`54%`** agar tidak pernah salah dipasangkan.
   - Skor **`>= 80%`** dipasangkan otomatis; skor **`55%–79%`** ditandai **Perlu Dicek BPD**; skor **`< 55%`** tidak dipasangkan.

### 3. Lima Keputusan Perbandingan & Skor Kesesuaian Usulan Warga

| Kode Status | Label di Layar Warga | Kriteria Penentuan | Wajib Penjelasan Perangkat Desa? |
| :--- | :--- | :--- | :---: |
| `MATCHED` | **Disetujui** | Usulan masuk anggaran akhir dengan selisih biaya paling banyak `±20%`. | Tidak |
| `MODIFIED` | **Berubah Biaya** | Usulan masuk anggaran akhir, tetapi biayanya naik atau turun lebih dari `20%`. | **Wajib** |
| `DROPPED` | **Dicoret** | Usulan warga tidak ditemukan di anggaran akhir desa. | **Wajib** |
| `INJECTED` | **Kegiatan Baru** | Kegiatan pembangunan non-rutin muncul di anggaran akhir tanpa pernah diusulkan warga. | **Wajib** |
| `OUT_OF_SCOPE` | **Rutin Desa** | Belanja operasional/penghasilan tetap/kegiatan wajib desa (tidak ikut memotong skor usulan warga). | Tidak |

- **Skor Kesesuaian dengan Usulan Warga** menghitung persentase tertimbang suara pada **10 usulan teratas pilihan warga**: kegiatan **Disetujui** bernilai penuh (`1,0`), **Berubah Biaya** bernilai setengah (`0,5`), dan **Dicoret** bernilai nol (`0`).

### 4. Segel Keaslian `SHA-256` & 4 Trigger Integritas PostgreSQL
- Seluruh segel (`receipt_hash`, `v1_hash`, `v2_hash`, `audit_log.hash`, `report_hash`) dihitung dengan `SHA-256` di atas JSON kanonis terurut (`canonicalJson`).
- Empat trigger PL/pgSQL di `@sandira/db` menjaga keutuhan langsung di tingkat database:
  1. `trg_protect_budget_cycle` — Menolak kemunduran tahap musyawarah dan melarang pengubahan `v1_hash` setelah terkunci.
  2. `trg_protect_proposals_v1` — Membekukan isi usulan begitu pemilihan dibuka dan membekukan seluruh kolom setelah hasil suara dikunci.
  3. `trg_protect_qv_ballots` — Menolak penambahan, perubahan, atau penghapusan suara di luar tahap `VOTING`.
  4. `trg_protect_audit_log` — Menolak setiap perintah `UPDATE` maupun `DELETE` pada tabel riwayat perubahan (`append-only`).

---

## Perintah Kerja & Pengujian

Jalankan dari direktori utama repositori:

| Perintah | Keterangan |
| :--- | :--- |
| `pnpm dev` | Menjalankan server pengembangan Next.js di `http://localhost:3000`. |
| `pnpm build` | Membangun seluruh paket monorepo dan bundle produksi Next.js. |
| `pnpm typecheck` | Memeriksa tipe TypeScript (`tsc --noEmit`) di seluruh 5 paket workspace. |
| `pnpm lint` | Menjalankan pemeriksaan kode ESLint di seluruh paket dan aplikasi web. |
| `pnpm test` | Menjalankan rangkaian pengujian unit & integrasi Vitest (`engine`, `db`, `seed-data`). |
| `pnpm test:coverage` | Menjalankan Vitest beserta laporan cakupan kode V8 (`@sandira/engine` > 86%). |
| `pnpm db:migrate` | Menerapkan migrasi tabel Drizzle, trigger PL/pgSQL, dan kebijakan RLS ke PGlite lokal, atau ke `DATABASE_URL` yang disetel di terminal. |
| `pnpm db:seed` | Mengisi 3 contoh desa, akun pengurus demo, kartu suara, & sampel CSV/XLSX. Data yang sudah ada dilewati, tidak ditimpa. |

---

## Status Pembangunan 5 Fase

Seluruh tahapan pada [`docs/ROADMAP-FASE.md`](./docs/ROADMAP-FASE.md) telah selesai dibangun, kecuali pengujian E2E otomatis (lihat [Keterbatasan](#keterbatasan--rencana-pengembangan)):

- [x] **Fase 1** — Fondasi Monorepo, `@sandira/shared`, `@sandira/engine`, & Pengujian Unit Vitest (cakupan > 86%, benchmark 500×500 < 250 ms)
- [x] **Fase 2** — `@sandira/db` (15 Tabel Drizzle, Migrasi SQL, 4 Trigger Integritas PL/pgSQL, RLS, PGlite Fallback) & `@sandira/seed-data` (3 Contoh Desa)
- [x] **Fase 3** — Layanan Backend Transaksional, Autentikasi JWT `httpOnly` & RBAC, Simulasi 1-Klik, serta 40 Rute API (`apps/web`)
- [x] **Fase 4** — Antarmuka Beranda, Simulasi, Halaman Masuk, Ringkasan Desa, Daftar Usulan, Pembagian 100 Poin Suara, & Kunci Hasil Suara Warga
- [x] **Fase 5** — Panduan Unggah Anggaran 3 Langkah, Perbandingan Anggaran Berdampingan, Tanya Jawab & Penjelasan Resmi, Riwayat Berantai Segel, Berita Acara PDF Ber-QR, Halaman Pengurus Desa, Pengatur Ukuran Huruf Lansia & Penyederhanaan Bahasa Warga

---

## Keterbatasan & Rencana Pengembangan

Sandira dirancang untuk skala desa/kelurahan dan sengaja sederhana. Beberapa batas yang kami sadari:

- **Kerahasiaan pilihan bersifat pseudonim, bukan anonim penuh.** Server tidak pernah menyimpan NIK, Nomor KK, maupun kode kartu asli; pilihan terikat ke sidik `HMAC-SHA256` kartu. Namun pihak yang memegang **sekaligus** daftar pembagian kartu fisik, akses database, dan kunci `VOTER_TOKEN_PEPPER` secara teori dapat menghubungkan kartu dengan pilihannya. Mitigasi saat ini: kunci hanya ada di server dan kartu dibagikan acak tanpa pencatatan nama. Rencana: skema *blind signature* agar server tidak dapat menautkan surat suara ke kartu sama sekali.
- **Sesi berbasis JWT tanpa daftar pencabutan.** Keluar akun menghapus cookie, tetapi token yang tersalin tetap berlaku hingga kedaluwarsa (maks. 8 jam untuk pengurus). Rencana: tabel sesi di server untuk pencabutan seketika.
- **Kartu suara dicetak oleh Admin.** Proses distribusi kartu bergantung pada prosedur fisik di balai desa (disaksikan BPD).
- **Pengujian alur peramban (E2E) belum otomatis.** Pengujian Vitest mencakup mesin audit, trigger database, dan contoh desa, sedangkan alur layar masih diperiksa manual. Rencana: skenario Playwright dari pemilihan hingga Berita Acara terbit.
- **Impor usulan dari CSV baru tersedia lewat API.** Di layar, usulan masih ditambahkan satu per satu. Rencana: tombol impor di halaman Daftar Usulan.

---

## Dokumen Terkait

- [`AGENTS.md`](./AGENTS.md) — Panduan arsitektur, aturan pemisahan peran (RBAC), invarian trigger database, dan konvensi kode.
- [`docs/ROADMAP-FASE.md`](./docs/ROADMAP-FASE.md) — Rincian pembagian pekerjaan Fase 1 hingga Fase 5.
