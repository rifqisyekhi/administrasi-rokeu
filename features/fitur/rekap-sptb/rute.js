// =========================================================
// API REKAP SPTB — /api/kwitansi/rekap-sptb/...
// =========================================================

const { daftar } = require("../../../db/spj");
const { tulisSptbPdf } = require("./pdf");

function pasang(app, alat) {
  const { auth, balasGalat, pejabat } = alat;

  async function kumpulkan(req) {
    const q = req.query;
    const bidang = auth.lihatSemua(req.operator) ? (auth.BIDANG.includes(q.bidang) ? q.bidang : null) : req.operator.bidang;
    const tahun = /^\d{4}$/.test(String(q.tahun || "")) ? Number(q.tahun) : new Date().getFullYear();
    const bulan = /^(0?[1-9]|1[0-2])$/.test(String(q.bulan || "")) ? Number(q.bulan) : null;
    const kodeAkun = /^\d{6}$/.test(String(q.kode_akun || "")) ? q.kode_akun : null;
    const baris = await daftar({ bidang, tahun, bulan, kodeAkun });
    const jumlah = (kolom) => baris.reduce((a, r) => a + (Number(r[kolom]) || 0), 0);
    return {
      tahun, bidang, bulan, kodeAkun, baris,
      totalBruto: jumlah("bruto"), totalPajak: jumlah("pajak"), totalNetto: jumlah("netto"),
    };
  }

  app.get("/api/kwitansi/rekap-sptb", auth.wajibLogin, async (req, res) => {
    try {
      res.json(await kumpulkan(req));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat rekap SPTB");
    }
  });

  app.get("/api/kwitansi/rekap-sptb/pdf", auth.wajibLogin, async (req, res) => {
    try {
      const data = await kumpulkan(req);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="SPTB_${data.bidang || "Semua"}_${data.tahun}.pdf"`);
      res.setHeader("Cache-Control", "no-store");
      tulisSptbPdf({ ...data, pejabat, operator: req.operator, streamRes: res });
    } catch (err) {
      if (!res.headersSent) balasGalat(res, err, "Gagal membuat PDF SPTB");
      else res.end();
    }
  });
}

module.exports = { pasang };
