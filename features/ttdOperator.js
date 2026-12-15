// =========================================================
// PENANDA TANGAN KOLOM KE-3 KWITANSI
// =========================================================
//
// Nama dan NIP diambil dari akun operator yang login, tidak diketik di
// form. Saat data diubah, penanda tangan yang sudah tersimpan (pembuatnya)
// dipertahankan walau yang mengubah akun lain. Admin bukan penanda tangan,
// jadi namanya tidak pernah dipakai.

const { tanpaGelar } = require("./tanpaGelar");

// tersimpan = { nama, nip } dari data lama, atau kosong untuk data baru.
function ttdOperator(op, tersimpan = {}) {
  const nama = String(tersimpan.nama || "").trim();
  if (nama) return { nama, nip: String(tersimpan.nip || "").replace(/\s+/g, "") };
  if (op?.peran !== "operator") return { nama: "", nip: "" };
  return { nama: tanpaGelar(op.nama), nip: String(op.nip || "").replace(/\s+/g, "") };
}

// Mengisi ttd_penerima_nama dan ttd_penerima_nip di isian.
function isiTtdOperator(isian, op, lama) {
  const ttd = ttdOperator(op, { nama: lama?.ttd_penerima_nama, nip: lama?.ttd_penerima_nip });
  isian.ttd_penerima_nama = ttd.nama;
  isian.ttd_penerima_nip = ttd.nip;
  return isian;
}

module.exports = { ttdOperator, isiTtdOperator };
