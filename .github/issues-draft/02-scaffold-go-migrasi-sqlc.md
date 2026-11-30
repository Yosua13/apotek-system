---
title: "[EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database"
labels: ["type:chore", "area:backend", "area:db", "priority:P0", "epic:0"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Membangun kerangka backend Go `1.25.4` (modular monolith: `chi`, `pgx/v5`, `log/slog` terredaksi, health check, graceful shutdown, `Dockerfile` non-root) sekaligus fondasi migrasi `pressly/goose`, query type-safe `sqlc`, dan skema inti database sesuai ERD `docs/ARCHITECTURE.md` §2.2 & §3.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-18` (SQL injection), `T-24` (kebocoran rahasia/PII di log & pesan error), `T-23` (timeout HTTP), `T-04` (constraint rupiah/qty negatif), `T-32` (guard seed dev).
- **Referensi**: OWASP A03:2021, A05:2021, A09:2021 / OWASP ASVS L2 V5.3.4, V7.1, V7.4, V14.1.

## Lingkup
- **Dikerjakan**: `backend/go.mod` (`go 1.25.4`), `cmd/{api,migrator,seed}`, `internal/platform/{config,logger,database,httpserver}`, `/healthz` & `/readyz`, HTTP timeouts defensif (`ReadHeaderTimeout: 5s`, `ReadTimeout: 15s`, `WriteTimeout: 30s`), `backend/Dockerfile` multi-stage non-root, `db/sqlc.yaml`, dan migrasi inti `0001_init_core_schema.sql` (`roles` + seed 9 peran, `users`, `sessions`, `display_devices`, `suppliers`, `uploads`, `skus` + GIN `pg_trgm`, `sku_aliases` + GIN `pg_trgm`, `sku_unit_conversions`, `stock_ledger`, `stock_reservations`, `idempotency_keys`, `audit_logs`).
- **TIDAK Dikerjakan**: Autentikasi/RBAC/RLS (#3), tabel transaksi Alur A–E lanjutan (dibuat di masing-masing issue EPIC-2).

## Rincian Tugas
- [ ] Inisialisasi `backend/go.mod` (`chi/v5`, `pgx/v5`, `goose/v3`), `internal/platform/config` (fail-fast), dan `internal/platform/logger` (`slog` JSON dengan redaksi otomatis `password`, `token`, `cookie`, `authorization`, `phone`, `address`).
- [ ] Implementasikan `internal/platform/httpserver` (`RequestID`, safe `Recoverer` tanpa stack trace, `/healthz`, `/readyz`) + `cmd/api` dengan graceful shutdown `SIGINT`/`SIGTERM`.
- [ ] Siapkan `cmd/migrator` (embed SQL `goose`), `db/sqlc.yaml` (`pgx/v5`), dan `0001_init_core_schema.sql` (`bigint >= 0` untuk seluruh rupiah, indeks `gin_trgm_ops`).
- [ ] Buat `cmd/seed` yang wajib menolak berjalan bila `APP_ENV=production`, serta `backend/Dockerfile` non-root.

## Kriteria Penerimaan
- [ ] `GET /healthz` -> `200`; `GET /readyz` -> `200` saat DB sehat & `503` generik (tanpa detail SQL) saat DB mati.
- [ ] Siklus `make migrate-up` -> `migrate-down` -> `migrate-up` dan `sqlc verify` lulus bersih pada PostgreSQL 18.4.
- [ ] Log JSON mengganti field `password`/`cookie`/`token` dengan `[REDACTED]`; `cmd/seed` gagal jika `APP_ENV=production`.

## Rencana Tes
- **Unit**: Uji config fail-fast, redaksi `slog`, safe recoverer, dan guard `APP_ENV=production` di `cmd/seed`.
- **Integrasi**: Uji migrasi `up/down/up`, `/readyz`, dan graceful shutdown terhadap PostgreSQL 18.4.
- **Keamanan negatif**: Uji `INSERT` rupiah negatif ditolak `CHECK` DB; uji panic route mengembalikan `500` tanpa stack trace.

## Dependensi
- #1 (`[EPIC-0][infra] Restrukturisasi monorepo, Docker PostgreSQL 18.4, Makefile, .env.example & CI dasar`)

## Estimasi & Definition of Done
- **Estimasi**: L (2–3 hari)
- **DoD**: `go vet`, `golangci-lint`, `sqlc verify`, dan `go test -race ./...` lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, dokumentasi diperbarui, tanpa rahasia di commit.
