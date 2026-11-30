# Backlog Implementasi — Sistem Digitalisasi Apotek

Dokumen ini merangkum seluruh **20 issue** terpadu (dipadatkan dari 5 Epic dan 4 Milestone, rata-rata 1,5–3 hari/issue) untuk implementasi backend Go, keamanan aplikasi, integrasi frontend, dan hardening Mini PC on-premise. Draft lengkap tiap issue tersimpan di `.github/issues-draft/`.

---

## 1. Ringkasan Jumlah Issue per Epic & Prioritas

| Epic | P0 (Kritis) | P1 (Tinggi) | P2 (Normal) | Total | Milestone Utama |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **EPIC 0 — Fondasi** | 2 | 0 | 0 | **2** | M1 Fondasi & Keamanan Inti |
| **EPIC 1 — Keamanan Inti** | 5 | 0 | 0 | **5** | M1 Fondasi & Keamanan Inti |
| **EPIC 2 — Domain Bisnis (Alur A–E)** | 4 | 3 | 0 | **7** | M2 Alur A + E, M3 Alur C + B + D |
| **EPIC 3 — Integrasi Frontend** | 3 | 0 | 0 | **3** | M4 Integrasi, Hardening & Go-Live |
| **EPIC 4 — Operasional & Verifikasi** | 2 | 1 | 0 | **3** | M4 Integrasi, Hardening & Go-Live |
| **TOTAL** | **16** | **4** | **0** | **20** | — |

---

## 2. Daftar Lengkap Backlog

| No | Judul Issue | Epic | Prioritas | Estimasi | Milestone | Dependensi |
| :---: | :--- | :---: | :---: | :---: | :--- | :--- |
| #1 | [EPIC-0][infra] Restrukturisasi monorepo, Docker PostgreSQL 18.4, Makefile, .env.example & CI dasar | EPIC 0 | P0 | M | M1 | — |
| #2 | [EPIC-0][backend] Scaffold server Go, migrasi goose, sqlc & skema inti database | EPIC 0 | P0 | L | M1 | #1 |
| #3 | [EPIC-1][backend] Implementasi autentikasi Argon2id, sesi HttpOnly, RBAC deny-by-default & PostgreSQL RLS | EPIC 1 | P0 | L | M1 | #2 |
| #4 | [EPIC-1][backend] Terapkan validasi input, idempotency, rate limit/lockout, security headers, CORS & CSRF | EPIC 1 | P0 | L | M1 | #2, #3 |
| #5 | [EPIC-1][backend] Bangun audit log append-only tamper-evident (hash chain SHA-256) & Void log | EPIC 1 | P0 | M | M1 | #2, #3 |
| #6 | [EPIC-1][backend] Bangun layanan upload foto aman & WebSocket Hub aman (+ kredensial /display read-only) | EPIC 1 | P0 | L | M1 | #3, #4 |
| #7 | [EPIC-1][infra] Konfigurasi manajemen rahasia (secrets) & TLS jaringan lokal (Caddy) on-premise | EPIC 1 | P0 | M | M1 | #1, #2, #4, #6 |
| #8 | [EPIC-2][backend] Implementasi Stock Ledger append-only, soft-lock reservasi (FOR UPDATE + TTL) & hard deduct | EPIC 2 | P0 | L | M2 | #2, #3, #5 |
| #9 | [EPIC-2][backend] Implementasi Master Data SKU (pg_trgm, alias, merge SKU) & CLI impor 6.000 SKU | EPIC 2 | P0 | L | M2 | #3, #4, #5, #6, #8 |
| #10 | [EPIC-2][backend] Implementasi Alur A Penjualan Onsite & layanan realtime antrean TV/TTS (<1 detik) | EPIC 2 | P0 | L | M2 | #3, #4, #5, #6, #8, #9 |
| #11 | [EPIC-2][backend] Implementasi Alur E Rekap Kas Blind Closing & Rekonsiliasi Admin Uang | EPIC 2 | P0 | M | M2 | #3, #4, #5, #10 |
| #12 | [EPIC-2][backend] Implementasi Alur B Delivery & COD (order telepon, klaim kurir atomik, bukti foto, saldo COD) | EPIC 2 | P1 | L | M3 | #3, #4, #5, #6, #8, #10 |
| #13 | [EPIC-2][backend] Implementasi Alur C Pembelian (Auto-Defekta, Approval Apoteker, PO1, GRN konversi & Auto PO2) | EPIC 2 | P1 | L | M3 | #3, #4, #5, #8, #9 |
| #14 | [EPIC-2][backend] Implementasi Alur D Hutang (Draft Hutang GRN, 3-Way Matching, Blokir/Cetak TTF & Jatuh Tempo) | EPIC 2 | P1 | L | M3 | #3, #4, #5, #13 |
| #15 | [EPIC-3][frontend] Bangun API client, alur login/RBAC, hapus mock/localStorage, cleanup deps npm & CSP | EPIC 3 | P0 | L | M4 | #1, #3, #4, #7 |
| #16 | [EPIC-3][frontend] Integrasikan seluruh halaman Alur A–E frontend ke REST API backend | EPIC 3 | P0 | L | M4 | #6, #9–#15 |
| #17 | [EPIC-3][frontend] Ganti BroadcastChannel dengan klien WebSocket real-time & integrasikan TV /display | EPIC 3 | P0 | M | M4 | #6, #10, #12, #15, #16 |
| #18 | [EPIC-4][test] Bangun pipeline CI keamanan & suite tes integrasi + keamanan otomatis (testcontainers-go) | EPIC 4 | P0 | L | M4 | #1, #7, #10–#15 |
| #19 | [EPIC-4][infra] Implementasi backup terenkripsi + uji restore, hardening Mini PC & monitoring dasar | EPIC 4 | P0 | L | M4 | #1, #3, #5, #6, #7 |
| #20 | [EPIC-4][security] Susun checklist penetration test pra-Go-Live & runbook respons insiden | EPIC 4 | P1 | M | M4 | #18, #19 |

---

## 3. Diagram Urutan Pengerjaan (Roadmap & Dependensi)

```mermaid
flowchart TD
    subgraph M1["M1: Fondasi & Keamanan Inti (EPIC 0 & EPIC 1)"]
        I1["#1 Monorepo, Docker PG & CI"] --> I2["#2 Scaffold Go, Goose & sqlc"]
        I2 --> I3["#3 Auth, RBAC & PostgreSQL RLS"]
        I3 --> I4["#4 Validasi, Idempotency, Rate Limit & CSRF"]
        I3 --> I5["#5 Audit Log Hash Chain & Void"]
        I4 --> I6["#6 Upload Aman & WebSocket /display"]
        I6 --> I7["#7 Secrets & TLS Lokal Caddy"]
    end

    subgraph M2["M2: Alur A + E (EPIC 2 Inti)"]
        I8["#8 Stock Ledger & Soft-Lock TTL"] --> I9["#9 Master SKU pg_trgm & Impor 6k"]
        I9 --> I10["#10 Alur A Onsite & Realtime TV/TTS"]
        I10 --> I11["#11 Alur E Blind Closing & Rekonsiliasi"]
    end

    subgraph M3["M3: Alur C + B + D (EPIC 2 Lanjutan)"]
        I12["#12 Alur B Delivery & COD"]
        I13["#13 Alur C Pembelian, GRN & PO2"] --> I14["#14 Alur D Hutang & 3-Way Match TTF"]
    end

    subgraph M4["M4: Integrasi, Hardening & Go-Live (EPIC 3 & EPIC 4)"]
        I15["#15 FE API Client, Login, Deps & CSP"] --> I16["#16 FE Integrasi Alur A-E"]
        I16 --> I17["#17 FE WebSocket & /display"]
        I18["#18 CI Keamanan & Tes Otomatis"]
        I19["#19 Backup Terenkripsi, Hardening & Monitor"]
        I18 --> I20["#20 Pentest Checklist & Runbook Insiden"]
        I19 --> I20
    end

    I5 --> I8
    I6 --> I9
    I6 --> I10
    I6 --> I12
    I10 --> I12
    I9 --> I13
    I7 --> I15
    I11 --> I16
    I12 --> I16
    I14 --> I16
    I15 --> I18
    I11 --> I18
    I12 --> I18
    I14 --> I18
    I7 --> I19
    I5 --> I19
```
