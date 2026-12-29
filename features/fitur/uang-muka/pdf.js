// =========================================================
// PDF TANDA TERIMA UANG MUKA
// =========================================================

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { terbilangRupiah, tanggalPanjang } = require("../../spbyServisPdf");
const { tanpaGelar } = require("../../tanpaGelar");

const FONT_DIR = path.join(__dirname, "..", "..", "..", "assets", "fonts");
const ISI = "Tahoma";
const TEBAL = "Tahoma-Tebal";
const JUDUL = "Times-TebalMiring";

function pasangFontUm(doc) {
  const daftar = [
    [ISI, "tahoma.ttf", "Helvetica"],
    [TEBAL, "tahomabd.ttf", "Helvetica-Bold"],
    [JUDUL, "timesbi.ttf", "Times-BoldItalic"],
  ];
  for (const [nama, berkas, cadangan] of daftar) {
    const lokasi = path.join(FONT_DIR, berkas);
    doc.registerFont(nama, fs.existsSync(lokasi) ? lokasi : cadangan);
  }
}

const rupiah = (n) => `Rp ${Math.floor(Number(n) || 0).toLocaleString("id-ID")}`;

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

function tulisTandaTerimaUmPdf({ baris, pejabat, streamRes }) {
  const doc = new PDFDocument({ size: "A4", layout: "portrait", margins: { top: 42, bottom: 42, left: 46, right: 46 } });
  pasangFontUm(doc);
  doc.pipe(streamRes);

  // Bingkai halaman
  doc.lineWidth(0.8).rect(24, 24, doc.page.width - 48, doc.page.height - 48).stroke();

  const x = doc.page.margins.left;
  const w = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const riwayat = Array.isArray(baris.riwayat) ? baris.riwayat : [];
  const entriCair = [...riwayat].reverse().find((r) => String(r.aksi || "").includes("dicairkan"));
  const tglCair = entriCair?.waktu ? entriCair.waktu.slice(0, 10) : baris.tanggal;
  const tahun = String(baris.tahun || tglCair || "2026").slice(0, 4);
  const nomorUm = `UM-${String(baris.id).padStart(4, "0")}/${baris.bidang}/${tahun}`;

  // Kop & Judul
  doc.font(TEBAL).fontSize(11).text("KEMENTERIAN KETENAGAKERJAAN REPUBLIK INDONESIA", x, 36, { width: w, align: "center" });
  doc.font(TEBAL).fontSize(11).text("BIRO KEUANGAN DAN BARANG MILIK NEGARA", { width: w, align: "center" });
  let y = doc.y + 10;

  doc.font(JUDUL).fontSize(18).text("TANDA TERIMA UANG MUKA", x, y, { width: w, align: "center", underline: true });
  y = doc.y + 10;

  doc.lineWidth(1.2).moveTo(x, y).lineTo(x + w, y).stroke();
  doc.lineWidth(0.5).moveTo(x, y + 2.5).lineTo(x + w, y + 2.5).stroke();
  y += 14;

  // Metadata ringkas
  const xTitikMeta = x + 120;
  const xIsiMeta = x + 132;
  const meta = [
    ["Nomor", nomorUm],
    ["Tahun Anggaran", tahun],
    ["Bagian / Bidang", baris.bidang || "-"],
    ["Kode Akun", baris.kode_akun || "-"],
    ["Tanggal Pencairan", tanggalPanjang(tglCair)],
  ];
  doc.font(ISI).fontSize(10);
  for (const [lbl, val] of meta) {
    doc.text(lbl, x, y, { lineBreak: false });
    doc.text(":", xTitikMeta, y, { lineBreak: false });
    doc.text(String(val), xIsiMeta, y);
    y = doc.y + 3;
  }

  y += 8;
  doc.lineWidth(0.8).moveTo(x, y).lineTo(x + w, y).stroke();
  y += 18;

  // Isi tanda terima
  const xTitik = x + 135;
  const xIsi = x + 148;
  const wIsi = w - 148;

  doc.font(ISI).fontSize(10).text("Sudah Terima Dari", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  doc.text("Bendahara Pengeluaran Biro Keuangan dan BMN", xIsi, y, { width: wIsi });
  y = doc.y + 10;

  doc.font(ISI).text("Uang Sejumlah", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  doc.font(TEBAL).fontSize(11).text(rupiah(baris.nominal), xIsi, y, { width: wIsi });
  y = doc.y + 4;
  doc.font(ISI).fontSize(10).text(`# ${terbilangRupiah(baris.nominal)} #`, xIsi, y, { width: wIsi });
  y = doc.y + 12;

  doc.font(ISI).text("Untuk Keperluan", x, y, { lineBreak: false });
  doc.text(":", xTitik, y, { lineBreak: false });
  doc.text(String(baris.keperluan || "-"), xIsi, y, { width: wIsi });
  y = doc.y + 14;

  doc.font(ISI).fontSize(9.5).text(
    "Dana uang muka tersebut diterima untuk pelaksanaan kegiatan sebagaimana tercantum di atas dan wajib dipertanggungjawabkan melalui SPJ setelah kegiatan selesai.",
    x,
    y,
    { width: w },
  );
  y = doc.y + 28;

  // Kolom tanda tangan 3 pihak
  const colW = w / 3;
  const xKiri = x;
  const xTengah = x + colW;
  const xKanan = x + colW * 2;

  const ppkNama = pejabat?.ppk?.nama || baris.diputus_oleh || "-";
  const ppkNip = pejabat?.ppk?.nip ? `NIP. ${pejabat.ppk.nip}` : "";
  const bendNama = pejabat?.bendahara?.nama || entriCair?.oleh || "-";
  const bendNip = pejabat?.bendahara?.nip ? `NIP. ${pejabat.bendahara.nip}` : "";
  const penerimaNama = tanpaGelar(baris.diajukan_oleh || baris.dibuat_oleh || "-");

  doc.font(ISI).fontSize(9.5);
  doc.text("Mengetahui / Menyetujui,", xKiri, y, { width: colW, align: "center" });
  doc.text("Pejabat Pembuat Komitmen", xKiri, doc.y + 2, { width: colW, align: "center" });

  doc.text("Yang Menyerahkan,", xTengah, y, { width: colW, align: "center" });
  doc.text("Bendahara Pengeluaran", xTengah, y + 13, { width: colW, align: "center" });

  doc.text(`Jakarta, ${tanggalPanjang(tglCair)}`, xKanan, y, { width: colW, align: "center" });
  doc.text("Yang Menerima (PUM),", xKanan, y + 13, { width: colW, align: "center" });

  const yNama = y + 72;
  doc.font(TEBAL);
  namaSebaris(doc, ppkNama, xKiri, yNama, colW);
  namaSebaris(doc, bendNama, xTengah, yNama, colW);
  namaSebaris(doc, penerimaNama, xKanan, yNama, colW);

  doc.font(ISI).fontSize(8.5);
  if (ppkNip) doc.text(ppkNip, xKiri, yNama + 14, { width: colW, align: "center" });
  if (bendNip) doc.text(bendNip, xTengah, yNama + 14, { width: colW, align: "center" });
  doc.text(`Operator Bidang ${baris.bidang || "-"}`, xKanan, yNama + 14, { width: colW, align: "center" });

  doc.end();
}

module.exports = { tulisTandaTerimaUmPdf };
