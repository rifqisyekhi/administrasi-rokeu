// =========================================================
// API REKAP SPTB — /api/kwitansi/rekap-sptb/...
// =========================================================

const { semuaBaris } = require("../../../db/kolam");
const { daftar } = require("../../../db/spj");
const { tulisSptbPdf } = require("./pdf");

// Mengelompokkan baris SPJ ke dalam kegiatan (Detail SPTB):
//   - SPJ yang terhubung ke uang muka digabung menurut uang_muka_id (nama kegiatan = keperluan UM).
//   - SPJ tanpa uang muka digabung menurut bidang + uraian kegiatan yang sama.
function kelompokkanSptb(baris) {
  const peta = new Map();
  for (const r of baris) {
    const namaKegiatan = String(r.kegiatan || r.uraian || "-").trim() || "-";
    const kunci = r.uang_muka_id
      ? `um:${r.uang_muka_id}`
      : `keg:${r.bidang || ""}:${namaKegiatan.toLowerCase()}`;
    if (!peta.has(kunci)) {
      peta.set(kunci, {
        kunci,
        kegiatan: namaKegiatan,
        bidang: r.bidang || "",
        uang_muka_id: r.uang_muka_id || null,
        tanggal: r.tanggal || "",
        rincian: [],
        totalPajak: 0,
        totalBruto: 0,
        totalNetto: 0,
      });
    }
    const g = peta.get(kunci);
    g.rincian.push(r);
    g.totalPajak += Number(r.pajak) || 0;
    g.totalBruto += Number(r.bruto) || 0;
    g.totalNetto += Number(r.netto) || 0;
  }
  return Array.from(peta.values()).map((g, i) => ({ no: i + 1, ...g }));
}

async function muatTautanUangMuka() {
  try {
    const rows = await semuaBaris(
      `SELECT l.jenis, l.ref_id, l.uang_muka_id, u.keperluan
         FROM uang_muka_spj l
         JOIN uang_muka u ON u.id = l.uang_muka_id`,
    );
    const peta = new Map();
    for (const r of rows) {
      peta.set(`${r.jenis}:${r.ref_id}`, {
        uang_muka_id: Number(r.uang_muka_id),
        kegiatan: String(r.keperluan || "").trim(),
      });
    }
    return peta;
  } catch {
    return new Map();
  }
}

function pasang(app, alat) {
  const { auth, balasGalat, pejabat } = alat;

  async function kumpulkan(req) {
    const q = req.query;
    const bidang = auth.lihatSemua(req.operator) ? (auth.BIDANG.includes(q.bidang) ? q.bidang : null) : req.operator.bidang;
    const tahun = /^\d{4}$/.test(String(q.tahun || "")) ? Number(q.tahun) : new Date().getFullYear();
    const bulan = /^(0?[1-9]|1[0-2])$/.test(String(q.bulan || "")) ? Number(q.bulan) : null;
    const kodeAkun = /^\d{6}$/.test(String(q.kode_akun || "")) ? q.kode_akun : null;
    const [mentah, tautanUm] = await Promise.all([
      daftar({ bidang, tahun, bulan, kodeAkun }),
      muatTautanUangMuka(),
    ]);
    const baris = mentah.map((r) => {
      const um = tautanUm.get(`${r.jenis}:${r.id}`);
      return {
        ...r,
        uang_muka_id: um?.uang_muka_id || null,
        kegiatan: um?.kegiatan || r.uraian || "-",
      };
    });
    const kelompok = kelompokkanSptb(baris);
    const jumlah = (kolom) => baris.reduce((a, r) => a + (Number(r[kolom]) || 0), 0);
    return {
      tahun,
      bidang,
      bulan,
      kodeAkun,
      baris,
      kelompok,
      totalBruto: jumlah("bruto"),
      totalPajak: jumlah("pajak"),
      totalNetto: jumlah("netto"),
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
      tulisSptbPdf({
        ...data,
        modeDetail: req.operator.peran === "bendahara",
        pejabat,
        operator: req.operator,
        streamRes: res,
      });
    } catch (err) {
      if (!res.headersSent) balasGalat(res, err, "Gagal membuat PDF SPTB");
      else res.end();
    }
  });
}

module.exports = { pasang, kelompokkanSptb };
