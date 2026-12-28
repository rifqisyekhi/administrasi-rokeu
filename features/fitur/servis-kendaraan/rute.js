// =========================================================
// API SPBY SERVIS KENDARAAN — ADMINISTRASI ROKEU
// =========================================================
//
//   GET    /api/kwitansi/servis-kendaraan/referensi    daftar kendaraan, akun, batas foto
//   POST   /api/kwitansi/servis-kendaraan/pdf          pratinjau PDF dari form
//   GET    /api/kwitansi/servis-kendaraan              daftar (WhatsApp + web)
//   POST   /api/kwitansi/servis-kendaraan              buat dari web
//   GET    /api/kwitansi/servis-kendaraan/:id          satu
//   PUT    /api/kwitansi/servis-kendaraan/:id          ubah
//   DELETE /api/kwitansi/servis-kendaraan/:id          hapus
//   GET    /api/kwitansi/servis-kendaraan/:id/pdf      PDF SPBY
//
// Laporan lewat WhatsApp (menu 4 → 4 bot SisKA) tetap berjalan; barisnya
// tampil di sini dan PDF-nya dibaca dari folder laporan bot di VPS.
//
// Kendaraan dinas diurus Tata Usaha: hanya operator TU (membuat/mengubah),
// admin (mengubah), dan bendahara (memantau). Bidang lain ditolak.

const fs = require("fs");
const path = require("path");
const db = require("../../../db/servisKendaraan");
const { teks, tanggalSah, periksaNominal, periksaFoto } = require("../../isianSpby");
const { isiTtdOperator } = require("../../ttdOperator");
const { tulisServisPdf } = require("./pdf");

const BIDANG_PENGELOLA = "TU";
const SUMBER_WEB = "web-spby";
const BATAS = { nota: 6, dokumentasi: 4 };

// Folder PDF laporan WhatsApp. Bawaan: folder bot bersebelahan dengan
// aplikasi ini (~/apps/SisKA/reports).
const folderLaporan = () =>
  path.resolve(process.env.SISKA_FOLDER_LAPORAN || path.join(__dirname, "..", "..", "..", "..", "SisKA", "reports"));

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat, pejabat } = alat;
  const anggaran = {
    kegiatan: process.env.SPBY_SERVIS_KEGIATAN || "2158.EBA.994",
    akun: process.env.SPBY_SERVIS_AKUN || "523129",
  };

  // Data lama belum menyimpan kegiatan dan akunnya sendiri.
  const denganAnggaran = (s) => ({
    ...s,
    kegiatan: s.kegiatan || anggaran.kegiatan,
    kode_akun: s.kode_akun || anggaran.akun,
  });

  db.pastikanSkema();

  const wajibPengelola = (req, res, next) => {
    const op = req.operator;
    if (auth.lihatSemua(op) || op.bidang === BIDANG_PENGELOLA) return next();
    res.status(403).json({ error: "Servis kendaraan hanya untuk operator Tata Usaha (TU)." });
  };
  const lihat = [auth.wajibLogin, wajibPengelola];

  // `lama` = baris tersimpan (saat mengubah). Nama, plat, dan jenis diambil
  // dari Master Data; kendaraan yang sudah dihapus memakai salinan lamanya.
  async function periksaIsian(mentah, { lama = null, denganFoto = true } = {}) {
    const isian = mentah && typeof mentah === "object" ? mentah : {};
    const kendaraanId = /^\d+$/.test(String(isian.kendaraan_id || "")) ? Number(isian.kendaraan_id) : null;
    const k = kendaraanId ? await db.satuKendaraan(kendaraanId) : null;
    const pakaiLama = !k && lama && Number(lama.kendaraan_id || 0) === Number(kendaraanId || 0);
    if (!k && !pakaiLama) throw new GalatKwitansi("Pilih kendaraan dinas.");

    if (!tanggalSah(isian.tanggal_servis)) throw new GalatKwitansi("Tanggal servis tidak sah.");
    const bengkel = teks(isian.bengkel, 200);
    if (!bengkel) throw new GalatKwitansi("Nama bengkel wajib diisi (\"Kepada\" di SPBY).");
    const biaya = periksaNominal(isian.biaya, "Biaya servis", GalatKwitansi);

    const { kegiatan, kode_akun } = denganAnggaran({
      kegiatan: teks(isian.kegiatan, 100) || lama?.kegiatan,
      kode_akun: teks(isian.kode_akun, 50) || lama?.kode_akun,
    });
    if (!/^5\d{5}$/.test(kode_akun)) throw new GalatKwitansi("Pilih kode akun.");

    const foto = denganFoto ? await periksaFoto(isian.foto, { batas: BATAS, tersimpan: lama?.foto, GalatKwitansi }) : [];
    return {
      kendaraan_id: k ? k.id : lama.kendaraan_id,
      nama_kendaraan: k ? k.nama : lama.nama_kendaraan,
      plat: k ? k.plat || "" : lama.plat,
      jenis: k ? (/motor/i.test(k.jenis || "") ? "Motor" : "Mobil") : lama.jenis,
      tanggal_servis: isian.tanggal_servis,
      bengkel,
      biaya,
      keterangan: teks(isian.keterangan, 500),
      nomor_spby: teks(isian.nomor_spby, 100),
      no_bku: teks(isian.no_bku, 50),
      kegiatan,
      kode_akun,
      foto,
    };
  }

  const wajibNota = (isian) => {
    if (!isian.foto.some((f) => f.jenis === "nota")) throw new GalatKwitansi("Unggah minimal satu foto nota/kuitansi bengkel.");
  };

  const kirimPdf = (res, servis) => {
    const nama = `SPBY_Kwitansi_Servis_${servis.plat || servis.nama_kendaraan}_${servis.tanggal_servis}.pdf`.replace(/[^\w.-]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nama}"`);
    try {
      const { kegiatan, kode_akun: akun } = denganAnggaran(servis);
      tulisServisPdf(servis, { pejabat, kegiatan, akun }, res);
    } catch (err) {
      console.error("[SERVIS] Gagal membuat PDF:", err?.message || err);
      if (!res.headersSent) res.status(500).json({ error: "Gagal membuat PDF SPBY servis" });
      else res.end();
    }
  };

  const ambil = async (req, res) => {
    if (!/^\d+$/.test(String(req.params.id))) {
      res.status(400).json({ error: "Id servis tidak sah." });
      return null;
    }
    const baris = await db.satu(req.params.id);
    if (!baris) res.status(404).json({ error: "Data servis tidak ditemukan" });
    return baris;
  };

  app.get("/api/kwitansi/servis-kendaraan/referensi", ...lihat, async (req, res) => {
    try {
      res.json({ kendaraan: await db.daftarKendaraan(), batas: BATAS, ...anggaran });
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar kendaraan");
    }
  });

  app.post("/api/kwitansi/servis-kendaraan/pdf", ...lihat, async (req, res) => {
    try {
      kirimPdf(res, isiTtdOperator(await periksaIsian(req.body?.isian), req.operator, req.body?.isian));
    } catch (err) {
      balasGalat(res, err, "Gagal membuat pratinjau SPBY servis");
    }
  });

  app.get("/api/kwitansi/servis-kendaraan", ...lihat, async (req, res) => {
    try {
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : null;
      res.json(await db.daftar({ tahun }));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar servis kendaraan");
    }
  });

  app.get("/api/kwitansi/servis-kendaraan/:id", ...lihat, async (req, res) => {
    try {
      const baris = await ambil(req, res);
      if (baris) res.json(baris.sumber === SUMBER_WEB ? denganAnggaran(baris) : baris);
    } catch (err) {
      balasGalat(res, err, "Gagal memuat data servis");
    }
  });

  app.post("/api/kwitansi/servis-kendaraan", ...lihat, auth.wajibOperator, async (req, res) => {
    try {
      const isian = isiTtdOperator(await periksaIsian(req.body?.isian), req.operator);
      wajibNota(isian);
      res.status(201).json(await db.buat({ isian, operator: req.operator }));
    } catch (err) {
      balasGalat(res, err, "Gagal menyimpan SPBY servis");
    }
  });

  app.put("/api/kwitansi/servis-kendaraan/:id", ...lihat, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambil(req, res);
      if (!baris) return;
      const dariWeb = baris.sumber === SUMBER_WEB;
      const isian = await periksaIsian(req.body?.isian, { lama: baris, denganFoto: dariWeb });
      if (dariWeb) wajibNota(isian);
      isiTtdOperator(isian, req.operator, baris);
      res.json(await db.ubah(baris.id, { isian, dariWeb, operator: req.operator }));
    } catch (err) {
      balasGalat(res, err, "Gagal mengubah data servis");
    }
  });

  app.delete("/api/kwitansi/servis-kendaraan/:id", ...lihat, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambil(req, res);
      if (!baris) return;
      await db.hapus(baris.id);
      console.log(`[SERVIS] #${baris.id} (${baris.plat || baris.nama_kendaraan}) dihapus oleh ${req.operator.nama}`);
      res.status(204).end();
    } catch (err) {
      balasGalat(res, err, "Gagal menghapus data servis");
    }
  });

  // Dari web: disusun ulang dari data. Dari WhatsApp: berkas asli bot.
  app.get("/api/kwitansi/servis-kendaraan/:id/pdf", ...lihat, async (req, res) => {
    try {
      const baris = await ambil(req, res);
      if (!baris) return;
      if (baris.sumber === SUMBER_WEB) return kirimPdf(res, baris);
      if (!baris.berkas_pdf) return res.status(404).json({ error: "Data ini tidak punya PDF SPBY." });

      // Path di kolom relatif terhadap folder laporan; harus tetap di dalamnya.
      const akar = folderLaporan();
      const berkas = path.resolve(akar, baris.berkas_pdf);
      if (!berkas.startsWith(akar + path.sep) || path.extname(berkas).toLowerCase() !== ".pdf") {
        return res.status(400).json({ error: "Lokasi PDF tidak sah." });
      }
      await fs.promises.access(berkas, fs.constants.R_OK);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${path.basename(berkas).replace(/[^\w.-]+/g, "_")}"`);
      fs.createReadStream(berkas).pipe(res);
    } catch (err) {
      if (err?.code === "ENOENT" || err?.code === "EACCES") {
        console.error("[SERVIS] PDF laporan WhatsApp tidak terbaca:", err.message);
        return res.status(404).json({ error: "Berkas PDF laporan WhatsApp tidak ditemukan di server." });
      }
      balasGalat(res, err, "Gagal membuka PDF SPBY servis");
    }
  });
}

module.exports = { pasang };
