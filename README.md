<p align="center">
  <img src="assets/logo.svg" alt="Logo Lakon" width="128" height="128">
</p>

<h1 align="center">Lakon</h1>

<p align="center">Tonton drama pendek dan baca novel dari Melolo, dengan tampilan bergaya iOS.</p>

## Fitur

- Beranda berisi drama dan novel teratas, dengan jalur Lanjutkan untuk tontonan dan bacaan terakhir
- Pencarian judul langsung ke Melolo
- Pemutar episode dengan lanjut otomatis ke episode berikutnya
- Pembaca novel dengan ukuran huruf yang bisa diatur
- Sembilan bahasa konten: Indonesia, English, Español, Português, Français, Tiếng Việt, ไทย, Русский, 日本語
- Mode terang dan gelap mengikuti perangkat

## Deploy ke GitHub Pages

1. Buat repositori baru di GitHub, lalu unggah semua isi zip ini ke cabang `main`
2. Buka Settings, lalu Pages
3. Pada Source pilih Deploy from a branch, cabang `main`, folder `/ (root)`, lalu Save
4. Tunggu satu sampai dua menit, situs terbuka di `https://<username>.github.io/<nama-repositori>/`

## Proxy

GitHub Pages hanya menyajikan file statis, jadi permintaan ke Melolo dilewatkan lewat proxy CORS publik (corsproxy.io, allorigins, codetabs). Jika semuanya sedang gangguan, buka Tentang, Pengaturan, lalu isi proxy sendiri, misalnya Cloudflare Worker, dengan format `https://alamat-proxy/?u={url}`.

## Struktur

```
index.html
manifest.webmanifest
css/style.css
js/api.js     pengambil data Melolo
js/ui.js      ikon dan potongan tampilan
js/app.js     rute, halaman, pengaturan
assets/       logo, ikon, font, foto developer
```

## Developer

Hanz Dev Official

- Telegram: https://t.me/hanzdevoffc
- Dukung lewat Saweria: https://saweria.co/hanzreally

## Kredit

- Scraper Melolo oleh IzzXd, saluran: https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325
- Pedoman tampilan dari skill unslop oleh Damir Sokolovsky, lisensi CC BY 4.0
- Semua konten drama dan novel milik Melolo dan pemegang haknya
