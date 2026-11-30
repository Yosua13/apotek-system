---
title: "[EPIC-2][backend] Implementasi Alur A Penjualan Onsite & layanan realtime antrean TV/TTS (<1 detik)"
labels: ["type:feature", "area:backend", "area:db", "priority:P0", "epic:2", "flow:A"]
milestone: "M2 Alur A + E"
---

## Konteks & Tujuan
Mengimplementasikan penuh **Alur A (Penjualan Onsite)**: Pencatatan membuat order + soft-lock stok, Gudang picking urut kode rak + koreksi shortage, penandaan `SIAP BAYAR` yang memicu pemanggilan nomor antrean pada TV/Speaker `/display` dalam **< 1 detik** via WebSocket, hingga Kasir Onsite memproses bayar 2 klik (hard deduct) atau batal berjejak.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-04` (manipulasi harga/qty dari klien), `T-05` (overselling & double-payment), `T-08` (void tanpa jejak), `T-13` (kebocoran data sensitif ke `/display`), `T-19` (TTS speech injection).
- **Referensi**: OWASP A01, A03, A04:2021 / OWASP **API3, API5, API6:2023** / OWASP ASVS L2 V4.1, V5.3, V11.1.

## Lingkup
- **Dikerjakan**:
  - Migrasi `0005_sales_onsite_schema.sql`: `sale_orders`, `sale_items`, `queue_tickets`, dan `daily_queue_counters` (`A-001`, reset harian WIB).
  - Paket `internal/sales` (`db/queries/sales.sql`):
    - `POST /api/v1/sales/onsite` (`pencatatan`, `[Idem]`): harga 100% dari master SKU, panggil `stock.ReserveStock` (TTL 60 mnt), urut item per `rack_code`.
    - `GET /api/v1/warehouse/orders?status=menunggu_gudang`, `PATCH .../items/{itemId}/pick`, `POST .../items/{itemId}/shortage` (lepas selisih reservasi + hitung ulang total + catat Void Log), `POST .../ready` (`menunggu_gudang -> siap_bayar` / `siap_antar`) oleh `gudang`.
    - `GET /api/v1/sales/onsite?status=siap_bayar`, `POST .../pay` (`[Idem]`, `FOR UPDATE`, `CommitHardDeduct` -> `selesai`), `POST .../cancel` (`[Idem]`, hanya `siap_bayar`, alasan wajib -> `ReleaseOrderReservations` + Void Log), `POST .../recall` (rate-limited 1x/10 dtk) oleh `kasir-onsite`.
    - **Realtime & TV `/display`**: `GET /api/v1/display/queue` (khusus `display_device`, hanya `{queue_code, updated_at}` tanpa PII/harga/obat) + after-commit WebSocket broadcast (`order.created`, `order.ready_for_payment`, `queue.preparing`, `queue.called`, `queue.completed`, `sku.stock_changed`) dengan validasi regex `^[A-Z]-\d{3,4}$`.
- **TIDAK Dikerjakan**: Void pasca-bayar (diblokir, menunggu keputusan pertanyaan terbuka #3), UI React (#16, #17).

## Rincian Tugas
- [ ] Buat migrasi `0005_sales_onsite_schema.sql` dan query `sqlc` di `db/queries/sales.sql` (termasuk counter harian atomik).
- [ ] Implementasikan state machine Alur A di `internal/sales/{service.go,handler.go,display_handler.go}`.
- [ ] Hubungkan after-commit publisher ke `internal/realtime` (#6) agar rollback DB mengirim 0 event.

## Kriteria Penerimaan
- [ ] Pencatatan mengirim `{sku_id, qty: 2}` -> harga dihitung server, nomor `A-001` terbit, `reserved_stock` bertambah 2; payload berisi `unit_price_idr` ditolak `400`.
- [ ] Gudang tekan `SIAP BAYAR` -> frame `queue.called` diterima klien WS `/ws/display` dalam **< 200 ms** (target < 1 dtk) hanya berisi `queue_code`.
- [ ] Double-submit `POST /sales/onsite/{id}/pay` hanya memotong `stock_ledger` 1 kali; pembatalan order berstatus `selesai` ditolak `409`.
- [ ] Token `/display` yang mencoba memanggil `GET /sales/onsite` ditolak `401`/`403`.

## Rencana Tes
- **Unit**: Uji state machine, kalkulasi ulang pasca-shortage, pengurutan rak natural, dan after-commit dispatch.
- **Integrasi**: Uji E2E `create -> shortage -> ready -> terima WS /display (<200ms) -> pay` dan alur `cancel -> void-logs` di PostgreSQL 18.4.
- **Keamanan negatif**: Uji manipulasi harga/qty negatif, salah peran (`pencatatan` panggil `/pay` -> `403`), double-pay konkuren, dan isolasi payload `/display`.

## Dependensi
- #3, #4, #5, #6 (EPIC-1 backend)
- #8 (`[EPIC-2][backend] Implementasi Stock Ledger`)
- #9 (`[EPIC-2][backend] Implementasi Master Data SKU`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Lint & tes (`-race`, latensi WS < 1 dtk) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak Alur A & WS di `docs/ARCHITECTURE.md` terverifikasi, tanpa rahasia di commit.
