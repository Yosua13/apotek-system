---
name: Security Hardening / Task
about: Tugas penguatan keamanan atau mitigasi ancaman (JANGAN laporkan kerentanan produksi sensitif secara publik—lihat SECURITY.md)
title: "[EPIC-1][area] kata kerja + objek"
labels: ["type:security", "priority:P0"]
assignees: ""
---

> **Peringatan**: Jika Anda melaporkan celah keamanan aktif di produksi, gunakan Private Vulnerability Reporting sesuai `SECURITY.md`, bukan issue publik ini.

## Konteks & Tujuan
Jelaskan kontrol keamanan yang dibangun dan aset yang dilindungi (`docs/security/THREAT_MODEL.md`).

## Ancaman Terkait & Referensi OWASP/ASVS
- ID Ancaman: T-XX
- STRIDE: ...
- Referensi OWASP Top 10 / API Top 10 / ASVS L2: ...

## Lingkup
### Yang Dikerjakan
- ...

### Yang TIDAK Dikerjakan
- ...

## Rincian Tugas
- [ ] ...

## Kriteria Penerimaan
- [ ] Kontrol ditegakkan di server/database (tidak hanya di UI)
- [ ] Skenario pengujian negatif terverifikasi: ...

## Rencana Tes
- **Unit test**: ...
- **Integrasi**: ...
- **Tes keamanan negatif**: ...

## Dependensi
- ...

## Estimasi & Definition of Done
- **Estimasi**: S / M / L
- **Definition of Done**:
  - [ ] Lint & seluruh tes lolos di CI
  - [ ] Tanpa temuan `gosec` / `govulncheck` / `gitleaks` tingkat tinggi
  - [ ] `docs/security/THREAT_MODEL.md` diperbarui bila diperlukan
  - [ ] Tidak ada rahasia/kredensial di dalam commit
