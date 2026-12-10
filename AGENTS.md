# AGENTS.md — aturan untuk asisten AI (Claude, Codex, Copilot, dll.)

Repo ini: web Administrasi Rokeu (SPBY, kwitansi, PDF) Biro Keuangan dan BMN.
Panduan lengkap anak magang: `PANDUAN-MAGANG.md`.

## Wajib

- Teks tampilan, komentar, dan jawaban dalam **bahasa Indonesia**.
- Anak magang hanya boleh mengubah folder fiturnya sendiri:
  `frontend/src/administrasi/fitur/<slug>/` (konsumsi, langganan-aplikasi,
  fotokopi, dst.). Jangan menyentuh berkas di luar folder itu.
- Tugas magang saat ini **hanya tampilan**: jangan mengubah nama field form,
  alamat API, hitungan, validasi, database, atau PDF.
- **Jangan commit `public/`** (hasil build; dibangun pemilik repo setelah merge)
  dan jangan menjalankan `npm run build`.
- Jangan memasang paket baru. Pakai Tailwind dan `lucide-react` yang sudah ada.
- Jangan membaca, menampilkan, atau mengubah `.env`. Jangan menulis nomor WA,
  NIP, nama pejabat, kata sandi, atau token asli ke dalam kode.
- **Jangan menambahkan `Co-Authored-By`** atau tanda alat AI apa pun di pesan
  commit, PR, atau kode. Pesan commit satu baris, bahasa Indonesia.
- Jangan push ke `main`; push hanya ke branch pemiliknya
  (mis. `arif/konsumsi`).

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
npx eslint src/administrasi/fitur/<slug>
```

Harus bersih tanpa error.
