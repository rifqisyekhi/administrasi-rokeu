// =========================================================
// API REKAP SPTB — /api/kwitansi/rekap-sptb/...
// =========================================================

const { semuaBaris } = require("../../../db/kolam");
const { tulisSptbPdf } = require("./pdf");

const SUMBER_SPTB = [
  {
    jenis: "perjalanan-dinas",
    label: "Perjalanan Dinas",
    sql: `SELECT 'perjalanan-dinas'::text AS jenis, 'Perjalanan Dinas'::text AS label_jenis, id, bidang,
                 to_char(tanggal_kembali, 'YYYY-MM-DD') AS tanggal,
                 COALESCE(NULLIF(maksud, ''), 'Perjalanan dinas ' || kota_tujuan) AS uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'akun','') FROM '52\\d{4}'), ''), '524111') AS kode_akun,
                 total::bigint AS bruto, 0::bigint AS pajak, total::bigint AS netto
          FROM perjalanan_dinas WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kembali) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    jenis: "konsumsi",
    label: "Konsumsi",
    sql: `SELECT 'konsumsi'::text AS jenis, 'Konsumsi'::text AS label_jenis, id, bidang,
                 to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal, nama_kegiatan AS uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'akun','') FROM '52\\d{4}'), ''), '521119') AS kode_akun,
                 total::bigint AS bruto, COALESCE(pajak_pph23, 0)::bigint AS pajak, COALESCE(netto, total)::bigint AS netto
          FROM konsumsi WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kegiatan) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    jenis: "fotokopi",
    label: "Fotokopi / Sewa",
    sql: `SELECT 'fotokopi'::text AS jenis, 'Sewa Fotokopi'::text AS label_jenis, id, bidang,
                 to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal, nama_kegiatan AS uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'akun','') FROM '52\\d{4}'), ''), '522141') AS kode_akun,
                 total::bigint AS bruto, COALESCE(pajak_pph, 0)::bigint AS pajak, COALESCE(netto, total)::bigint AS netto
          FROM fotokopi WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kegiatan) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    jenis: "langganan-aplikasi",
    label: "Langganan Aplikasi",
    sql: `SELECT 'langganan-aplikasi'::text AS jenis, 'Langganan'::text AS label_jenis, id, bidang,
                 to_char(tanggal_bayar, 'YYYY-MM-DD') AS tanggal, 'Langganan ' || nama_aplikasi AS uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', isian->>'akun', '') FROM '52\\d{4}'), ''), '522119') AS kode_akun,
                 total::bigint AS bruto, 0::bigint AS pajak, total::bigint AS netto
          FROM langganan_aplikasi WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_bayar) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    jenis: "bbm-kepala-biro",
    label: "BBM Kepala Biro",
    sql: `SELECT 'bbm-kepala-biro'::text AS jenis, 'BBM Kabiro'::text AS label_jenis, id, bidang,
                 to_char(tanggal_bayar, 'YYYY-MM-DD') AS tanggal, COALESCE(NULLIF(keperluan, ''), 'BBM ' || jenis_bbm) AS uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', isian->>'akun', '') FROM '52\\d{4}'), ''), '523121') AS kode_akun,
                 total::bigint AS bruto, 0::bigint AS pajak, total::bigint AS netto
          FROM bbm_kepala_biro WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_bayar) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    jenis: "spby-umum",
    label: "SPBY Umum",
    sql: `SELECT jenis, jenis AS label_jenis, id, bidang,
                 to_char(tanggal, 'YYYY-MM-DD') AS tanggal, uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', '') FROM '52\\d{4}'), ''), '521119') AS kode_akun,
                 total::bigint AS bruto, 0::bigint AS pajak, total::bigint AS netto
          FROM spby_umum WHERE EXTRACT(YEAR FROM tanggal) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    jenis: "servis-kendaraan",
    label: "Servis Kendaraan",
    sql: `SELECT 'servis-kendaraan'::text AS jenis, 'Servis'::text AS label_jenis, id, 'TU'::text AS bidang,
                 to_char(tanggal_servis, 'YYYY-MM-DD') AS tanggal, nama_kendaraan || ' (' || plat || ')' AS uraian,
                 '523129'::text AS kode_akun,
                 biaya::bigint AS bruto, 0::bigint AS pajak, biaya::bigint AS netto
          FROM servis_kendaraan WHERE EXTRACT(YEAR FROM tanggal_servis) = $1 AND ($2::text IS NULL OR 'TU' = $2)`,
  },
  {
    jenis: "honor-narasumber",
    label: "Honor Tim/Narasumber",
    sql: `SELECT 'honor-narasumber'::text AS jenis, 'Honor'::text AS label_jenis, id, bidang,
                 to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal, nama_kegiatan AS uraian,
                 COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', isian->>'akun', '') FROM '52\\d{4}'), ''), '522151') AS kode_akun,
                 total::bigint AS bruto, COALESCE(pajak_pph, 0)::bigint AS pajak, COALESCE(netto, total)::bigint AS netto
          FROM honor_narasumber WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kegiatan) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
];

async function kumpulkanSptb({ tahun, bidang, bulan, kodeAkun }) {
  const th = Number(tahun) || new Date().getFullYear();
  const semua = [];
  for (const s of SUMBER_SPTB) {
    try {
      const rows = await semuaBaris(s.sql, [th, bidang || null]);
      semua.push(...rows);
    } catch {
      // Tabel belum tersedia — lewati
    }
  }
  try {
    const dbHonor = require("../../../db/honorNarasumber");
    if (!dbHonor.sudahSiap()) {
      const daftarHonor = await dbHonor.daftar({
        tahun: th,
        bidang: bidang || undefined,
        status: "aktif",
      });
      for (const h of daftarHonor) {
        const kode = String(h.isian?.kode_akun || h.isian?.akun || "").match(/52\d{4}/)?.[0] || "522151";
        semua.push({
          jenis: "honor-narasumber",
          label_jenis: "Honor",
          id: h.id,
          bidang: h.bidang,
          tanggal: h.tanggal_kegiatan,
          uraian: h.nama_kegiatan,
          kode_akun: kode,
          bruto: Number(h.total || 0),
          pajak: Number(h.pajak_pph || 0),
          netto: Number(h.netto || h.total || 0),
        });
      }
    }
  } catch {
    // Lewati jika modul honor belum tersedia
  }
  const tersaring = semua
    .filter((r) => (!bulan || String(r.tanggal).slice(5, 7) === String(bulan).padStart(2, "0")))
    .filter((r) => (!kodeAkun || r.kode_akun === kodeAkun))
    .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));

  const totalBruto = tersaring.reduce((a, r) => a + (Number(r.bruto) || 0), 0);
  const totalPajak = tersaring.reduce((a, r) => a + (Number(r.pajak) || 0), 0);
  const totalNetto = tersaring.reduce((a, r) => a + (Number(r.netto) || 0), 0);
  return { tahun: th, bidang: bidang || null, bulan: bulan || null, kodeAkun: kodeAkun || null, baris: tersaring, totalBruto, totalPajak, totalNetto };
}

function pasang(app, alat) {
  const { auth, balasGalat, pejabat } = alat;

  app.get("/api/kwitansi/rekap-sptb", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || null : op.bidang;
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : new Date().getFullYear();
      const bulan = /^\d{1,2}$/.test(String(req.query.bulan || "")) ? req.query.bulan : null;
      const kodeAkun = /^\d{6}$/.test(String(req.query.kode_akun || "")) ? req.query.kode_akun : null;
      res.json(await kumpulkanSptb({ tahun, bidang, bulan, kodeAkun }));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat rekap SPTB");
    }
  });

  app.get("/api/kwitansi/rekap-sptb/pdf", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || null : op.bidang;
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : new Date().getFullYear();
      const bulan = /^\d{1,2}$/.test(String(req.query.bulan || "")) ? req.query.bulan : null;
      const kodeAkun = /^\d{6}$/.test(String(req.query.kode_akun || "")) ? req.query.kode_akun : null;
      const data = await kumpulkanSptb({ tahun, bidang, bulan, kodeAkun });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="SPTB_${bidang || "Semua"}_${tahun}.pdf"`);
      tulisSptbPdf({ ...data, pejabat, operator: op, streamRes: res });
    } catch (err) {
      if (!res.headersSent) balasGalat(res, err, "Gagal membuat PDF SPTB");
      else res.end();
    }
  });
}

module.exports = { pasang };
