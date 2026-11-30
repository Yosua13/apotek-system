# Kebijakan Keamanan (Security Policy)

Keamanan operasional apotek, integritas stok & kas harian, serta pelindungan data pribadi pelanggan (selaras dengan UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi / UU PDP) adalah prioritas utama proyek **Sistem Digitalisasi Apotek**.

## Versi yang Didukung

| Versi / Branch | Status Dukungan Keamanan |
| :--- | :--- |
| `main` (rilis produksi terbaru) | Didukung penuh |
| Branch pengembangan / fitur | Tidak untuk produksi |

## Cara Melaporkan Kerentanan

**Mohon JANGAN melaporkan kerentanan keamanan melalui GitHub Issue publik.**

Jika Anda menemukan celah keamanan (misalnya kebocoran kontrol akses, bypass 3-Way Matching, kebocoran data Blind Closing, SQL injection, XSS, celah upload file, atau kebocoran rahasia/kredensial):

1. Gunakan fitur **GitHub Private Vulnerability Reporting** pada tab **Security -> Advisories -> Report a vulnerability** di repositori ini.
2. Jika fitur tersebut tidak tersedia, hubungi langsung pemilik repositori / tim keamanan melalui saluran komunikasi privat internal.
3. Sertakan informasi berikut untuk mempercepat verifikasi:
   - Deskripsi kerentanan dan potensi dampak bisnis (kas, stok, atau data pribadi pelanggan).
   - Langkah reproduksi (*proof of concept*) yang aman dan minimal tanpa merusak data produksi.
   - Endpoint, peran yang digunakan, atau berkas terkait.
   - Saran mitigasi (jika ada).

## Larangan dalam Pelaporan
- **Jangan** menyertakan kata sandi asli, token sesi, kredensial database, atau data pribadi pelanggan asli pada laporan.
- **Jangan** melakukan pengujian destruktif (DoS, penghapusan data) pada server Mini PC produksi apotek.

## Waktu Respons Target
- **Konfirmasi penerimaan**: maksimal 2 hari kerja.
- **Penilaian tingkat keparahan & rencana perbaikan**: maksimal 5 hari kerja (atau < 24 jam untuk kerentanan Kritis / P0).
- **Insiden kebocoran data pribadi**: mengikuti kewajiban notifikasi UU PDP Indonesia (maksimal 3×24 jam setelah insiden diketahui).
