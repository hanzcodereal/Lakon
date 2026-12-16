<p align="center">
  <img src="assets/logo.svg" alt="Logo Lakon" width="128" height="128">
</p>

<h1 align="center">Lakon</h1>

<p align="center">Tonton drama pendek dan baca novel dari Melolo, dengan tampilan bergaya iOS.</p>

## Fitur

- Beranda berisi drama dan novel teratas, dengan jalur Lanjutkan untuk tontonan dan bacaan terakhir
- Pencarian judul
- Pemutar episode dengan lanjut otomatis ke episode berikutnya
- Pembaca novel dengan ukuran huruf yang bisa diatur
- Sembilan bahasa konten: Indonesia, English, Español, Português, Français, Tiếng Việt, ไทย, Русский, 日本語
- Mode terang dan gelap mengikuti perangkat

## Deploy ke Vercel

1. Unggah semua isi proyek ini ke repositori GitHub
2. Buka vercel.com, pilih Add New, lalu Project, dan impor repositori tersebut
3. Biarkan Framework Preset di Other, tanpa Build Command dan Output Directory, lalu Deploy

Folder `api` otomatis menjadi fungsi serverless yang mengambil data dari Melolo di sisi server, jadi tidak perlu proxy.

## Struktur

```
index.html
manifest.webmanifest
package.json
api/melolo.js    endpoint serverless
lib/melolo.js    pengambil data Melolo
css/style.css
js/api.js        pemanggil endpoint
js/ui.js         ikon dan potongan tampilan
js/app.js        rute, halaman, pengaturan
assets/          logo, ikon, font, foto developer
```

## Developer

Hanz Dev Official

- Telegram: https://t.me/hanzdevoffc
- Dukung lewat Saweria: https://saweria.co/hanzreally
