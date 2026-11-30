---
title: "[EPIC-3][frontend] Bangun API client, alur login/RBAC, hapus mock/localStorage, cleanup deps npm & CSP"
labels: ["type:security", "area:frontend", "priority:P0", "epic:3"]
milestone: "M4 Integrasi, Hardening & Go-Live"
---

## Konteks & Tujuan
Menyiapkan fondasi integrasi frontend yang aman dan bersih sebelum seluruh layar dihubungkan ke backend: API client berbasis cookie `HttpOnly` + CSRF + `Idempotency-Key`, alur login personal menggantikan "SIAPA ANDA?" bebas-pilih, penghapusan tombol berbahaya `ULANG DATA` & penyimpanan `localStorage`, pembersihan dependensi npm sisa template (dan perbaikan konflik peer dep `esbuild`/`vite`), serta pengetatan CSP frontend.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-16` (shared account), `T-17` (token/data di `localStorage` & idle timeout), `T-19` (XSS), `T-21` (CSRF), `T-22` (CSP & clickjacking), `T-24` (pesan error aman), `T-26` (paket npm tak terpakai `express`/`@google/genai`/`dotenv`/konflik lockfile), `T-32` (tombol `ULANG DATA`).
- **Referensi**: OWASP A01, A03, A05, A06, A07:2021 / OWASP ASVS L2 V3.4, V4.2.2, V14.2, V14.4.

## Lingkup
- **Dikerjakan**:
  - **API Client (`frontend/src/api/{client,errors,types}.ts`)**: `fetch` dengan `credentials: 'include'`, `csrfToken` **in-memory only**, `Idempotency-Key` otomatis (`crypto.randomUUID()`), pemetaan kode error API ke toast `sonner` Bahasa Indonesia ramah non-teknis, redirect `401` ke `/login`, Vite dev proxy `/api`.
  - **Auth UI & Route Guard**: `LoginPage.tsx`, `useAuthStore.ts` (in-memory, boot via `GET /auth/me`), `<ProtectedRoute>` per peran di `App.tsx`, ubah `GANTI PERAN` di `PageShell.tsx` -> `KELUAR / GANTI STAF` (`POST /auth/logout`), idle auto-logout klien, menu "Kelola Akun Staf & Perangkat TV" di `ApotekerPage.tsx`, serta **hapus `HomePage` bebas-pilih, `resetDemoData()`, dan `localStorage` state persistence**.
  - **Cleanup Dependensi & CSP**: hapus `express`, `@google/genai`, `dotenv`, `lucide-react`, `motion`, `@types/express`, `tsx` dari `frontend/package.json`; pindahkan `@types/canvas-confetti` ke `devDependencies`; selesaikan konflik `esbuild`/`vite` & buat `package-lock.json` resmi (hapus `bun.lock` rusak); terapkan CSP ketat (`script-src 'self'; object-src 'none'; frame-ancestors 'none'; connect-src 'self' wss:`) di Caddy & verifikasi 0 `dangerouslySetInnerHTML`.
- **TIDAK Dikerjakan**: Penggantian mutasi halaman domain Alur A–E (#16) dan klien WebSocket (#17).

## Rincian Tugas
- [ ] Buat `frontend/src/api/{client,errors,types}.ts` + helper anti-double-click `useAsyncAction`.
- [ ] Buat `LoginPage.tsx`, `useAuthStore.ts`, `<ProtectedRoute>`, dan panel kelola user/device TV di `ApotekerPage.tsx`; hapus tombol `ULANG DATA` dan seluruh penulisan `localStorage`.
- [ ] Bersihkan `frontend/package.json`, regenerasi `package-lock.json` tanpa `--legacy-peer-deps`, uji `npm ci && npm audit` = 0 vulnerabilities.
- [ ] Verifikasi seluruh rute bebas error CSP di browser di bawah header CSP ketat.

## Kriteria Penerimaan
- [ ] Mengakses `/apoteker` atau `/kasir-onsite` tanpa login diarahkan ke `/login`; peran tak sesuai ditolak; `localStorage` kosong dari token maupun data transaksi.
- [ ] Semua mutasi lewat `apiClient` menyertakan `credentials: 'include'` dan `X-CSRF-Token`; tidak ada tombol `ULANG DATA`.
- [ ] `npm ci` dan `npm audit` di `/frontend` lolos tanpa `--legacy-peer-deps` dengan **0 vulnerabilities**, bebas paket sisa AI Studio (`express`, `@google/genai`, `dotenv`).
- [ ] 0 pelanggaran CSP di console browser dan 0 penggunaan `dangerouslySetInnerHTML`.

## Rencana Tes
- **Unit**: Uji `apiClient` (CSRF, `Idempotency-Key`, pemetaan error `401/403/409/422/429`) dan `<ProtectedRoute>`.
- **Integrasi**: Uji `login -> /me -> logout -> refresh -> /login` terhadap backend Go via Caddy CSP ketat.
- **Keamanan negatif**: Verifikasi `window.localStorage` tidak menyimpan token/kas; uji inline `<script>` & `<iframe>` diblokir CSP.

## Dependensi
- #1 (`[EPIC-0][infra] Restrukturisasi monorepo, Docker PostgreSQL 18.4, Makefile, .env.example & CI dasar`)
- #3 (`[EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS`)
- #4 (`[EPIC-1][backend] Terapkan validasi input, idempotency, rate limit/lockout, security headers, CORS & CSRF`)
- #7 (`[EPIC-1][infra] Konfigurasi manajemen rahasia (secrets) & TLS jaringan lokal (Caddy)`)

## Estimasi & Definition of Done
- **Estimasi**: L (2–3 hari)
- **DoD**: `npm ci`, `npm audit`, `tsc --noEmit`, `vite build`, dan tes lolos, 0 token di `localStorage`, CSP aktif tanpa error, tanpa rahasia di commit.
