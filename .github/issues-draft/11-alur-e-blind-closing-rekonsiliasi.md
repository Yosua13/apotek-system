---
title: "[EPIC-2][backend] Implementasi Alur E Rekap Kas Blind Closing & Rekonsiliasi Admin Uang"
labels: ["type:feature", "type:security", "area:backend", "area:db", "priority:P0", "epic:2", "flow:E"]
milestone: "M2 Alur A + E"
---

## Konteks & Tujuan
Mengimplementasikan **Alur E (Blind Closing & Rekonsiliasi Kas)** untuk melindungi omzet kas ±Rp 52 juta/hari: Kasir Onsite & Kasir Delivery menyetor angka hitungan fisik tanpa pernah dapat melihat total sistem dari API maupun database, sementara Admin Uang melihat perbandingan fisik vs sistem, memeriksa Log Void, dan mengesahkan laporan secara **immutable**.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-03` (kebocoran total sistem Blind Closing & perubahan laporan pasca-pengesahan), `T-08` (selisih kas & void), `T-09` (tutup shift saat COD menggantung), `T-02` (otorisasi peran).
- **Referensi**: OWASP A01, A04:2021 / OWASP **API3, API5:2023** / OWASP ASVS L2 V4.1, V4.2.

## Lingkup
- **Dikerjakan**:
  - Migrasi `0006_cashclose_schema.sql`: tabel terpisah `cash_closings` & `cash_reconciliations`, **PostgreSQL RLS** melarang role kasir melakukan `SELECT` pada `cash_reconciliations`, dan trigger DB menolak `UPDATE`/`DELETE` bila `status = 'disahkan'`.
  - Paket `internal/cashclose` (`db/queries/cashclose.sql`):
    - `POST /api/v1/cash-closings` (`kasir-onsite`, `kasir-delivery`, `[Idem]`): `cashier_role` diambil 100% dari sesi; server menghitung `system_{cash,qris,transfer,kredit}_idr` + `pending_cod_warning` (untuk Delivery) secara internal, broadcast `cashclose.submitted` hanya ke `role:admin-uang`, dan mengembalikan **HANYA `{id, business_date, submitted_at, status: "submitted"}`** (nol angka sistem/selisih!).
    - `GET /api/v1/cash-reconciliations?date=YYYY-MM-DD` (`admin-uang`, `apoteker`): rincian fisik, sistem, selisih `bigint`, flag COD, dan status pengesahan.
    - `POST /api/v1/cash-reconciliations/{closingId}/approve` (`admin-uang`, `[Idem]`): mengunci laporan (`disahkan`, immutable -> `409` bila diubah ulang) + `audit_logs`.
- **TIDAK Dikerjakan**: Ekspor Excel/PDF laporan akuntansi bulanan.

## Rincian Tugas
- [ ] Buat migrasi `0006_cashclose_schema.sql` (RLS ketat + trigger immutability `disahkan`) dan query `sqlc` `db/queries/cashclose.sql`.
- [ ] Implementasikan `internal/cashclose/{service.go,handler.go}` dengan DTO respons kasir terpisah yang secara struktural tidak memuat field angka sistem.

## Kriteria Penerimaan
- [ ] Response `POST /cash-closings` tidak memuat field/nilai `system_*` maupun `diff`.
- [ ] Kasir memanggil `GET /cash-reconciliations` atau `POST .../approve` ditolak `403`; query DB dengan konteks RLS `kasir-onsite` pada `cash_reconciliations` mengembalikan 0 baris.
- [ ] Laporan berstatus `disahkan` gagal diubah ulang (`409` di API dan ditolak trigger DB).

## Rencana Tes
- **Unit**: Uji kalkulasi rekonsiliasi `bigint` & struktur JSON output kasir bebas data sistem.
- **Integrasi**: Uji transaksi lunas -> Blind Closing -> Admin Uang rekonsiliasi & approve -> coba edit ulang (`409`).
- **Keamanan negatif**: Uji kasir akses endpoint Admin Uang (`403`), uji RLS DB langsung, uji angka fisik negatif (`400`).

## Dependensi
- #3, #4, #5 (EPIC-1 backend)
- #10 (`[EPIC-2][backend] Implementasi Alur A Penjualan Onsite & layanan realtime antrean TV/TTS`)

## Estimasi & Definition of Done
- **Estimasi**: M (1,5–2 hari)
- **DoD**: Lint & tes (termasuk RLS & anti-leak Blind Closing) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/cash-*` terverifikasi, tanpa rahasia di commit.
