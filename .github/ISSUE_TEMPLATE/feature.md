---
name: Feature Request
about: Usulan fitur baru atau pengembangan domain Sistem Digitalisasi Apotek
title: "[EPIC-X][area] kata kerja + objek"
labels: ["type:feature"]
assignees: ""
---

## Konteks & Tujuan
Jelaskan kebutuhan bisnis dan hubungkan ke Alur A–E atau dokumen `docs/ARCHITECTURE.md`.

## Ancaman Terkait & Referensi OWASP/ASVS
- ID Ancaman (`docs/security/THREAT_MODEL.md`): T-XX
- Referensi OWASP / ASVS L2: (mis. OWASP A01 / API5:2023 / ASVS V4.1)

## Lingkup
### Yang Dikerjakan
- ...

### Yang TIDAK Dikerjakan
- ...

## Rincian Tugas
- [ ] Paket / modul: ...
- [ ] Tabel / migrasi: ...
- [ ] Endpoint / kontrak: ...
- [ ] Aturan bisnis & keamanan server-side: ...

## Kriteria Penerimaan
- [ ] Skenario sukses terukur: ...
- [ ] Skenario negatif / kontrol akses: ...

## Rencana Tes
- **Unit test**: ...
- **Integrasi**: ...
- **Tes keamanan negatif**: ...

## Dependensi
- ...

## Estimasi & Definition of Done
- **Estimasi**: S / M / L
- **Definition of Done**:
  - [ ] Lint & seluruh tes (unit, integrasi, keamanan negatif) lolos di CI
  - [ ] Tanpa temuan `gosec` / `govulncheck` tingkat tinggi atau kritis
  - [ ] Dokumentasi terkait (`docs/ARCHITECTURE.md`, kontrak API) diperbarui
  - [ ] Tidak ada rahasia/kredensial atau data produksi di dalam commit
