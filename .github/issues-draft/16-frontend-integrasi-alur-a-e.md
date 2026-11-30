---
title: "[EPIC-3][frontend] Integrasikan seluruh halaman Alur A–E frontend ke REST API backend"
labels: ["type:feature", "area:frontend", "priority:P0", "epic:3", "flow:A", "flow:B", "flow:C", "flow:D", "flow:E"]
milestone: "M4 Integrasi, Hardening & Go-Live"
---

## Konteks & Tujuan
Mengganti seluruh panggilan store mock Zustand (`usePharmacyStore.ts` + `mock.ts`) pada 9 halaman peran dengan panggilan REST API nyata backend Go untuk Alur A–E, sekaligus menutup celah UI hasil audit: pencarian 6.000 SKU pindah ke server, hapus dropdown bebas pilih kurir, ganti upload Data URL ke multipart `/uploads`, unduh PDF PO asli dari server, tambah kolom input harga faktur pada 3-Way Matching, dan hilangkan kalkulasi total sistem Blind Closing di browser kasir.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-01` (hapus dropdown pilih kurir), `T-03` (0 total sistem Blind Closing di browser kasir), `T-04` (hanya kirim `sku_id` & `qty` tanpa harga), `T-06` (input harga faktur + tangani `422 OVERBILLING_BLOCKED`), `T-10`/`T-11` (upload multipart `JPEG/PNG/WebP` <= 5 MB, hapus `readAsDataURL`), `T-23` (debounced server search `pg_trgm`).
- **Referensi**: OWASP A01, A04:2021 / OWASP ASVS L2 V4.1, V4.2, V12.1.

## Lingkup
- **Dikerjakan**:
  - **Alur A & Master SKU**: `PencatatanPage` (server search debounced 200 ms `GET /skus`, `POST /sales/onsite`), `GudangPage` (pesanan urut rak, pick/shortage/ready), `KasirOnsitePage` (bayar 2 klik, batal, Blind Closing tanpa hitung sistem), `ApotekerPage` (CRUD + edit harga/minStock, warning `409 SIMILAR_SKU_FOUND`, **UI Merge 2 SKU eksisting**).
  - **Alur E**: `AdminUangPage` (`GET /cash-reconciliations`, `GET /audit/void-logs`, `POST .../approve` immutable).
  - **Alur B**: `KasirDeliveryPage` (order delivery, saldo COD, setoran COD, Blind Closing), `KurirPage` (**hapus `<select id="select-courier">`**, ambil paket dari sesi login, upload foto bukti via `POST /uploads` multipart `accept="image/jpeg,image/png,image/webp"`).
  - **Alur C & D**: `ApotekerPage` (persetujuan Auto-Defekta), `PembelianPage` (PO1, Draft PO2, ekspor WA & **unduh PDF asli** dari server), `GudangPage` (terima PO & konversi editable), `HutangPage` (**tambahkan input `invoicePricePerBox`** di tabel 3-Way Matching, sinkron `PUT /invoice-match`, `POST /ttf` + error `422`, kalender jatuh tempo & `Tandai Lunas`).
  - Hapus bersih `src/store/usePharmacyStore.ts`, `src/data/mock.ts`, dan `fuse.js` setelah migrasi selesai.
- **TIDAK Dikerjakan**: Klien WebSocket & TV `/display` (#17).

## Rincian Tugas
- [ ] Buat modul service `frontend/src/api/{catalog,sales,delivery,purchasing,payable,cashclose,audit,uploads}.ts`.
- [ ] Refactor seluruh 9 halaman peran + `MedicineVisual.tsx` (render `/api/v1/uploads/{id}`) dengan loading/empty/error states kontras tinggi bagi pengguna non-teknis.
- [ ] Hapus `usePharmacyStore.ts`, `mock.ts`, dan dependensi `fuse.js`.

## Kriteria Penerimaan
- [ ] Seluruh 5 alur A–E berjalan end-to-end di browser terhadap backend Go + PostgreSQL nyata tanpa data mock.
- [ ] `KurirPage` tidak memiliki dropdown pilih kurir; upload foto memakai `multipart/form-data` (0 `readAsDataURL` tersisa); `PembelianPage` mengunduh berkas `.pdf` asli; `HutangPage` mendukung edit kuantitas & harga faktur.
- [ ] Pada `KasirOnsitePage` & `KasirDeliveryPage`, tab Network DevTools membuktikan 0 data total sistem pernah diterima browser kasir.

## Rencana Tes
- **Unit**: Uji komponen kritis (3-Way Matching qty+harga, Blind Closing tanpa angka sistem, validasi upload klien).
- **Integrasi**: Uji E2E manual/otomatis seluruh Alur A–E terhadap stack lokal Docker.
- **Keamanan negatif**: Verifikasi payload `POST /sales/onsite` bebas harga; verifikasi 0 `readAsDataURL`, 0 `mock.ts`, 0 `localStorage` state di codebase.

## Dependensi
- #6, #9, #10, #11, #12, #13, #14 (seluruh API backend EPIC-2 & upload)
- #15 (`[EPIC-3][frontend] Bangun API client, alur login/RBAC, hapus mock/localStorage, cleanup deps npm & CSP`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: `tsc --noEmit`, `vite build`, dan tes lolos, seluruh 9 halaman terhubung API nyata, tanpa mock/rahasia di commit.
