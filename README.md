<p align="center">
  <img src="assets/logo.svg" alt="Logo Pentas Kilat" width="128" height="128">
</p>

<h1 align="center">Pentas Kilat</h1>

<p align="center">Nonton drama pendek dengan cepat, dengan tampilan bergaya iOS.</p>

## Fitur

- Beranda berisi drama unggulan, katalog, dan jalur Lanjutkan untuk tontonan terakhir
- Cari judul dengan saran pencarian
- Menonton layar penuh dengan daftar episode dan lanjut otomatis ke episode berikutnya
- Riwayat tontonan: satu entri per drama, bisa dihapus satu per satu atau sekaligus
- Sembilan bahasa konten: Indonesia, English, Español, Português, Français, Tiếng Việt, ไทย, Русский, 日本語
- Mode terang dan gelap mengikuti perangkat

## Deploy ke Vercel

1. Unggah semua isi proyek ini ke repositori GitHub
2. Buka vercel.com, pilih Add New, lalu Project, dan impor repositori tersebut
3. Biarkan Framework Preset di Other, tanpa Build Command dan Output Directory, lalu Deploy

Folder `api` otomatis menjadi fungsi serverless yang mengambil data di sisi server.

## Struktur

```
index.html
manifest.webmanifest
package.json
vercel.json
api/drama.js       endpoint serverless (beranda, cari, detail, stream)
lib/pinedrama.js   pengambil data dan pencarian katalog
css/style.css
js/api.js          pemanggil endpoint
js/ui.js           ikon dan potongan tampilan
js/app.js          rute, beranda, cari, riwayat, menonton
assets/            logo, ikon, font
```

## Pengembang

Hanz Dev Official

- Telegram: https://t.me/hanzdevoffc
- Dukung lewat Saweria: https://saweria.co/hanzreally
