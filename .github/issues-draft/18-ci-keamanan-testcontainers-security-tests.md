---
title: "[EPIC-4][test] Bangun pipeline CI keamanan & suite tes integrasi + keamanan otomatis (testcontainers-go)"
labels: ["type:test", "type:security", "area:backend", "area:infra", "priority:P0", "epic:4", "flow:A", "flow:B", "flow:C", "flow:D", "flow:E"]
milestone: "M4 Integrasi, Hardening & Go-Live"
---

## Konteks & Tujuan
Membangun gerbang verifikasi otomatis menyeluruh sebelum Go-Live: (1) pipeline keamanan CI lintas bahasa & container, (2) tes integrasi penuh Alur A–E terhadap **PostgreSQL 18.4 nyata** via `testcontainers-go`, dan (3) tes keamanan negatif otomatis yang memverifikasi seluruh kontrol `T-01`–`T-30` di `docs/security/THREAT_MODEL.md`.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-01` s/d `T-26`, `T-30` (seluruh ancaman aplikasi & supply chain).
- **Referensi**: OWASP Top 10 (2021) A01–A09 / OWASP API Top 10 (2023) API1–API8 / OWASP ASVS L2.

## Lingkup
- **Dikerjakan**:
  - **Pipeline CI Keamanan (`.github/workflows/security.yml` + `.github/dependabot.yml` + `backend/.golangci.yml`)**: `golangci-lint`, `gosec` (fail >= MEDIUM/HIGH), `govulncheck`, `gitleaks`, `npm audit --audit-level=high`, `Trivy` (Dockerfile, compose & image, fail HIGH/CRITICAL), serta Dependabot mingguan (`gomod`, `npm`, `docker`, `github-actions`).
  - **Integrasi `testcontainers-go` (`backend/internal/testutil/pgcontainer.go`)**: menjalankan migrasi `goose`, 3 role DB (`apotek_app` untuk runtime, bukan superuser!), dan uji E2E penuh Alur A, B, C, D, E + merge SKU + WebSocket + verifikasi konsistensi `stock_ledger` & `audit.VerifyChain`.
  - **Tes Keamanan Negatif (`backend/internal/securitytest/`)**:
    1. RBAC matrix 9 peran + anonim + `/display` terhadap semua endpoint (`401`/`403`).
    2. BOLA/IDOR & RLS: Kurir A `GET /courier/orders/{id}` / `deliver` / `GET /uploads/{id}` milik Kurir B -> `404`.
    3. Blind Closing: kasir ditolak `/cash-reconciliations` (`403` + 0 baris RLS), response closing bebas total sistem, laporan `disahkan` immutable (`409`).
    4. Bypass 3-Way Matching -> `422 OVERBILLING_BLOCKED`; faktur duplikat -> `409`.
    5. Race condition paralel (`-race`): 20 goroutine rebutan stok 5 (0 oversell), 10 double-pay (1 hard deduct), 10 double-claim kurir (1 sukses), 10 double-GRN (1 sukses).
    6. SQLi di `?q=`, mass assignment, XSS/TTS injection, CSV formula injection.
    7. Upload berbahaya (SVG ber-script, polyglot, decompression bomb, >5 MB, path traversal) + cek 0 tag EXIF GPS.
    8. CSWSH (Origin asing ditolak), `/ws/display` kirim pesan (`1008`), CSRF tanpa token (`403`), brute force lockout (`429`).
    9. Audit log & Stock Ledger anti `UPDATE`/`DELETE` + deteksi tampering hash chain.
- **TIDAK Dikerjakan**: Pentest manual & runbook insiden (dikerjakan di #20).

## Rincian Tugas
- [ ] Buat `.github/workflows/security.yml`, `backend/.golangci.yml`, dan `.github/dependabot.yml`.
- [ ] Buat harness `testcontainers-go` (PostgreSQL `18.4-alpine` + role `apotek_app`) dan suite tes E2E Alur A–E (`//go:build integration`).
- [ ] Buat `backend/internal/securitytest/` mencakup seluruh 9 kategori tes negatif (beri prefix `TestT01_...` agar terlacak ke Threat Model) dan jalankan di CI (`make test-security`).

## Kriteria Penerimaan
- [ ] `security.yml` hijau dengan 0 temuan High/Critical pada `gosec`, `govulncheck`, `gitleaks`, `npm audit`, dan `Trivy`.
- [ ] `go test -tags=integration -race ./...` lolos 100% tanpa flaky test terhadap PostgreSQL 18.4 nyata (role `apotek_app`), mencakup seluruh kasus negatif spesifik (`Kurir A -> 404`, `non-Apoteker POST /skus -> 403`, `overbilling -> 422`, `20 goroutine stok 5 -> tepat 5 sukses`).

## Rencana Tes
- **Unit & Integrasi & Keamanan Negatif**: Seluruh 9 suite keamanan negatif + E2E Alur A–E otomatis berjalan pada setiap PR dan jadwal mingguan di CI.

## Dependensi
- #1, #7 (fondasi CI & secrets)
- #10, #11, #12, #13, #14 (seluruh domain EPIC-2)
- #15 (`[EPIC-3][frontend] Bangun API client, alur login/RBAC, hapus mock/localStorage, cleanup deps npm & CSP`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Seluruh job CI & `testcontainers-go` (`-race`) hijau, 0 temuan High/Critical, Dependabot aktif, tanpa rahasia di commit.
