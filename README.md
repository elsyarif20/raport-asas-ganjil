# Raport Integrasi 2026

Aplikasi rapor Pondok Modern Al-Ghozali untuk Vercel. URL utama:
https://raport-integrasi-2026.vercel.app/

## Akses Super Admin

Halaman utama langsung menampilkan **nama akun dan password**. Tidak ada pendaftaran publik, email wajib, Google OAuth, atau konfigurasi Google Console. Dua akun pemilik yang telah ditetapkan adalah `lionxmumtaz` dan `liyazsyarifuddin`. Password awal unik disiapkan melalui konfigurasi server; tidak ada password bawaan di source code.

Setelah masuk, buka **Akun saya** untuk mengganti password awal dan mengisi nama tampilan atau email kontak opsional. Email kontak tidak menentukan hak akses dan tidak dipakai untuk login. Pergantian password mencabut sesi lama; cookie browser yang sedang mengubah password diperbarui. Logout juga mencabut sesi pemilik.

Super Admin membuat akun guru, wali kelas, dan admin dari **Akses akun**. Mereka memakai tautan pribadi beserta nama/PIN yang ditetapkan, tanpa pendaftaran mandiri atau tab login di halaman utama.

## Data dan autentikasi

Data santri, nilai, penugasan, dan PIN tetap berada pada layanan data yang sudah dipakai aplikasi. Folder `sites/` dan publikasi Sites tidak diubah oleh perbaikan autentikasi Vercel ini.

Akun pemilik disimpan permanen sebagai dokumen terenkripsi di tabel `raport_owner_vault` pada proyek Supabase **Raport Integrasi Pondok**. Tabel mengaktifkan RLS dan menolak akses langsung `anon`/`authenticated`. Edge Function hanya menerima permintaan server yang ditandatangani Ed25519, dengan issuer/audience dan masa berlaku 30 detik; penulisan memakai versi untuk mencegah perubahan saling menimpa. Tidak ada service-role key di Vercel atau browser.

Password memakai PBKDF2 SHA-256, salt acak per akun, dan 210.000 iterasi. Sepuluh percobaan per akun dalam 15 menit dibatasi oleh pencacah persisten. Sesi pemilik terenkripsi, terikat domain, kedaluwarsa 8 jam, dan memakai cookie HttpOnly/Secure/SameSite. Versi sesi diperiksa dari penyimpanan pada setiap permintaan.

Sesudah password pemilik diverifikasi, server menukar identitas pemilik melalui RPC HMAC layanan data yang telah ada. Field email di protokol lama hanya merupakan ID kompatibilitas akun lama, terpisah dari email kontak dan tanpa verifikasi/provider email. Token layanan data hanya berada di dalam cookie pemilik terenkripsi. Browser tidak dapat menyerahkan cookie Google mentah untuk mendapatkan akses pemilik.

## AHIM MCP adapter

The protected server-to-server endpoint is:

`GET /api/ahim?action=status`

It accepts only a fresh HMAC-SHA256 signature in `x-ahim-timestamp` and `x-ahim-signature`. Vercel Deployment Protection remains enabled; trusted callers must also provide the Vercel automation bypass header. The adapter returns service metadata and whether the legacy data bridge and owner-auth configuration are present. It never returns student identities, PINs, grades, or report contents.

Required server-only variable on this Vercel project:

- `AHIM_MCP_ADAPTER_SECRET` — 64-character hexadecimal HMAC key. The same value must be configured as `RAPORT_ADAPTER_SECRET` on the AHIM MCP server.

A status of `partial` means the adapter authenticated but the existing legacy data bridge is not configured. Do not invent or rotate `RAPORT_PROXY_KEY` on only one side; it must match the trusted Sites data-service runtime.

## Pengembangan

Gunakan Node.js 24:

```sh
npm ci --include=dev
npm run typecheck
npm test
npm run build
```

Konfigurasi server mengikuti `.env.example`; jangan gunakan awalan `VITE_` untuk secret. Kunci privat Ed25519 harus cocok dengan kunci publik Edge Function. Deploy skema `supabase/owner-vault.sql` dan function `raport-owner-vault` pada proyek yang dituju sebelum menerbitkan Vercel. `verify_jwt=false` hanya berlaku untuk fungsi tersebut karena ia memverifikasi tanda tangan aplikasi sendiri sebelum mengakses database.

`GET /api/owner?action=status` melaporkan metode login dan status konfigurasi tanpa data akun. `GET /api/raport?action=bridge-status` memeriksa koneksi data. Route `/api/google` tetap tersedia sebagai alias kompatibilitas ke autentikasi username/password; OAuth tidak diaktifkan.

Pengujian menggunakan data sintetis. Jangan memasukkan password awal, secret, cookie browser, atau data santri produksi ke repositori.
