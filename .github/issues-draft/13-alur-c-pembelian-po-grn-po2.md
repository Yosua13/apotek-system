---
title: "[EPIC-2][backend] Implementasi Alur C Pembelian (Auto-Defekta, Approval Apoteker, PO1, GRN konversi & Auto PO2)"
labels: ["type:feature", "area:backend", "area:db", "priority:P1", "epic:2", "flow:C"]
milestone: "M3 Alur C + B + D"
---

## Konteks & Tujuan
Mengimplementasikan **Alur C (Pembelian & Penerimaan Barang)**: Auto-Defekta untuk stok di bawah minimum, approval/revisi Apoteker, penerbitan PO1 per supplier, penerimaan parsial Gudang dengan konversi satuan box editable yang teraudit ketat, pencatatan GRN ke Stock Ledger, pembuatan otomatis Draft PO2 atas kekurangan barang, serta ekspor teks WhatsApp & PDF PO yang aman.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-07` (penyalahgunaan edit konversi satuan box di Gudang), `T-05` (penerimaan GRN ganda pada PO sama), `T-02` (bypass approval Apoteker), `T-20` (injeksi teks WhatsApp & PDF PO), `T-04` (qty diterima > dipesan / negatif).
- **Referensi**: OWASP A01, A03, A04:2021 / OWASP **API5, API6:2023** / OWASP ASVS L2 V4.1, V5.2, V11.1.

## Lingkup
- **Dikerjakan**:
  - Migrasi `0008_purchasing_schema.sql`: `defekta_batches`, `defekta_items`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items` (`CHECK received_boxes <= ordered_boxes`, `units_per_box_used BETWEEN 1 AND 1000`).
  - Paket `internal/purchasing` (`db/queries/purchasing.sql`):
    - `GET /purchasing/defekta`, `POST /purchasing/defekta/refresh`, `POST .../approve`, `POST .../revise` (eksklusif `apoteker`).
    - `GET /purchasing/orders`, `POST /purchasing/orders/from-defekta` (`pembelian`, `[Idem]`, wajib status `disetujui`, pecah per supplier -> `PO1-YYYY-NNN`), `POST /purchasing/orders/{poId}/issue-po2` (`pembelian`, `[Idem]`).
    - `GET /purchasing/orders/{poId}/export?format=whatsapp|pdf` (`pembelian`, `apoteker`): teks WA tersanitasi (`SanitizeWhatsAppLine`) dan PDF asli server-side (`fpdf`/`maroto`, tanpa HTML rendering).
    - `POST /purchasing/orders/{poId}/receive` (`gudang`, `[Idem]`): kunci PO (`FOR UPDATE`), validasi `status == 'diterbitkan'`, tambah stok lewat `stock.RecordInboundReceipt`, catat `CONVERSION_OVERRIDE` ke `audit_logs` bila `units_per_box_used != default` (perubahan standar permanen dikontrol kebijakan Apoteker), auto-buat `Draft PO2` bila kurang, siapkan hook untuk `payable.CreateDraftFromGRN` (#14), dan broadcast WS `purchasing.grn_created`.
- **TIDAK Dikerjakan**: 3-Way Matching & penerbitan TTF (dikerjakan di #14).

## Rincian Tugas
- [ ] Buat migrasi `0008_purchasing_schema.sql` dan query `sqlc` `db/queries/purchasing.sql`.
- [ ] Implementasikan `internal/purchasing/{service.go,exporter.go,handler.go}` dengan validasi status ketat dan audit konversi.

## Kriteria Penerimaan
- [ ] Pembelian mencoba menerbitkan PO dari Defekta belum disetujui -> ditolak `409`.
- [ ] Penerimaan parsial (pesan 5 Box, datang 3 Box, konversi diubah 10 -> 12): stok bertambah `36` di `stock_ledger`, `Draft PO2` otomatis dibuat untuk sisa `2 Box` + memo, dan `CONVERSION_OVERRIDE` tercatat di `audit_logs`.
- [ ] Penerimaan ulang PO yang sudah diterima ditolak `409`; `export?format=pdf` menghasilkan berkas `application/pdf` valid (`%PDF-`) dengan teks tersanitasi.

## Rencana Tes
- **Unit**: Uji pengelompokan supplier, kalkulasi konversi & sisa PO2, sanitasi WA, dan generator PDF.
- **Integrasi**: Uji E2E `Auto-Defekta -> Approve -> PO1 -> Terima Parsial + Edit Konversi -> GRN + Auto Draft PO2 -> Terbit PO2`.
- **Keamanan negatif**: Uji non-Apoteker approve defekta (`403`), `received_boxes > ordered_boxes` (`400`), `units_per_box_used = 0` (`400`), dan karakter kontrol/RTL override di memo pada ekspor WA/PDF.

## Dependensi
- #3, #4, #5 (EPIC-1 backend)
- #8 (`[EPIC-2][backend] Implementasi Stock Ledger`)
- #9 (`[EPIC-2][backend] Implementasi Master Data SKU`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Lint & tes lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/purchasing/*` terverifikasi, tanpa rahasia di commit.
