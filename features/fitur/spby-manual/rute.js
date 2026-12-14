// API SPBY MANUAL — /api/kwitansi/spby-manual/...
// Semua isi SPBY diketik sendiri, termasuk kalimat pembayaran (dicetak apa
// adanya) dan penanda tangan (terisi awal dari .env, boleh diganti).

const { pasangSpbyUmum } = require("../../spbyUmum");

function susunUraian({ keperluan }, GalatKwitansi) {
  if (!keperluan) throw new GalatKwitansi("\"Untuk pembayaran\" wajib diisi.");
  return keperluan;
}

const pasang = (app, alat) =>
  pasangSpbyUmum(app, alat, { slug: "spby-manual", judul: "SPBY Manual", susunUraian, pejabatManual: true });

module.exports = { pasang };
