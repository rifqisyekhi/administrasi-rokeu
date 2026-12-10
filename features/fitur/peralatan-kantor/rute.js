// API SPBY PERALATAN KANTOR — /api/kwitansi/peralatan-kantor/...
// Tanpa rincian barang: cukup "dalam rangka" (diketik) dan satu nominal.
// Kode akun bawaan perlu dipastikan ke Tata Usaha; bisa diubah di form.

const { pasangSpbyUmum, denganAkhiran } = require("../../spbyUmum");

function susunUraian({ keperluan }, GalatKwitansi) {
  const rangka = keperluan.replace(/^dalam rangka\s+/i, "");
  if (!rangka) throw new GalatKwitansi("\"Dalam rangka\" wajib diisi.");
  return denganAkhiran(`Pembelian peralatan kantor dalam rangka ${rangka}`);
}

const pasang = (app, alat) =>
  pasangSpbyUmum(app, alat, {
    slug: "peralatan-kantor",
    judul: "Peralatan Kantor",
    susunUraian,
    bawaan: { kegiatan: "2158.EBA.994", kode_akun: "521111" },
  });

module.exports = { pasang };
