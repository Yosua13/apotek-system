---
title: "[EPIC-1][infra] Konfigurasi manajemen rahasia (secrets) & TLS jaringan lokal (Caddy) on-premise"
labels: ["type:security", "area:infra", "priority:P0", "epic:1"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Menutup temuan audit berupa berkas `.env` lokal berisi `GEMINI_API_KEY` tak terpakai sekaligus menyiapkan manajemen rahasia produksi (`*_FILE` / Docker Secrets, fail-fast) dan enkripsi **TLS 1.3** jaringan lokal apotek via reverse proxy Caddy sehingga cookie `Secure` dan `WSS` berjalan aman tanpa mengekspos PostgreSQL/Go ke LAN.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-17` (sniffing sesi di Wi-Fi apotek), `T-22` (HSTS & header keamanan SPA), `T-25` (kebocoran rahasia / `.env` sisa), `T-27` (port internal DB/API terekspos LAN), `T-28` (tidak ada TLS lokal Mini PC).
- **Referensi**: OWASP A02:2021, A05:2021 / OWASP ASVS L2 V6.4, V9.1, V14.1, V14.4.

## Lingkup
- **Dikerjakan**:
  - **Manajemen Rahasia**: dukungan `*_FILE` di `internal/platform/config` (menolak start di produksi jika rahasia < 32 byte atau berisi `CHANGE_ME`), `scripts/generate-secrets.sh` (`chmod 600`), `.gitleaks.toml`, serta prosedur pembersihan/rotasi `GEMINI_API_KEY` lokal.
  - **TLS Lokal (Caddy)**: `infra/caddy/Caddyfile` & `docker-compose.prod.yml` (hanya Caddy `:443`/`:80` terhubung LAN; `postgres` & `backend` terisolasi penuh di `apotek_internal`), redirect HTTP->HTTPS, header keamanan SPA (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `nosniff`), reverse proxy `/api/v1/*` & `WSS`, plus `scripts/setup-local-tls.sh` & panduan `docs/infra/LOCAL_TLS_SECRETS.md` (termasuk opsi WireGuard/Cloudflare Tunnel bila kurir mengakses dari luar LAN).
- **TIDAK Dikerjakan**: Hardening host OS Linux, firewall UFW & backup (dikerjakan di #19).

## Rincian Tugas
- [ ] Tambahkan loader `*_FILE` + validasi entropi rahasia produksi pada `internal/platform/config/config.go` dan buat `.gitleaks.toml` + `scripts/generate-secrets.sh`.
- [ ] Buat `infra/caddy/Caddyfile` dan `docker-compose.prod.yml` dengan Docker `secrets:` (tanpa expose port `5432`/`8080` ke LAN).
- [ ] Buat `scripts/setup-local-tls.sh` & panduan singkat `docs/infra/LOCAL_TLS_SECRETS.md` (pemasangan Internal CA di PC/tablet/TV/HP & rotasi rahasia).

## Kriteria Penerimaan
- [ ] Backend gagal start di `APP_ENV=production` jika rahasia kosong/pendek/placeholder; `gitleaks detect` menghasilkan 0 temuan.
- [ ] `http://apotek.local` redirect ke `https://apotek.local` (TLS 1.3), cookie `__Host-apotek_sid` dan `wss://.../api/v1/ws` berfungsi penuh.
- [ ] Port `5432` dan `8080` tidak dapat dijangkau dari host lain di LAN.

## Rencana Tes
- **Unit**: Uji config `*_FILE` & penolakan placeholder; `caddy validate`; `shellcheck`.
- **Integrasi**: Jalankan `docker-compose.prod.yml`, uji HTTPS `/healthz` + `WSS` + header keamanan SPA.
- **Keamanan negatif**: Uji TLS 1.0/1.1 ditolak; uji koneksi langsung ke `5432`/`8080` dari luar loopback gagal; uji `gitleaks`.

## Dependensi
- #1 (`[EPIC-0][infra] Restrukturisasi monorepo, Docker PostgreSQL 18.4, Makefile, .env.example & CI dasar`)
- #2 (`[EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database`)
- #4 (`[EPIC-1][backend] Terapkan validasi input, idempotency, rate limit/lockout, security headers, CORS & CSRF`)
- #6 (`[EPIC-1][backend] Bangun layanan upload foto aman & WebSocket Hub aman`)

## Estimasi & Definition of Done
- **Estimasi**: M (1,5–2 hari)
- **DoD**: `caddy validate`, `shellcheck`, `gitleaks`, dan uji HTTPS/WSS lokal lolos, tanpa kunci privat/rahasia di commit, `docs/infra/LOCAL_TLS_SECRETS.md` jelas.
