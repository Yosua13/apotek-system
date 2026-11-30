---
title: "[EPIC-4][infra] Implementasi backup terenkripsi + uji restore, hardening Mini PC & monitoring dasar"
labels: ["type:security", "area:infra", "area:db", "priority:P0", "epic:4"]
milestone: "M4 Integrasi, Hardening & Go-Live"
---

## Konteks & Tujuan
Mempersiapkan operasional **Mini PC on-premise** agar tangguh terhadap ransomware, kerusakan SSD, penyusupan LAN, dan kegagalan senyap: backup harian PostgreSQL & upload terenkripsi ke cloud dengan Object Lock + uji restore otomatis, hardening OS Linux & kontainer Docker, serta logging/monitoring kesehatan & alerting anomali keamanan dasar.

## Ancaman Terkait & Referensi OWASP/ASVS
- **Ancaman**: `T-27` (port DB/internal terbuka LAN), `T-28` (Mini PC tanpa hardening & OS patching), `T-29` (ransomware & backup tak terenkripsi / gagal restore), `T-30` (deteksi tampering hash chain), `T-31` (enkripsi backup & retensi UU PDP), `T-07`/`T-08`/`T-09` (alert anomali).
- **Referensi**: OWASP A02, A05, A09:2021 / OWASP ASVS L2 V6.2, V7.2, V14.1 / CIS Linux & Docker Benchmark.

## Lingkup
- **Dikerjakan**:
  - **Backup Terenkripsi & Uji Restore**: `scripts/backup.sh` (`pg_dump --format=custom` via role read-only `apotek_backup` + folder `UPLOAD_DIR` -> enkripsi client-side **`age` public-key** [private key disimpan offline oleh pemilik] -> upload ke cloud object storage dengan kredensial append-only & **Object Lock 30 hari** anti-ransomware) + `scripts/restore-verify.sh` (unduh, dekripsi, restore ke DB sementara, cek jumlah SKU, konsistensi `stock_ledger`, dan `audit.VerifyChain`) + timer `systemd` harian & uji restore bulanan.
  - **Hardening Mini PC & Docker**: `scripts/harden-minipc.sh` (UFW deny-all kecuali `443`/`80` LAN operasional, SSH key-only + no root + `fail2ban`, `unattended-upgrades`, panduan LUKS2 + kunci BIOS + UPS + pemisahan VLAN Wi-Fi Tamu vs LAN Operasional); perketat `docker-compose.prod.yml` (`read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, non-root, `mem_limit`/`pids_limit`, rotasi log JSON).
  - **Monitoring & Alerting Ringan**: `scripts/health-monitor.sh` + timer `systemd` (cek disk SSD > 80%/90%, `/readyz`, umur backup > 26 jam, `GET /audit/verify` harian, dan alert webhook/email/Telegram terredaksi bebas PII untuk: hash chain rusak, backup gagal, lockout akun, overbilling TTF, perubahan konversi box, selisih Blind Closing besar).
  - Dokumentasi operasional terpadu `docs/infra/ONPREM_OPERATIONS.md`.
- **TIDAK Dikerjakan**: Klaster HA multi-server atau stack ELK/Grafana berat.

## Rincian Tugas
- [ ] Buat `scripts/{backup.sh,restore-verify.sh,harden-minipc.sh,health-monitor.sh}` (`set -euo pipefail`, `umask 077`) + unit `infra/systemd/*.{service,timer}`.
- [ ] Terapkan opsi hardening kontainer & rotasi log pada `docker-compose.prod.yml`.
- [ ] Tulis panduan ringkas `docs/infra/ONPREM_OPERATIONS.md` (RPO/RTO, bare-metal restore, VLAN Wi-Fi, patching, ambang alert).

## Kriteria Penerimaan
- [ ] File backup di cloud terenkripsi penuh (0 teks plaintext nama obat/pelanggan); key Mini PC ditolak saat mencoba menghapus objek dalam masa Object Lock; `restore-verify.sh` memulihkan penuh DB + `audit.VerifyChain == true` dalam < 15 menit.
- [ ] `nmap` dari perangkat LAN terhadap Mini PC staging hanya menemukan port `443`/`80` terbuka; seluruh kontainer produksi berjalan non-root & `read_only`.
- [ ] Simulasi backup gagal / hash chain rusak langsung memicu alert Kritis tanpa kebocoran PII/rahasia.

## Rencana Tes
- **Unit**: `shellcheck scripts/*.sh`, `Trivy config docker-compose.prod.yml`, uji redaksi payload alert.
- **Integrasi**: Uji siklus penuh `backup.sh` -> MinIO/bucket Object Lock -> `restore-verify.sh`, dan uji `docker-compose.prod.yml` di staging Linux.
- **Keamanan negatif**: Uji delete objek backup pakai key Mini PC ditolak; uji `nmap` LAN port `5432`/`8080` tertutup; uji SSH password/root ditolak.

## Dependensi
- #1, #3, #5, #6, #7 (Docker PG, role `apotek_backup`, audit verify, upload dir, secrets & Caddy TLS)

## Estimasi & Definition of Done
- **Estimasi**: L (2,5–3 hari)
- **DoD**: `shellcheck`, `Trivy config`, dan simulasi backup->restore penuh lolos, tidak ada private decryption key atau rahasia di git/Mini PC, `docs/infra/ONPREM_OPERATIONS.md` lengkap.
