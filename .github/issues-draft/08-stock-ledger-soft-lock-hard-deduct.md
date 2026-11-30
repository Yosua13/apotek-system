---
title: "[EPIC-2][backend] Implementasi Stock Ledger append-only, soft-lock reservasi (FOR UPDATE + TTL) & hard deduct"
labels: ["type:feature", "type:security", "area:backend", "area:db", "priority:P0", "epic:2", "flow:A", "flow:B", "flow:C"]
milestone: "M2 Alur A + E"
---

## Konteks & Tujuan
Membangun mesin inventori inti berbasis **Stock Ledger append-only** sesuai ADR-002 (`docs/ARCHITECTURE.md`): memisahkan stok fisik dari stok terkunci sementara (`stock_reservations`), mencegah overselling dengan `SELECT ... FOR UPDATE` terurut (anti-deadlock), dan melepas otomatis antrean kedaluwarsa lewat TTL sweeper.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-05` (race condition overselling & double-deduct), `T-04` (qty negatif/overflow), `T-30` (modifikasi/hapus `stock_ledger`).
- **Referensi**: OWASP A04:2021 / OWASP **API6:2023** / OWASP ASVS L2 V11.1.

## Lingkup
- **Dikerjakan**:
  - Migrasi `0004_stock_ledger_immutability.sql`: trigger tolak `UPDATE`/`DELETE` pada `stock_ledger` + `CHECK (balance_after >= 0)`.
  - Paket `internal/stock` (`db/queries/stock.sql`): `ReserveStock` (`ORDER BY id FOR UPDATE`, tolak `409 INSUFFICIENT_STOCK`), `AdjustReservation`, `ReleaseOrderReservations`, `CommitHardDeduct` (`SALE_DEDUCT`, anti double-commit `409`), `RecordInboundReceipt` (`GRN_RECEIPT`), `TransferMergeStock` (`MERGE_OUT`/`MERGE_IN`).
  - Endpoint `POST /api/v1/stock/adjustments` (`OPNAME_ADJ` eksklusif `apoteker`, `[Idem]`) & `GET /api/v1/skus/{skuId}/ledger` (`apoteker`, `admin-uang`).
  - Background **TTL Sweeper** (tiap 1 menit) melepas reservasi kedaluwarsa, membatalkan order tak dibayar (`system_expired`), dan mencatat `audit_logs`.
- **TIDAK Dikerjakan**: Endpoint order Alur A/B/C yang memanggil layanan ini (#10, #12, #13).

## Rincian Tugas
- [ ] Buat migrasi `0004_stock_ledger_immutability.sql` dan query `sqlc` `db/queries/stock.sql`.
- [ ] Implementasikan `internal/stock/{service.go,sweeper.go,handler.go}` dengan penyinkronan atomik `skus.current_stock_cached`.
- [ ] Pastikan sweeper berhenti bersih via `context.Context` saat graceful shutdown.

## Kriteria Penerimaan
- [ ] 20 goroutine paralel memesan 1 unit pada SKU stok 5 -> **tepat 5 sukses** & **15 ditolak `409`**, 0 deadlock, 0 stok minus.
- [ ] `SUM(stock_ledger.qty_delta) == skus.current_stock_cached` selalu konsisten pasca operasi paralel.
- [ ] Reservasi lewat `expires_at` otomatis dilepas sweeper dalam <= 1 menit & tercatat di `audit_logs`; `CommitHardDeduct` ke-2 pada order sama ditolak `409`.

## Rencana Tes
- **Unit**: Uji pengurutan SKU anti-deadlock, validasi qty <= 0, dan logika TTL sweeper.
- **Integrasi**: Uji konkurensi tinggi (`-race`) 20+ transaksi paralel pada PostgreSQL 18.4.
- **Keamanan negatif**: Uji `UPDATE`/`DELETE` pada `stock_ledger` ditolak DB; non-Apoteker memanggil `POST /stock/adjustments` -> `403`.

## Dependensi
- #2 (`[EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database`)
- #3 (`[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS`)
- #5 (`[EPIC-1][backend] Bangun audit log append-only tamper-evident`)

## Estimasi & Definition of Done
- **Estimasi**: L (2–3 hari)
- **DoD**: Lint & tes konkurensi `-race` lolos 100%, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, dokumentasi ADR-002 konsisten, tanpa rahasia di commit.
