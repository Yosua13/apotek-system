---
title: "[EPIC-2][backend] Implementasi Master Data SKU (pg_trgm, alias, merge SKU) & CLI impor 6.000 SKU"
labels: ["type:feature", "area:backend", "area:db", "priority:P0", "epic:2"]
milestone: "M2 Alur A + E"
---

## Konteks & Tujuan
Menyediakan manajemen Master Data ±6.000 SKU tanpa barcode dengan pencarian fuzzy `pg_trgm` (<50 ms), kontrol ketat **hanya Apoteker/Admin Master** yang dapat membuat/mengubah/menggabungkan SKU (dengan peringatan nama mirip + penyimpanan permanen alias lama), serta CLI impor massal 6.000 SKU yang aman dan idempoten sesuai ADR-003.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-02` (non-Apoteker memanggil API SKU), `T-18` (SQLi pada pencarian fuzzy), `T-20` (CSV formula injection pada laporan duplikat impor), `T-23` (DoS query `pg_trgm` mahal), `T-04` (harga/konversi negatif).
- **Referensi**: OWASP A01, A03:2021 / OWASP **API4, API5:2023** / OWASP ASVS L2 V4.1, V5.2, V5.3.

## Lingkup
- **Dikerjakan**:
  - **API Katalog (`internal/catalog`)**:
    - `GET /api/v1/skus?q=...&limit=20&cursor=...`: pencarian `pg_trgm` pada `skus.name`, `sku_aliases.alias_text`, dan `rack_code` (`q` <= 64 char, `limit` <= 50), mengembalikan `available_stock` & `reserved_stock`.
    - `GET /api/v1/skus/similar?name=...` (`apoteker`): top 5 SKU mirip.
    - `POST /api/v1/skus` (eksklusif `apoteker`): tolak `409 SIMILAR_SKU_FOUND` bila ada nama mirip & belum dikonfirmasi; simpan SKU + alias + `sku_unit_conversions` + `stock_ledger (OPENING)` + `audit_logs`.
    - `PATCH /api/v1/skus/{skuId}` (eksklusif `apoteker`): ubah metadata/harga/rak/foto (tolak perubahan kolom stok langsung).
    - `POST /api/v1/skus/{targetId}/merge` (eksklusif `apoteker`, `[Idem]`): gabungkan `source_sku_id` ke `targetId` (atau tambah alias), simpan nama & seluruh alias lama ke `sku_aliases`, pindahkan sisa stok lewat `stock.TransferMergeStock`, nonaktifkan `source` (tolak `409` jika ada reservasi aktif), catat `audit_logs`.
    - `GET/POST/PATCH /api/v1/suppliers` (mutasi khusus `apoteker`).
  - **CLI Impor 6.000 SKU (`cmd/import-sku`)**: mode `--dry-run` (validasi CSV + laporan potensi duplikat `pg_trgm` aman dari formula injection) dan `--commit` (1 transaksi DB idempoten berbasis `sku_code` + saldo awal `OPENING` di `stock_ledger`).
- **TIDAK Dikerjakan**: UI pencarian & merge di frontend (#16).

## Rincian Tugas
- [ ] Buat query `sqlc` di `db/queries/catalog.sql` memanfaatkan indeks GIN `pg_trgm` (100% parameterized).
- [ ] Implementasikan `internal/catalog/{service.go,handler.go,importer.go}` dan `cmd/import-sku/main.go`.
- [ ] Buat benchmark kueri `pg_trgm` pada 6.000 SKU + 18.000 alias sintetis (target p95 < 50 ms).

## Kriteria Penerimaan
- [ ] Pencarian `parasetamol`, `paracetamol`, dan `pct` menemukan `Paracetamol 500mg - Kimia Farma` < 50 ms p95 pada 6.000 SKU.
- [ ] Seluruh 8 peran non-Apoteker memanggil `POST/PATCH /skus` atau `/merge` ditolak `403`.
- [ ] Merge `SKU-B` (stok 10) ke `SKU-A` (stok 20) menghasilkan stok `SKU-A = 30`, `SKU-B` nonaktif, nama/alias lama menemukan `SKU-A`, dan 2 entri `stock_ledger` tercatat.
- [ ] `import-sku --commit` pada 6.000 baris dijalankan 2x bersifat idempoten (0 stok ganda); 1 baris harga negatif membatalkan seluruh transaksi; laporan `--dry-run` meng-escape sel diawali `=`, `+`, `-`, `@`.

## Rencana Tes
- **Unit**: Uji deteksi kemiripan, parser CSV & sanitasi formula, validasi DTO.
- **Integrasi**: Uji CRUD + merge + impor 6.000 SKU (2x run) + benchmark `pg_trgm` di PostgreSQL 18.4.
- **Keamanan negatif**: Uji 8 peran non-Apoteker -> `403`; payload SQLi di `?q=`; `q` > 64 char -> `400`; payload `=CMD|...` di CSV impor.

## Dependensi
- #3 (`[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS`)
- #4 (`[EPIC-1][backend] Terapkan validasi input, idempotency, rate limit/lockout, security headers, CORS & CSRF`)
- #5 (`[EPIC-1][backend] Bangun audit log append-only tamper-evident`)
- #6 (`[EPIC-1][backend] Bangun layanan upload foto aman & WebSocket Hub aman`)
- #8 (`[EPIC-2][backend] Implementasi Stock Ledger append-only, soft-lock reservasi & hard deduct`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Lint, tes, dan benchmark 6.000 SKU lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/skus/*` & CLI impor terdokumentasi, tanpa rahasia/data asli di commit.
