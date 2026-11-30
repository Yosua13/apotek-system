---
title: "[EPIC-1][backend] Bangun layanan upload foto aman & WebSocket Hub aman (+ kredensial /display read-only)"
labels: ["type:security", "area:backend", "priority:P0", "epic:1", "flow:A", "flow:B"]
milestone: "M1 Fondasi & Keamanan Inti"
---

## Konteks & Tujuan
Menutup dua permukaan serangan kritis dari hasil audit frontend: (1) upload foto bukti kurir & kemasan obat yang saat ini memakai `FileReader.readAsDataURL` & `accept="image/*"` tanpa sanitasi, dan (2) sinkronisasi real-time yang saat ini memakai `BroadcastChannel` tanpa isolasi peran. Keduanya dibangun aman di server Go (`internal/platform/upload` + `internal/realtime` dengan `coder/websocket`).

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-01` (BOLA foto bukti kurir), `T-10` (upload SVG/polyglot/path traversal/file raksasa/decompression bomb), `T-11` (EXIF GPS pelanggan), `T-12` (WS tanpa auth & CSWSH), `T-13` (kebocoran event antar peran & paparan data di `/display`), `T-14` (flooding WS), `T-19` (XSS/TTS injection).
- **Referensi**: OWASP A01, A03, A04, A07:2021 / OWASP **API1, API2, API4, API8:2023** / OWASP ASVS L2 V3.4, V4.1, V12.1–V12.5, V13.1.

## Lingkup
- **Dikerjakan**:
  - **Upload Aman (`internal/platform/upload`)**:
    - `POST /api/v1/uploads` (`delivery_proof` oleh `kurir`, `sku_photo` oleh `apoteker`): maks 5 MiB, sniff magic bytes allowlist `JPEG`/`PNG`/`WebP` (tolak SVG/HTML/lainnya), cek dimensi <= `4096×4096` via `DecodeConfig`, **decode penuh + re-encode** untuk melucuti EXIF/GPS & payload polyglot, simpan nama UUIDv4 di `UPLOAD_DIR` luar webroot.
    - `GET /api/v1/uploads/{id}`: kontrol akses kepemilikan (kurir A akses foto kurir B -> `404`), header `X-Content-Type-Options: nosniff` & `CSP: default-src 'none'`.
  - **WebSocket Hub & `/display` (`internal/realtime` + `coder/websocket`)**:
    - Provisioning token perangkat TV (`POST /auth/display-devices` & `DELETE .../display-devices/{id}` oleh `apoteker`, simpan hash SHA-256) + `POST /display/ws-ticket` (one-time ticket 30 dtk agar token tidak tertulis di URL).
    - `WSS /api/v1/ws` (staf via cookie sesi + cek `Origin` ketat anti-CSWSH, room ditentukan server per peran + `courier:<id>`).
    - `WSS /api/v1/ws/display` (one-way push, tolak frame klien kode `1008`, validasi `queue_code` ketat `^[A-Z]-\d{3,4}$`).
    - Batas maks 5 koneksi/user, 10/IP, `SetReadLimit(4096)`, ping/pong 25 dtk, write timeout 5 dtk.
- **TIDAK Dikerjakan**: Pengaitan event bisnis Alur A–E (#10, #12, #13) dan integrasi klien React (#16, #17).

## Rincian Tugas
- [ ] Buat `db/queries/{uploads,display_devices}.sql` dan implementasikan `internal/platform/upload/{processor.go,storage.go,handler.go}`.
- [ ] Tambahkan `github.com/coder/websocket` & `golang.org/x/image/webp`; implementasikan `internal/realtime/{hub.go,ticket.go,handler.go}`.
- [ ] Pastikan `AcceptOptions.OriginPatterns` menggunakan allowlist eksplisit dari config (tanpa `*`).

## Kriteria Penerimaan
- [ ] Upload JPEG ber-EXIF GPS menghasilkan file tersimpan dengan **0 tag EXIF/GPS**; SVG ber-ekstensi `.jpg`, polyglot, dan file > 5 MiB ditolak `400`/`413`; nama `../../etc/passwd.jpg` diabaikan.
- [ ] Kurir A memanggil `GET /uploads/{id}` foto bukti Kurir B -> `404`.
- [ ] Handshake WS tanpa sesi atau `Origin: https://evil.example` ditolak `401`/`403`; pemakaian ulang one-time ticket `/ws/display` ditolak `401`.
- [ ] Event ke `role:admin-uang` tidak pernah diterima `role:kasir-onsite` maupun `display`; frame klien ke `/ws/display` memutus koneksi kode `1008`.

## Rencana Tes
- **Unit**: Uji image processor (EXIF strip, batas dimensi, tolak SVG/polyglot), Hub room isolation, regex `queue_code`, dan ticket TTL.
- **Integrasi**: Uji upload -> download & upgrade WS staf + `/display` via `httptest.Server` (`-race`).
- **Keamanan negatif**: Uji seluruh payload upload berbahaya, BOLA upload `404`, CSWSH, frame > 4 KiB, koneksi ke-6 per user ditolak, token `/display` ditolak di endpoint REST staf.

## Dependensi
- #3 (`[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS`)
- #4 (`[EPIC-1][backend] Terapkan validasi input, idempotency, rate limit/lockout, security headers, CORS & CSRF`)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: Lint & tes (`-race`, 0 goroutine leak) lolos, tanpa temuan `gosec`/`govulncheck` tingkat tinggi, kontrak `/uploads` & `/ws*` di `docs/ARCHITECTURE.md` terverifikasi, tanpa rahasia di commit.
