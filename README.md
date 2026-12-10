# Sandira (Sanding & Suara)

Platform web audit dan akuntabilitas perencanaan anggaran desa/kelurahan berbasis **Quadratic Voting (QV)** dan **Policy Diff-Checker** (ala *Git Diff*) untuk mengawal usulan warga dari Musrenbang hingga pengesahan APBDes/APBD.

Dikembangkan untuk **Web Application Competition Techcomfest 2027** — Sub-Tema *Smart Governance & Public Service* (mendukung **SDG 16**: Perdamaian, Keadilan, dan Kelembagaan yang Tangguh).

---

## Tautan Penting

| Sumber | Tautan / Keterangan |
| :--- | :--- |
| **Aplikasi Live (Produksi)** | `https://sandira.vercel.app` *(diperbarui setelah deploy Fase 5)* |
| **Video Demo (3 Menit)** | *(tautan Google Drive akses publik — diperbarui sebelum pengumpulan)* |
| **Roadmap Pembangunan 5 Fase** | [`docs/ROADMAP-FASE.md`](./docs/ROADMAP-FASE.md) |
| **Panduan Kontributor & AI Agent** | [`AGENTS.md`](./AGENTS.md) |

---

## Mengapa Sandira?

Dalam perencanaan pembangunan desa/kelurahan, usulan prioritas warga hasil Musrenbang kerap berubah, dipangkas pagunya, atau tergantikan proyek baru saat draf akhir APBDes disahkan tanpa penjelasan terbuka yang mudah dilacak warga.

Sandira menerapkan prinsip **kontrol versi kebijakan publik** melalui empat tahap transparan:

1. **Quadratic Voting (QV) — Prioritas Berkeadilan:** Setiap Kartu Keluarga (1 KK = 1 token anonim sekali pakai, modal 100 kredit) membagi suara ke usulan prioritas dengan biaya kuadratik $\text{biaya}(v) = v^2$, mencegah dominasi kelompok mayoritas tunggal sekaligus menangkap intensitas kebutuhan warga.
2. **Commit V1 Terkunci SHA-256:** Hasil akhir pemungutan suara dibekukan secara permanen oleh Admin menjadi snapshot kanonis ber-hash SHA-256 (`v1_hash`) yang dapat diverifikasi ulang oleh publik.
3. **Hybrid Semantic Policy Diff (V1 vs V2):** Saat draf akhir APBDes/APBD (`.csv` atau `.xlsx`) diunggah sebagai **Commit V2**, mesin pencocokan 3 lapis menyandingkan usulan warga dengan nomenklatur birokrasi secara deterministik tanpa AI eksternal, lalu mengklasifikasikan tiap pos menjadi **Terealisasi (`MATCHED`)**, **Berubah Pagu (`MODIFIED`)**, **Dicoret (`DROPPED`)**, **Sisipan (`INJECTED`)**, atau **Di Luar Cakupan (`OUT_OF_SCOPE`)**.
4. **Alasan Resmi Wajib, Rantai Hash Audit & Berita Acara PDF Ber-QR:** Setiap usulan yang dicoret, berubah pagu > 20%, atau proyek sisipan wajib disertai alasan resmi (*Mandatory Commit Message*) yang dicatat ke dalam log audit berantai hash (*append-only hash chain*) dan diterbitkan sebagai Berita Acara PDF A4 ber-QR verifikasi keaslian.

---

## Arsitektur Sistem

Seluruh perhitungan suara, pencocokan teks, klasifikasi diff, skor kepatuhan, dan kriptografi berjalan deterministik di server sendiri tanpa mengirim data pemilih maupun data anggaran ke layanan AI eksternal.

```mermaid
flowchart TD
    Users["Pengguna Browser\nPublik · Warga (Token KK) · Auditor/BPD · Perangkat Desa · Admin"]
    subgraph WebApp["apps/web — Next.js App Router (Vercel)"]
        UI["Antarmuka Civic Code-Review Dashboard\nServer & Client Components · Tailwind CSS v4 · Radix Primitives · Recharts"]
        API["API Route Handlers (/api/*)\nrequireRole() · Validasi Zod · Cookie JWT httpOnly"]
        PDF["Generator Laporan & Verifikasi QR\n@react-pdf/renderer · qrcode · Ekspor CSV Aman"]
    end

    subgraph Packages["Paket Monorepo (TypeScript Strict)"]
        Shared["@sandira/shared\nKonstanta · Enum · Tipe Domain · Skema Zod"]
        Engine["@sandira/engine (Murni tanpa I/O)\nQV · Normalisasi · Hybrid Matching · Diff · Skor · SHA-256 · Parser CSV/XLSX"]
        DB["@sandira/db (Drizzle ORM)\n15 Tabel · Migrasi SQL · Trigger Integritas · RLS"]
        Seed["@sandira/seed-data\n3 Studi Kasus · Kloner Sesi Sandbox · Sampel CSV/XLSX"]
    end

    subgraph Storage["Penyimpanan Data"]
        PG["PostgreSQL 15+ (Supabase / PGlite Lokal)\nTrigger Append-Only audit_log & Immutable Commit V1"]
        Bucket["Supabase Storage Privat\nBucket imports & reports"]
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
    DB -->|postgres.js Pooler / PGlite| PG
    API --> Bucket
    PDF --> Bucket
```

### Siklus Status Anggaran (Satu Arah)

`DRAFT` → `VOTING` → `LOCKED` → `DIFFED` → `PUBLISHED`

Trigger level PostgreSQL menolak segala bentuk perubahan mundur pada status siklus, perubahan `v1_hash` setelah dikunci, penyuntingan usulan/surat suara setelah `LOCKED`, maupun pengubahan/penghapusan baris pada `audit_log`.

---

## Algoritma Inti (`@sandira/engine`)

### 1. Quadratic Voting (QV)
- Biaya memberi $v$ suara pada satu usulan: $\text{cost}(v) = v^2$, dengan biaya tambahan suara ke-$k$: $\Delta(k) = 2k - 1$ (maksimal 10 suara per usulan, total $\sum v_i^2 \le 100$ kredit).
- Peringkat usulan ditentukan dari $\sum v_i$ seluruh pemilih dengan *tie-breaker* deterministik: **total suara menurun → jumlah pemilih menurun → estimasi biaya menaik → kode usulan menaik**.

### 2. Hybrid Semantic Matching (3 Lapis)
- **Normalisasi Bahasa Indonesia:** Dekomposisi Unicode NFKD, pemisahan penanda lokasi (`RW 03`, `DUSUN II`, `SELURUH WILAYAH`), ekspansi singkatan (`jl`/`jln` → `jalan`, `pju` → `penerangan jalan umum`, `ape` → `alat permainan edukatif`), pemetaan sinonim anggaran (`saluran`/`selokan`/`got` → `drainase`, `rehab`/`renovasi`/`normalisasi` → `perbaikan`, `pavingisasi`/`konblok` → `paving`, dll.), serta pembuangan *stopword* birokratis.
- **Lapis 1 (Kode Eksplisit):** Jika baris V2 memuat `kode_usulan` yang sama dengan kode V1 (`USL-YYYY-NNN`), pasangan dikunci dengan keyakinan `1,00` (`CODE`).
- **Lapis 2 (Skor Komposit):**
  $$\text{text} = 0{,}5 \cdot \text{Dice}_{\text{token}}(A,B) + 0{,}5 \cdot \text{Dice}_{\text{bigram}}(A,B)$$
  $$\text{skor} = 0{,}60 \cdot \text{text} + 0{,}25 \cdot \text{kategori} + 0{,}15 \cdot \text{lokasi}$$
  *Aturan keras:* Jika kedua lokasi spesifik tetapi berbeda (misal `RW 03` vs `RW 05`), skor dibatasi maksimal **`0,54`** sehingga tidak pernah salah dipasangkan secara otomatis.
- **Lapis 3 (Penugasan Greedy & Confidence Badge):** Kandidat dengan skor $\ge 0{,}55$ dipasangkan satu-ke-satu secara deterministik. Skor $\ge 0{,}80$ berlabel **Cocok Otomatis**, sedangkan `0,55–0,79` berlabel **Perlu Konfirmasi Auditor**.

### 3. Klasifikasi Policy Diff & Skor Kepatuhan Aspirasi
- Selisih pagu $\Delta\% = \frac{\text{pagu}_{V2} - \text{pagu}_{V1}}{\text{pagu}_{V1}} \times 100$ (dibulatkan 2 desimal):
  - $|\Delta\%| \le 20{,}00\% \rightarrow$ `MATCHED` (*Terealisasi*)
  - $|\Delta\%| > 20{,}00\% \rightarrow$ `MODIFIED` (*Berubah Pagu*)
  - V1 tanpa pasangan $\rightarrow$ `DROPPED` (*Dicoret*)
  - V2 berjenis `USULAN` tanpa pasangan $\rightarrow$ `INJECTED` (*Sisipan*)
  - V2 berjenis `RUTIN`/`WAJIB` tanpa pasangan $\rightarrow$ `OUT_OF_SCOPE` (*Di Luar Cakupan*)
- **Skor Kepatuhan Aspirasi (10 Usulan Teratas Berbobot Suara):**
  $$S = \frac{\sum_{i \in \text{Top10}} w_i \cdot \text{suara}_i}{\sum_{i \in \text{Top10}} \text{suara}_i} \times 100, \quad w_i \in \{1\text{ (MATCHED)},\; 0{,}5\text{ (MODIFIED)},\; 0\text{ (DROPPED)}\}$$

### 4. JSON Kanonis & Rantai Hash SHA-256
- Seluruh hash (`receipt_hash`, `v1_hash`, `v2_hash`, `audit_log.hash`, `report_hash`) dihitung menggunakan `SHA-256` atas `canonicalJson()` (kunci terurut rekursif, tanpa spasi, normalisasi Unicode NFC).
- Setiap entri `audit_log` mengikat `prev_hash` entri sebelumnya mulai dari `GENESIS_HASH` (`0` × 64), sehingga perubahan satu rupiah atau penghapusan satu baris histori langsung terdeteksi oleh verifikator publik.

---

## Studi Kasus Sandbox & Akun Demo

Juri dan pengunjung dapat langsung mencoba seluruh fitur dalam 1 klik melalui **Mode Sandbox** tanpa login, atau masuk menggunakan akun demo berikut:

### Tiga Studi Kasus Bawaan (`@sandira/seed-data`)

| Slug | Studi Kasus | Fokus Pengujian Mesin | Hasil Terukur |
| :--- | :--- | :--- | :--- |
| `sukamaju-2026` | **APBDes Desa Sukamaju 2026** | Usulan dicoret (#2 Posyandu, #4 Talud), pagu jalan tani dipangkas 50%, 2 proyek sisipan, 1 pasangan konfirmasi 72% | Skor **62,31%**, Sisipan **Rp380.000.000** |
| `tembalang-2026` | **APBD Kelurahan Tembalang 2026** | Pencocokan Lapis 1 via `kode_usulan`, tata kelola anggaran patuh | Skor **96,32%** (≥ 85%), Tanpa Sisipan |
| `wanasari-2026` | **APBDes Desa Wanasari 2026** | Nomenklatur sangat berbeda, jebakan lokasi `RW 02` vs `RW 06`, ≥ 3 pasangan *Perlu Konfirmasi*, kandidat pasangan manual | Skor **74,54%**, ≥ 3 *Pending Review* |

### Kredensial Staf Demo

| Peran | Email | Kata Sandi | Hak Akses Utama |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@sandira.id` | `Sandira2026!` | Kelola wilayah, siklus, buka/kunci voting V1, token pemilih, terbitkan laporan |
| `PERANGKAT` | `perangkat@sandira.id` | `Sandira2026!` | Kelola usulan DRAFT, unggah Commit V2, isi alasan resmi & balas klarifikasi |
| `AUDITOR` | `auditor@sandira.id` | `Sandira2026!` | Konfirmasi/tolak pasangan *Perlu Konfirmasi*, pasangkan manual baris diff |

### Token Pemilih Warga Demo

- Siklus **Sukamaju 2026**: `SKMJ-2026-WRG2`, `SKMJ-2026-WRG3`, `SKMJ-2026-WRG4`
- Siklus **Tembalang 2026**: `TMBL-2026-WRG2`, `TMBL-2026-WRG3`
- Siklus **Wanasari 2026**: `WNSR-2026-WRG2`, `WNSR-2026-WRG3`

*(Catatan: Seluruh wilayah, nama, dan nominal pada studi kasus adalah data fiktif untuk demonstrasi.)*

---

## Struktur Monorepo

```text
sandira/
├── apps/
│   └── web/                  # Next.js App Router (UI + API Route Handlers + PDF QR) [Fase 3-5]
├── packages/
│   ├── shared/               # Konstanta domain, enum, kode galat, tipe TS, skema Zod
│   ├── engine/               # Mesin murni QV, normalisasi, matching, diff, skor, hash, parser V2
│   ├── db/                   # Skema Drizzle ORM (15 tabel), migrasi SQL, trigger PL/pgSQL & RLS
│   └── seed-data/            # 3 studi kasus, kloner sandbox 1-klik, generator sampel CSV/XLSX
├── docs/
│   └── ROADMAP-FASE.md       # Rincian pembagian dan progres 5 fase pembangunan
├── .github/workflows/ci.yml  # Pipeline CI (lint, typecheck, test + coverage >= 80%, build)
├── AGENTS.md                 # Panduan arsitektur, invarian, dan standar kode untuk AI agent & tim
├── .env.example              # Daftar variabel lingkungan tanpa nilai rahasia
├── pnpm-workspace.yaml
└── turbo.json
```

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Node.js** versi LTS `>= 22.0.0`
- **pnpm** (`npm install -g pnpm`)
- **PostgreSQL 15+ / Supabase** *(opsional untuk pengembangan lokal — apabila `DATABASE_URL` belum diisi, `@sandira/db` otomatis menjalankan PostgreSQL lokal berbasis PGlite di folder `.data/pglite`)*

### Langkah Instalasi & Verifikasi

```bash
# 1. Pasang seluruh dependensi workspace
pnpm install

# 2. Salin konfigurasi environment (opsional untuk lokal karena ada fallback PGlite)
cp .env.example .env

# 3. Jalankan migrasi skema Drizzle + trigger integritas PostgreSQL
pnpm db:migrate

# 4. Isi 3 studi kasus, akun staf demo, token warga, serta file sampel CSV/XLSX
pnpm db:seed

# 5. Jalankan pemeriksaan kualitas & seluruh pengujian otomatis
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage

# 6. Jalankan server pengembangan (setelah apps/web aktif di Fase 3-5)
pnpm dev
```

---

## Status Pembangunan Bertahap

- [x] **Fase 1** — Fondasi Monorepo, `@sandira/shared`, `@sandira/engine`, & Vitest Coverage (> 86%)
- [x] **Fase 2** — `@sandira/db` (15 Tabel Drizzle, Migrasi, Trigger Integritas, RLS) & `@sandira/seed-data` (3 Studi Kasus)
- [ ] **Fase 3** — Layanan Backend, Autentikasi JWT RBAC, Sandbox 1-Klik, & Route Handlers API (`apps/web`)
- [ ] **Fase 4** — UI *Civic Code-Review Dashboard* Bagian 1 (Beranda, Role Switcher, Siklus, Usulan, Ruang QV, Commit V1)
- [ ] **Fase 5** — UI Bagian 2 (Wizard Unggah V2, Split-Screen Diff Viewer, Commit Drawer, Jejak Audit, Berita Acara PDF Ber-QR, Panel Admin & Playwright E2E)
