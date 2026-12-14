# Panduan Magang — Perbaikan Tampilan Fitur

Tugas: **memperbaiki tampilan (desain) fitur masing-masing**. Bukan mengubah
hitungan, API, database, atau PDF.

| Nama  | Branch                     | Folder yang boleh diubah                                   | Alamat halaman                       |
|-------|----------------------------|------------------------------------------------------------|--------------------------------------|
| Arif  | `arif/konsumsi`            | `frontend/src/administrasi/fitur/konsumsi/`                | `/administrasi/konsumsi`             |
| Fadil | `fadil/langganan-aplikasi` | `frontend/src/administrasi/fitur/langganan-aplikasi/`      | `/administrasi/langganan-aplikasi`   |
| Windy | `windy/fotokopi`           | `frontend/src/administrasi/fitur/fotokopi/`                | `/administrasi/fotokopi`             |

---

## Aturan (wajib)

1. **Hanya ubah berkas di folder fitur Anda sendiri** (lihat tabel). Jangan
   menyentuh `App.jsx`, `menu.js`, `Kerangka.jsx`, `index.css`, `features/`,
   `db/`, `package.json`, `deploy/`, `.gitignore`, atau fitur teman.
2. **Jangan commit folder `public/`.** Itu hasil build; pemilik repo yang
   membangunnya setelah semua branch digabung. Kalau `git status`
   menampilkan perubahan di `public/`, batalkan dulu (lihat Langkah 6).
3. **Jangan memasang paket baru** (`npm install nama-paket`). Pakai yang sudah
   ada: Tailwind, ikon `lucide-react`.
4. **Jangan mengubah logika**: nama field form, alamat API (`api/kwitansi/...`),
   hitungan, validasi, dan isi PDF tetap seperti semula. Yang diubah hanya
   tata letak, warna, jarak, tipografi, dan kenyamanan di HP.
5. **Jangan commit `.env`**, dan jangan menulis nomor WA, NIP, atau nama
   pejabat asli ke dalam kode.
6. **Pesan commit satu baris, bahasa Indonesia**, tanpa baris tambahan
   seperti `Co-Authored-By` atau tanda alat AI apa pun.
7. **Jangan push ke `main`**. Push hanya ke branch Anda sendiri.

## Pedoman desain

- Pakai warna yang sudah ada di `index.css`: `navy`, `brand`, `paper`, `mist`
  (contoh: `bg-navy`, `text-brand`, `bg-paper`, `border-mist`), ditambah warna
  bawaan Tailwind untuk status (`emerald` sukses, `amber` peringatan,
  `rose` galat).
- Samakan gaya dengan Dashboard: kartu `bg-white rounded-3xl border border-mist
  shadow-2xs p-5`, judul kecil `text-sm font-extrabold`, angka `tabular-nums`.
- Font dan bentuk mengikuti GajiHub, sudah diatur di `index.css`. Jangan menulis
  font atau warna hex sendiri (mis. `bg-[#123B5D]`); tombol utama cukup `bg-brand`.
- Isi tabel otomatis rata tengah; kolom nama diberi kelas `col-nama`.
- Harus rapi di **HP (lebar 375px)** dan layar laptop. Tidak boleh ada geser
  ke samping. Cek dengan DevTools (F12 → ikon HP).
- Semua teks tampilan dalam **bahasa Indonesia**.

---

## Langkah 1 — Siapkan (sekali saja)

Minta pemilik repo menambahkan akun GitHub Anda sebagai kolaborator, lalu:

```powershell
cd D:\
git clone https://github.com/rifqisyekhi/administrasi-rokeu.git
cd administrasi-rokeu
```

Atur identitas commit (pakai nama dan email GitHub Anda sendiri):

```powershell
git config user.name "Nama Anda"
git config user.email "email-github-anda@contoh.com"
```

## Langkah 2 — Buat branch

Ambil `main` terbaru, lalu buat branch sesuai nama Anda (pilih SATU):

```powershell
git checkout main
git pull origin main
```

```powershell
git checkout -b arif/konsumsi
```

```powershell
git checkout -b fadil/langganan-aplikasi
```

```powershell
git checkout -b windy/fotokopi
```

Cek sudah di branch yang benar:

```powershell
git branch --show-current
```

## Langkah 3 — Pasang paket dan jalankan tampilan

Cukup frontend saja (tidak perlu database di laptop):

```powershell
cd frontend
npm install
npm run dev
```

Buka alamat yang muncul (biasanya http://localhost:5173/administrasi). Data
diambil dari server kantor (VPS :8005), jadi laptop harus terhubung ke
jaringan kantor. Login dengan nomor WA Anda; kalau ditolak, minta admin
memberi akses operator bidang di menu **Kelola Akses**.

> **Hati-hati:** data di sana data asli. Jangan menyimpan, mengubah, atau
> menghapus SPBY milik orang lain. Kalau perlu mencoba tombol Simpan, buat
> data uji yang jelas namanya (mis. "UJI DESAIN – hapus"), lalu hapus lagi.

Setiap kali berkas disimpan, halaman di browser langsung berubah.

## Langkah 4 — Kerjakan

Ubah berkas `.jsx` di folder fitur Anda saja. Contoh untuk Arif:

```
frontend/src/administrasi/fitur/konsumsi/index.jsx
frontend/src/administrasi/fitur/konsumsi/DaftarKonsumsi.jsx
frontend/src/administrasi/fitur/konsumsi/FormKonsumsi.jsx
```

## Langkah 5 — Periksa sebelum commit

Masih di folder `frontend`, jalankan ESLint untuk folder fitur Anda (pilih
SATU). Harus bersih, tanpa error:

```powershell
npx eslint src/administrasi/fitur/konsumsi
```

```powershell
npx eslint src/administrasi/fitur/langganan-aplikasi
```

```powershell
npx eslint src/administrasi/fitur/fotokopi
```

**Jangan** menjalankan `npm run build` (itu tugas pemilik repo).

## Langkah 6 — Commit

Kembali ke folder utama repo dan lihat apa saja yang berubah:

```powershell
cd ..
git status
```

Yang boleh muncul **hanya** berkas di folder fitur Anda. Kalau ada perubahan
lain, batalkan per berkas, misalnya `public/` atau `frontend/package-lock.json`
(bisa berubah sendiri setelah `npm install`):

```powershell
git restore -- public frontend/package-lock.json
```

Tambahkan HANYA folder fitur Anda (pilih SATU), lalu commit dengan pesan
satu baris:

```powershell
git add frontend/src/administrasi/fitur/konsumsi
git commit -m "Perbaiki tampilan daftar dan form konsumsi"
```

```powershell
git add frontend/src/administrasi/fitur/langganan-aplikasi
git commit -m "Perbaiki tampilan daftar dan form langganan aplikasi"
```

```powershell
git add frontend/src/administrasi/fitur/fotokopi
git commit -m "Perbaiki tampilan daftar dan form fotokopi"
```

Cek pesan commit terakhir (tidak boleh ada baris `Co-Authored-By`):

```powershell
git log --format=%B -n 1
```

Boleh commit berkali-kali selama mengerjakan; tiap commit satu perubahan
yang jelas (mis. "Rapikan tabel daftar konsumsi di HP").

## Langkah 7 — Push ke branch Anda

Push pertama kali (pilih SATU):

```powershell
git push -u origin arif/konsumsi
```

```powershell
git push -u origin fadil/langganan-aplikasi
```

```powershell
git push -u origin windy/fotokopi
```

Push berikutnya cukup:

```powershell
git push
```

Setelah selesai, kabari pemilik repo. Pemilik repo yang memeriksa,
menggabungkan ke `main`, membangun ulang `public/`, dan memasang di VPS.

---

## Kalau `main` sudah diperbarui pemilik

Ambil perubahan terbaru ke branch Anda:

```powershell
git fetch origin
git merge origin/main
```

Kalau muncul konflik di luar folder fitur Anda, jangan diselesaikan sendiri;
kabari pemilik repo.

## Masalah umum

| Gejala | Penyebab / solusi |
|---|---|
| `npm run dev` gagal "Missing script" | Jalankan di folder `frontend`, bukan folder utama. |
| Halaman terbuka tapi data kosong / galat | Laptop tidak terhubung ke jaringan kantor (VPS 192.168.221.44). |
| Login ditolak "belum diberi akses" | Minta admin memberi akses di menu Kelola Akses. |
| "Terlalu banyak percobaan" | Salah login 10 kali; tunggu 15 menit. |
| `git push` ditolak (permission) | Akun GitHub Anda belum jadi kolaborator repo. |
| Tidak sengaja mengubah berkas lain | `git restore nama-berkas` sebelum commit. |
