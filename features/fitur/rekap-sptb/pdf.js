// =========================================================
// PDF SURAT PERNYATAAN TANGGUNG JAWAB BELANJA (DETAIL SPTB)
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

function kelompokCadangan(baris = []) {
  return baris.map((r, i) => ({
    no: i + 1,
    kegiatan: r.kegiatan || r.uraian || "-",
    rincian: [r],
    totalPajak: Number(r.pajak) || 0,
    totalBruto: Number(r.bruto) || 0,
    totalNetto: Number(r.netto) || 0,
  }));
}

function tulisSptbPdf({ bidang, tahun, bulan, kodeAkun, baris, kelompok, modeDetail = false, totalBruto, totalPajak, totalNetto, pejabat, operator, streamRes }) {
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

  const daftarKelompok = Array.isArray(kelompok) ? kelompok : kelompokCadangan(baris);

  let y = doc.y + 14;
  doc.font(ISI).fontSize(9.5);
  doc.text(`Bidang Pelaksana : ${bidang || "Semua Bidang"}`, x, y);
  doc.text(`Tahun Anggaran   : ${tahun}${bulan ? ` (Bulan ${bulan})` : ""}${kodeAkun ? ` • Akun ${kodeAkun}` : ""}`, x, doc.y + 2);
  if (modeDetail) {
    doc.text(`Rincian          : ${daftarKelompok.length} kegiatan (${(baris || []).length} transaksi belanja)`, x, doc.y + 2);
  }

  y = doc.y + 10;
  doc.text(
    "Yang bertanda tangan di bawah ini menyatakan bahwa seluruh bukti pengeluaran belanja di bawah ini telah diuji kebenaran materil dan kelengkapannya sesuai ketentuan yang berlaku:",
    x,
    y,
    { width: w, align: "justify" },
  );

  y = doc.y + 10;
  if (!modeDetail) {
    // Format SPTB datar (Operator & non-Bendahara) — seperti semula.
    const cols = [24, 58, 104, 163, 42, 60, 72];
    const labels = ["No", "Tanggal", "Jenis", "Uraian / Penerima", "Akun", "PPh", "Bruto"];

    const gambarHeaderDatar = (yPos) => {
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

    y = gambarHeaderDatar(y);
    doc.font(ISI).fontSize(8);

    (baris || []).forEach((r, idx) => {
      if (y > doc.page.height - 130) {
        doc.addPage();
        y = gambarHeaderDatar(40);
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
  } else {
    // Format Detail SPTB per kegiatan (khusus Bendahara): No | Kegiatan | Akun | Jenis | PPh | Bruto
    const cols = [26, 175, 52, 114, 72, 84];
    const labels = ["No", "Kegiatan", "Akun", "Jenis", "PPh", "Bruto"];
    const colX = cols.reduce((acc, cw, i) => {
      acc.push(i === 0 ? x : acc[i - 1] + cols[i - 1]);
      return acc;
    }, []);
    const TINGGI_BARIS = 20;
    const BATAS_BAWAH = doc.page.height - 90;

    const gambarHeaderTabel = (yPos) => {
      doc.font(TEBAL).fontSize(8.5);
      doc.rect(x, yPos, w, 22).fillAndStroke("#E5E9EE", "#9CA3AF");
      doc.fillColor("#000000");
      labels.forEach((lbl, i) => {
        doc.text(lbl, colX[i] + 4, yPos + 7, {
          width: cols[i] - 8,
          align: i === 0 || i === 2 ? "center" : i >= 4 ? "right" : "left",
        });
        if (i > 0) {
          doc.moveTo(colX[i], yPos).lineTo(colX[i], yPos + 22).stroke("#9CA3AF");
        }
      });
      return yPos + 22;
    };

    y = gambarHeaderTabel(y);

    if (!daftarKelompok.length) {
      doc.rect(x, y, w, 24).stroke("#D1D5DB");
      doc.font(ISI).fontSize(8.5).fillColor("#6B7280").text("Belum ada transaksi belanja pada periode ini.", x + 4, y + 7, { width: w - 8, align: "center" });
      doc.fillColor("#000000");
      y += 24;
    }

    daftarKelompok.forEach((k) => {
      const rincian = k.rincian || [];
      const totalBarisBlok = rincian.length + 1; // +1 untuk baris Total per kegiatan
      const tinggiBlok = totalBarisBlok * TINGGI_BARIS;

      if (y + tinggiBlok > BATAS_BAWAH && tinggiBlok <= BATAS_BAWAH - 64) {
        doc.addPage();
        y = gambarHeaderTabel(40);
      }

      let mulaiSegmenY = y;
      let lanjutan = false;

      const gambarKotakKiri = (yAwal, yAkhir, teksKegiatan, nomor) => {
        const h = yAkhir - yAwal;
        if (h <= 0) return;
        doc.rect(colX[0], yAwal, cols[0], h).stroke("#9CA3AF");
        doc.rect(colX[1], yAwal, cols[1], h).stroke("#9CA3AF");
        doc.font(TEBAL).fontSize(8).fillColor("#000000");
        if (nomor) {
          doc.text(String(nomor), colX[0] + 3, yAwal + 6, { width: cols[0] - 6, align: "center" });
        }
        const labelKeg = !bidang && k.bidang ? `${teksKegiatan}\n(Bidang ${k.bidang})` : teksKegiatan;
        doc.text(labelKeg, colX[1] + 4, yAwal + 6, {
          width: cols[1] - 8,
          height: Math.max(12, h - 10),
          ellipsis: true,
        });
      };

      const namaKegiatan = String(k.kegiatan || "-").replace(/\s+/g, " ");

      rincian.forEach((r) => {
        if (y + TINGGI_BARIS > BATAS_BAWAH) {
          gambarKotakKiri(mulaiSegmenY, y, lanjutan ? `${namaKegiatan} (lanjutan)` : namaKegiatan, lanjutan ? "" : k.no);
          doc.addPage();
          y = gambarHeaderTabel(40);
          mulaiSegmenY = y;
          lanjutan = true;
        }

        doc.font(ISI).fontSize(8).fillColor("#000000");
        for (let ci = 2; ci < cols.length; ci += 1) {
          doc.rect(colX[ci], y, cols[ci], TINGGI_BARIS).stroke("#D1D5DB");
        }
        doc.text(String(r.kode_akun || "-"), colX[2] + 3, y + 6, { width: cols[2] - 6, align: "center" });
        doc.text(String(r.label_jenis || r.jenis || "-"), colX[3] + 4, y + 6, {
          width: cols[3] - 8,
          height: 10,
          ellipsis: true,
        });
        doc.text(rupiah(r.pajak), colX[4] + 4, y + 6, { width: cols[4] - 8, align: "right" });
        doc.text(rupiah(r.bruto), colX[5] + 4, y + 6, { width: cols[5] - 8, align: "right" });
        y += TINGGI_BARIS;
      });

      // Baris subtotal Total per kegiatan
      if (y + TINGGI_BARIS > BATAS_BAWAH) {
        gambarKotakKiri(mulaiSegmenY, y, lanjutan ? `${namaKegiatan} (lanjutan)` : namaKegiatan, lanjutan ? "" : k.no);
        doc.addPage();
        y = gambarHeaderTabel(40);
        mulaiSegmenY = y;
        lanjutan = true;
      }

      doc.rect(colX[2], y, cols[2] + cols[3], TINGGI_BARIS).fillAndStroke("#F8FAFC", "#9CA3AF");
      doc.rect(colX[4], y, cols[4], TINGGI_BARIS).fillAndStroke("#F8FAFC", "#9CA3AF");
      doc.rect(colX[5], y, cols[5], TINGGI_BARIS).fillAndStroke("#F8FAFC", "#9CA3AF");
      doc.font(TEBAL).fontSize(8).fillColor("#000000");
      doc.text("Total", colX[2] + 4, y + 6, { width: cols[2] + cols[3] - 8, align: "right" });
      doc.text(rupiah(k.totalPajak), colX[4] + 4, y + 6, { width: cols[4] - 8, align: "right" });
      doc.text(rupiah(k.totalBruto), colX[5] + 4, y + 6, { width: cols[5] - 8, align: "right" });
      y += TINGGI_BARIS;

      gambarKotakKiri(mulaiSegmenY, y, lanjutan ? `${namaKegiatan} (lanjutan)` : namaKegiatan, lanjutan ? "" : k.no);
    });

    // Grand total keseluruhan
    if (y + 24 > doc.page.height - 70) {
      doc.addPage();
      y = gambarHeaderTabel(40);
    }
    doc.font(TEBAL).fontSize(8.5);
    doc.rect(x, y, cols[0] + cols[1] + cols[2] + cols[3], 22).fillAndStroke("#E5E9EE", "#9CA3AF");
    doc.rect(colX[4], y, cols[4], 22).fillAndStroke("#E5E9EE", "#9CA3AF");
    doc.rect(colX[5], y, cols[5], 22).fillAndStroke("#E5E9EE", "#9CA3AF");
    doc.fillColor("#000000");
    doc.text("TOTAL KESELURUHAN", x + 4, y + 7, { width: cols[0] + cols[1] + cols[2] + cols[3] - 10, align: "right" });
    doc.text(rupiah(totalPajak), colX[4] + 4, y + 7, { width: cols[4] - 8, align: "right" });
    doc.text(rupiah(totalBruto), colX[5] + 4, y + 7, { width: cols[5] - 8, align: "right" });
    y += 28;
  }

  doc.font(ISI).fontSize(9);
  doc.text(
    `Total Bruto: ${rupiah(totalBruto)} (${terbilangRupiah(totalBruto)}) • Total PPh: ${rupiah(totalPajak)} • Total Netto: ${rupiah(totalNetto)}`,
    x,
    y,
    { width: w },
  );

  y += 24;
  if (y > doc.page.height - 120) {
    doc.addPage();
    y = 40;
  }

  const colW = w / 2;
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const kananJabatan = modeDetail ? "Bendahara Pengeluaran" : "Operator / Pembuat Rekap";
  const kananNama = modeDetail ? pejabat?.bendahara?.nama || operator?.nama || "" : operator?.nama || "";
  const kananNip = modeDetail
    ? pejabat?.bendahara?.nip || operator?.nip || ""
    : operator?.nip || "";

  doc.font(ISI).fontSize(9.5);
  doc.text("Mengetahui,", x, y, { width: colW, align: "center" });
  doc.text("Pejabat Pembuat Komitmen", x, y + 12, { width: colW, align: "center" });
  doc.text(`Jakarta, ${tanggalPanjang(hariIni)}`, x + colW, y, { width: colW, align: "center" });
  doc.text(kananJabatan, x + colW, y + 12, { width: colW, align: "center" });

  const ttdY = y + 58;
  doc.text(pejabat?.ppk?.nama || "", x, ttdY, { width: colW, align: "center", underline: true });
  doc.text(pejabat?.ppk?.nip ? `NIP. ${pejabat.ppk.nip}` : "NIP. -", x, ttdY + 14, { width: colW, align: "center" });
  doc.text(kananNama, x + colW, ttdY, { width: colW, align: "center", underline: true });
  doc.text(kananNip ? `NIP. ${kananNip}` : modeDetail ? "NIP. -" : `Bidang ${bidang || "-"}`, x + colW, ttdY + 14, { width: colW, align: "center" });

  doc.pipe(streamRes);
  doc.end();
  return doc;
}

module.exports = { tulisSptbPdf };
