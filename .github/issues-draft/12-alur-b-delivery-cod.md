---
title: "[EPIC-2][backend] Implementasi Alur B Delivery & COD (order telepon, klaim kurir atomik, bukti foto, saldo COD)"
labels: ["type:feature", "type:security", "area:backend", "area:db", "priority:P1", "epic:2", "flow:B"]
milestone: "M3 Alur C + B + D"
---

## Konteks & Tujuan
Mengimplementasikan **Alur B (Delivery & COD)** di sisi server: pencatatan order telepon oleh Kasir Delivery, klaim paket secara atomik oleh Kurir (anti double-claim), isolasi ketat data antar kurir (anti-BOLA + privasi UU PDP), bukti foto wajib saat `TERKIRIM`, pelacakan Saldo Menggantung COD berbasis ledger append-only, dan setoran COD ke Kasir Delivery.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-01` (BOLA/IDOR pesanan & foto antar kurir), `T-05` (double-claim & double-deduct), `T-09` (saldo COD & setoran palsu), `T-10`/`T-11` (foto bukti aman bebas EXIF), `T-31` (privasi alamat & nomor HP UU PDP).
- **Referensi**: OWASP A01, A04:2021 / OWASP **API1, API3, API6:2023** / OWASP ASVS L2 V4.2, V11.1.

## Lingkup
- **Dikerjakan**:
  - Migrasi `0007_delivery_cod_schema.sql`: `couriers` (1:1 dengan `users`), `delivery_orders`, `cod_balances` (append-only ledger + trigger anti `UPDATE`/`DELETE`), dan **PostgreSQL RLS** pada `delivery_orders` & `cod_balances`.
  - Paket `internal/delivery` (`db/queries/delivery.sql`):
    - `POST /api/v1/delivery/orders` (`kasir-delivery`, `[Idem]`): buat order `D-XXX` + soft-lock stok (TTL 24 jam).
    - `GET /api/v1/courier/orders` & `GET /api/v1/courier/orders/{id}` (`kurir`): identitas 100% dari sesi login; paket `siap_antar` menampilkan **nomor HP ter-masking** sebelum diklaim; paket milik kurir lain -> **`404`**.
    - `POST /api/v1/courier/orders/{id}/claim` (`kurir`, `[Idem]`): `SELECT ... FOR UPDATE`, bila sudah diklaim -> `409 ALREADY_CLAIMED`; broadcast `delivery.claimed`.
    - `POST /api/v1/courier/orders/{id}/deliver` (`kurir`, `[Idem]`): validasi kepemilikan + `proof_upload_id` valid milik kurir (`purpose=delivery_proof`), `CommitHardDeduct`, tambah `COD_COLLECTED (+total)` jika COD (atau langsung `selesai` jika Transfer), catat `audit_logs` & broadcast WS.
    - `GET /api/v1/courier/cod-balance` (`kurir`), `GET /api/v1/delivery/cod-balances` (`kasir-delivery`, `admin-uang`), dan `POST /api/v1/delivery/cod-settlements` (`kasir-delivery`, `[Idem]`: validasi tiap order milik kurir terkait, `terkirim`, `COD`, belum setor -> catat `COD_SETTLED (-total)` + status `selesai`).
- **TIDAK Dikerjakan**: Pelacakan GPS live eksternal.

## Rincian Tugas
- [ ] Buat migrasi `0007_delivery_cod_schema.sql` (trigger append-only `cod_balances` + RLS kurir) dan query `sqlc` `db/queries/delivery.sql`.
- [ ] Implementasikan `internal/delivery/{service.go,handler.go}` (tanpa parameter `courier_id` dari klien pada endpoint `/courier/*`).
- [ ] Integrasikan saldo COD menggantung ke perhitungan flag `pending_cod_warning` pada Alur E (#11).

## Kriteria Penerimaan
- [ ] Kurir A memanggil `GET /courier/orders/{id}` atau `POST .../deliver` milik Kurir B -> **`404 Not Found`**.
- [ ] 5 kurir paralel memanggil `POST /courier/orders/{id}/claim` -> **tepat 1 sukses (`200`)** & **4 gagal (`409`)**.
- [ ] `POST .../deliver` tanpa `proof_upload_id` atau memakai `upload_id` milik kurir lain ditolak `400`/`404`; nomor HP pada daftar `siap_antar` ter-masking.
- [ ] Setelah `POST /delivery/cod-settlements`, saldo COD kurir menjadi `0` dan percobaan setor ulang order sama ditolak `409`.

## Rencana Tes
- **Unit**: Uji masking nomor HP, state machine delivery, dan kalkulasi ledger COD.
- **Integrasi**: Uji E2E `create delivery -> ready -> claim (5 goroutine) -> upload bukti -> deliver -> settle COD` di PostgreSQL 18.4.
- **Keamanan negatif**: Uji BOLA antar kurir (`404`), uji RLS langsung di DB, uji `kurir` panggil `/cod-settlements` (`403`), uji `UPDATE`/`DELETE` `cod_balances` ditolak DB.

## Dependensi
- #3, #4, #5, #6 (EPIC-1 backend)
- #8 (`[EPIC-2][backend] Implementasi Stock Ledger`)
- #10 (`[EPIC-2][backend] Implementasi Alur A Penjualan Onsite & layanan realtime antrean TV/TTS`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Lint & tes (BOLA negatif, konkurensi `-race`, RLS) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/delivery/*` & `/courier/*` terverifikasi, tanpa rahasia di commit.
