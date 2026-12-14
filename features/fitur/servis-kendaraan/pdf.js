// =========================================================
// PDF SPBY SERVIS KENDARAAN (DIBUAT DARI WEB)
// =========================================================
//
// Lembar SPBY dan lampiran fotonya sama dengan laporan WhatsApp
// (features/spbyServisPdf.js): halaman 1 Surat Perintah Bayar dengan
// "Kepada" = bengkel, halaman berikutnya foto nota lalu dokumentasi.
// Penanda tangan: PPK dan Bendahara dari .env (alat.pejabat).

const PDFDocument = require("pdfkit");
const { pasangFont, halamanSpby, halamanLampiran } = require("../../spbyServisPdf");
const { bufferFoto } = require("../../isianSpby");

// Kalimat baku "Untuk pembayaran", sama dengan laporan WhatsApp.
function susunUraian({ jenis, nama_kendaraan: nama, plat }) {
  const roda = jenis === "Motor" ? "roda dua (2)" : "roda empat (4)";
  return (
    `Biaya pemeliharaan kendaraan dinas ${roda} ${nama} dengan Nomor Polisi ${plat || "-"} ` +
    "Biro Keuangan dan BMN, sesuai bukti/faktur terlampir"
  );
}

function tulisServisPdf(servis, { pejabat, kegiatan, akun }, tujuan) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 40, bottom: 40, left: 36, right: 36 },
    info: { Title: `SPBY Servis ${servis.plat || servis.nama_kendaraan}`, Author: "Administrasi Rokeu Biro Keuangan dan BMN" },
  });
  pasangFont(doc);

  halamanSpby(doc, {
    tanggalSurat: servis.tanggal_servis,
    tanggalServis: servis.tanggal_servis,
    nomor: servis.nomor_spby,
    biaya: servis.biaya,
    bengkel: servis.bengkel,
    uraianPembayaran: susunUraian(servis),
    kegiatan,
    akun,
    bendahara: pejabat.bendahara,
    ppk: pejabat.ppk,
  });

  const urut = [...servis.foto.filter((f) => f.jenis === "nota"), ...servis.foto.filter((f) => f.jenis !== "nota")];
  halamanLampiran(doc, { fotos: bufferFoto(urut) });

  // Dialirkan sesudah tergambar: galat gambar masih bisa dibalas JSON.
  doc.pipe(tujuan);
  doc.end();
  return doc;
}

module.exports = { tulisServisPdf, susunUraian };
