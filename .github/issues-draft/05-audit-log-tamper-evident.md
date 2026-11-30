---
title: "[EPIC-1][backend] Bangun audit log append-only tamper-evident (hash chain SHA-256) & Void log"
labels: ["type:security", "area:backend", "area:db", "priority:P0", "epic:1"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Menutup risiko utama *insider threat* pada apotek beromzet ±Rp 52 juta/hari dengan layanan `audit_logs` **append-only** dan **tamper-evident** berbasis rantai hash SHA-256 (`prev_hash` -> `entry_hash`), lengkap dengan tampilan Void Log (pembatalan kasir & koreksi shortage gudang) bagi Admin Uang dan Apoteker.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-07` (audit perubahan konversi), `T-08` (void tanpa jejak), `T-16` (akuntabilitas personal), `T-30` (modifikasi/penghapusan audit log).
- **Referensi**: OWASP A09:2021 / OWASP ASVS L2 V7.2, V7.3.

## Lingkup
- **Dikerjakan**:
  - Trigger PostgreSQL `0003_audit_immutability.sql` yang menolak keras `UPDATE` dan `DELETE` pada `audit_logs`.
  - Paket `internal/audit`: `Record(ctx, tx, event)` dalam transaksi bisnis yang sama dengan `pg_advisory_xact_lock` + canonical JSON + `SHA-256(prev_hash || payload)`, serta `VerifyChain(ctx)`.
  - Endpoint `GET /api/v1/audit/logs`, `GET /api/v1/audit/void-logs`, dan `GET /api/v1/audit/verify` (eksklusif `apoteker` & `admin-uang`).
- **TIDAK Dikerjakan**: Pengiriman notifikasi alert eksternal (dikerjakan di #19).

## Rincian Tugas
- [ ] Buat migrasi `0003_audit_immutability.sql` (trigger `BEFORE UPDATE OR DELETE ON audit_logs`) dan query `sqlc` di `db/queries/audit.sql`.
- [ ] Implementasikan `internal/audit/{service.go,verify.go,handler.go}` dengan serialisasi kanonik deterministik dan redaksi field sensitif pada `metadata_json`.
- [ ] Pastikan `GET /audit/void-logs` memfilter aksi `ORDER_CANCELLED` & `ORDER_SHORTAGE_ADJUSTED` dengan paginasi.

## Kriteria Penerimaan
- [ ] 50 goroutine paralel menulis audit log menghasilkan rantai 50 baris utuh (`GET /audit/verify` -> `valid: true`).
- [ ] Simulasi manipulasi 1 byte pada `metadata_json` langsung terdeteksi oleh `GET /audit/verify` (`valid: false`, `broken_at_id`).
- [ ] Peran `kasir-onsite`, `gudang`, atau `kurir` memanggil `GET /audit/logs` ditolak `403`.

## Rencana Tes
- **Unit**: Uji canonical JSON & kalkulasi SHA-256 hash chain.
- **Integrasi**: Uji 50 konkurensi paralel `Record` + `VerifyChain` pada PostgreSQL 18.4.
- **Keamanan negatif**: Uji `UPDATE`/`DELETE` ditolak trigger DB; uji tampering 1 byte terdeteksi; uji akses non-Apoteker/Admin Uang -> `403`.

## Dependensi
- #2 (`[EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database`)
- #3 (`[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS`)

## Estimasi & Definition of Done
- **Estimasi**: M (1,5–2 hari)
- **DoD**: Lint & tes (`-race`) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, daftar kode aksi audit terdokumentasi, tanpa rahasia di commit.
