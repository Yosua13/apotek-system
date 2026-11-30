# Arsitektur Sistem Digitalisasi Apotek

Dokumen ini merangkum hasil audit repositori frontend saat ini, target arsitektur monorepo + backend Go, desain basis data (ERD), kontrak REST API & WebSocket, keputusan arsitektur (ADR), serta daftar asumsi dan pertanyaan terbuka sebelum implementasi dimulai.

---

## 1. Kondisi Saat Ini (Hasil Audit Repositori)

Audit dilakukan pada commit `8f67b2c` (`main`) terhadap seluruh berkas konfigurasi dan kode sumber frontend.

### 1.1 Struktur Repositori Saat Ini
Saat ini repositori **belum berbentuk monorepo** (`/frontend` dan `/backend` belum dipisahkan); aplikasi React + TypeScript + Vite berada langsung di direktori root:

```text
.
├── index.html
├── package.json            # nama masih "react-example", script dev memakai --host=0.0.0.0
├── bun.lock                # lockfileVersion: 2 (tidak ada package-lock.json)
├── vite.config.ts          # sisa template AI Studio (DISABLE_HMR, copy-unbundled-src-assets)
├── tsconfig.json
├── tailwind.config.ts
├── metadata.json
├── .env                    # ada di lokal (tidak di-track git), berisi GEMINI_API_KEY tak terpakai
├── .env.example            # masih template GEMINI_API_KEY & APP_URL
├── .gitignore              # mengabaikan .env* kecuali .env.example
├── public/assets/          # kosong
└── src/
    ├── main.tsx, App.tsx, index.css
    ├── types/pharmacy.ts
    ├── data/mock.ts        # 40 SKU obat, 3 supplier, 3 kurir, data transaksi contoh
    ├── store/usePharmacyStore.ts
    ├── utils/{cn.ts, format.ts, pharmacyLogic.ts, pharmacyLogic.test.ts}
    ├── components/         # BigButton, BigCheckbox, DialogModal, MedicineCard, MedicineVisual,
    │                       # PageShell, StatusBadge, Stepper, ThermalReceipt, WarningPanel
    └── pages/              # 11 halaman (Home + 9 peran + Display TV)
```

Belum terdapat direktori `/backend`, `/docs`, `/scripts`, `.github/`, `docker-compose.yml`, maupun `SECURITY.md`.

### 1.2 Daftar Halaman per Peran
Rute didefinisikan di `src/App.tsx` tanpa guard autentikasi maupun otorisasi:

| Rute | File Halaman | Peran / Perangkat | Fungsi Utama Saat Ini |
| :--- | :--- | :--- | :--- |
| `/` | `src/pages/HomePage.tsx` | Publik (Pemilih Peran) | Memilih bebas 9 peran tanpa login (`setActiveRole`), shortcut `/display`, tombol `ULANG DATA` (`resetDemoData`) |
| `/pencatatan` | `src/pages/PencatatanPage.tsx` | Pencatatan | Pencarian fuzzy lokal (`Fuse.js`), keranjang obat, buat order Onsite (`A-XXX`) + soft-lock stok, preview struk antrean |
| `/gudang` | `src/pages/GudangPage.tsx` | Gudang | (1) Picking pesanan `menunggu_gudang` urut kode rak, koreksi jumlah kurang (`VoidLog`), tandai `SIAP BAYAR` / `SIAP ANTAR`; (2) Terima barang PO (`receivePOGoods`), edit konversi box + opsi simpan standar baru, terbit GRN + auto Draft PO2 + auto Draft Hutang |
| `/kasir-onsite` | `src/pages/KasirOnsitePage.tsx` | Kasir Onsite | (1) Pilih antrean `siap_bayar`, lihat catatan koreksi gudang, bayar 2 klik (`Cash`/`QRIS`/`Transfer`/`Kredit`) + hard deduct, atau batal pesanan; (2) Form Blind Closing |
| `/kasir-delivery` | `src/pages/KasirDeliveryPage.tsx` | Kasir Delivery | (1) Buat order telepon delivery (`D-XXX`, alamat/HP, `COD`/`Transfer`); (2) Terima setoran COD per kurir; (3) Form Blind Closing dengan peringatan COD menggantung |
| `/kurir` | `src/pages/KurirPage.tsx` | Kurir | Dropdown pilih nama kurir bebas (tanpa identitas login), lihat Saldo Menggantung COD, klaim paket `siap_antar`, unggah foto bukti & tandai `TERKIRIM` (hard deduct stok) |
| `/apoteker` | `src/pages/ApotekerPage.tsx` | Apoteker / Admin Master | (1) Kelola daftar master obat, tambah SKU baru dengan deteksi kemiripan `Fuse.js` + gabung alias (`mergeMedicineAlias`), ubah data obat & unggah foto kemasan; (2) Review & setujui/revisi batch Auto-Defekta |
| `/pembelian` | `src/pages/PembelianPage.tsx` | Pembelian | Review Draft PO2 otomatis + pilih supplier alternatif, terbitkan PO1 dari Defekta disetujui (dikelompokkan per supplier), salin teks WhatsApp & unduh dokumen PO (saat ini masih `.txt`, bukan PDF) |
| `/hutang` | `src/pages/HutangPage.tsx` | Hutang | (1) 3-Way Matching (`PO1` vs `GRN` vs `Faktur Fisik`), blokir cetak TTF jika tagihan > diterima, cetak TTF; (2) Kalender jatuh tempo (`hari_h` merah, `h_minus_7` kuning, `aman` hijau) & tandai lunas |
| `/admin-uang` | `src/pages/AdminUangPage.tsx` | Admin Uang | Rekonsiliasi Blind Closing fisik vs sistem per metode bayar, lihat Log Void/Koreksi, sahkan laporan harian (`approveDailyReport`) |
| `/display` | `src/pages/DisplayPage.tsx` | TV / Speaker | Layar antrean 2 kolom (`SEDANG DISIAPKAN` vs `SIAP BAYAR`), animasi flash 2x, tombol aktifkan suara & pengumuman TTS Bahasa Indonesia |

### 1.3 Bentuk Store (Zustand) & Data Mock
- **Store monolitik** di `src/store/usePharmacyStore.ts` menyimpan 14 slice state (`medicines`, `suppliers`, `couriers`, `orders`, `nextOnsiteNum`, `nextDeliveryNum`, `defektaBatches`, `purchaseOrders`, `grns`, `debts`, `blindClosings`, `voidLogs`, `auditLogs`, `lastTvAnnouncement`) dan menyerialisasi seluruhnya ke `localStorage` dengan kunci `apotek_digital_state_v1`.
- **Tipe data** di `src/types/pharmacy.ts` memodelkan entitas secara terdenormalisasi/nested (mis. `OrderItem` di dalam `Order`, `GRNItem` di dalam `GRNRecord`, `Medicine` menyimpan `stock` dan `reservedStock` secara mutable tanpa Stock Ledger).
- **Data mock** di `src/data/mock.ts` menyediakan 40 obat (`INITIAL_MEDICINES`), 3 supplier (`termDays: 30 | 45`), 3 kurir, 7 pesanan awal berbagai status, 1 batch defekta, 2 PO, 1 GRN, 3 hutang (termasuk skenario overbilling untuk uji blokir TTF), 2 void log, 1 blind closing, dan 1 audit log.
- **Celah keamanan & logika pada store saat ini**:
  1. `BlindClosingEntry.systemAmounts` dihitung di browser kasir dan disimpan di `localStorage` — kasir dapat membuka DevTools untuk melihat total sistem sebelum tutup kasir.
  2. `issueTTF()` di store tidak memvalidasi ulang `evaluateThreeWayMatch()`; blokir hanya ada di tombol UI `HutangPage.tsx`.
  3. `payOnsiteOrder()`, `claimDeliveryOrder()`, `completeDeliveryOrder()`, dan `receivePOGoods()` tidak memeriksa transisi status atau kepemilikan, sehingga rawan double-payment, double-deduct stok, atau perebutan pesanan antar kurir.
  4. `mergeMedicineAlias()` baru menambah string alias pada satu obat, belum mendukung penggabungan dua SKU eksisting beserta riwayat stok/transaksinya.
  5. Pencarian fuzzy menggunakan `new Fuse(medicines, ...)` di klien pada setiap perubahan input; untuk 6.000 SKU, pendekatan ini tidak skalabel dan harus diganti pencarian server dengan PostgreSQL `pg_trgm`.
  6. `HutangPage.tsx` belum memiliki kolom edit harga faktur (`invoicePricePerBox`), padahal `evaluateThreeWayMatch()` sudah memeriksa `priceExceedsPo`.

### 1.4 Penggunaan `BroadcastChannel` (Pengganti WebSocket)
- Lokasi: `src/store/usePharmacyStore.ts` (baris 38, 219–237, 1065–1089).
- Kanal `apotek_digital_sync_v1` dan fallback event `window.addEventListener('storage')` menyiarkan **seluruh objek `PersistedData`** pada setiap perubahan state.
- **Kelemahan**: hanya sinkron antar-tab dalam satu browser/perangkat (tidak lintas perangkat di LAN apotek), serta membocorkan seluruh data operasional (PII pelanggan, data kasir, total sistem Blind Closing, audit log) ke tab `/display`.

### 1.5 Lokasi Upload Foto
1. **Bukti pengantaran kurir**: `src/pages/KurirPage.tsx` (baris 73–83, 338–346) — `<input type="file" accept="image/*" capture="environment" />` dibaca via `FileReader.readAsDataURL` dan disimpan langsung ke `order.proofPhotoUrl` lalu masuk `localStorage`.
2. **Foto kemasan obat**: `src/pages/ApotekerPage.tsx` (baris 163–174, 700–707, 821–828) — `<input type="file" accept="image/*" />` via `FileReader.readAsDataURL`, dirender di `src/components/MedicineVisual.tsx` (baris 39–44).
- **Risiko**: tidak ada batas ukuran file, `accept="image/*"` menerima `image/svg+xml` (risiko XSS jika disajikan langsung), tidak ada pengecekan magic bytes, tidak ada pembersihan metadata EXIF (koordinat GPS rumah pelanggan pada foto kurir), dan data URL membebani memori/state.

### 1.6 Lokasi TTS / Web Speech API
- Lokasi: `src/pages/DisplayPage.tsx` (baris 25–38, 41–55, 57–72) menggunakan `window.speechSynthesis` dan `SpeechSynthesisUtterance` (`lang = 'id-ID'`, `rate = 0.92`).
- Pembentukan teks ucapan: `formatQueueSpeechText()` dan `numberToIndonesianWords()` di `src/utils/pharmacyLogic.ts` (baris 211–259).
- **Risiko**: jika `queueNumber` tidak sesuai pola `^([A-Za-z]+)-?(\d+)$`, fungsi fallback langsung menyisipkan string mentah ke kalimat TTS. Backend wajib memastikan `queueNumber` selalu digenerasi server dengan format ketat (`A-001`, dst.).

### 1.7 Audit Dependensi npm & Kebersihan Repositori
- `npm audit` langsung di root gagal (`ENOLOCK`) karena repositori tidak memiliki `package-lock.json` melainkan `bun.lock` (`lockfileVersion: 2`, tidak terbaca oleh `bun` v1.3.14 lokal dengan error `UnknownLockfileVersion`).
- Uji resolusi di direktori terisolasi mengungkap konflik peer dependency: `vite@^8.3.0` (`8.4.0`) mengharapkan `peerOptional esbuild@"^0.27.0 || ^0.28.0"`, sedangkan `devDependencies` mematok `esbuild@^0.25.0` (`0.25.12`), sehingga `npm install` standar gagal dengan `ERESOLVE`.
- Hasil `npm audit` (via lockfile sementara dengan `--package-lock-only --legacy-peer-deps` terhadap 342 paket: 196 prod, 100 dev, 119 optional): **0 vulnerabilities** (`critical: 0`, `high: 0`, `moderate: 0`, `low: 0`).
- **Temuan kebersihan dependensi & rahasia**:
  - Paket tidak terpakai di `src/` yang memperluas attack surface (sisa template AI Studio): `express` (`^4.21.2`), `@google/genai` (`^2.4.0`, memiliki `hasInstallScript: true`), `dotenv` (`^17.2.3`), `lucide-react` (`^0.546.0`), `motion` (`^12.23.24`, duplikat `framer-motion`), `@types/express`, `tsx`, serta `@types/canvas-confetti` yang salah tempat di `dependencies`.
  - File `.env` lokal (tidak ter-track git dan tidak ada di riwayat commit) berisi variabel `GEMINI_API_KEY` (nilai tidak disalin) padahal aplikasi tidak memakai Gemini API. Direkomendasikan dihapus dari lingkungan lokal dan dirotasi jika masih aktif, serta mengganti `.env.example` dengan variabel sistem apotek.
  - Tidak ada kebijakan `Content-Security-Policy` (CSP) di `index.html`.

### 1.8 Pemetaan Layar / Aksi Frontend -> Endpoint API

| Layar | Aksi Frontend Saat Ini | Endpoint API Target | Peran Diizinkan |
| :--- | :--- | :--- | :--- |
| Login / Ganti Peran (`/` -> `/login`) | `setActiveRole(role)` | `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | Semua peran terautentikasi |
| Pencatatan | Cari obat (`searchMedicines`) | `GET /api/v1/skus?q=...&limit=20` | `pencatatan`, `kasir-delivery`, `apoteker`, `gudang`, `pembelian` |
| Pencatatan | `createOnsiteOrder(cart)` | `POST /api/v1/sales/onsite` (+ `Idempotency-Key`) | `pencatatan` |
| Gudang (Pesanan) | Daftar pesanan `menunggu_gudang` | `GET /api/v1/warehouse/orders?status=menunggu_gudang` | `gudang` |
| Gudang (Pesanan) | `togglePickItem(orderId, medId)` | `PATCH /api/v1/warehouse/orders/{orderId}/items/{itemId}/pick` | `gudang` |
| Gudang (Pesanan) | `adjustOrderItemShortage(...)` | `POST /api/v1/warehouse/orders/{orderId}/items/{itemId}/shortage` | `gudang` |
| Gudang (Pesanan) | `markOrderReady(orderId)` | `POST /api/v1/warehouse/orders/{orderId}/ready` | `gudang` |
| Gudang (Terima PO) | Daftar PO terbuka | `GET /api/v1/purchasing/orders?status=diterbitkan` | `gudang`, `pembelian`, `apoteker` |
| Gudang (Terima PO) | `receivePOGoods(payload)` | `POST /api/v1/purchasing/orders/{poId}/receive` (+ `Idempotency-Key`) | `gudang` |
| Kasir Onsite | Daftar antrean `siap_bayar` | `GET /api/v1/sales/onsite?status=siap_bayar` | `kasir-onsite` |
| Kasir Onsite | `payOnsiteOrder(id, method)` | `POST /api/v1/sales/onsite/{orderId}/pay` (+ `Idempotency-Key`) | `kasir-onsite` |
| Kasir Onsite | `cancelOrderAtCashier(id, reason)` | `POST /api/v1/sales/onsite/{orderId}/cancel` | `kasir-onsite` |
| Kasir Onsite | `submitBlindClosing('kasir-onsite', ...)` | `POST /api/v1/cash-closings` (+ `Idempotency-Key`) | `kasir-onsite`, `kasir-delivery` |
| Kasir Delivery | `createDeliveryOrder(payload)` | `POST /api/v1/delivery/orders` (+ `Idempotency-Key`) | `kasir-delivery` |
| Kasir Delivery | Lihat saldo COD kurir | `GET /api/v1/delivery/cod-balances` | `kasir-delivery`, `admin-uang` |
| Kasir Delivery | `settleCourierCodOrders(courierId, ids)` | `POST /api/v1/delivery/cod-settlements` (+ `Idempotency-Key`) | `kasir-delivery` |
| Kasir Delivery | `submitBlindClosing('kasir-delivery', ...)` | `POST /api/v1/cash-closings` (+ `Idempotency-Key`) | `kasir-delivery` |
| Kurir | Lihat paket siap antar & aktif milik sendiri | `GET /api/v1/courier/orders` | `kurir` (dibatasi `user_id` sendiri) |
| Kurir | Lihat saldo COD sendiri | `GET /api/v1/courier/cod-balance` | `kurir` (hanya milik sendiri) |
| Kurir | `claimDeliveryOrder(orderId)` | `POST /api/v1/courier/orders/{orderId}/claim` (+ `Idempotency-Key`) | `kurir` |
| Kurir | Upload foto bukti | `POST /api/v1/uploads` (`multipart/form-data`, `purpose=delivery_proof`) | `kurir` |
| Kurir | `completeDeliveryOrder(orderId, uploadId)` | `POST /api/v1/courier/orders/{orderId}/deliver` (+ `Idempotency-Key`) | `kurir` (pemilik pesanan) |
| Apoteker | Deteksi kemiripan nama SKU | `GET /api/v1/skus/similar?name=...` | `apoteker` |
| Apoteker | Upload foto kemasan obat | `POST /api/v1/uploads` (`multipart/form-data`, `purpose=sku_photo`) | `apoteker` |
| Apoteker | `addMedicine(med)` | `POST /api/v1/skus` | `apoteker` |
| Apoteker | `updateMedicine(id, patch)` | `PATCH /api/v1/skus/{skuId}` | `apoteker` |
| Apoteker | `mergeMedicineAlias` / Merge 2 SKU | `POST /api/v1/skus/{targetId}/merge` | `apoteker` |
| Apoteker | Daftar & refresh Auto-Defekta | `GET /api/v1/purchasing/defekta`, `POST /api/v1/purchasing/defekta/refresh` | `apoteker` |
| Apoteker | `approveDefektaBatch` / `reviseDefektaBatch` | `POST /api/v1/purchasing/defekta/{id}/approve`, `.../revise` | `apoteker` |
| Pembelian | Lihat Defekta disetujui & PO | `GET /api/v1/purchasing/defekta?status=disetujui`, `GET /api/v1/purchasing/orders` | `pembelian` |
| Pembelian | `issuePOFromApprovedDefekta` | `POST /api/v1/purchasing/orders/from-defekta` (+ `Idempotency-Key`) | `pembelian` |
| Pembelian | `issueDraftPO2` | `POST /api/v1/purchasing/orders/{poId}/issue-po2` | `pembelian` |
| Pembelian | Ekspor teks WA & unduh PDF PO | `GET /api/v1/purchasing/orders/{poId}/export?format=whatsapp\|pdf` | `pembelian`, `apoteker` |
| Hutang | Daftar Draft Hutang & Kalender | `GET /api/v1/payables?status=...` | `hutang`, `admin-uang` |
| Hutang | Simpan angka faktur & cek 3-Way Match | `PUT /api/v1/payables/{id}/invoice-match` | `hutang` |
| Hutang | `issueTTF(debtId, invoiceNo)` | `POST /api/v1/payables/{id}/ttf` (+ `Idempotency-Key`) | `hutang` |
| Hutang | `markDebtPaid(debtId)` | `POST /api/v1/payables/{id}/pay` (+ `Idempotency-Key`) | `hutang`, `admin-uang` |
| Admin Uang | Daftar Blind Closing & Rekonsiliasi | `GET /api/v1/cash-reconciliations?date=YYYY-MM-DD` | `admin-uang`, `apoteker` |
| Admin Uang | Daftar Log Void & Audit | `GET /api/v1/audit/void-logs`, `GET /api/v1/audit/logs` | `admin-uang`, `apoteker` |
| Admin Uang | `approveDailyReport(ids)` | `POST /api/v1/cash-reconciliations/{closingId}/approve` | `admin-uang` |
| Display TV | Snapshot antrean awal & stream real-time | `GET /api/v1/display/queue`, `WSS /api/v1/ws/display` | Perangkat TV (`display_device` token read-only) |
| Semua Peran | Sinkronisasi real-time antar stasiun | `WSS /api/v1/ws` | Peran terautentikasi (event terfilter peran) |

> **Catatan**: Tombol `ULANG DATA` (`resetDemoData`) di `HomePage.tsx` **harus dihapus** pada mode produksi (hanya boleh eksis sebagai skrip seeding khusus lingkungan dev/staging).

---

## 2. Target Arsitektur Monorepo & Backend Go

### 2.1 Struktur Monorepo

```text
Sistem-Digitalisasi-Apotek/
├── frontend/                   # Aplikasi React + TypeScript + Vite (dipindah dari root)
├── backend/                    # Service Go 1.25.4 (modular monolith, clean/hexagonal ringan)
├── docs/                       # ARCHITECTURE.md, BACKLOG.md, security/THREAT_MODEL.md, runbooks/
├── scripts/                    # Skrip utilitas (backup, restore, import SKU, dev setup, create-issues)
├── .github/                    # Workflows CI/CD, ISSUE_TEMPLATE, dependabot.yml
├── docker-compose.yml          # PostgreSQL 18.4, backend, reverse proxy (Caddy/Nginx TLS LAN)
├── Makefile                    # Target terstandar: dev, test, lint, sec, migrate, sqlc
├── .env.example                # Template konfigurasi non-rahasia
└── SECURITY.md                 # Kebijakan pelaporan kerentanan
```

### 2.2 Struktur Folder `/backend` (Clean / Hexagonal Ringan)

Pendekatan **Modular Monolith** dipilih karena server berjalan on-premise di Mini PC tunggal (latensi rendah, operasional sederhana, transaksi ACID lintas modul dalam 1 DB PostgreSQL tanpa kompleksitas distributed transaction):

```text
backend/
├── cmd/
│   ├── api/main.go             # Entrypoint HTTP + WebSocket server + graceful shutdown
│   ├── migrator/main.go        # Runner migrasi DB (memakai role apotek_migrator)
│   ├── seed/main.go            # Seed role, user admin awal, dan data uji (hanya dev)
│   └── import-sku/main.go      # CLI impor & normalisasi 6.000 SKU awal (idempoten)
├── db/
│   ├── migrations/             # File migrasi SQL berurutan (goose)
│   ├── queries/                # Query SQL terparameterisasi untuk sqlc per domain
│   └── sqlc.yaml
├── internal/
│   ├── platform/               # Infrastrukur bersama (DB pool pgx, RLS tx helper, config, slog,
│   │                           # HTTP middleware: security headers, CORS, CSRF, rate limit,
│   │                           # idempotency, validator, safe error response, storage/upload, PDF)
│   ├── auth/                   # Login, argon2id, sesi server-side, RBAC policy, device token /display
│   ├── catalog/                # Master SKU, pg_trgm search, alias, deteksi duplikat, merge SKU, konversi satuan
│   ├── stock/                  # Stock Ledger append-only, soft-lock reservation + TTL sweeper, hard deduct
│   ├── sales/                  # Alur A: Pencatatan Onsite, Gudang picking/shortage, Kasir bayar/batal, queue ticket
│   ├── delivery/               # Alur B: Order telepon, kurir claim/deliver, bukti foto, Saldo Menggantung COD & setoran
│   ├── purchasing/             # Alur C: Auto-Defekta, approval Apoteker, PO1, penerimaan parsial, GRN, auto Draft PO2
│   ├── payable/                # Alur D: Draft Hutang, 3-Way Matching, blokir & cetak TTF, kalender jatuh tempo, pelunasan
│   ├── cashclose/              # Alur E: Blind Closing (isolasi total sistem), rekonsiliasi Admin Uang, pengesahan immutable
│   ├── realtime/               # WebSocket Hub (coder/websocket), room per peran, channel /display minimal, heartbeat
│   └── audit/                  # Audit log append-only + hash chain SHA-256 + Void log + verifikator integritas
├── go.mod
├── go.sum
└── Dockerfile                  # Multi-stage distroless/alpine non-root
```

Setiap domain di `internal/<domain>/` menggunakan pola tipis: `handler.go` (HTTP/DTO/validasi) -> `service.go` (aturan bisnis + transaksi + audit + publish event) -> `repository.go` (adapter ke kode `sqlc` + RLS context).

### 2.3 Pemilihan Teknologi & Pertimbangan Alternatif

| Komponen | Pilihan | Alternatif & Alasan Pemilihan |
| :--- | :--- | :--- |
| Bahasa & Runtime | **Go 1.25.4** | Binary tunggal, penggunaan RAM rendah untuk Mini PC on-premise, concurrency native untuk WebSocket. |
| HTTP Router | **`go-chi/chi/v5`** | Ringan, idiomatik `net/http`, composable middleware per route group (penting untuk RBAC deny-by-default). |
| Driver & Query DB | **`jackc/pgx/v5` + `sqlc`** | `pgx/v5` mendukung prepared statements, `CopyFrom` (impor 6.000 SKU cepat), transaksi & `SET LOCAL` untuk RLS; `sqlc` menghasilkan kode Go type-safe dan query 100% terparameterisasi (anti-SQLi). |
| Migrasi Skema | **`pressly/goose`** (diusulkan vs `golang-migrate`) | **Alasan**: `goose` mendukung migrasi SQL murni sekaligus migrasi Go (berguna untuk backfill hash-chain/migrasi data kompleks) dan dapat di-embed ke binary `cmd/migrator` dengan kontrol ketat terhadap role `apotek_migrator`. Jika tim lebih familier, `golang-migrate` tetap kompatibel penuh dengan berkas SQL standar. |
| Validasi Input | **`go-playground/validator/v10`** | Validasi deklaratif struct DTO + custom validator (kode rak, format telepon, batas rupiah/qty). |
| Logging | **`log/slog` (JSON)** | Standar library Go, terstruktur, mendukung custom redaction handler agar password/cookie/PII tidak bocor ke log. |
| WebSocket | **`coder/websocket`** (diusulkan vs `gorilla/websocket`) | **Alasan**: API `context.Context`-first (selaras dengan graceful shutdown & timeout), dukungan concurrent write yang lebih aman, proteksi ukuran pesan bawaan (`SetReadLimit`), dan perawatan aktif; `gorilla/websocket` kini lebih minim pembaruan fitur modern. |
| Password Hashing | **`golang.org/x/crypto/argon2` (Argon2id)** | Standar OWASP ASVS; parameter terkalibrasi untuk CPU Mini PC (mis. `m=64 MiB, t=3, p=2`, target ~150–300 ms). |
| Database | **PostgreSQL 18.4 + `pg_trgm`** | ACID kuat, `bigint` untuk rupiah (0 error floating point), indeks GIN `pg_trgm` mencari 6.000 SKU + alias dalam <10 ms, dukungan RLS & role privilege granular. |
| Reverse Proxy LAN | **Caddy** (atau Nginx + mkcert/Internal CA) | Menyediakan TLS 1.3 lokal (`https://apotek.local`) dengan konfigurasi sederhana dan header keamanan terpusat. |

### 2.4 Strategi Pemisahan Role Database & Row-Level Security (RLS)
- **`apotek_migrator`**: pemilik skema/tabel, hanya dipakai oleh `cmd/migrator` saat deployment (kredensial tidak ada di runtime API).
- **`apotek_app`**: hak minimal DML (`SELECT`, `INSERT`, `UPDATE`) hanya pada tabel operasional; **TANPA** `DDL`, **TANPA** `TRUNCATE`, **TANPA** `DELETE`/`UPDATE` pada `stock_ledger` dan `audit_logs` (append-only ditegakkan oleh GRANT PostgreSQL + trigger proteksi).
- **`apotek_backup`**: hanya `SELECT` (read-only) untuk `pg_dump` terenkripsi.
- **PostgreSQL RLS** diaktifkan sebagai *defense-in-depth* (lapis kedua setelah otorisasi Go) pada tabel sensitif (`delivery_orders`, `cod_balances`, `cash_closings`, `audit_logs`, `sale_orders`): setiap transaksi HTTP menetapkan `SET LOCAL app.user_id`, `SET LOCAL app.role`, dan `SET LOCAL app.courier_id` sehingga misalnya role `kurir` secara fisik di level DB tidak bisa membaca pesanan milik kurir lain, dan role `kasir-onsite`/`kasir-delivery` tidak bisa `SELECT` kolom/tabel `cash_reconciliations` atau angka sistem closing.

---

## 3. Diagram ERD (PostgreSQL 18.4)

> Konvensi tipe data: seluruh ID memakai `uuid` (`uuidv7` / `gen_random_uuid()`), seluruh nilai uang memakai `bigint` dalam satuan Rupiah bulat (`CHECK >= 0`), seluruh waktu memakai `timestamptz` (UTC di DB, ditampilkan WIB di klien).

```mermaid
erDiagram
    roles ||--o{ users : "assigned_to"
    users ||--o{ sessions : "has"
    users ||--o| couriers : "linked_profile"

    suppliers ||--o{ skus : "default_supplier"
    skus ||--o{ sku_aliases : "searchable_by"
    skus ||--o{ sku_unit_conversions : "has_conversions"
    skus ||--o| skus : "merged_into"
    uploads ||--o{ skus : "photo_ref"

    skus ||--o{ stock_ledger : "tracks_balance"
    skus ||--o{ stock_reservations : "soft_locks"

    users ||--o{ sale_orders : "created_by"
    sale_orders ||--|{ sale_items : "contains"
    skus ||--o{ sale_items : "ordered_sku"
    sale_orders ||--o| queue_tickets : "issues_ticket"
    sale_orders ||--o{ stock_reservations : "holds"
    sale_orders ||--o| delivery_orders : "fulfilled_via"

    couriers ||--o{ delivery_orders : "assigned_to"
    uploads ||--o{ delivery_orders : "proof_photo"
    couriers ||--o{ cod_balances : "owes"
    delivery_orders ||--o{ cod_balances : "generates_entry"

    users ||--o{ defekta_batches : "reviewed_by"
    defekta_batches ||--|{ defekta_items : "lists"
    skus ||--o{ defekta_items : "low_stock_sku"
    suppliers ||--o{ purchase_orders : "ordered_from"
    purchase_orders ||--o| purchase_orders : "parent_po1"
    purchase_orders ||--|{ purchase_order_items : "contains"
    skus ||--o{ purchase_order_items : "sku"

    purchase_orders ||--o{ goods_receipts : "received_by"
    goods_receipts ||--|{ goods_receipt_items : "records"
    skus ||--o{ goods_receipt_items : "sku"

    goods_receipts ||--|| payables : "creates_draft"
    suppliers ||--o{ payables : "owed_to"
    payables ||--o{ invoice_matches : "verified_by"
    payables ||--o| ttfs : "issues"

    users ||--o{ cash_closings : "submitted_by"
    cash_closings ||--o| cash_reconciliations : "reconciled_by"
    users ||--o{ cash_reconciliations : "approved_by"

    users ||--o{ audit_logs : "actor"
    users ||--o{ uploads : "uploaded_by"

    roles {
        smallint id PK
        text code UK "apoteker, pencatatan, gudang, dll"
        text name
    }

    users {
        uuid id PK
        text username UK
        text full_name
        text password_hash "argon2id"
        smallint role_id FK
        boolean is_active
        smallint failed_login_count
        timestamptz locked_until
        timestamptz created_at
    }

    sessions {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK "SHA-256"
        text ip_address
        text user_agent
        timestamptz idle_expires_at
        timestamptz abs_expires_at
        timestamptz revoked_at
    }

    display_devices {
        uuid id PK
        text name
        bytea token_hash UK
        boolean is_active
        timestamptz last_seen_at
    }

    suppliers {
        uuid id PK
        text name
        text phone
        smallint term_days "30 atau 45"
        boolean is_active
    }

    couriers {
        uuid id PK
        uuid user_id FK "UK"
        text full_name
        text phone
        boolean is_active
    }

    uploads {
        uuid id PK
        text purpose "delivery_proof | sku_photo"
        text storage_key UK "UUID random path"
        text mime_type "image/jpeg | image/png | image/webp"
        bigint size_bytes
        bytea sha256_hash
        uuid uploaded_by FK
        timestamptz created_at
    }

    skus {
        uuid id PK
        text sku_code UK
        text name "Format: [Nama] [Dosis] - [Pabrik]"
        text rack_code
        text sale_unit "Strip|Sachet|Botol|Tube"
        integer min_stock
        integer default_units_per_box
        bigint price_per_unit_idr
        bigint buy_price_per_box_idr
        uuid default_supplier_id FK
        text packaging_style
        uuid photo_upload_id FK
        boolean is_active
        uuid merged_into_sku_id FK
        integer current_stock_cached "disinkron via trigger/ledger"
        timestamptz updated_at
    }

    sku_aliases {
        uuid id PK
        uuid sku_id FK
        text alias_text "GIN pg_trgm indexed"
        text source "manual | merged_sku"
        timestamptz created_at
    }

    sku_unit_conversions {
        uuid id PK
        uuid sku_id FK
        text purchase_unit "Box"
        integer units_per_pack
        boolean is_default
        uuid updated_by FK
        timestamptz effective_from
    }

    stock_ledger {
        bigint id PK "IDENTITY append-only"
        uuid sku_id FK
        integer qty_delta "positif masuk, negatif keluar"
        integer balance_after
        text movement_type "OPENING|SALE_DEDUCT|GRN_RECEIPT|MERGE_IN|MERGE_OUT|OPNAME_ADJ"
        text reference_type "sale_order|goods_receipt|sku_merge|opname"
        uuid reference_id
        text note
        uuid actor_user_id FK
        timestamptz created_at
    }

    stock_reservations {
        uuid id PK
        uuid sku_id FK
        uuid sale_order_id FK
        integer reserved_qty
        text status "active|committed|released|expired"
        timestamptz expires_at
        timestamptz released_at
    }

    sale_orders {
        uuid id PK
        text order_number UK "A-001 / D-001 harian"
        text channel "onsite | delivery"
        text status "menunggu_gudang|siap_bayar|siap_antar|sedang_diantar|terkirim|selesai|dibatalkan"
        text payment_method "Cash|QRIS|Transfer|Kredit"
        bigint total_amount_idr
        text warehouse_note
        text cancel_reason
        uuid created_by FK
        uuid cashier_user_id FK
        timestamptz ready_at
        timestamptz paid_at
        timestamptz created_at
    }

    sale_items {
        uuid id PK
        uuid sale_order_id FK
        uuid sku_id FK
        text sku_name_snapshot
        text rack_code_snapshot
        text sale_unit_snapshot
        integer requested_qty
        integer fulfilled_qty
        bigint unit_price_idr "diisi server dari master SKU"
        boolean picked
        text shortage_note
    }

    queue_tickets {
        uuid id PK
        uuid sale_order_id FK "UK"
        date business_date
        text queue_code "A-001"
        text status "preparing|ready|called|completed|cancelled"
        timestamptz called_at
    }

    delivery_orders {
        uuid id PK
        uuid sale_order_id FK "UK"
        text customer_name
        text customer_phone
        text customer_address
        text payment_type "COD | Transfer"
        uuid courier_id FK
        uuid proof_upload_id FK
        timestamptz claimed_at
        timestamptz delivered_at
        boolean cod_settled
        timestamptz cod_settled_at
    }

    cod_balances {
        bigint id PK "IDENTITY append-only ledger"
        uuid courier_id FK
        uuid delivery_order_id FK
        bigint amount_delta_idr "+ saat terkirim COD, - saat setor"
        text entry_type "COD_COLLECTED | COD_SETTLED"
        uuid settlement_batch_id
        uuid actor_user_id FK
        timestamptz created_at
    }

    defekta_batches {
        uuid id PK
        text status "menunggu_persetujuan|disetujui|revisi|diterbitkan"
        text note
        uuid reviewed_by FK
        timestamptz created_at
    }

    defekta_items {
        uuid id PK
        uuid batch_id FK
        uuid sku_id FK
        integer current_stock_snapshot
        integer min_stock_snapshot
        integer suggested_boxes
        uuid supplier_id FK
    }

    purchase_orders {
        uuid id PK
        text po_number UK
        text po_type "PO1 | PO2"
        uuid parent_po_id FK
        uuid supplier_id FK
        text status "draft_po2|diterbitkan|diterima_parsial|diterima_penuh"
        text warehouse_memo
        uuid created_by FK
        timestamptz created_at
    }

    purchase_order_items {
        uuid id PK
        uuid purchase_order_id FK
        uuid sku_id FK
        integer ordered_boxes
        integer units_per_box_snapshot
        bigint buy_price_per_box_idr
        text memo
    }

    goods_receipts {
        uuid id PK
        text grn_number UK
        uuid purchase_order_id FK
        uuid supplier_id FK
        uuid generated_po2_id FK
        uuid received_by FK
        timestamptz received_at
    }

    goods_receipt_items {
        uuid id PK
        uuid goods_receipt_id FK
        uuid sku_id FK
        integer ordered_boxes
        integer received_boxes
        integer units_per_box_used
        integer added_units
        bigint buy_price_per_box_idr
        boolean saved_as_new_standard
        text shortage_memo
    }

    payables {
        uuid id PK
        uuid goods_receipt_id FK "UK"
        uuid purchase_order_id FK
        uuid supplier_id FK
        smallint term_days
        date grn_date
        date due_date
        bigint grn_total_idr
        text status "draft_hutang|ttf_terbit|lunas"
        timestamptz paid_at
        uuid paid_by FK
    }

    invoice_matches {
        uuid id PK
        uuid payable_id FK
        text supplier_invoice_no
        bigint po_total_idr
        bigint grn_total_idr
        bigint invoice_total_idr
        boolean has_overbilling
        jsonb line_checks_json
        uuid checked_by FK
        timestamptz checked_at
    }

    ttfs {
        uuid id PK
        uuid payable_id FK "UK"
        uuid invoice_match_id FK
        text ttf_number UK
        text supplier_invoice_no
        bigint approved_amount_idr
        uuid issued_by FK
        timestamptz issued_at
    }

    cash_closings {
        uuid id PK
        date business_date
        text cashier_role "kasir-onsite | kasir-delivery"
        uuid cashier_user_id FK
        bigint physical_cash_idr
        bigint physical_qris_idr
        bigint physical_transfer_idr
        bigint physical_kredit_idr
        boolean pending_cod_warning
        timestamptz submitted_at
    }

    cash_reconciliations {
        uuid id PK
        uuid cash_closing_id FK "UK"
        bigint system_cash_idr
        bigint system_qris_idr
        bigint system_transfer_idr
        bigint system_kredit_idr
        bigint total_diff_idr
        text status "menunggu_review|disahkan"
        text note
        uuid approved_by FK
        timestamptz approved_at
    }

    audit_logs {
        bigint id PK "IDENTITY append-only"
        timestamptz occurred_at
        uuid actor_user_id FK
        text actor_role
        text action
        text resource_type
        text resource_id
        jsonb metadata_json
        text ip_address
        bytea prev_hash "SHA-256 chain"
        bytea entry_hash "SHA-256(prev_hash||payload)"
    }
```

> **Entitas Tambahan Infrastruktur**: `idempotency_keys (key PK, actor_user_id, endpoint, request_hash, response_status, response_body, created_at, expires_at)` untuk mencegah double-submit pembayaran, penerimaan GRN, klaim kurir, setoran COD, dan cetak TTF.

---

## 4. Kontrak REST API

Semua endpoint berada di bawah prefix `/api/v1`.
- **Format**: JSON (`Content-Type: application/json`), kecuali upload (`multipart/form-data`) dan unduh PDF (`application/pdf`).
- **Autentikasi**: Cookie `HttpOnly; Secure; SameSite=Strict` (`__Host-apotek_sid`) untuk 9 peran karyawan, ditambah header `X-CSRF-Token` pada seluruh metode mutasi (`POST`, `PUT`, `PATCH`, `DELETE`). Khusus `/api/v1/display/*` memakai header `Authorization: Bearer <device_token>` milik `display_devices` (read-only).
- **Otorisasi**: **Deny-by-default** di server pada setiap route.
- **Idempotency**: Semua endpoint bertanda `[Idem]` wajib menyertakan header `Idempotency-Key: <UUIDv4>`.
- **Error Envelope Standar** (tanpa stack trace / detail SQL):
  ```json
  { "error": { "code": "FORBIDDEN", "message": "Anda tidak memiliki izin untuk aksi ini.", "request_id": "req_01J..." } }
  ```

### 4.1 Autentikasi & Sesi (`auth`)
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Publik (rate-limited) | Req: `{username, password}` -> Res `200`: `{user:{id,username,full_name,role}, csrf_token}` + Set-Cookie session |
| `POST` | `/auth/logout` | Semua terautentikasi | Revoke sesi aktif + hapus cookie -> `204` |
| `GET` | `/auth/me` | Semua terautentikasi | Res `200`: `{user, csrf_token}` |
| `POST` | `/auth/users` | `apoteker` | Buat akun staf & peran (tidak boleh shared account) -> `201` |
| `PATCH` | `/auth/users/{id}/status` | `apoteker` | Aktif/nonaktifkan akun + revoke seluruh sesi -> `200` |
| `POST` | `/auth/display-devices` | `apoteker` | Provisioning token perangkat TV `/display` (tampil sekali) -> `201` |

### 4.2 Master Data SKU & Supplier (`catalog`)
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/skus` | `apoteker`, `pencatatan`, `gudang`, `kasir-delivery`, `pembelian` | Query: `q`, `limit` (maks 50), `cursor`. Menggunakan `pg_trgm` pada `name` & `sku_aliases`. Res `200`: `{items:[{id,name,rack_code,sale_unit,available_stock,reserved_stock,units_per_box,price_per_unit_idr,photo_url,...}], next_cursor}` |
| `GET` | `/skus/similar` | `apoteker` | Query: `name` (min 3 karakter). Res `200`: top 5 SKU mirip dengan skor kemiripan `pg_trgm` |
| `POST` | `/skus` | **`apoteker` SAJA** | Req: `{name, aliases[], rack_code, sale_unit, initial_stock, min_stock, units_per_box, price_per_unit_idr, buy_price_per_box_idr, default_supplier_id, packaging_style, photo_upload_id?, confirm_distinct_from_similar?}` -> `201` (atau `409 SIMILAR_SKU_FOUND` jika ada kemiripan dan belum dikonfirmasi) |
| `PATCH` | `/skus/{skuId}` | **`apoteker` SAJA** | Update metadata baku (nama, alias, rak, satuan, min_stock, konversi, harga, foto). Stok TIDAK boleh diubah langsung di endpoint ini -> `200` |
| `POST` | `/skus/{targetId}/merge` | **`apoteker` SAJA** `[Idem]` | Req: `{source_sku_id?, new_alias?}`. Menyimpan nama & seluruh alias `source_sku` ke `target_sku`, memindahkan sisa stok via 2 entri `stock_ledger` (`MERGE_OUT`/`MERGE_IN`), menonaktifkan `source_sku` -> `200` |
| `GET` | `/suppliers` | `apoteker`, `pembelian`, `hutang`, `gudang` | Daftar supplier aktif + `term_days` -> `200` |
| `POST` | `/stock/adjustments` | **`apoteker` SAJA** `[Idem]` | Penyesuaian stock opname dengan alasan wajib (menulis ke `stock_ledger`) -> `201` |

### 4.3 Alur A — Penjualan Onsite & Gudang (`sales` + `stock`)
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/sales/onsite` | `pencatatan` `[Idem]` | Req: `{items:[{sku_id, qty}]}` (tanpa harga dari klien!). Server kunci baris SKU (`FOR UPDATE`), validasi stok tersedia, hitung harga dari master, buat `stock_reservations` (TTL 30 menit), terbitkan nomor `A-XXX`. Res `201`: `{order}` |
| `GET` | `/warehouse/orders` | `gudang` | Query: `status=menunggu_gudang`. Mengembalikan daftar pesanan (onsite & delivery) dengan item terurut kode rak -> `200` |
| `PATCH` | `/warehouse/orders/{orderId}/items/{itemId}/pick` | `gudang` | Req: `{picked: bool}` -> `200` |
| `POST` | `/warehouse/orders/{orderId}/items/{itemId}/shortage` | `gudang` `[Idem]` | Req: `{fulfilled_qty, reason}` (`0 <= fulfilled_qty < requested_qty`). Melepas selisih `stock_reservations`, memperbarui total server, menulis `audit_logs` (void/shortage) -> `200` |
| `POST` | `/warehouse/orders/{orderId}/ready` | `gudang` `[Idem]` | Transisi `menunggu_gudang -> siap_bayar` (onsite) atau `siap_antar` (delivery). Jika onsite, memperbarui `queue_tickets` & mem-broadcast event WebSocket ke Kasir & `/display` (<1 detik) -> `200` |
| `GET` | `/sales/onsite` | `kasir-onsite` | Query: `status=siap_bayar`. Daftar pesanan siap bayar beserta `warehouse_note` -> `200` |
| `POST` | `/sales/onsite/{orderId}/pay` | `kasir-onsite` `[Idem]` | Req: `{payment_method}` (`Cash|QRIS|Transfer|Kredit`). Validasi status `siap_bayar`, **hard deduct** ke `stock_ledger` (`SALE_DEDUCT`), commit `stock_reservations`, status `selesai`. Res `200`: `{order, receipt}` |
| `POST` | `/sales/onsite/{orderId}/cancel` | `kasir-onsite` `[Idem]` | Req: `{reason}` (min 5 karakter). Hanya untuk status `siap_bayar` (belum lunas). Melepas `stock_reservations`, status `dibatalkan`, catat audit log -> `200` |

### 4.4 Alur B — Delivery & COD (`delivery`)
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/delivery/orders` | `kasir-delivery` `[Idem]` | Req: `{customer_name, customer_phone, customer_address, payment_type, items:[{sku_id, qty}]}`. Soft-lock stok + nomor `D-XXX` -> `201` |
| `GET` | `/courier/orders` | `kurir` | Mengembalikan (1) paket `siap_antar` (dengan masking nomor HP pelanggan sebelum diklaim), dan (2) paket `sedang_diantar` **hanya milik `courier_id` yang login** -> `200` |
| `GET` | `/courier/orders/{orderId}` | `kurir` | Mengembalikan detail hanya jika status `siap_antar` atau `courier_id == caller` — selain itu `404` (anti-BOLA/IDOR) |
| `POST` | `/courier/orders/{orderId}/claim` | `kurir` `[Idem]` | `SELECT ... FOR UPDATE` pada `delivery_orders`: mengklaim paket `siap_antar` secara atomik (jika sudah diklaim kurir lain -> `409 CONFLICT`) -> `200` |
| `POST` | `/courier/orders/{orderId}/deliver` | `kurir` `[Idem]` | Req: `{proof_upload_id}`. Validasi kepemilikan `courier_id`, status `sedang_diantar`, dan `proof_upload_id` valid milik kurir. Hard deduct `stock_ledger`, jika `COD` menambah `cod_balances` (`+total`), jika `Transfer` langsung `selesai` -> `200` |
| `GET` | `/courier/cod-balance` | `kurir` | Total & rincian pesanan COD menggantung milik kurir yang login saja -> `200` |
| `GET` | `/delivery/cod-balances` | `kasir-delivery`, `admin-uang` | Daftar Saldo Menggantung COD semua kurir + daftar order belum setor -> `200` |
| `POST` | `/delivery/cod-settlements` | `kasir-delivery` `[Idem]` | Req: `{courier_id, delivery_order_ids[]}`. Validasi setiap order milik kurir tersebut, berstatus `terkirim`, `COD`, dan belum setor. Catat entri negatif `cod_balances` (`COD_SETTLED`), ubah order `selesai` -> `200` |

### 4.5 Alur C — Pembelian (`purchasing`)
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/purchasing/defekta` | `apoteker`, `pembelian` | Daftar batch defekta (filter `status`) -> `200` |
| `POST` | `/purchasing/defekta/refresh` | `apoteker` `[Idem]` | Memindai SKU dengan `available_stock <= min_stock` yang belum memiliki PO terbuka -> `201` |
| `POST` | `/purchasing/defekta/{batchId}/approve` | `apoteker` | Setujui batch defekta -> `200` |
| `POST` | `/purchasing/defekta/{batchId}/revise` | `apoteker` | Req: `{note}` -> `200` |
| `GET` | `/purchasing/orders` | `pembelian`, `gudang`, `apoteker` | Daftar PO (`PO1`, `PO2`, filter `status`) -> `200` |
| `POST` | `/purchasing/orders/from-defekta` | `pembelian` `[Idem]` | Req: `{batch_id, supplier_overrides?}`. Validasi batch `disetujui`, pecah menjadi PO1 per supplier -> `201` |
| `POST` | `/purchasing/orders/{poId}/issue-po2` | `pembelian` `[Idem]` | Req: `{supplier_id}`. Validasi status `draft_po2`, terbitkan PO2 -> `200` |
| `GET` | `/purchasing/orders/{poId}/export` | `pembelian`, `apoteker` | Query: `format=whatsapp\|pdf`. Menghasilkan teks WhatsApp tersanitasi atau PDF resmi server-side (`Content-Disposition: attachment`) -> `200` |
| `POST` | `/purchasing/orders/{poId}/receive` | `gudang` `[Idem]` | Req: `{items:[{sku_id, received_boxes, units_per_box_used, save_as_new_standard, shortage_memo?}]}`. Validasi status PO `diterbitkan`, `0 <= received_boxes <= ordered_boxes`, `units_per_box_used` dalam batas wajar (mis. 1–1000). Tambah stok ke `stock_ledger` (`GRN_RECEIPT`), buat `goods_receipts`, buat `payables` (`draft_hutang`), auto-buat `draft_po2` jika kurang, catat `audit_logs` bila konversi berubah -> `201` |

### 4.6 Alur D — Hutang & 3-Way Matching (`payable`)
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/payables` | `hutang`, `admin-uang` | Query: `status`, `urgency` (`hari_h|h_minus_7|aman`). Mengembalikan daftar hutang & status jatuh tempo -> `200` |
| `GET` | `/payables/{payableId}` | `hutang`, `admin-uang` | Detail PO1 vs GRN vs input faktur terakhir + hasil evaluasi 3-Way Matching server -> `200` |
| `PUT` | `/payables/{payableId}/invoice-match` | `hutang` | Req: `{supplier_invoice_no?, items:[{sku_id, invoice_boxes, invoice_price_per_box_idr}]}`. Server menghitung 3-Way Matching, menyimpan `invoice_matches`, mengembalikan `has_overbilling` & detail selisih -> `200` |
| `POST` | `/payables/{payableId}/ttf` | `hutang` `[Idem]` | Req: `{supplier_invoice_no}`. **Server mengevaluasi ulang 3-Way Matching secara wajib**: jika `invoice_boxes > grn_boxes` ATAU `invoice_price > po_price` ATAU `invoice_total > grn_total` -> **`422 OVERBILLING_BLOCKED`**. Jika cocok -> terbitkan `ttfs`, ubah status `ttf_terbit` -> `201` |
| `POST` | `/payables/{payableId}/pay` | `hutang`, `admin-uang` `[Idem]` | Req: `{payment_reference}`. Validasi status `ttf_terbit`, tandai `lunas` + audit log -> `200` |

### 4.7 Alur E — Blind Closing, Rekonsiliasi, Upload, Audit & Display
| Metode | Path | Peran Diizinkan | Ringkasan Request / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/cash-closings` | `kasir-onsite`, `kasir-delivery` `[Idem]` | Req: `{physical_cash_idr, physical_qris_idr, physical_transfer_idr, physical_kredit_idr}`. Server menyimpan `cash_closings` dan secara internal menyusun `cash_reconciliations` dari transaksi hari berjalan. **Response HANYA mengembalikan `{id, submitted_at, status: "submitted"}` — TIDAK PERNAH menyertakan `system_*` atau selisih!** -> `201` |
| `GET` | `/cash-reconciliations` | `admin-uang`, `apoteker` | Daftar `cash_closings` + `cash_reconciliations` (fisik vs sistem vs selisih) per tanggal -> `200` |
| `POST` | `/cash-reconciliations/{closingId}/approve` | `admin-uang` `[Idem]` | Req: `{note?}`. Mengunci status menjadi `disahkan` (**immutable**; percobaan ubah ulang -> `409 ALREADY_APPROVED`) -> `200` |
| `POST` | `/uploads` | `kurir` (`delivery_proof`), `apoteker` (`sku_photo`) | `multipart/form-data` maks 5 MB. Validasi magic bytes (`JPEG`/`PNG`/`WebP`), tolak SVG/HTML/polyglot, re-encode gambar untuk menghapus EXIF/GPS & payload tersembunyi, simpan dengan nama UUID acak di luar webroot -> `201 {upload_id}` |
| `GET` | `/uploads/{uploadId}` | Sesuai kepemilikan/peran (`sku_photo`: semua staf; `delivery_proof`: `kasir-delivery`, `admin-uang`, `apoteker`, dan `kurir` pemilik) | Streaming file dengan `Content-Type` asli hasil re-encode, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline` -> `200` |
| `GET` | `/audit/void-logs` | `admin-uang`, `apoteker` | Riwayat pembatalan kasir & koreksi kekurangan gudang (paginated) -> `200` |
| `GET` | `/audit/logs` | `apoteker`, `admin-uang` | Daftar `audit_logs` (read-only) + endpoint `GET /audit/verify` untuk cek integritas hash chain -> `200` |
| `GET` | `/display/queue` | `display_device` (read-only) | Snapshot antrean Onsite aktif (`preparing[]`, `ready[]`) — **HANYA berisi `queue_code` & `updated_at`, TANPA nama obat/pelanggan/harga** -> `200` |

---

## 5. Kontrak Event WebSocket (Real-Time < 1 Detik)

### 5.1 Endpoint & Keamanan Koneksi
1. **`WSS /api/v1/ws`** (Staf 9 peran):
   - Autentikasi melalui cookie sesi `HttpOnly` yang sama saat upgrade HTTP -> WS.
   - Validasi ketat header `Origin` terhadap allowlist domain lokal (mencegah Cross-Site WebSocket Hijacking / CSWSH).
   - Server mendaftarkan koneksi ke *room* sesuai peran pengguna (untuk `kurir`, juga room pribadi `courier:<courier_id>`). Klien **tidak dapat** memilih/subscribe ke room peran lain.
2. **`WSS /api/v1/ws/display`** (TV & Speaker `/display`):
   - Autentikasi melalui token perangkat read-only (dikirim via `Sec-WebSocket-Protocol: apotek-display, bearer.<token>` atau short-lived ticket dari `POST /api/v1/display/ws-ticket` agar token jangka panjang tidak tertulis di URL/log proxy).
   - Koneksi bersifat **one-way push** (server menolak semua frame pesan non-pong dari klien).
3. **Batas & Ketahanan**:
   - `ReadLimit` = 4 KiB per frame, rate limit pesan masuk, ping/pong heartbeat tiap 25 detik, idle disconnect jika pong hilang.
   - Setiap event menyertakan `seq` monoton per hari sehingga klien yang reconnect dapat memanggil REST snapshot untuk mencegah event terlewat.

### 5.2 Format Envelope & Katalog Event

```json
{
  "event_id": "evt_01J...",
  "type": "queue.called",
  "occurred_at": "2026-11-30T05:30:12Z",
  "payload": {}
}
```

| Event `type` | Room / Penerima | Payload Minimal | Pemicu & Efek UI |
| :--- | :--- | :--- | :--- |
| `order.created` | `role:gudang` | `{order_id, queue_code, channel, item_count, created_at}` | Pencatatan / Kasir Delivery buat order -> kartu muncul di Gudang (<1 dtk) |
| `order.shortage_adjusted` | `role:gudang`, `role:admin-uang` | `{order_id, queue_code}` | Gudang koreksi stok kurang -> refresh list & log void |
| `order.ready_for_payment` | `role:kasir-onsite`, `role:gudang` | `{order_id, queue_code, total_amount_idr, has_warehouse_note}` | Gudang tekan `SIAP BAYAR` -> muncul di Kasir Onsite |
| `queue.preparing` | `display` | `{queue_code}` | Order Onsite baru masuk -> tampil di kolom kuning TV |
| `queue.called` | `display` | `{queue_code, announced_at}` | Gudang tekan `SIAP BAYAR` -> pindah ke kolom hijau, flash 2x, bunyi TTS |
| `queue.completed` | `display` | `{queue_code}` | Kasir Onsite bayar / batal -> nomor dihapus dari TV |
| `delivery.ready_for_pickup` | `role:kurir`, `role:kasir-delivery` | `{order_id, queue_code, payment_type, item_count}` (tanpa HP pelanggan) | Gudang tekan `SIAP ANTAR` -> muncul di HP kurir |
| `delivery.claimed` | `role:kurir`, `role:kasir-delivery` | `{order_id, queue_code}` | Kurir klaim paket -> segera hilang dari daftar paket tersedia kurir lain |
| `delivery.delivered` | `role:kasir-delivery`, `courier:<id>` | `{order_id, queue_code, courier_id, payment_type, cod_amount_idr}` | Kurir klik `TERKIRIM` -> saldo COD di Kasir Delivery ter-update |
| `delivery.cod_settled` | `role:kasir-delivery`, `courier:<id>`, `role:admin-uang` | `{courier_id, settled_amount_idr, remaining_balance_idr}` | Setoran diterima -> saldo COD kurir menjadi Rp 0 secara live |
| `purchasing.defekta_approved` | `role:pembelian` | `{batch_id, item_count}` | Apoteker setujui defekta -> muncul di Pembelian |
| `purchasing.po_issued` | `role:gudang`, `role:pembelian` | `{po_id, po_number, po_type}` | PO1/PO2 terbit -> muncul di Terima Barang Gudang |
| `purchasing.grn_created` | `role:hutang`, `role:pembelian` | `{grn_id, grn_number, payable_id, generated_po2_number?}` | GRN tersimpan -> Draft Hutang muncul di Hutang, Draft PO2 di Pembelian |
| `cashclose.submitted` | `role:admin-uang` | `{closing_id, cashier_role, submitted_at}` | Kasir kirim Blind Closing -> muncul di Admin Uang (TIDAK dikirim ke kasir!) |
| `sku.stock_changed` | `role:pencatatan`, `role:kasir-delivery` | `{sku_id, available_stock, reserved_stock}` | Soft-lock / hard deduct / GRN -> stok tersedia terbarui real-time |

---

## 6. Keputusan Arsitektur (ADR Ringkas)

### ADR-001: Sesi Server-Side (`HttpOnly` Cookie + PostgreSQL) vs JWT Stateless
- **Keputusan**: Menggunakan **Sesi Server-Side** disimpan di PostgreSQL (`sessions`, token acak 256-bit CSPRNG, hanya `SHA-256(token)` yang disimpan di DB) dikirim lewat cookie `HttpOnly; Secure; SameSite=Strict` + double-submit/synchronizer CSRF token.
- **Alasan**:
  1. Pada lingkungan kasir/tablet bersama apotek, pencabutan sesi instan (*instant revocation*) saat karyawan ganti shift, akun dibekukan, atau HP kurir hilang adalah syarat wajib (ASVS V3). JWT stateless tidak bisa dicabut instan tanpa daftar blokir.
  2. Menghilangkan kebutuhan menyimpan token di `localStorage` (rentan pencurian via XSS).
  3. Traffic on-premise ~10–25 perangkat aktif sangat ringan untuk 1 query lookup sesi berindeks (<1 ms) di PostgreSQL lokal.
- **Konsekuensi**: Perlu proteksi CSRF (`X-CSRF-Token` + `SameSite=Strict` + cek `Origin`) dan kebijakan timeout (idle timeout 15 menit pada stasiun kasir/admin, 30 menit pada gudang/pencatatan, absolute timeout 12 jam sesuai 1 shift).

### ADR-002: Mekanisme Soft-Lock Stok (Stock Ledger + `stock_reservations` + TTL)
- **Keputusan**: Memisahkan **Stok Fisik** (dihitung dari `stock_ledger` append-only + kolom cache tervalidasi) dari **Stok Terkunci Sementara** (`stock_reservations`).
- **Mekanisme**:
  1. Saat Pencatatan / Kasir Delivery membuat order: transaksi DB menjalankan `SELECT ... FROM skus WHERE id = ANY($1) ORDER BY id FOR UPDATE` (pengurutan ID mencegah deadlock!), menghitung `available = current_stock_cached - SUM(active reservations)`, menolak dengan `409 INSUFFICIENT_STOCK` bila kurang, lalu menyisipkan baris `stock_reservations (status='active', expires_at = NOW() + INTERVAL '30 minutes')`.
  2. Saat Gudang mengurangi qty (`shortage`): baris reservasi diperbarui dan selisihnya langsung lepas.
  3. Saat Kasir bayar (`pay`) atau Kurir klik `TERKIRIM`: transaksi mengunci baris SKU, menandai reservasi `committed`, dan menyisipkan entri negatif `SALE_DEDUCT` ke `stock_ledger` secara atomik.
  4. **Pelepasan TTL otomatis**: background goroutine berjalan tiap 1 menit memeriksa reservasi `active` yang melampaui `expires_at` **hanya** untuk order yang belum dibayar & masih `menunggu_gudang`/`siap_bayar` melewati batas (Onsite: default 60 menit setelah `created_at` atau diperpanjang otomatis saat Gudang mulai picking; Delivery: 24 jam). Order kadaluarsa ditandai `dibatalkan` (`system_expired`), reservasi dilepas (`expired`), dicatat di `audit_logs`, dan stok disiarkan ulang via WebSocket.
- **Alasan**: Mencegah overselling antar loket sekaligus mencegah "stok hantu" yang terkunci selamanya jika pembeli pergi sebelum membayar.

### ADR-003: Strategi Migrasi Data 6.000 SKU Awal
- **Keputusan**: Migrasi bertahap melalui skrip CLI Go idempoten (`cmd/import-sku`) dengan 4 fase:
  1. **Ekstraksi & Pembersihan Offline**: Ambil sumber Excel/CSV eksisting apotek; normalisasi spasi, satuan (`Strip|Sachet|Botol|Tube`), harga rupiah (integer, tanpa desimal), kode rak, dan konversi box.
  2. **Deteksi Duplikat Pra-Impor (`pg_trgm`)**: Jalankan dry-run staging ke tabel sementara dan laporkan pasangan SKU dengan skor kemiripan `similarity >= 0.55` untuk direview Apoteker (pilih: merge sebagai alias atau tetap terpisah) sebelum Go-Live.
  3. **Impor Transaksional Idempoten**: Menggunakan `pgx.CopyFrom` / upsert berdasarkan `sku_code` eksternal; memasukkan alias lama/ejaan alternatif ke `sku_aliases`; menyisipkan saldo awal ke `stock_ledger` dengan `movement_type = 'OPENING'` (bukan mutasi kolom mentah) sehingga ledger konsisten sejak hari pertama.
  4. **Verifikasi & Cutover Stock Opname**: Audit total SKU, total nilai persediaan awal, dan uji performa kueri `pg_trgm` (<50 ms p95 pada 6.000+ SKU + 18.000+ alias) sebelum mengaktifkan transaksi live.

### ADR-004: Pilihan Stack Tambahan (`goose` & `coder/websocket`)
- **`pressly/goose`** dipilih dibanding `golang-migrate` karena dukungan migrasi SQL + Go dalam satu mekanisme ter-embed dan kontrol eksekusi per-transaksi yang lebih bersih di PostgreSQL.
- **`coder/websocket`** dipilih dibanding `gorilla/websocket` karena dukungan native `context.Context`, proteksi ukuran pesan/timeout bawaan, dan pemeliharaan aktif.

---

## 7. Asumsi & Pertanyaan Terbuka

### 7.1 Asumsi Sementara (Perlu Konfirmasi)
1. **Satu cabang apotek**: Desain saat ini untuk 1 lokasi apotek (single-tenant) di Mini PC on-premise.
2. **Mata uang tunggal**: Semua transaksi dalam Rupiah bulat (`bigint`, tanpa sen/desimal) dan belum memperhitungkan PPN bertingkat atau diskon per item.
3. **Kewenangan ubah konversi standar box**: Di frontend saat ini (`GudangPage.tsx`), staf Gudang dapat mencentang *"Simpan sebagai standar baru"* saat terima PO. Sebagai kontrol anti-kecurangan (insider threat), diasumsikan secara default **Gudang hanya boleh override konversi sekali pakai untuk GRN tersebut** (selalu dicatat di audit log + notifikasi ke Apoteker), sedangkan perubahan permanen standar master tetap memerlukan persetujuan Apoteker (atau dibatasi jika selisih >20%).
4. **Hard deduct Delivery**: Mengikuti implementasi mock saat ini (`usePharmacyStore.ts:799`), stok fisik delivery dipotong (`SALE_DEDUCT`) saat kurir menandai `TERKIRIM` (selama di jalan masih berstatus `soft-lock` agar jika paket gagal antar/retur bisa langsung dikembalikan). Alternatif: potong saat keluar gudang (`SIAP ANTAR` -> `IN_TRANSIT`).
5. **Jaringan kurir**: Kurir mengakses aplikasi saat berada di luar apotek (jaringan seluler) sehingga diperlukan akses HTTPS aman ke Mini PC (mis. via reverse tunnel / WireGuard VPN / Cloudflare Tunnel dengan autentikasi ketat) atau hanya sinkron di Wi-Fi apotek.

### 7.2 Pertanyaan Terbuka untuk Keputusan Pemilik Bisnis / Product Owner
1. **Akses Kurir dari Luar LAN**: Apakah HP Kurir akan mengunggah foto bukti secara real-time lewat internet (data seluler saat di rumah pembeli) atau cukup memakai jaringan lokal apotek? (Menentukan arsitektur exposure Mini PC: LAN-only vs VPN/Tunnel dengan TLS publik).
2. **Perubahan Konversi Box oleh Gudang**: Apakah staf Gudang diperbolehkan langsung mengubah konversi standar master SKU (`saveAsNewStandard`), atau harus melalui persetujuan Apoteker terlebih dahulu?
3. **Void / Retur Setelah Pembayaran Lunas**: Apakah Kasir boleh membatalkan transaksi yang sudah berstatus `selesai` (sudah keluar struk), atau pembatalan pasca-bayar harus memerlukan otorisasi (PIN/approval) Apoteker/Admin Uang?
4. **Batas Waktu (TTL) Soft-Lock Onsite**: Apakah 60 menit cukup untuk pembeli yang menunggu di ruang tunggu apotek sebelum antrean kadaluarsa otomatis, atau perlu batas waktu lain (mis. 2 jam / tutup harian)?
5. **Kebijakan Password & Idle Timeout di Stasiun Bersama**: Karena pengguna non-teknis, apakah stasiun bersama (Pencatatan/Kasir/Gudang) menggunakan login `username + passphrase` per karyawan dengan *quick-switch* PIN 6 digit saat idle, atau login penuh di awal shift saja?
6. **Retensi Data Pelanggan Delivery (UU PDP)**: Berapa lama riwayat alamat, nomor telepon, foto bukti pengantaran, dan riwayat obat pelanggan perlu disimpan sebelum dianonimkan/dihapus (mis. foto bukti 90 hari, riwayat transaksi finansial 5–10 tahun sesuai ketentuan pajak/farmasi)?
7. **Pajak (PPN) & Batch/Tanggal Kedaluwarsa (ED) Obat**: Apakah sistem MVP perlu mencatat nomor batch & tanggal kadaluarsa (FEFO) saat penerimaan GRN, atau cukup pencatatan jumlah stok per SKU dulu?
8. **Hardware Printer Thermal & Mini PC**: Apakah cetak struk thermal & TTF cukup via dialog print browser (`window.print()`) atau memerlukan integrasi ESC/POS lokal? Dan spesifikasi/OS Mini PC apa yang dipakai (Ubuntu Server LTS / Debian / Windows)?
