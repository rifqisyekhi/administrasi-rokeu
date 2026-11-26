# nginx :8005 — Administrasi Rokeu

Web Administrasi Rokeu berjalan sebagai proses pm2 sendiri (`spby-rokeu`,
`server.js`, `127.0.0.1:3005`), terpisah dari bot WhatsApp SisKA
(`bot-siska`, `127.0.0.1:3000`). Memperbarui web ini tidak lagi
me-restart bot.

nginx :8005 hanya meneruskan halaman `/administrasi/...`, berkas statis
(`/assets/`, logo, ikon), dan API `/api/kwitansi/...`. Alamat lain dijawab
404.

| Berkas | Dipasang di |
|---|---|
| `spby-rokeu-proxy.conf` | `/etc/nginx/snippets/spby-rokeu-proxy.conf` |
| `spby-rokeu-8005.conf` | `/etc/nginx/sites-available/spby-rokeu-8005` (+ tautan di `sites-enabled`) |

Port `3005` di `spby-rokeu-proxy.conf` harus sama dengan
`PORT_ADMINISTRASI` di `.env`.

## Pindah dari bot SisKA (sekali saja)

Urutannya penting: proses baru dinyalakan dan diuji dulu, baru nginx
dialihkan. Selama itu bot lama tetap melayani :8005, jadi tidak ada jeda.

```bash
# 1. Ambil kode dan pasang paket
cd ~/apps
git clone <url-repo-baru> spby-rokeu
cd spby-rokeu
npm install --omit=dev

# 2. Buat .env (salin dari .env.example, isi manual — JANGAN lewat git).
#    Nilainya bisa disalin dari ~/apps/SisKA/.env: DATABASE_URL dan semua
#    KWITANSI_*, ditambah KWITANSI_OPERATOR dan PORT_ADMINISTRASI=3005.
cp .env.example .env
nano .env

# 3. Nyalakan proses baru dan uji langsung ke portnya (harus 200, lalu 401)
pm2 start ecosystem.config.js
pm2 logs spby-rokeu --lines 30 --nostream
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3005/administrasi
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3005/api/kwitansi/saya

# 4. Pasang konfigurasi nginx baru dan lepas yang lama
sudo cp deploy/nginx/spby-rokeu-proxy.conf /etc/nginx/snippets/spby-rokeu-proxy.conf
sudo cp deploy/nginx/spby-rokeu-8005.conf /etc/nginx/sites-available/spby-rokeu-8005
sudo ln -sf /etc/nginx/sites-available/spby-rokeu-8005 /etc/nginx/sites-enabled/spby-rokeu-8005
sudo rm -f /etc/nginx/sites-enabled/siska-8005-administrasi

# 5. WAJIB uji dulu, baru muat ulang
sudo nginx -t && sudo systemctl reload nginx

# 6. Simpan daftar proses pm2 supaya ikut menyala setelah VPS reboot
pm2 save
```

Cek sesudahnya lewat nginx (harus 200, 401, lalu 404):

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8005/administrasi
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8005/api/kwitansi/saya
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8005/api/pegawai
```

Lalu buka http://192.168.221.44:8005/ di browser, login, dan buka satu
PDF. Untuk memastikan permintaan sudah masuk ke proses baru:
`pm2 logs spby-rokeu`.

### Kalau ada masalah: kembali ke bot lama

Bot lama masih memuat kode SPBY sampai Langkah 6 (pembersihan repo bot),
jadi cukup kembalikan tautan nginx:

```bash
sudo rm -f /etc/nginx/sites-enabled/spby-rokeu-8005
sudo ln -sf /etc/nginx/sites-available/siska-8005-administrasi /etc/nginx/sites-enabled/siska-8005-administrasi
sudo nginx -t && sudo systemctl reload nginx
pm2 stop spby-rokeu
```

## Pembaruan berikutnya

```bash
cd ~/apps/spby-rokeu && git pull origin main && pm2 restart spby-rokeu
```

`public/` (hasil build frontend) ikut di-commit, jadi VPS tidak perlu
build. Kalau `package.json` berubah, jalankan `npm install --omit=dev`
sebelum restart. Berkas nginx hanya perlu dipasang ulang kalau isinya
berubah (ulangi langkah 4–5).

## Catatan untuk repo bot SisKA

- Repo bot masih punya `deploy/nginx/siska-8005-administrasi.conf`
  (meneruskan ke :3000). Loop pemasangan di README bot (`siska-800*.conf`)
  akan memasangnya lagi dan berebut port 8005 dengan `spby-rokeu-8005`.
  Hapus berkas itu dari repo bot di Langkah 6, dan jangan jalankan loop
  tersebut sebelum itu.
- Selama masa peralihan, bot dan `spby-rokeu` sama-sama menjalankan
  `CREATE TABLE IF NOT EXISTS` untuk tabel SPBY saat menyala. Aman, tidak
  ada data yang berubah.
