---
title: "[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS"
labels: ["type:security", "area:backend", "area:db", "priority:P0", "epic:1"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Membangun fondasi identitas dan kontrol akses berlapis (server + database): pemisahan 3 role PostgreSQL (`apotek_migrator`, `apotek_app`, `apotek_backup`), PostgreSQL Row-Level Security (RLS), autentikasi personal Argon2id dengan sesi server-side cookie `HttpOnly; Secure; SameSite=Strict` (ADR-001), dan middleware RBAC **deny-by-default** + primitif anti-BOLA.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-01` (BOLA kurir), `T-02` (eskalasi peran / bypass UI), `T-03` (isolasi Blind Closing), `T-15` (password lemah), `T-16` (shared account), `T-17` (pencurian sesi / perangkat hilang), `T-30` (DB privilege `audit_logs`/`stock_ledger`), `T-31` (UU PDP).
- **Referensi**: OWASP A01:2021, A07:2021 / OWASP **API1:2023**, **API2:2023**, **API5:2023** / OWASP ASVS L2 V2.1, V2.4, V3.2–V3.5, V4.1, V4.2.

## Lingkup
- **Dikerjakan**:
  - **DB Roles & RLS**: `scripts/db/init-roles.sql` & migrasi `0002_db_roles_rls.sql` (`apotek_app` `NOBYPASSRLS`, tanpa DDL, hanya `SELECT/INSERT` pada `audit_logs` & `stock_ledger`; `apotek_backup` read-only) + helper `database.WithActorTx(ctx, actor, fn)` (`SET LOCAL app.user_id/role/courier_id`).
  - **Auth & Sesi (`internal/auth`)**: Argon2id (`m=64 MiB, t=3, p=2`, constant-time verify + dummy hash anti user enumeration), kebijakan passphrase min 10 karakter (tolak daftar sandi umum), sesi DB (`SHA-256(token)`), cookie `__Host-apotek_sid`, idle timeout per peran (15/30/45 mnt) + absolute 12 jam, instant revocation.
  - **Endpoint**: `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/users`, `PATCH /auth/users/{id}/status` (khusus `apoteker`, menonaktifkan akun + revoke seluruh sesi seketika).
  - **RBAC Deny-by-Default & Anti-BOLA**: `auth.RequireRoles(...)`, `TestAllAPIRoutesDeclareRBAC` (`chi.Walk` fail-closed), dan helper `RequireCourierOwnership` (`404` bila bukan miliknya).
- **TIDAK Dikerjakan**: Rate limit/lockout (#4), token perangkat `/display` (#6), UI login frontend (#15).

## Rincian Tugas
- [ ] Buat migrasi role DB & RLS + helper `internal/platform/database/rls.go` (`set_config(..., true)` terparameterisasi).
- [ ] Implementasikan `internal/auth/{password.go,session.go,handler.go}` dan query `sqlc` di `db/queries/auth.sql`.
- [ ] Implementasikan `internal/auth/{roles.go,middleware.go,policy.go}` + `TestAllAPIRoutesDeclareRBAC` agar route baru tanpa kebijakan peran gagal di tes.
- [ ] Kembalikan `csrf_token` unik terikat sesi pada `/auth/login` & `/auth/me`; pesan login gagal selalu generik dan identik.

## Kriteria Penerimaan
- [ ] Koneksi `apotek_app` gagal dengan `permission denied` saat mencoba `DROP TABLE`, `DELETE FROM audit_logs`, atau `UPDATE stock_ledger`.
- [ ] Setelah `POST /auth/logout` atau `PATCH /auth/users/{id}/status` (`is_active: false`), cookie lama langsung ditolak `401`.
- [ ] Staf non-Apoteker memanggil `POST /auth/users` -> `403`; request tanpa sesi -> `401`; header palsu `X-Role: apoteker` diabaikan total.
- [ ] Menambahkan route `/api/v1/*` tanpa `RequireRoles` menggagalkan `TestAllAPIRoutesDeclareRBAC`.

## Rencana Tes
- **Unit**: Uji Argon2id, validasi passphrase, timeout per peran, table-driven RBAC 9 peran + anonim, dan `RequireCourierOwnership`.
- **Integrasi**: Uji 3 koneksi role DB + siklus `login -> /me -> logout -> 401` + revokasi user instan di PostgreSQL 18.4.
- **Keamanan negatif**: Uji `UPDATE/DELETE` pada `audit_logs`/`stock_ledger` via `apotek_app`; uji timing/pesan error identik username tak ada vs password salah; uji cookie ter-tamper -> `401`.

## Dependensi
- #2 (`[EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Lint & tes (`-race`) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/auth/*` & RLS di `docs/ARCHITECTURE.md` terverifikasi, tanpa rahasia di commit.
