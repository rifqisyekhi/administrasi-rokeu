// =========================================================
// RUTE API SURAT TUGAS (TAHAP 1 PERJALANAN DINAS)
// =========================================================
//
//   GET    /api/kwitansi/surat-tugas/referensi   butir Dasar & DIPA bawaan
//   POST   /api/kwitansi/surat-tugas/pdf         pratinjau PDF dari form
//   GET    /api/kwitansi/surat-tugas             daftar (per bidang)
//   POST   /api/kwitansi/surat-tugas             buat
//   GET    /api/kwitansi/surat-tugas/:id         satu (dengan isian)
//   PUT    /api/kwitansi/surat-tugas/:id         ubah (+ sesuaikan perjalanan dinasnya); ditolak
//                                                bila perjalanan dinasnya sedang/sudah disetujui PPK
//   DELETE /api/kwitansi/surat-tugas/:id         hapus (ditolak bila sudah ada perjalanan dinas)
//   GET    /api/kwitansi/surat-tugas/:id/pdf     PDF surat tugas
//
// Aturan bidang sama dengan perjalanan dinas: operator hanya bidangnya,
// admin/bendahara semua bidang, bendahara tidak bisa mengubah. Surat tugas
// baru hanya dibuat operator; bidangnya otomatis bidang operator itu.

const { bacaAkun, akunCocok, labelAkun } = require("./mak");
const auth = require("./kwitansiAuth");
const { hitungKegiatan, GalatKwitansi } = require("./kwitansiTarif");
const { periksaSuratTugas, gabungKePerjalanan, referensiSuratTugas, polaNomor, dipaBawaan } = require("./suratTugas");
const { tulisSuratTugasPdf } = require("./suratTugasPdf");
const db = require("../db/suratTugas");
const dbPerdin = require("../db/perjalananDinas");
const dbPersetujuan = require("../db/persetujuan");
const dbUm = require("../db/uangMuka");

const tanggalHariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

// Perjalanan dinas dari surat tugas ini ikut disesuaikan (data kegiatan &
// peserta dibaca dari surat tugas). Gagal hitung (mis. provinsi tujuan
// diganti ke yang belum lengkap) tidak membatalkan simpan surat tugas;
// pesannya dikembalikan ke operator.
async function sesuaikanPerjalanan(st, oleh) {
  const pd = await dbPerdin.satuPerSuratTugas(st.id);
  if (!pd || pd.status === "dibatalkan") return null;
  try {
    const isian = gabungKePerjalanan(pd.isian, st.isian, pd.pembatalan);
    const kegiatan = hitungKegiatan(isian);
    isian.tahap = kegiatan.tahap;
    await dbPerdin.ubah(pd.id, { isian, kegiatan, oleh, aksi: "disesuaikan dengan surat tugas" });
    return { id: pd.id, disesuaikan: true };
  } catch (err) {
    if (!(err instanceof GalatKwitansi)) throw err;
    return { id: pd.id, disesuaikan: false, galat: err.message };
  }
}

// Perubahan surat tugas ikut mengubah nilai dan akun perjalanan dinasnya,
// jadi kuncinya harus sama dengan perjalanan dinas itu sendiri
// (lihat kunciPersetujuan di rutePersetujuan.js). Hasil: pesan penolakan
// atau "" kalau boleh diubah.
async function alasanTerkunci(perjalananId, akunBaru) {
  const status = await dbPersetujuan.statusDokumen("perjalanan-dinas", perjalananId);
  if (status === "diajukan") {
    return "Perjalanan dinas dari surat tugas ini sedang diajukan ke PPK. Tarik dulu pengajuannya di menu Pengajuan ke PPK untuk mengubahnya.";
  }
  if (status === "disetujui") {
    return "Perjalanan dinas dari surat tugas ini sudah disetujui PPK dan punya Nomor BKU. Minta PPK membatalkan persetujuannya dulu.";
  }
  const tautan = await dbUm.tautanSpj("perjalanan-dinas", perjalananId);
  const baru = bacaAkun({ akun: akunBaru });
  if (tautan && baru.kode_akun && !akunCocok(tautan, baru)) {
    const label = tautan.subkomponen ? labelAkun(baru) : baru.kode_akun;
    return `Kode akun tidak bisa diganti ke ${label} karena perjalanan dinasnya terhubung ke Uang Muka #${tautan.uang_muka_id} (${labelAkun(tautan)}).`;
  }
  return "";
}

function pasangRuteSuratTugas(app) {
  db.pastikanSkema();

  const balas = (res, err, umum) => {
    if (err instanceof GalatKwitansi) return res.status(400).json({ error: err.message });
    console.error(`[SURAT TUGAS] ${umum}:`, err?.message || err);
    res.status(500).json({ error: umum });
  };

  const kirimPdf = async (res, st) => {
    const kepalaBiro = await dbPerdin.kepalaBiro();
    const nama = `Surat_Tugas_${st.kota_tujuan || st.provinsi || "Jakarta"}_${st.tanggal_mulai}.pdf`.replace(/[^\w.-]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nama}"`);
    try {
      tulisSuratTugasPdf({ st, kepalaBiro }, res);
    } catch (err) {
      console.error("[SURAT TUGAS] Gagal membuat PDF:", err?.message || err);
      if (!res.headersSent) res.status(500).json({ error: "Gagal membuat PDF surat tugas" });
      else res.end();
    }
  };

  // Baris milik bidang operator, atau balasan 404/403 sudah dikirim.
  const ambilMilik = async (req, res) => {
    if (!/^\d+$/.test(String(req.params.id))) {
      res.status(400).json({ error: "Id surat tugas tidak sah." });
      return null;
    }
    const baris = await db.satu(req.params.id);
    if (!baris) {
      res.status(404).json({ error: "Surat tugas tidak ditemukan" });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: "Surat tugas ini milik bidang lain" });
      return null;
    }
    return baris;
  };

  app.get("/api/kwitansi/surat-tugas/referensi", auth.wajibLogin, (req, res) => {
    const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.tanggal || "")) ? req.query.tanggal : tanggalHariIni();
    res.json({ ...referensiSuratTugas(tanggal.slice(0, 4)), polaNomor: polaNomor(tanggal) });
  });

  app.post("/api/kwitansi/surat-tugas/pdf", auth.wajibLogin, async (req, res) => {
    let st;
    try {
      st = periksaSuratTugas(req.body);
    } catch (err) {
      return balas(res, err, "Gagal menyusun surat tugas");
    }
    await kirimPdf(res, st);
  });

  app.get("/api/kwitansi/surat-tugas", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || null : op.bidang;
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : null;
      res.json(await db.daftar({ bidang, tahun }));
    } catch (err) {
      balas(res, err, "Gagal memuat daftar surat tugas");
    }
  });

  app.get("/api/kwitansi/surat-tugas/:id", auth.wajibLogin, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (baris) res.json(baris);
    } catch (err) {
      balas(res, err, "Gagal memuat surat tugas");
    }
  });

  app.post("/api/kwitansi/surat-tugas", auth.wajibLogin, auth.wajibOperator, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = op.bidang; // selalu bidang operator yang login
      // Nomor DIPA (Dasar butir 3 & Pembiayaan) dicatat dari .env saat
      // dibuat, tidak diisi operator.
      const isian = { ...periksaSuratTugas(req.body?.isian), dipa: dipaBawaan() };
      res.status(201).json(await db.buat({ bidang, isian, oleh: op.nama }));
    } catch (err) {
      balas(res, err, "Gagal menyimpan surat tugas");
    }
  });

  app.put("/api/kwitansi/surat-tugas/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      // Nomor DIPA yang tercatat dipertahankan (surat lama tidak berubah
      // walau KWITANSI_DIPA di .env diganti).
      const isian = { ...periksaSuratTugas(req.body?.isian), dipa: baris.isian?.dipa || dipaBawaan() };
      const terkunci = baris.perjalanan_id ? await alasanTerkunci(baris.perjalanan_id, isian.akun) : "";
      if (terkunci) return res.status(409).json({ error: terkunci });
      const tersimpan = await db.ubah(baris.id, { isian, oleh: req.operator.nama });
      const perjalanan = await sesuaikanPerjalanan(tersimpan, req.operator.nama);
      res.json({ ...tersimpan, perjalanan });
    } catch (err) {
      balas(res, err, "Gagal mengubah surat tugas");
    }
  });

  app.delete("/api/kwitansi/surat-tugas/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.perjalanan_id) {
        throw new GalatKwitansi("Surat tugas ini sudah punya perjalanan dinas. Hapus perjalanan dinasnya dulu.");
      }
      await db.hapus(baris.id);
      console.log(`[SURAT TUGAS] #${baris.id} (${baris.bidang}) dihapus oleh ${req.operator.nama}`);
      res.status(204).end();
    } catch (err) {
      balas(res, err, "Gagal menghapus surat tugas");
    }
  });

  app.get("/api/kwitansi/surat-tugas/:id/pdf", auth.wajibLogin, async (req, res) => {
    let baris;
    try {
      baris = await ambilMilik(req, res);
      if (!baris) return;
    } catch (err) {
      return balas(res, err, "Gagal menyusun surat tugas");
    }
    await kirimPdf(res, baris.isian);
  });
}

module.exports = { pasangRuteSuratTugas };
