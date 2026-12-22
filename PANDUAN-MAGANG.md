# Panduan Magang

Tugas: mengerjakan fitur masing-masing, **tampilan dan backend**.

| Nama   | Branch                | Yang dikerjakan | Berkas utama |
|--------|-----------------------|-----------------|--------------|
| Arief  | `arief/operator-baru` | Uang Muka, Dashboard Operator | `fitur/uang-muka/`, `BerandaOperator.jsx`, `features/fitur/uang-muka/`, `db/uangMuka.js`, SQL nomor 021 |
| Shandi | `shandi/bendahara`    | Dashboard Bendahara, Buku Kas, Batch GUP | `BerandaBendahara.jsx`, `fitur/buku-kas/`, `features/fitur/buku-kas/`, `db/bukuKas.js`, SQL nomor 022 |
| Fadil  | `fadil/admin`         | Unggah POK, pagu, batas GUP, rekanan | `fitur/unggah-pok/`, `PanelAnggaran.jsx`, `features/fitur/unggah-pok/`, `db/paguAnggaran.js`, SQL nomor 023 |

`fitur/` dan `Beranda*.jsx` ada di `frontend/src/administrasi/`. Sebagian berkas
di atas belum ada dan dibuat saat dikerjakan.

---

## Aturan (wajib)

1. **Hanya ubah berkas fitur Anda sendiri** (lihat tabel), bukan fitur teman.
2. **Tanya pemilik repo dulu** sebelum mengubah: login dan hak akses,
   persetujuan PPK dan nomor BKU, berkas bersama (`App.jsx`, `menu.js`,
   `Kerangka.jsx`, `index.css`, `server.js`, `package.json`), dan tabel atau
   kolom yang sudah ada. Daftar lengkapnya di `AGENTS.md`.
3. **Jangan mencoba backend memakai database kantor.** Pakai database uji
   (lihat "Mencoba backend").
4. **Jangan commit folder `public/`** dan jangan `npm run build`. Itu tugas
   pemilik repo setelah semua branch digabung.
5. **Jangan memasang paket baru** tanpa izin.
6. **Jangan commit `.env`**, dan jangan menulis nomor WA, NIP, atau nama
   pejabat asli ke dalam kode.
7. **Pesan commit satu baris, bahasa Indonesia**, tanpa baris tambahan
   seperti `Co-Authored-By` atau tanda alat AI apa pun.
8. **Jangan push ke `main`**. Push hanya ke branch Anda sendiri.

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

## Langkah 2 — Masuk ke branch Anda

Pilih SATU:

```powershell
git switch arief/operator-baru
```

```powershell
git switch shandi/bendahara
```

```powershell
git switch fadil/admin
```

Lalu tarik kode terbaru. Ulangi ini setiap kali pemilik repo memperbarui `main`:

```powershell
git pull --no-rebase --no-edit origin main
```

## Langkah 3 — Pasang paket dan jalankan tampilan

Kalau hanya mengubah tampilan, cukup frontend saja (tidak perlu database di laptop):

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

## Mencoba backend

`npm run dev` di atas memakai server VPS, jadi perubahan backend Anda **tidak
akan terlihat** di sana. Untuk mencobanya, nyalakan server di laptop sendiri:

1. Siapkan Postgres di laptop dengan database uji berisi data karangan.
   **Jangan pakai alamat database kantor:** berkas `db/*.sql` dijalankan
   otomatis saat server menyala dan bisa mengubah data asli.
2. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` dengan alamat
   database uji itu. Tabel `pegawai`, `kendaraan`, dan `servis_kendaraan`
   berasal dari aplikasi lain, jadi minta struktur tabelnya (tanpa isi) ke
   pemilik repo.
3. Di folder utama, pasang paket (sekali saja) lalu nyalakan server:

```powershell
npm install
```

```powershell
npm run dev:administrasi
```

4. Di terminal kedua, arahkan tampilan ke server laptop:

```powershell
cd frontend
$env:VITE_PROXY_TARGET = "http://localhost:3999"
npm run dev
```

Setiap mengubah berkas backend, matikan server (Ctrl+C) lalu nyalakan lagi.

## Langkah 4 — Kerjakan

Ubah berkas fitur Anda saja (lihat tabel di atas).

## Langkah 5 — Periksa sebelum commit

Di folder `frontend`, jalankan ESLint. Harus bersih, tanpa error:

```powershell
npx eslint src/administrasi
```

**Jangan** menjalankan `npm run build` (itu tugas pemilik repo).

## Langkah 6 — Commit

Kembali ke folder utama repo dan lihat apa saja yang berubah:

```powershell
cd ..
git status
```

Yang boleh muncul **hanya** berkas fitur Anda. Kalau ada perubahan lain,
batalkan per berkas, misalnya `public/` atau `frontend/package-lock.json`
(bisa berubah sendiri setelah `npm install`):

```powershell
git restore -- public frontend/package-lock.json
```

Kalau daftarnya sudah benar, commit dengan pesan satu baris:

```powershell
git add -A
```

```powershell
git commit -m "Bendahara menyelesaikan uang muka"
```

Cek pesan commit terakhir (tidak boleh ada baris `Co-Authored-By`):

```powershell
git log --format=%B -n 1
```

Boleh commit berkali-kali selama mengerjakan; tiap commit satu perubahan
yang jelas (mis. "Rapikan tabel uang muka di HP").

## Langkah 7 — Push ke branch Anda

```powershell
git push
```

Setelah selesai, kabari pemilik repo. Pemilik repo yang memeriksa,
menggabungkan ke `main`, membangun ulang `public/`, dan memasang di VPS.

---

## Kalau `main` sudah diperbarui pemilik

Commit dulu pekerjaan Anda, lalu tarik kode terbaru ke branch Anda:

```powershell
git pull --no-rebase --no-edit origin main
```

Kalau muncul konflik di luar berkas fitur Anda, jangan diselesaikan sendiri;
kabari pemilik repo.

## Masalah umum

| Gejala | Penyebab / solusi |
|---|---|
| `npm run dev` gagal "Missing script" | Jalankan di folder `frontend`, bukan folder utama. |
| Perubahan backend tidak terlihat | Tampilan masih memakai server VPS; lihat "Mencoba backend". |
| Halaman terbuka tapi data kosong / galat | Laptop tidak terhubung ke jaringan kantor (VPS 192.168.221.44). |
| Login ditolak "belum diberi akses" | Minta admin memberi akses di menu Kelola Akses. |
| "Terlalu banyak percobaan" | Salah login 10 kali; tunggu 15 menit. |
| `git push` ditolak (permission) | Akun GitHub Anda belum jadi kolaborator repo. |
| Tidak sengaja mengubah berkas lain | `git restore nama-berkas` sebelum commit. |
