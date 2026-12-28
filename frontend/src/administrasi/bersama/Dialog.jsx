// =========================================================
// ANTREAN DIALOG KONFIRMASI & MASUKAN BERSAMA
// =========================================================
//
// Menggantikan window.confirm() dan window.prompt() bawaan browser di seluruh
// fitur dan peran agar tampil serasi dengan gaya GajiHub.
// Komponen tampilannya ada di ./WadahDialog.jsx (dipasang di Kerangka.jsx).
//
// Pemakaian:
//   const ok = await konfirmasi({
//     judul: "Hapus data?",
//     pesan: "Data tidak bisa dikembalikan.",
//     labelYa: "Hapus",
//     nada: "bahaya",
//   });
//
//   const catatan = await mintaIsian({
//     judul: "Catatan Perbaikan",
//     pesan: "Tulis catatan untuk operator.",
//     placeholder: "Tulis catatan perbaikan...",
//     labelYa: "Kembalikan",
//     nada: "bahaya",
//   });

let pendengar = null;
const antrean = [];

export function pasangPendengarDialog(fn) {
  pendengar = fn;
  return () => {
    if (pendengar === fn) pendengar = null;
  };
}

export function ambilAntreanDialog() {
  return antrean.shift() || null;
}

function dorong(permintaan) {
  return new Promise((resolve) => {
    if (!pendengar) {
      // Pengaman jika dipanggil sebelum WadahDialog terpasang.
      if (permintaan.tipe === "isian") {
        resolve(window.prompt(permintaan.pesan || permintaan.judul, permintaan.nilaiAwal || ""));
      } else {
        resolve(window.confirm(permintaan.pesan || permintaan.judul));
      }
      return;
    }
    antrean.push({ ...permintaan, resolve });
    pendengar();
  });
}

export function konfirmasi(opsi) {
  const data = typeof opsi === "string" ? { pesan: opsi } : opsi || {};
  return dorong({
    tipe: "konfirmasi",
    judul: data.judul || "Konfirmasi",
    pesan: data.pesan || "",
    peringatan: data.peringatan || "",
    labelYa: data.labelYa || "Ya, Lanjutkan",
    labelBatal: data.labelBatal || "Batal",
    nada: data.nada || "utama", // utama | bahaya | sukses | peringatan
    ikon: data.ikon || "",
  });
}

export function mintaIsian(opsi) {
  const data = typeof opsi === "string" ? { pesan: opsi } : opsi || {};
  return dorong({
    tipe: "isian",
    judul: data.judul || "Masukkan Catatan",
    pesan: data.pesan || "",
    labelInput: data.labelInput || "",
    placeholder: data.placeholder || "Tulis keterangan di sini...",
    nilaiAwal: data.nilaiAwal || "",
    labelYa: data.labelYa || "Kirim",
    labelBatal: data.labelBatal || "Batal",
    wajib: data.wajib !== false,
    pesanWajib: data.pesanWajib || "Keterangan wajib diisi.",
    nada: data.nada || "bahaya",
  });
}
