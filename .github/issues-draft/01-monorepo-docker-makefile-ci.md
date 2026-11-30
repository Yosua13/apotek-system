---
title: "[EPIC-0][infra] Restrukturisasi monorepo, Docker PostgreSQL 18.4, Makefile, .env.example & CI dasar"
labels: ["type:chore", "area:infra", "area:db", "priority:P0", "epic:0"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Menata ulang repositori dari struktur flat di root menjadi monorepo (`/frontend`, `/backend`, `/docs`, `/scripts`), menyediakan PostgreSQL 18.4 + `pg_trgm` via Docker Compose, `Makefile`, `.env.example` khusus apotek (menggantikan sisa template `GEMINI_API_KEY`), serta CI GitHub Actions dasar (`docs/ARCHITECTURE.md` §2.1).

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-25` (`.env.example` sisa template), `T-26` (regresi CI & artefak template), `T-27` (PostgreSQL terekspos LAN `0.0.0.0:5432`), `T-32`.
- **Referensi**: OWASP A05:2021 / OWASP ASVS L2 V14.1, V14.2.

## Lingkup
- **Dikerjakan**: Pindahkan seluruh kode UI ke `/frontend` (`git mv`), perbarui `frontend/package.json` (`name: "apotek-frontend"`, hapus `--host=0.0.0.0` default), buat `docker-compose.yml` (`postgres:18.4-alpine` bind `127.0.0.1:5432`, init `pg_trgm`, network `apotek_internal`), `Makefile`, `.env.example` tanpa rahasia nyata, perbarui `.gitignore`, dan buat `.github/workflows/ci.yml` (`permissions: contents: read`, Go `vet`/`test -race`/`sqlc verify` + Frontend `tsc`/`build`/unit test).
- **TIDAK Dikerjakan**: Pembersihan dependensi npm & CSP (#15), pipeline security scanning lanjutan (#18), reverse proxy TLS Caddy (#7).

## Rincian Tugas
- [ ] Pindahkan file UI root ke `/frontend` via `git mv`; hapus `metadata.json` & sisa config AI Studio tak terpakai di `frontend/vite.config.ts`.
- [ ] Buat `docker-compose.yml` dengan `postgres:18.4-alpine`, `ports: ["127.0.0.1:5432:5432"]`, healthcheck `pg_isready`, dan `scripts/db/init-extensions.sql` (`CREATE EXTENSION IF NOT EXISTS pg_trgm;`).
- [ ] Ganti `.env.example` dengan variabel apotek (`APP_ENV`, `DB_*`, `CORS_ALLOWED_ORIGINS`, `UPLOAD_DIR`) ber-placeholder `CHANGE_ME_...`.
- [ ] Buat `Makefile` (`up`, `down`, `migrate-up`, `migrate-down`, `sqlc`, `test`, `lint`, `sec`) dan `.github/workflows/ci.yml`.

## Kriteria Penerimaan
- [ ] `npm run lint`, `npm run build`, dan `pharmacyLogic.test.ts` lulus dari `/frontend`.
- [ ] `docker compose up -d postgres` sehat pada PostgreSQL 18.4 dengan `pg_trgm` aktif dan hanya bind `127.0.0.1:5432`.
- [ ] `.env.example` bebas `GEMINI_API_KEY` dan `ci.yml` berjalan dengan `permissions: contents: read`.

## Rencana Tes
- **Unit**: Jalankan `pharmacyLogic.test.ts` pasca-pindah folder.
- **Integrasi**: Uji `docker compose up -d postgres` + query `similarity('parasetamol', 'paracetamol')` + eksekusi workflow CI.
- **Keamanan negatif**: Verifikasi `docker compose config` bebas password hardcoded & bebas `0.0.0.0:5432`; `git ls-files` bebas `.env`.

## Dependensi
- Tidak ada (issue pembuka).

## Estimasi & Definition of Done
- **Estimasi**: M (1,5–2 hari)
- **DoD**: Lint & tes lolos di CI, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, `README.md` & `docs/ARCHITECTURE.md` konsisten, tanpa rahasia di commit.
