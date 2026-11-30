---
title: "[EPIC-3][frontend] Ganti BroadcastChannel dengan klien WebSocket real-time & integrasikan TV /display"
labels: ["type:feature", "type:security", "area:frontend", "priority:P0", "epic:3", "flow:A", "flow:B"]
milestone: "M4 Integrasi, Hardening & Go-Live"
---

## Konteks & Tujuan
Menghapus `BroadcastChannel` dan listener `storage` lama lalu menggantinya dengan klien WebSocket (`WSS /api/v1/ws` untuk 9 peran dan `WSS /api/v1/ws/display` untuk TV `/display`) berlatensi < 1 detik lintas perangkat LAN, dengan auto-reconnect + resync snapshot serta pengamanan ketat ucapan TTS Web Speech API.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-12` (WebSocket auth & CSWSH), `T-13` (isolasi event antar peran & data minimal TV `/display`), `T-19` (XSS / TTS speech injection di `/display`).
- **Referensi**: OWASP A01, A03:2021 / OWASP ASVS L2 V4.1, V5.3, V13.1.

## Lingkup
- **Dikerjakan**:
  - `frontend/src/realtime/wsClient.ts`: koneksi `WSS /api/v1/ws` (cookie `HttpOnly`, tanpa token di URL), exponential backoff reconnect (1s..15s), indikator status koneksi di `PageShell.tsx`, dan auto-resync REST snapshot pasca-reconnect.
  - Hubungkan event live ke halaman Gudang, Kasir Onsite, Kasir Delivery, Kurir, Pencatatan, Pembelian, Hutang, dan Admin Uang.
  - Refactor `DisplayPage.tsx` (`/display`): pairing satu kali token perangkat TV -> tukar `POST /display/ws-ticket` -> buka `WSS /ws/display` + snapshot `GET /display/queue`; ketatkan `formatQueueSpeechText` di `pharmacyLogic.ts` agar **hanya** mengucapkan `queue_code` yang cocok regex `^[A-Z]-\d{3,4}$` (tolak teks sembarang).
  - Pastikan 0 referensi `BroadcastChannel` tersisa.
- **TIDAK Dikerjakan**: Perubahan layout/palet warna 7-color layar TV.

## Rincian Tugas
- [ ] Buat `frontend/src/realtime/wsClient.ts` & hook `useRealtimeEvent`, lalu integrasikan ke halaman peran terkait.
- [ ] Refactor `DisplayPage.tsx` (pairing device token + one-time WS ticket + fallback resync) dan perketat regex `formatQueueSpeechText`.
- [ ] Verifikasi grep `BroadcastChannel` pada `/frontend/src` = 0 hasil.

## Kriteria Penerimaan
- [ ] Saat Gudang menekan `SIAP BAYAR` di perangkat A, nomor antrean muncul di TV `/display` + suara TTS dan di `/kasir-onsite` perangkat B dalam **< 1 detik** tanpa refresh.
- [ ] Putus jaringan sementara otomatis melakukan reconnect & menyinkronkan data terkini.
- [ ] `formatQueueSpeechText("A-001 <script>")` ditolak (mengembalikan string kosong, tidak diucapkan TTS); URL WS tidak mengandung query token.

## Rencana Tes
- **Unit**: Uji `formatQueueSpeechText` terhadap input berbahaya dan uji backoff `wsClient`.
- **Integrasi**: Uji 2 browser berbeda (Gudang -> TV `/display` & Kasir; Kurir -> Kasir Delivery) terhadap backend Go nyata.
- **Keamanan negatif**: Inspeksi Network DevTools memastikan 0 token di URL WS dan payload `/display` hanya memuat `queue_code`.

## Dependensi
- #6 (`[EPIC-1][backend] Bangun layanan upload foto aman & WebSocket Hub aman`)
- #10 (`[EPIC-2][backend] Implementasi Alur A Penjualan Onsite & layanan realtime antrean TV/TTS`)
- #12 (`[EPIC-2][backend] Implementasi Alur B Delivery & COD`)
- #15, #16 (EPIC-3 frontend API & integrasi)

## Estimasi & Definition of Done
- **Estimasi**: M (1,5–2 hari)
- **DoD**: `tsc --noEmit`, build, dan tes lolos, 0 `BroadcastChannel` tersisa, latensi TV/TTS terverifikasi < 1 detik, tanpa rahasia di commit.
