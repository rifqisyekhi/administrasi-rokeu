// =========================================================
// PDF SURAT PERNYATAAN TANGGUNG JAWAB BELANJA (SPTB)
// =========================================================

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { terbilangRupiah, tanggalPanjang } = require("../../spbyServisPdf");

const FONT_DIR = path.join(__dirname, "..", "..", "..", "assets", "fonts");
const ISI = "Tahoma";
const TEBAL = "Tahoma-Tebal";

function pasangFontSptb(doc) {
  const daftar = [
    [ISI, "tahoma.ttf", "Helvetica"],
    [TEBAL, "tahomabd.ttf", "Helvetica-Bold"],
  ];
  for (const [nama, berkas, cadangan] of daftar) {
    const lokasi = path.join(FONT_DIR, berkas);
    doc.registerFont(nama, fs.existsSync(lokasi) ? lokasi : cadangan);
  }
}

const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");

function tulisSptbPdf({ bidang, tahun, bulan, kodeAkun, baris, totalBruto, totalPajak, totalNetto, pejabat, operator, streamRes }) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 36, bottom: 36, left: 36, right: 36 },
    info: {
      Title: `SPTB ${bidang || "Semua Bidang"} ${tahun}`,
      Author: "Administrasi Rokeu Biro Keuangan dan BMN",
    },
  });
  pasangFontSptb(doc);

  const x = doc.page.margins.left;
  const w = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc.font(TEBAL).fontSize(11).text("KEMENTERIAN KETENAGAKERJAAN", x, 36, { width: w, align: "center" });
  doc.text("BIRO KEUANGAN DAN BARANG MILIK NEGARA", x, doc.y + 2, { width: w, align: "center" });
  doc.fontSize(12).text("SURAT PERNYATAAN TANGGUNG JAWAB BELANJA (SPTB)", x, doc.y + 10, {
    width: w,
    align: "center",
    underline: true,
  });

  let y = doc.y + 14;
  doc.font(ISI).fontSize(9.5);
  doc.text(`Bidang Pelaksana : ${bidang || "Semua Bidang"}`, x, y);
  doc.text(`Tahun Anggaran   : ${tahun}${bulan ? ` (Bulan ${bulan})` : ""}${kodeAkun ? ` • Akun ${kodeAkun}` : ""}`, x, doc.y + 2);

  y = doc.y + 10;
  doc.text(
    "Yang bertanda tangan di bawah ini menyatakan bahwa seluruh bukti pengeluaran belanja di bawah ini telah diuji kebenaran materil dan kelengkapannya sesuai ketentuan yang berlaku:",
    x,
    y,
    { width: w, align: "justify" },
  );

  y = doc.y + 10;
  const cols = [24, 58, 104, 163, 42, 60, 72];
  const labels = ["No", "Tanggal", "Jenis", "Uraian / Penerima", "Akun", "PPh", "Bruto"];

  const gambarHeaderTabel = (yPos) => {
    doc.font(TEBAL).fontSize(8);
    doc.rect(x, yPos, w, 20).fillAndStroke("#E5E9EE", "#9CA3AF");
    doc.fillColor("#000000");
    let cx = x;
    labels.forEach((lbl, i) => {
      doc.text(lbl, cx + 3, yPos + 6, { width: cols[i] - 6, align: i === 0 || i === 4 ? "center" : i >= 5 ? "right" : "left" });
      cx += cols[i];
    });
    return yPos + 20;
  };

  y = gambarHeaderTabel(y);
  doc.font(ISI).fontSize(8);

  baris.forEach((r, idx) => {
    if (y > doc.page.height - 130) {
      doc.addPage();
      y = gambarHeaderTabel(40);
      doc.font(ISI).fontSize(8);
    }
    doc.rect(x, y, w, 20).stroke("#D1D5DB");
    let rx = x;
    doc.text(String(idx + 1), rx + 3, y + 6, { width: cols[0] - 6, align: "center" });
    rx += cols[0];
    doc.text(String(r.tanggal || "-").split("-").reverse().join("/"), rx + 3, y + 6, { width: cols[1] - 6 });
    rx += cols[1];
    doc.text(String(r.label_jenis || r.jenis), rx + 3, y + 6, { width: cols[2] - 6, height: 9, ellipsis: true });
    rx += cols[2];
    doc.text(String(r.uraian || "-").replace(/\s+/g, " "), rx + 3, y + 6, { width: cols[3] - 6, height: 9, ellipsis: true });
    rx += cols[3];
    doc.text(String(r.kode_akun || "-"), rx + 3, y + 6, { width: cols[4] - 6, align: "center" });
    rx += cols[4];
    doc.text(rupiah(r.pajak), rx + 3, y + 6, { width: cols[5] - 6, align: "right" });
    rx += cols[5];
    doc.text(rupiah(r.bruto), rx + 3, y + 6, { width: cols[6] - 6, align: "right" });
    y += 20;
  });

  doc.font(TEBAL).fontSize(8.5);
  doc.rect(x, y, w, 20).fillAndStroke("#F3F4F6", "#9CA3AF");
  doc.fillColor("#000000");
  doc.text("TOTAL", x + 4, y + 6, { width: cols[0] + cols[1] + cols[2] + cols[3] + cols[4] - 10, align: "right" });
  const xPajak = x + cols[0] + cols[1] + cols[2] + cols[3] + cols[4];
  doc.text(rupiah(totalPajak), xPajak + 3, y + 6, { width: cols[5] - 6, align: "right" });
  doc.text(rupiah(totalBruto), xPajak + cols[5] + 3, y + 6, { width: cols[6] - 6, align: "right" });
  y += 26;

  doc.font(ISI).fontSize(9);
  doc.text(`Total Bruto: ${rupiah(totalBruto)} (${terbilangRupiah(totalBruto)}) • Total Netto: ${rupiah(totalNetto)}`, x, y, {
    width: w,
  });

  y += 24;
  if (y > doc.page.height - 120) {
    doc.addPage();
    y = 40;
  }

  const colW = w / 2;
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  doc.font(ISI).fontSize(9.5);
  doc.text("Mengetahui,", x, y, { width: colW, align: "center" });
  doc.text("Pejabat Pembuat Komitmen", x, y + 12, { width: colW, align: "center" });
  doc.text(`Jakarta, ${tanggalPanjang(hariIni)}`, x + colW, y, { width: colW, align: "center" });
  doc.text("Operator / Pembuat Rekap", x + colW, y + 12, { width: colW, align: "center" });

  const ttdY = y + 58;
  doc.text(pejabat?.ppk?.nama || "", x, ttdY, { width: colW, align: "center", underline: true });
  doc.text(pejabat?.ppk?.nip ? `NIP. ${pejabat.ppk.nip}` : "NIP. -", x, ttdY + 14, { width: colW, align: "center" });
  doc.text(operator?.nama || "", x + colW, ttdY, { width: colW, align: "center", underline: true });
  doc.text(operator?.nip ? `NIP. ${operator.nip}` : `Bidang ${bidang || "-"}`, x + colW, ttdY + 14, { width: colW, align: "center" });

  doc.pipe(streamRes);
  doc.end();
  return doc;
}

module.exports = { tulisSptbPdf };
