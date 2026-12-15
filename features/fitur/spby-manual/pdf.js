// =========================================================
// PDF SPBY & KWITANSI SPBY MANUAL
// =========================================================

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { pasangFont, halamanSpby, halamanLampiran, terbilangRupiah, tanggalPanjang } = require("../../spbyServisPdf");
const { tanpaGelar } = require("../../tanpaGelar");

const FONT_DIR = path.join(__dirname, "..", "..", "..", "assets", "fonts");
const ISI = "Tahoma";
const JUDUL_KWITANSI = "Times-TebalMiring";

function pasangFontKwitansi(doc) {
  const daftar = [
    [ISI, "tahoma.ttf", "Helvetica"],
    [JUDUL_KWITANSI, "timesbi.ttf", "Times-BoldItalic"],
  ];
  for (const [nama, berkas, cadangan] of daftar) {
    const lokasi = path.join(FONT_DIR, berkas);
    doc.registerFont(nama, fs.existsSync(lokasi) ? lokasi : cadangan);
  }
}

const angka = (n) => Math.floor(Number(n) || 0).toLocaleString("id-ID");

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

function susunAkunLengkap(kegiatan, kodeAkun) {
  const k = String(kegiatan || "2158.EBA.994").trim();
  const a = String(kodeAkun || "").trim();
  if (/^\d{3}\./.test(k)) return a ? `${k}.${a}` : k;
  return a ? `026.01.WA.${k}.002.A.${a}` : `026.01.WA.${k}.002.A`;
}

function halamanKwitansi(doc, { isian, uraian, pejabat }) {
  doc.addPage({ size: "A4", layout: "portrait", margins: { top: 40, bottom: 40, left: 45, right: 45 } });
  doc.lineWidth(0.8).rect(24, 24, doc.page.width - 48, doc.page.height - 48).stroke();

  const x = doc.page.margins.left;
  const w = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const tgl = isian.tanggal || new Date().toISOString().slice(0, 10);
  const thn = tgl.slice(0, 4) || "2026";
  const totalBiaya = Number(isian.nominal) || 0;
  const akunLengkap = susunAkunLengkap(isian.kegiatan, isian.kode_akun);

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
  doc.font(ISI).fontSize(10).text(angka(totalBiaya), xIsi + 32, y + 5, { width: 178, align: "left" });
  y += 34;

  doc.font(ISI).fontSize(10).text("Banyaknya Uang", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  doc.rect(xIsi, y, wIsi, 24).stroke("#000000");
  doc.font(ISI).fontSize(9.5).text(terbilangRupiah(totalBiaya), xIsi + 6, y + 6, { width: wIsi - 12 });
  y += 28;
  doc.rect(xIsi, y, wIsi, 16).stroke("#000000");
  y += 24;

  doc.font(ISI).fontSize(10).text("Untuk Pembayaran", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  const tKotakBayar = 72;
  doc.rect(xIsi, y, wIsi, tKotakBayar).stroke("#000000");
  doc.font(ISI).fontSize(9.5).text(uraian, xIsi + 6, y + 6, { width: wIsi - 12, align: "justify" });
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
  const penerimaNama = tanpaGelar(isian.ttd_penerima_nama || "");
  const penerimaNip = String(isian.ttd_penerima_nip || "").trim();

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

function tulisPdf({ isian, uraian, fotos, pejabat, streamRes }) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 40, bottom: 40, left: 36, right: 36 },
    info: {
      Title: "SPBY & Kwitansi Manual",
      Author: "Administrasi Rokeu Biro Keuangan dan BMN",
    },
  });
  pasangFont(doc);
  pasangFontKwitansi(doc);

  halamanSpby(doc, {
    tanggalSurat: isian.tanggal,
    tanggalServis: isian.tanggal,
    nomor: isian.nomor_spby,
    biaya: isian.nominal,
    bengkel: isian.kepada,
    uraianPembayaran: uraian,
    kegiatan: isian.kegiatan,
    akun: isian.kode_akun,
    bendahara: pejabat.bendahara,
    ppk: pejabat.ppk,
  });
  halamanKwitansi(doc, { isian, uraian, pejabat });
  halamanLampiran(doc, { fotos });

  doc.pipe(streamRes);
  doc.end();
  return doc;
}

module.exports = { tulisPdf };
