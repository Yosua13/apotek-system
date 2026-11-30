---
title: "[EPIC-1][backend] Terapkan validasi input, idempotency, rate limit/lockout, security headers, CORS & CSRF"
labels: ["type:security", "area:backend", "priority:P0", "epic:1"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Membangun seluruh lapisan pertahanan HTTP middleware pada server Go: validasi DTO ketat anti mass-assignment, penanganan error generik, `Idempotency-Key` anti double-submit, rate limiting & account lockout anti brute-force/DoS, security headers, CORS explicit allowlist, dan proteksi CSRF untuk cookie sesi.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-04` (manipulasi harga/qty & mass assignment), `T-05` (double-submit), `T-15` (brute force), `T-18` (SQLi), `T-19` (XSS), `T-20` (CSV/WA/PDF injection), `T-21` (CSRF), `T-22` (CORS/clickjacking/headers), `T-23` (DoS pencarian/endpoint), `T-24` (pesan error bocor).
- **Referensi**: OWASP A01, A03, A04, A05, A07:2021 / OWASP **API3, API4, API6, API8:2023** / OWASP ASVS L2 V2.2, V4.2.2, V5.1–V5.3, V7.4, V14.4, V14.5.

## Lingkup
- **Dikerjakan**:
  - **Validasi & Error (`internal/platform/httpx`)**: `DecodeJSONStrict` (`MaxBytesReader` 1 MiB, `DisallowUnknownFields()`, `validator/v10`), custom validators (`rack_code`, `sale_unit`, `idr_amount`, `safe_text` tanpa null byte/RTL override `\u202A-\u202E`), `SanitizeCSVCell` & `SanitizeWhatsAppLine`, `WriteError` envelope standar + `request_id`.
  - **Idempotency (`internal/platform/middleware/idempotency.go`)**: wajib `Idempotency-Key` (UUIDv4) pada mutasi kritis, cek `SHA-256(body)` (`409` bila payload beda), simpan respons 24 jam.
  - **Rate Limit & Lockout (`ratelimit.go` + `auth`)**: token-bucket `golang.org/x/time/rate` (login: 5/mnt per IP + 10/15 mnt per username; pencarian SKU: 60/mnt per user; upload: 10/mnt per user), ekstraksi IP hanya dari trusted loopback proxy; lockout DB 15 mnt setelah 5 gagal login + `POST /auth/users/{id}/unlock` (khusus `apoteker`).
  - **Headers, CORS & CSRF**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `CSP` API; CORS allowlist ketat (fail-fast jika `*`); validasi `X-CSRF-Token` (constant-time) + `Origin`/`Sec-Fetch-Site` pada seluruh mutasi.
- **TIDAK Dikerjakan**: CSP SPA pada reverse proxy Caddy (#7) dan frontend (#15).

## Rincian Tugas
- [ ] Implementasikan `internal/platform/httpx/{decode.go,validators.go,sanitize.go,errors.go}`.
- [ ] Buat query `sqlc` `db/queries/idempotency.sql` dan middleware `idempotency.go` (aman terhadap request paralel dengan kunci sama).
- [ ] Implementasikan middleware `ratelimit.go`, integrasi `failed_login_count`/`locked_until` + endpoint unlock Apoteker.
- [ ] Implementasikan middleware `security_headers.go`, `cors.go`, dan `csrf.go`, lalu pasang berurutan di router utama.

## Kriteria Penerimaan
- [ ] JSON dengan field ekstra (`{"qty":1,"role":"apoteker"}`) ditolak `400 UNKNOWN_FIELD`; mutasi tanpa `X-CSRF-Token` ditolak `403`.
- [ ] Login gagal 5x berturut mengunci akun 15 menit; percobaan ke-6/menit dari IP sama -> `429` dengan `Retry-After`; header `X-Forwarded-For` palsu tidak bisa mem-bypass limit.
- [ ] 10 request paralel dengan `Idempotency-Key` sama hanya mengeksekusi handler sekali; key sama dengan body berbeda -> `409`.
- [ ] Server menolak menyala jika `CORS_ALLOWED_ORIGINS` berisi `*`; error DB selalu dipetakan ke `500` generik + `request_id`.

## Rencana Tes
- **Unit**: Uji `DecodeJSONStrict`, `SanitizeCSVCell`/`SanitizeWhatsAppLine`, rate limiter, trusted IP, CORS, dan CSRF.
- **Integrasi**: Uji 5 gagal login -> lockout -> unlock Apoteker; uji 10 goroutine idempotency paralel di PostgreSQL.
- **Keamanan negatif**: Uji mass assignment, bypass `X-Forwarded-For`, preflight `Origin: https://evil.example`, mutasi `Sec-Fetch-Site: cross-site` (`403`), formula `=CMD|...`.

## Dependensi
- #2 (`[EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database`)
- #3 (`[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS`)

## Estimasi & Definition of Done
- **Estimasi**: L (2–3 hari)
- **DoD**: Lint & tes (`-race`) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrol di `docs/security/THREAT_MODEL.md` terverifikasi, tanpa rahasia di commit.
