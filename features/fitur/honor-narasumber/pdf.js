// =========================================================
// PDF SPBY, KWITANSI & DAFTAR NOMINATIF HONOR TIM/NARASUMBER
// =========================================================

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { pasangFont, halamanSpby, terbilangRupiah, tanggalPanjang } = require("../../spbyServisPdf");
const { tanpaGelar } = require("../../tanpaGelar");
const { akunLengkap: akunLengkapDari, kegiatanSpby } = require("../../mak");

const FONT_DIR = path.join(__dirname, "..", "..", "..", "assets", "fonts");
const ISI = "Tahoma";
const TEBAL = "Tahoma-Tebal";
const JUDUL_KWITANSI = "Times-TebalMiring";

function pasangFontHonor(doc) {
  const daftar = [
    [ISI, "tahoma.ttf", "Helvetica"],
    [TEBAL, "tahomabd.ttf", "Helvetica-Bold"],
    [JUDUL_KWITANSI, "timesbi.ttf", "Times-BoldItalic"],
  ];
  for (const [nama, berkas, cadangan] of daftar) {
    const lokasi = path.join(FONT_DIR, berkas);
    doc.registerFont(nama, fs.existsSync(lokasi) ? lokasi : cadangan);
  }
}

const angka = (n) => Math.floor(Number(n) || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${angka(n)}`;

function namaSebaris(doc, teks, x, y, w, ukuran = 9.5) {
  let u = ukuran;
  doc.fontSize(u);
  while (u > 6.5 && doc.widthOfString(teks) > w - 4) {
    u -= 0.5;
    doc.fontSize(u);
  }
  doc.text(teks, x, y, { width: w, align: "center", lineBreak: false });
  doc.fontSize(ukuran);
}

function susunUraian(isian) {
  const jenis = isian.jenis_honor === "tim" ? "honorarium tim pelaksana kegiatan" : "honorarium narasumber/moderator";
  const rangka = String(isian.dalam_rangka || "").replace(/^dalam rangka\s*/i, "");
  return `Pembayaran ${jenis} dalam rangka ${rangka} pada tanggal ${tanggalPanjang(isian.tanggal_kegiatan)}, sesuai daftar nominatif terlampir`;
}

function halamanKwitansiHonor(doc, { isian, hitungan, pejabat }) {
  doc.addPage({ size: "A4", layout: "portrait", margins: { top: 40, bottom: 40, left: 45, right: 45 } });
  doc.lineWidth(0.8).rect(24, 24, doc.page.width - 48, doc.page.height - 48).stroke();

  const x = doc.page.margins.left;
  const w = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const tgl = isian.tanggal_spby || isian.tanggal_kegiatan;
  const thn = String(tgl || "2026").slice(0, 4);
  const akunLengkap = akunLengkapDari(isian.kegiatan || "2158.EBA.994", isian.kode_akun || "522151");

  doc.font(JUDUL_KWITANSI).fontSize(20).text("KWITANSI", x, 32, { width: w, align: "center", underline: true });
  let y = doc.y + 2;
  doc.lineWidth(1.2).moveTo(x, y).lineTo(x + w, y).stroke();
  y += 8;

  const xTitikMeta = x + 120;
  const xIsiMeta = x + 135;
  const noBkuInput = isian.no_bku ? String(isian.no_bku).trim() : "";
  const noBkuTeks = noBkuInput ? `${noBkuInput} /BKU /${thn}` : `            /BKU          /${thn}`;

  doc.font(ISI).fontSize(10);
  doc.text("No. BKU", x, y, { lineBreak: false });
  doc.text(":", xTitikMeta, y, { lineBreak: false });
  doc.text(noBkuTeks, xIsiMeta, y);
  y = doc.y + 2;
  doc.text("Tahun Anggaran", x, y, { lineBreak: false });
  doc.text(":", xTitikMeta, y, { lineBreak: false });
  doc.text(thn, xIsiMeta, y);
  y = doc.y + 2;
  doc.text("Akun", x, y, { lineBreak: false });
  doc.text(":", xTitikMeta, y, { lineBreak: false });
  doc.text(akunLengkap, xIsiMeta, y);
  y = doc.y + 6;

  doc.lineWidth(1.2).moveTo(x, y).lineTo(x + w, y).stroke();
  doc.lineWidth(0.5).moveTo(x, y + 2.5).lineTo(x + w, y + 2.5).stroke();
  y += 24;

  const xTitik = x + 145;
  const xIsi = x + 155;
  const wIsi = w - 155;

  doc.font(ISI).fontSize(10).text("Sudah Terima Dari", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  doc.text("KPA DIPA Setjen Kemnaker", xIsi, y, { width: wIsi });
  y = doc.y + 8;

  doc.font(ISI).fontSize(10).text("Rp.", xIsi, y + 4, { lineBreak: false });
  doc.rect(xIsi + 26, y, 190, 22).stroke("#000000");
  doc.font(ISI).fontSize(10).text(angka(hitungan.total), xIsi + 32, y + 5, { width: 178, align: "left" });
  y += 34;

  doc.font(ISI).fontSize(10).text("Banyaknya Uang", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  doc.rect(xIsi, y, wIsi, 24).stroke("#000000");
  doc.font(ISI).fontSize(9.5).text(terbilangRupiah(hitungan.total), xIsi + 6, y + 6, { width: wIsi - 12 });
  y += 28;
  doc.rect(xIsi, y, wIsi, 16).stroke("#000000");
  y += 24;

  doc.font(ISI).fontSize(10).text("Untuk Pembayaran", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  const tKotakBayar = 72;
  doc.rect(xIsi, y, wIsi, tKotakBayar).stroke("#000000");
  doc.font(ISI).fontSize(9.5).text(susunUraian(isian), xIsi + 6, y + 6, { width: wIsi - 12, align: "justify" });
  y += tKotakBayar + 12;

  doc.lineWidth(1.2).moveTo(x, y).lineTo(x + w, y).stroke();
  doc.lineWidth(0.5).moveTo(x, y + 2.5).lineTo(x + w, y + 2.5).stroke();
  y += 18;

  const colW = w / 3;
  const xCol1 = x;
  const xCol2 = x + colW;
  const xCol3 = x + colW * 2;

  doc.font(ISI).fontSize(9.5);
  doc.text("Setuju dibayar", xCol1, y, { width: colW, align: "center" });
  doc.text("Lunas dibayar", xCol2, y, { width: colW, align: "center" });
  doc.text(`Jakarta,      ${tanggalPanjang(tgl)}`, xCol3, y, { width: colW, align: "center" });

  doc.text("Pejabat Pembuat Komitmen", xCol1, y + 13, { width: colW, align: "center" });
  doc.text("Bendahara Pengeluaran", xCol2, y + 13, { width: colW, align: "center" });

  doc.text("Biro Keuangan Kemnaker", xCol1, y + 26, { width: colW, align: "center" });
  doc.text("Biro Keuangan Kemnaker", xCol2, y + 26, { width: colW, align: "center" });

  const yLineTtd = y + 92;
  const ppkNama = pejabat?.ppk?.nama || "";
  const ppkNip = pejabat?.ppk?.nip || "";
  const bendaharaNama = pejabat?.bendahara?.nama || "";
  const bendaharaNip = pejabat?.bendahara?.nip || "";
  const penerimaNama = tanpaGelar(isian.ttd_penerima_nama || hitungan.penerima[0]?.nama || "");
  const penerimaNip = String(isian.ttd_penerima_nip || hitungan.penerima[0]?.nip || "").trim();

  doc.font(ISI).fontSize(9.5);
  if (ppkNama) namaSebaris(doc, ppkNama, xCol1, yLineTtd - 14, colW);
  if (bendaharaNama) namaSebaris(doc, bendaharaNama, xCol2, yLineTtd - 14, colW);
  if (penerimaNama) namaSebaris(doc, penerimaNama, xCol3, yLineTtd - 14, colW);

  const padLine = 16;
  doc.lineWidth(1).moveTo(xCol1 + padLine, yLineTtd).lineTo(xCol1 + colW - padLine, yLineTtd).stroke();
  doc.lineWidth(1).moveTo(xCol2 + padLine, yLineTtd).lineTo(xCol2 + colW - padLine, yLineTtd).stroke();
  doc.lineWidth(1).moveTo(xCol3 + padLine, yLineTtd).lineTo(xCol3 + colW - padLine, yLineTtd).stroke();

  doc.text(ppkNip ? `NIP. ${ppkNip}` : "NIP.", xCol1, yLineTtd + 4, { width: colW, align: "center" });
  doc.text(bendaharaNip ? `NIP. ${bendaharaNip}` : "NIP.", xCol2, yLineTtd + 4, { width: colW, align: "center" });
  doc.text(penerimaNip ? `NIP. ${penerimaNip}` : "NIP.", xCol3, yLineTtd + 4, { width: colW, align: "center" });
}

function halamanNominatifHonor(doc, { isian, hitungan, pejabat }) {
  doc.addPage({ size: "A4", layout: "portrait", margins: { top: 40, bottom: 40, left: 36, right: 36 } });
  const x = doc.page.margins.left;
  const w = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc.font(TEBAL).fontSize(12).text("DAFTAR NOMINATIF PENERIMAAN HONORARIUM", x, 36, { width: w, align: "center" });
  doc.font(ISI).fontSize(9.5).text(isian.dalam_rangka, x, doc.y + 4, { width: w, align: "center" });
  doc.text(`Tanggal: ${tanggalPanjang(isian.tanggal_kegiatan)}`, x, doc.y + 2, { width: w, align: "center" });

  let y = doc.y + 14;
  const cols = [28, 150, 82, 42, 72, 65, 84];
  const labels = ["No", "Nama / Jabatan", "Peran", "Jml", "Bruto", "PPh 21", "Netto"];

  const kepalaTabel = () => {
    doc.font(TEBAL).fontSize(8.5);
    doc.rect(x, y, w, 20).fillAndStroke("#E5E9EE", "#9CA3AF");
    doc.fillColor("#000000");
    let cx = x;
    labels.forEach((l, i) => {
      doc.text(l, cx + 3, y + 6, { width: cols[i] - 6, align: i === 0 || i === 3 ? "center" : i >= 4 ? "right" : "left" });
      cx += cols[i];
    });
    y += 20;
    doc.font(ISI).fontSize(8.5);
  };
  const halamanBaru = () => {
    doc.addPage({ size: "A4", layout: "portrait", margins: { top: 40, bottom: 40, left: 36, right: 36 } });
    y = 40;
  };

  kepalaTabel();
  hitungan.penerima.forEach((p, idx) => {
    if (y > doc.page.height - 70) {
      halamanBaru();
      kepalaTabel();
    }
    doc.rect(x, y, w, 22).stroke("#D1D5DB");
    let rx = x;
    doc.text(String(idx + 1), rx + 3, y + 6, { width: cols[0] - 6, align: "center" });
    rx += cols[0];
    doc.text(`${p.nama}${p.golongan ? ` (${p.golongan})` : ""}`, rx + 3, y + 6, { width: cols[1] - 6, lineBreak: false });
    rx += cols[1];
    doc.text(p.peran || "-", rx + 3, y + 6, { width: cols[2] - 6, lineBreak: false });
    rx += cols[2];
    doc.text(`${p.jumlah_jam} ${p.satuan}`, rx + 3, y + 6, { width: cols[3] - 6, align: "center" });
    rx += cols[3];
    doc.text(rupiah(p.bruto), rx + 3, y + 6, { width: cols[4] - 6, align: "right" });
    rx += cols[4];
    doc.text(rupiah(p.pajak), rx + 3, y + 6, { width: cols[5] - 6, align: "right" });
    rx += cols[5];
    doc.text(rupiah(p.netto), rx + 3, y + 6, { width: cols[6] - 6, align: "right" });
    y += 22;
  });

  // Total dan tanda tangan tidak dipisah halaman.
  if (y > doc.page.height - 175) halamanBaru();
  doc.font(TEBAL).fontSize(8.5);
  doc.rect(x, y, w, 20).fillAndStroke("#F3F4F6", "#9CA3AF");
  doc.fillColor("#000000");
  doc.text("TOTAL", x + 6, y + 6, { width: cols[0] + cols[1] + cols[2] + cols[3] - 12, align: "right" });
  const xBruto = x + cols[0] + cols[1] + cols[2] + cols[3];
  doc.text(rupiah(hitungan.total), xBruto + 3, y + 6, { width: cols[4] - 6, align: "right" });
  doc.text(rupiah(hitungan.pajak), xBruto + cols[4] + 3, y + 6, { width: cols[5] - 6, align: "right" });
  doc.text(rupiah(hitungan.netto), xBruto + cols[4] + cols[5] + 3, y + 6, { width: cols[6] - 6, align: "right" });
  y += 32;

  const colW = w / 2;
  doc.font(ISI).fontSize(9.5);
  doc.text("Mengetahui,", x, y, { width: colW, align: "center" });
  doc.text("Pejabat Pembuat Komitmen", x, y + 12, { width: colW, align: "center" });
  doc.text("Lunas dibayar,", x + colW, y, { width: colW, align: "center" });
  doc.text("Bendahara Pengeluaran", x + colW, y + 12, { width: colW, align: "center" });

  const ttdY = y + 60;
  doc.text(pejabat?.ppk?.nama || "", x, ttdY, { width: colW, align: "center", underline: true });
  doc.text(pejabat?.ppk?.nip ? `NIP. ${pejabat.ppk.nip}` : "NIP. -", x, ttdY + 14, { width: colW, align: "center" });
  doc.text(pejabat?.bendahara?.nama || "", x + colW, ttdY, { width: colW, align: "center", underline: true });
  doc.text(pejabat?.bendahara?.nip ? `NIP. ${pejabat.bendahara.nip}` : "NIP. -", x + colW, ttdY + 14, { width: colW, align: "center" });
}

function tulisHonorPdf({ isian, hitungan, pejabat, streamRes }) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 40, bottom: 40, left: 36, right: 36 },
    info: {
      Title: `SPBY & Kwitansi Honor - ${isian.dalam_rangka}`,
      Author: "Administrasi Rokeu Biro Keuangan dan BMN",
    },
  });
  pasangFont(doc);
  pasangFontHonor(doc);

  halamanSpby(doc, {
    tanggalSurat: isian.tanggal_spby || isian.tanggal_kegiatan,
    tanggalServis: isian.tanggal_kegiatan,
    nomor: isian.nomor_spby || "",
    biaya: hitungan.total,
    bengkel: isian.penerima?.[0]?.nama ? `${isian.penerima[0].nama}${hitungan.penerima.length > 1 ? " dkk." : ""}` : "Tim / Narasumber",
    uraianPembayaran: susunUraian(isian),
    kegiatan: kegiatanSpby(isian.kegiatan || "2158.EBA.994"),
    akun: isian.kode_akun || "522151",
    bendahara: pejabat.bendahara,
    ppk: pejabat.ppk,
  });
  halamanKwitansiHonor(doc, { isian, hitungan, pejabat });
  halamanNominatifHonor(doc, { isian, hitungan, pejabat });

  doc.pipe(streamRes);
  doc.end();
  return doc;
}

module.exports = { tulisHonorPdf };
