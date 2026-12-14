// API SPBY PEMELIHARAAN KOMPUTER — /api/kwitansi/pemeliharaan-komputer/...
// Biaya servis komputer/laptop/printer, satu nominal tanpa rincian.
// Kode akun bawaan perlu dipastikan ke Tata Usaha; bisa diubah di form.

const { pasangSpbyUmum, denganAkhiran } = require("../../spbyUmum");

function susunUraian({ keperluan }, GalatKwitansi) {
  if (!keperluan) throw new GalatKwitansi("Perangkat yang dipelihara wajib diisi.");
  return denganAkhiran(`Biaya pemeliharaan komputer ${keperluan.replace(/[.,;\s]+$/, "")} Biro Keuangan dan BMN`);
}

const pasang = (app, alat) =>
  pasangSpbyUmum(app, alat, {
    slug: "pemeliharaan-komputer",
    judul: "Pemeliharaan Komputer",
    susunUraian,
    bawaan: { kegiatan: "2158.EBA.994", kode_akun: "523121" },
  });

module.exports = { pasang };
