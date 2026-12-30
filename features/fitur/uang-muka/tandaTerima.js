// =========================================================
// PDF TANDA TERIMA UANG MUKA
// =========================================================
//
// Meniru lembar "Tanda Terima Uang" Biro Keuangan. Dua jenis:
//   cair     Bendahara menyerahkan uang muka ke bagian pengaju.
//   selisih  Setelah pertanggungjawaban selesai:
//            kurang bayar = Bendahara membayar kekurangannya ke bagian,
//            lebih bayar  = bagian mengembalikan kelebihannya ke Bendahara.
//            Nihil tidak punya tanda terima.
// Nama Bendahara dari Kelola Akses (alat.pejabat). Nama dari bagian:
// pengaju uang muka (pencairan) dan pengaju SPJ ke PPK (kurang/lebih bayar).

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { terbilangRupiah, tanggalPanjang, hariIniWIB } = require("../../spbyServisPdf");

const FONT_DIR = path.join(__dirname, "..", "..", "..", "assets", "fonts");
const ISI = "Arial";
const TEBAL = "Arial-Tebal";

function pasangFont(doc) {
  const daftar = [
    [ISI, "arial.ttf", "Helvetica"],
    [TEBAL, "arialbd.ttf", "Helvetica-Bold"],
  ];
  for (const [nama, berkas, cadangan] of daftar) {
    const lokasi = path.join(FONT_DIR, berkas);
    doc.registerFont(nama, fs.existsSync(lokasi) ? lokasi : cadangan);
  }
}

const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");
// "Enam belas juta ... rupiah" → "Enam Belas Juta ... Rupiah", seperti lembar aslinya.
const hurufBesarAwal = (s) => s.replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase());

// Tanggal WIB dari riwayat terakhir dengan aksi itu. Data lama tanpa riwayat: hari ini.
function tanggalDari(riwayat, aksi) {
  const r = (Array.isArray(riwayat) ? riwayat : []).filter((x) => x?.aksi === aksi).at(-1);
  return r?.waktu ? hariIniWIB(new Date(r.waktu)) : hariIniWIB();
}

const pengajuUm = (um) => um.diajukan_oleh || um.dibuat_oleh || "";
// Pengaju SPJ ke PPK; beberapa orang digabung. Data lama tanpa nama: pengaju uang muka.
const pemberiSpj = (um) =>
  [...new Set((um.spj || []).map((s) => s.diajukan_oleh).filter(Boolean))].join(", ") || pengajuUm(um);

// Isi tanda terima menurut jenisnya; null = tidak ada uang yang berpindah.
function isiTandaTerima(um, jenis, bendahara) {
  const bp = { judul: "BP Setjen Kemnaker", nama: bendahara?.nama || "" };
  if (jenis === "cair") {
    const bagian = { judul: `Bagian ${um.bidang}`, nama: pengajuUm(um) };
    return { judul: "Pencairan", dari: "Bendahara Pengeluaran", jumlah: um.nominal, untuk: um.keperluan, aksi: "dicairkan bendahara", pembayar: bp, penerima: bagian };
  }
  const bagian = { judul: `Bagian ${um.bidang}`, nama: pemberiSpj(um) };
  const selisih = Number(um.total_spj || 0) - Number(um.nominal || 0);
  const aksi = "pertanggungjawaban selesai";
  if (selisih > 0) {
    return { judul: "Kurang Bayar", dari: "Bendahara Pengeluaran", jumlah: selisih, untuk: `Kurang bayar uang muka: ${um.keperluan}`, aksi, pembayar: bp, penerima: bagian };
  }
  if (selisih < 0) {
    return { judul: "Lebih Bayar", dari: `Bagian ${um.bidang}`, jumlah: -selisih, untuk: `Pengembalian lebih bayar uang muka: ${um.keperluan}`, aksi, pembayar: bagian, penerima: bp };
  }
  return null;
}

function tulisTandaTerima({ um, isi, streamRes }) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 40, bottom: 40, left: 24, right: 24 },
    info: {
      Title: `Tanda Terima ${isi.judul} Uang Muka ${um.bidang} ${um.tahun}`,
      Author: "Administrasi Rokeu Biro Keuangan dan BMN",
    },
  });
  pasangFont(doc);

  const x = doc.page.margins.left;
  const w = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // Kop
  doc.font(TEBAL).fontSize(10.5);
  doc.text("KEMENTERIAN KETENAGAKERJAAN", x, 40, { width: w, align: "center" });
  doc.text("BIRO KEUANGAN DAN BMN, SEKRETARIAT JENDERAL", x, doc.y + 1, { width: w, align: "center" });
  doc.text("Jl. Jend. Gatot Subroto Kav. 51 - Jakarta Selatan", x, doc.y + 1, { width: w, align: "center" });
  let y = doc.y + 6;
  doc.moveTo(x, y).lineTo(x + w, y).lineWidth(1.5).stroke();
  doc.moveTo(x, y + 3).lineTo(x + w, y + 3).lineWidth(0.5).stroke();

  doc.font(TEBAL).fontSize(12).text("TANDA TERIMA UANG", x, y + 22, { width: w, align: "center" });

  // Isian: label, titik dua, nilai
  const xTitik = x + 110;
  const xNilai = xTitik + 8;
  const wNilai = x + w - xNilai;
  const baris = (label, nilai, jarak) => {
    y += jarak;
    doc.font(ISI).fontSize(10);
    if (label) doc.text(label, x + 8, y, { lineBreak: false });
    doc.text(":", xTitik, y, { lineBreak: false });
    doc.text(nilai, xNilai, y, { width: wNilai });
    y = doc.y;
  };

  y = doc.y;
  baris("Tahun", String(um.tahun), 22);
  baris("Sudah terima dari", isi.dari, 18);
  baris("PK", rupiah(isi.jumlah), 3);
  baris("", hurufBesarAwal(terbilangRupiah(isi.jumlah)), 6);
  baris("Untuk pembayaran", isi.untuk || "-", 18);

  // Tanda tangan: kiri yang membayarkan, kanan yang menerima.
  const wKol = 180;
  const xKiri = x;
  const xKanan = x + w - wKol;
  const tengah = { width: wKol, align: "center" };
  y += 60;
  doc.font(ISI).fontSize(10);
  doc.text(`Jakarta, ${tanggalPanjang(tanggalDari(um.riwayat, isi.aksi))}`, xKanan - 20, y, { width: wKol + 20, align: "right" });
  y = doc.y + 1;
  doc.text("Yang membayarkan:", xKiri, y, tengah);
  doc.text(isi.pembayar.judul, xKiri, doc.y + 1, tengah);
  doc.text("Yang menerima:", xKanan, y, tengah);
  doc.text(isi.penerima.judul, xKanan, doc.y + 1, tengah);

  y = doc.y + 52;
  doc.lineWidth(0.75);
  doc.moveTo(xKiri + 10, y).lineTo(xKiri + wKol - 10, y).stroke();
  doc.moveTo(xKanan, y).lineTo(xKanan + wKol, y).stroke();
  doc.text(isi.pembayar.nama, xKiri, y + 4, tengah);
  doc.text(isi.penerima.nama, xKanan, y + 4, tengah);

  doc.pipe(streamRes);
  doc.end();
}

module.exports = { isiTandaTerima, tulisTandaTerima };
