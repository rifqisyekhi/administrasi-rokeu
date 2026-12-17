// =========================================================
// API HONOR TIM / NARASUMBER — /api/kwitansi/honor-narasumber/...
// =========================================================

const db = require("../../../db/honorNarasumber");
const { tulisHonorPdf } = require("./pdf");
const { teks, tanggalSah } = require("../../isianSpby");
const { isiTtdOperator } = require("../../ttdOperator");

function hitungHonor(isian = {}, GalatKwitansi) {
  const daftar = Array.isArray(isian.penerima) ? isian.penerima : [];
  if (!daftar.length && GalatKwitansi) throw new GalatKwitansi("Minimal harus ada satu penerima honor.");
  const penerima = daftar.map((p, i) => {
    const nama = teks(p?.nama, 150);
    if (!nama && GalatKwitansi) throw new GalatKwitansi(`Nama penerima baris ${i + 1} wajib diisi.`);
    const jumlah_jam = Math.max(1, Math.round(Number(p?.jumlah_jam) || 1));
    const tarif = Math.max(0, Math.round(Number(p?.tarif) || 0));
    if (tarif <= 0 && GalatKwitansi) throw new GalatKwitansi(`Tarif honor baris ${i + 1} harus lebih dari Rp 0.`);
    const persen_pph = [0, 5, 6, 15].includes(Number(p?.persen_pph)) ? Number(p.persen_pph) : 0;
    const bruto = jumlah_jam * tarif;
    const pajak = Math.round((bruto * persen_pph) / 100);
    return {
      nama,
      nip: teks(p?.nip, 30).replace(/\s+/g, ""),
      golongan: teks(p?.golongan, 30),
      peran: teks(p?.peran, 100) || "Narasumber",
      satuan: teks(p?.satuan, 30) || "OJ",
      jumlah_jam,
      tarif,
      persen_pph,
      bruto,
      pajak,
      netto: bruto - pajak,
    };
  });

  const total = penerima.reduce((a, p) => a + p.bruto, 0);
  const pajak = penerima.reduce((a, p) => a + p.pajak, 0);
  return { penerima, total, pajak, netto: total - pajak };
}

// Penanda tangan kolom ke-3 kwitansi = akun operator (features/ttdOperator.js).
// ttdLama = isian pemilik tanda tangan yang dipertahankan saat diubah.
function periksaIsian(mentah, GalatKwitansi, op, ttdLama) {
  const i = mentah && typeof mentah === "object" ? mentah : {};
  const dalam_rangka = teks(i.dalam_rangka, 350);
  if (!dalam_rangka) throw new GalatKwitansi("Nama kegiatan / keperluan wajib diisi.");
  const tanggal_kegiatan = teks(i.tanggal_kegiatan, 10);
  if (!tanggalSah(tanggal_kegiatan)) throw new GalatKwitansi("Tanggal kegiatan tidak sah.");
  const tanggal_spby = tanggalSah(teks(i.tanggal_spby, 10)) ? teks(i.tanggal_spby, 10) : tanggal_kegiatan;
  const hitungan = hitungHonor(i, GalatKwitansi);

  return {
    isian: isiTtdOperator({
      jenis_honor: i.jenis_honor === "tim" ? "tim" : "narasumber",
      dalam_rangka,
      tanggal_kegiatan,
      tanggal_spby,
      kegiatan: teks(i.kegiatan, 100) || "2158.EBA.994",
      kode_akun: teks(i.kode_akun, 50) || "522151",
      nomor_spby: teks(i.nomor_spby, 100),
      no_bku: teks(i.no_bku, 50),
      penerima: hitungan.penerima,
    }, op, ttdLama),
    hitungan,
  };
}

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat, pejabat } = alat;
  db.pastikanSkema();

  const ambilMilik = async (req, res) => {
    const baris = /^\d+$/.test(req.params.id) ? await db.satu(req.params.id) : null;
    if (!baris) {
      res.status(404).json({ error: "Data honor tidak ditemukan." });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: "Data honor ini milik bidang lain." });
      return null;
    }
    return baris;
  };

  function kirimPdf(res, { isian, hitungan }) {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="SPBY_Kwitansi_Honor_${isian.tanggal_kegiatan}.pdf"`);
    res.setHeader("Cache-Control", "no-store");
    tulisHonorPdf({ isian, hitungan, pejabat, streamRes: res });
  }

  app.get("/api/kwitansi/honor-narasumber", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || null : op.bidang;
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : null;
      res.json(await db.daftar({ bidang, tahun }));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar honor");
    }
  });

  app.post("/api/kwitansi/honor-narasumber/pdf", auth.wajibLogin, auth.wajibPengubah, (req, res) => {
    try {
      kirimPdf(res, periksaIsian(req.body?.isian, GalatKwitansi, req.operator, req.body?.isian));
    } catch (err) {
      balasGalat(res, err, "Gagal membuat pratinjau PDF honor");
    }
  });

  app.get("/api/kwitansi/honor-narasumber/:id", auth.wajibLogin, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (baris) res.json(baris);
    } catch (err) {
      balasGalat(res, err, "Gagal memuat detail honor");
    }
  });

  app.post("/api/kwitansi/honor-narasumber", auth.wajibLogin, auth.wajibOperator, async (req, res) => {
    try {
      const { isian, hitungan } = periksaIsian(req.body?.isian, GalatKwitansi, req.operator);
      const bidang = req.operator.bidang; // selalu bidang operator yang login
      res.status(201).json(await db.buat({ bidang, isian, hitungan, oleh: req.operator.nama }));
    } catch (err) {
      balasGalat(res, err, "Gagal menyimpan honor");
    }
  });

  app.put("/api/kwitansi/honor-narasumber/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      const { isian, hitungan } = periksaIsian(req.body?.isian, GalatKwitansi, req.operator, baris.isian);
      res.json(await db.ubah(baris.id, { isian, hitungan, oleh: req.operator.nama }));
    } catch (err) {
      balasGalat(res, err, "Gagal mengubah honor");
    }
  });

  app.delete("/api/kwitansi/honor-narasumber/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      await db.hapus(baris.id);
      res.status(204).end();
    } catch (err) {
      balasGalat(res, err, "Gagal menghapus honor");
    }
  });

  app.get("/api/kwitansi/honor-narasumber/:id/pdf", auth.wajibLogin, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      kirimPdf(res, { isian: baris.isian, hitungan: hitungHonor(baris.isian) });
    } catch (err) {
      balasGalat(res, err, "Gagal membuat PDF honor");
    }
  });
}

module.exports = { pasang };
