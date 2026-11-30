---
title: "[EPIC-2][backend] Implementasi Alur D Hutang (Draft Hutang GRN, 3-Way Matching, Blokir/Cetak TTF & Jatuh Tempo)"
labels: ["type:feature", "type:security", "area:backend", "area:db", "priority:P1", "epic:2", "flow:D"]
milestone: "M3 Alur C + B + D"
---

## Konteks & Tujuan
Mengimplementasikan **Alur D (Hutang Supplier & 3-Way Matching)** untuk mencegah overbilling oleh collector/supplier: Draft Hutang terbentuk otomatis dari fisik barang diterima (GRN), jatuh tempo 30/45 hari dihitung server, dan **cetak TTF wajib diblokir di sisi server (`422`)** bila kuantitas atau harga faktur melebihi GRN/PO1.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-06` (bypass 3-Way Matching lewat API langsung & faktur ganda collector), `T-04` (qty/harga faktur negatif), `T-02` (otorisasi peran Hutang).
- **Referensi**: OWASP A04:2021 / OWASP **API6:2023** / OWASP ASVS L2 V11.1.

## Lingkup
- **Dikerjakan**:
  - Migrasi `0009_payable_ttf_schema.sql`: `payables` (`UNIQUE(goods_receipt_id)`, `term_days IN (30,45)`), `invoice_matches`, `ttfs` (`UNIQUE(payable_id)`, `UNIQUE(ttf_number)`, `UNIQUE(supplier_id, lower(supplier_invoice_no))`).
  - Paket `internal/payable` (`db/queries/payable.sql`):
    - `CreateDraftFromGRN(ctx, tx, grn)`: dihubungkan langsung di dalam transaksi GRN (#13), menghitung `grn_total_idr` & `due_date = grn_date + term_days`.
    - `GET /api/v1/payables` & `GET /api/v1/payables/{id}` (`hutang`, `admin-uang`): klasifikasi jatuh tempo WIB (`hari_h <= 0`, `h_minus_7: 1..7`, `aman > 7`).
    - `PUT /api/v1/payables/{id}/invoice-match` (`hutang`): evaluasi 3-Way Matching server-side (kuantitas & harga per baris + total), simpan `invoice_matches`, catat overbilling ke `audit_logs`.
    - `POST /api/v1/payables/{id}/ttf` (`hutang`, `[Idem]`): **evaluasi ulang wajib di server** — jika `invoice_boxes > grn_boxes` ATAU `invoice_price > po_price` ATAU `invoice_total > grn_total` -> tolak keras **`422 OVERBILLING_BLOCKED`** + catat `TTF_OVERBILLING_BLOCKED` di `audit_logs`; cek nomor faktur duplikat (`409`); bila cocok -> terbitkan `TTF-YYYY-NNN` & ubah status `ttf_terbit`.
    - `POST /api/v1/payables/{id}/pay` (`hutang`, `admin-uang`, `[Idem]`): validasi `ttf_terbit` -> `lunas` + `audit_logs`.
- **TIDAK Dikerjakan**: Integrasi pembayaran bank otomatis.

## Rincian Tugas
- [ ] Buat migrasi `0009_payable_ttf_schema.sql` dan query `sqlc` `db/queries/payable.sql`.
- [ ] Implementasikan `internal/payable/{matching.go,service.go,handler.go}` dan sambungkan `CreateDraftFromGRN` ke transaksi GRN (#13).

## Kriteria Penerimaan
- [ ] GRN parsial 4 Box (dari PO 6 Box) otomatis membuat Draft Hutang senilai 4 Box; panggilan langsung `POST /payables/{id}/ttf` dengan `invoice_boxes = 6` atau `invoice_price > po_price` ditolak **`422 OVERBILLING_BLOCKED`** & tercatat di `audit_logs`.
- [ ] Setelah revisi cocok (4 Box, harga <= PO), `POST .../ttf` mengembalikan `201` dengan `TTF-YYYY-NNN`; nomor faktur sama untuk supplier sama ditolak `409`.
- [ ] Kalender jatuh tempo mengklasifikasikan tepat `hari_h` (merah), `h_minus_7` (kuning), dan `aman` (hijau).

## Rencana Tes
- **Unit**: Uji `EvaluateThreeWayMatch` (semua kasus overbilling qty/harga/total) dan `GetDueDateStatus` WIB.
- **Integrasi**: Uji E2E `GRN parsial -> Draft Hutang -> overbilling (422) -> revisi -> cetak TTF (201) -> lunas`.
- **Keamanan negatif**: Uji bypass langsung `POST /ttf` tanpa `PUT /invoice-match` (`422`), cetak TTF 2x (`409`), faktur duplikat (`409`), peran `pembelian`/`gudang` panggil `/ttf` (`403`).

## Dependensi
- #3, #4, #5 (EPIC-1 backend)
- #13 (`[EPIC-2][backend] Implementasi Alur C Pembelian`)

## Estimasi & Definition of Done
- **Estimasi**: L (2–2,5 hari)
- **DoD**: Lint & tes (termasuk uji bypass 3-Way Matching) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/payables/*` terverifikasi, tanpa rahasia di commit.
