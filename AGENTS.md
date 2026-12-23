# AGENTS.md — aturan untuk asisten AI (Claude, Codex, Copilot, dll.)

Repo ini: web Administrasi Rokeu (SPBY, kwitansi, PDF) Biro Keuangan dan BMN.
Panduan lengkap anak magang: `PANDUAN-MAGANG.md`.

## Wajib

- Teks tampilan, komentar, dan jawaban dalam **bahasa Indonesia**.
- Anak magang boleh mengubah tampilan **dan backend**, tetapi hanya untuk
  fiturnya sendiri. Pembagian berkas ada di `PANDUAN-MAGANG.md`. Jangan
  menyentuh fitur milik teman.
- **Jangan commit `public/`** (hasil build; dibangun pemilik repo setelah merge)
  dan jangan menjalankan `npm run build`.
- Jangan memasang paket baru. Pakai Tailwind dan `lucide-react` yang sudah ada.
- Jangan membaca, menampilkan, atau mengubah `.env`. Jangan menulis nomor WA,
  NIP, nama pejabat, kata sandi, atau token asli ke dalam kode.
- **Jangan menambahkan `Co-Authored-By`** atau tanda alat AI apa pun di pesan
  commit, PR, atau kode. Pesan commit satu baris, bahasa Indonesia.
- Jangan push ke `main`; push hanya ke branch pemiliknya
  (mis. `arief/operator-baru`).


## Backend

- **Jangan pernah memakai database kantor untuk mencoba.** Berkas `db/*.sql`
  dijalankan otomatis saat server menyala, jadi SQL yang salah langsung
  mengubah data asli. Sebelum menyalakan server lokal, pastikan ke pengguna
  bahwa `DATABASE_URL` di laptopnya mengarah ke database uji (tanyakan, jangan
  membuka `.env`).
- Boleh: rute di `features/fitur/<slug>/`, akses data fitur itu di `db/`,
  tabel baru, dan validasi fitur sendiri.
- Tabel baru ditulis di berkas SQL baru dengan nomor jatahnya (Arief 021,
  Shandi 022, Fadil 023) dan harus aman dijalankan berulang
  (`CREATE TABLE IF NOT EXISTS`).
- Setiap rute wajib memeriksa login, peran, dan bidang di server. Menyembunyikan
  tombol saja tidak cukup.
- **Berhenti dan minta izin pemilik repo dulu** sebelum mengubah:
  - login dan hak akses (`features/kwitansiAuth.js`, `db/aksesAdministrasi.js`);
  - persetujuan PPK dan nomor BKU (`db/persetujuan.js`,
    `features/rutePersetujuan.js`, `features/persetujuanJenis.js`);
  - berkas bersama (`server.js`, `db/kolam.js`, `features/ruteKwitansi.js`, `features/fitur/index.js`,
    `App.jsx`, `menu.js`, `Kerangka.jsx`, `index.css`, `package.json`);
  - berkas SQL lama, atau menghapus/mengganti tabel dan kolom yang sudah ada.
- Tabel `pegawai` dan `kendaraan` hanya boleh dibaca.

## Gaya tampilan

- Gaya mengikuti GajiHub (font Manrope). Font, warna, sudut, dan tombol utama
  diatur di `frontend/src/index.css`; jangan menulis font atau warna hex sendiri.
- Di tabel, isi sel otomatis rata tengah; kolom nama diberi kelas `col-nama`.
- Warna dari `frontend/src/index.css`: `navy`, `brand`, `paper`, `mist`;
  status pakai `emerald` / `amber` / `rose` bawaan Tailwind.
- Kartu: `bg-white rounded-3xl border border-mist shadow-2xs p-5`.
- Rapi di HP (375px) dan laptop, tanpa geser ke samping. Di dalam grid/flex,
  teks yang dipotong (`truncate`) perlu `min-w-0` pada pembungkusnya, dan grid
  satu kolom pakai `grid-cols-[minmax(0,1fr)]`.

## Sebelum selesai

```powershell
cd frontend
npx eslint src/administrasi
```

Harus bersih tanpa error. Kalau mengubah backend, coba juga alurnya di server
lokal dengan database uji, dan sebutkan di laporan apa saja yang sudah dicoba.
