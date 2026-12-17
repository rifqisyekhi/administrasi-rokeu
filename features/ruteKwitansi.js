// =========================================================
// RUTE API KWITANSI PERJALANAN DINAS
// =========================================================
//
// Semua rute kecuali login dan referensi butuh token operator
// (lihat kwitansiAuth.js). Operator hanya melihat perjalanan dinas
// bidangnya sendiri; admin melihat semua.
//
// Perjalanan dinas disimpan di tabel perjalanan_dinas sebagai isian
// form utuh. PDF tidak disimpan: disusun ulang dari isian setiap kali
// diminta, lewat hitungKegiatan() yang sama dengan pratinjau.

const { hitungKegiatan, referensi, GalatKwitansi } = require("./kwitansiTarif");
const { tulisKwitansiPdf } = require("./kwitansiPdf");
const { tulisSuratBatalPdf } = require("./suratBatalPdf");
const auth = require("./kwitansiAuth");
const { pejabat, segarkanPejabat } = require("./pejabat");
const db = require("../db/perjalananDinas");
const dbPegawai = require("../db/pegawai");
const { pasangSemuaFitur } = require("./fitur");
const { pasangRuteAkses } = require("./ruteAkses");
const { pasangRutePersetujuan } = require("./rutePersetujuan");
const { pasangRuteSuratTugas } = require("./ruteSuratTugas");
const { gabungKePerjalanan } = require("./suratTugas");
const dbSuratTugas = require("../db/suratTugas");
const dbPagu = require("../db/paguAnggaran");

const tanggalHariIni = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

function pasangRuteKwitansi(app) {
  db.pastikanSkema();
  dbPagu.pastikanSkema();
  // Sebelum semua rute: PPK & bendahara terbaru dari Kelola Akses.
  app.use("/api/kwitansi", segarkanPejabat);

  const balasGalat = (res, err, umum) => {
    if (err instanceof GalatKwitansi) return res.status(400).json({ error: err.message });
    console.error(`[API] ${umum}:`, err?.message || err);
    res.status(500).json({ error: umum });
  };

  // `req` memberi nama operator untuk tanda tangan "Pembuat daftar"
  // pada nominatif kota sekitar Jakarta.
  const kirimPdf = (req, res, kegiatan, awalan = "Kwitansi") => {
    kegiatan.pembuat = { nama: req.operator?.nama || "", nip: req.operator?.nip || "" };
    const awal = kegiatan.tahap === "uang_muka" ? "Uang_Muka" : awalan;
    const nama = `${awal}_${kegiatan.kotaTujuan}_${kegiatan.tanggalBerangkat}.pdf`.replace(/[^\w.-]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nama}"`);
    try {
      tulisKwitansiPdf(kegiatan, res);
    } catch (err) {
      console.error("[API] Gagal membuat PDF kwitansi:", err?.message || err);
      if (!res.headersSent) res.status(500).json({ error: "Gagal membuat PDF kwitansi" });
      else res.end();
    }
  };

  // Isian dari form sebelum disimpan. Cara bayar wajib dipilih. Tahap dan
  // uang muka yang sudah dibayar TIDAK diambil dari browser: perjalanan
  // baru luar kota mulai dari tahap uang muka, perjalanan tersimpan
  // mempertahankan tahap dan uang mukanya (diubah hanya lewat rute
  // selesaikan / kembali-uang-muka).
  const siapkanIsian = (dariForm, simpanan = null) => {
    const isian = { ...(dariForm || {}) };
    if (!["tunai", "transfer"].includes(isian.cara_bayar)) {
      throw new GalatKwitansi("Pilih cara pembayaran: tunai atau transfer.");
    }
    delete isian.uang_muka;
    if (simpanan) {
      isian.tahap = simpanan.tahap || "selesai";
      if (Array.isArray(simpanan.uang_muka)) isian.uang_muka = simpanan.uang_muka;
    } else {
      isian.tahap = isian.jenis === "luar" ? "uang_muka" : "selesai";
    }
    const kegiatan = hitungKegiatan(isian);
    // Pindah ke dalam kota = tidak ada tahap uang muka lagi.
    isian.tahap = kegiatan.tahap;
    return { isian, kegiatan };
  };

  // Baris milik bidang operator, atau balasan 404/403 sudah dikirim.
  // Perjalanan dinas dari surat tugas: data kegiatan dan peserta selalu
  // dibaca dari surat tugasnya (lihat features/suratTugas.js), sehingga
  // semua rute di bawah (form, PDF, batal, selesaikan) memakai data terkini.
  const ambilMilik = async (req, res) => {
    if (!/^\d+$/.test(String(req.params.id))) {
      res.status(400).json({ error: "Id perjalanan dinas tidak sah." });
      return null;
    }
    const baris = await db.satu(req.params.id);
    if (!baris) {
      res.status(404).json({ error: "Perjalanan dinas tidak ditemukan" });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: "Perjalanan dinas ini milik bidang lain" });
      return null;
    }
    if (baris.surat_tugas_id) {
      const st = await dbSuratTugas.satu(baris.surat_tugas_id);
      if (st) {
        baris.isian = gabungKePerjalanan(baris.isian, st.isian, baris.pembatalan);
        baris.surat_tugas = { id: st.id, nomor: st.nomor, tanggal: st.tanggal };
      }
    }
    return baris;
  };

  // ---------- Login ----------
  app.post("/api/kwitansi/login", auth.login);
  app.get("/api/kwitansi/saya", auth.wajibLogin, (req, res) => {
    res.json({ operator: req.operator, bidang: auth.BIDANG });
  });
  app.post("/api/kwitansi/ganti-peran", auth.wajibLogin, auth.gantiPeran);

  // ---------- Kelola akses (khusus admin) ----------
  pasangRuteAkses(app);
  // Persetujuan PPK + penjaga kunci dokumen: harus sebelum rute fitur.
  pasangRutePersetujuan(app);

  // ---------- Surat tugas (tahap 1 perjalanan dinas) ----------
  pasangRuteSuratTugas(app);

  // Daftar pegawai untuk isian peserta: hanya nama, NIP, dan jabatan.
  // Modul perjalanan dinas punya port sendiri di VPS dan tidak membuka
  // /api/pegawai (Master Data, berisi nomor WA dan data pribadi lain).
  app.get("/api/kwitansi/pegawai", auth.wajibLogin, async (req, res) => {
    try {
      const semua = await dbPegawai.semua();
      res.json(semua.map((p) => ({ nama: p.nama, nip: p.nip || "", jabatan: p.jabatan || "" })));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar pegawai");
    }
  });

  // Tarif PMK, daftar akun, tingkat pegawai, dan penandatangan.
  app.get("/api/kwitansi/referensi", (req, res) => {
    res.json({ ...referensi(), bidang: auth.BIDANG });
  });

  // Pratinjau perhitungan — dipanggil dashboard setiap isian berubah.
  app.post("/api/kwitansi/hitung", auth.wajibLogin, (req, res) => {
    try {
      res.json(hitungKegiatan(req.body));
    } catch (err) {
      balasGalat(res, err, "Gagal menghitung kwitansi");
    }
  });

  // PDF dari isian yang belum disimpan.
  app.post("/api/kwitansi/pdf", auth.wajibLogin, (req, res) => {
    let kegiatan;
    try {
      kegiatan = hitungKegiatan(req.body);
    } catch (err) {
      return balasGalat(res, err, "Gagal menghitung kwitansi");
    }
    kirimPdf(req, res, kegiatan);
  });

  // ---------- Perjalanan dinas tersimpan ----------
  app.get("/api/kwitansi/perjalanan", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || null : op.bidang;
      res.json(await db.daftar({ bidang, tahun: req.query.tahun || null }));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar perjalanan dinas");
    }
  });

  app.get("/api/kwitansi/perjalanan/:id", auth.wajibLogin, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (baris) res.json(baris);
    } catch (err) {
      balasGalat(res, err, "Gagal memuat perjalanan dinas");
    }
  });

  app.post("/api/kwitansi/perjalanan", auth.wajibLogin, auth.wajibOperator, async (req, res) => {
    try {
      // Perjalanan dinas baru WAJIB dari surat tugas: bidang, kegiatan,
      // dan peserta mengikuti surat tugasnya; satu surat tugas satu perjalanan.
      const op = req.operator;
      const stId = String(req.body?.surat_tugas_id || "");
      if (!/^\d+$/.test(stId)) throw new GalatKwitansi("Perjalanan dinas dibuat dari Surat Tugas. Pilih surat tugasnya dulu.");
      const st = await dbSuratTugas.satu(stId);
      if (!st) throw new GalatKwitansi("Surat tugas tidak ditemukan.");
      if (!auth.bolehBidang(op, st.bidang)) return res.status(403).json({ error: "Surat tugas ini milik bidang lain" });
      if (st.perjalanan_id) throw new GalatKwitansi("Surat tugas ini sudah punya perjalanan dinas.");
      const { isian, kegiatan } = siapkanIsian(gabungKePerjalanan(req.body?.isian, st.isian));
      res.status(201).json(await db.buat({ bidang: st.bidang, isian, kegiatan, oleh: op.nama, suratTugasId: st.id }));
    } catch (err) {
      balasGalat(res, err, "Gagal menyimpan perjalanan dinas");
    }
  });

  app.put("/api/kwitansi/perjalanan/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.status === "dibatalkan") throw new GalatKwitansi("Perjalanan dinas yang dibatalkan tidak bisa diubah. Pulihkan dulu.");
      // baris.isian sudah digabung dengan surat tugasnya (ambilMilik).
      const st = baris.surat_tugas_id ? await dbSuratTugas.satu(baris.surat_tugas_id) : null;
      const dariForm = st ? gabungKePerjalanan(req.body?.isian, st.isian, baris.pembatalan) : req.body?.isian;
      const { isian, kegiatan } = siapkanIsian(dariForm, baris.isian);
      res.json(await db.ubah(baris.id, { isian, kegiatan, oleh: req.operator.nama }));
    } catch (err) {
      balasGalat(res, err, "Gagal mengubah perjalanan dinas");
    }
  });

  // Luar kota, setelah pulang: uang muka per peserta (uang harian +
  // representasi saat ini) dicatat sebagai sudah dibayar, lalu tahap
  // berganti "selesai" supaya biaya riil dilengkapi dan dokumen lengkap
  // dicetak dengan Perhitungan SPD Rampung (kurang/lebih bayar).
  app.post("/api/kwitansi/perjalanan/:id/selesaikan", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.status === "dibatalkan") throw new GalatKwitansi("Perjalanan dinas yang dibatalkan tidak bisa diselesaikan.");
      if ((baris.isian?.tahap || "selesai") !== "uang_muka") throw new GalatKwitansi("Perjalanan dinas ini tidak sedang di tahap uang muka.");
      const kegiatanAwal = hitungKegiatan(baris.isian);
      const uang_muka = kegiatanAwal.peserta.map((p) => ({ nama: p.nama, nip: p.nip, jumlah: p.uangMukaRencana }));
      const isian = { ...baris.isian, tahap: "selesai", uang_muka };
      const kegiatan = hitungKegiatan(isian);
      res.json(await db.ubah(baris.id, { isian, kegiatan, oleh: req.operator.nama, aksi: "uang muka dicatat, dilanjutkan" }));
    } catch (err) {
      balasGalat(res, err, "Gagal melanjutkan perjalanan dinas");
    }
  });

  // Kalau "selesaikan" tertekan keliru: kembali ke tahap uang muka, catatan
  // uang muka yang dibayar dihapus.
  app.post("/api/kwitansi/perjalanan/:id/kembali-uang-muka", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.status === "dibatalkan") throw new GalatKwitansi("Perjalanan dinas yang dibatalkan tidak bisa diubah.");
      if (baris.jenis !== "luar" || !Array.isArray(baris.isian?.uang_muka)) {
        throw new GalatKwitansi("Perjalanan dinas ini tidak punya tahap uang muka.");
      }
      const { uang_muka: _, ...sisa } = baris.isian;
      const isian = { ...sisa, tahap: "uang_muka" };
      const kegiatan = hitungKegiatan(isian);
      res.json(await db.ubah(baris.id, { isian, kegiatan, oleh: req.operator.nama, aksi: "kembali ke tahap uang muka" }));
    } catch (err) {
      balasGalat(res, err, "Gagal mengembalikan ke tahap uang muka");
    }
  });

  app.post("/api/kwitansi/perjalanan/:id/batal", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.status === "dibatalkan") throw new GalatKwitansi("Perjalanan dinas ini sudah dibatalkan.");
      const b = req.body || {};
      const teks = (v, n = 300) => String(v ?? "").trim().slice(0, n);
      const tanggalAtau = (v, cadangan) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : cadangan);

      const alasan = teks(b.alasan, 500);
      if (!alasan) throw new GalatKwitansi("Alasan pembatalan wajib diisi.");

      // Peserta dipilih lewat indeks di isian.peserta; semua = batal seluruhnya.
      const daftarPeserta = Array.isArray(baris.isian?.peserta) ? baris.isian.peserta : [];
      const pilih = [...new Set((Array.isArray(b.peserta) ? b.peserta : []).map(Number))]
        .filter((i) => Number.isInteger(i) && i >= 0 && i < daftarPeserta.length);
      if (!pilih.length) throw new GalatKwitansi("Pilih peserta yang dibatalkan.");
      const seluruh = pilih.length === daftarPeserta.length;

      const biaya = b.biaya && typeof b.biaya === "object" ? b.biaya : {};
      const kejadian = {
        waktu: new Date().toISOString(),
        oleh: req.operator.nama,
        seluruh,
        alasan,
        tanggal: tanggalAtau(b.tanggal, tanggalHariIni()),
        nomor_pernyataan: teks(b.nomor_pernyataan, 200),
        nomor_surat_tugas: teks(b.nomor_surat_tugas, 200),
        tanggal_surat_tugas: tanggalAtau(b.tanggal_surat_tugas, ""),
        uraian_biaya: teks(b.uraian_biaya, 300) || "transport berupa tiket pesawat",
        sifat_biaya: b.sifat_biaya === "sebagian" ? "sebagian" : "seluruhnya",
        dipa: teks(b.dipa, 300),
        peserta: pilih.map((i) => ({
          ...daftarPeserta[i],
          biaya_hangus: Math.max(0, Math.floor(Number(String(biaya[i] ?? "").replace(/[^\d]/g, "")) || 0)),
        })),
      };

      if (seluruh) return res.json(await db.batalkan(baris.id, { kejadian, oleh: req.operator.nama }));
      const isian = { ...baris.isian, peserta: daftarPeserta.filter((_, i) => !pilih.includes(i)) };
      const kegiatan = hitungKegiatan(isian);
      res.json(await db.batalkan(baris.id, { kejadian, isian, kegiatan, oleh: req.operator.nama }));
    } catch (err) {
      balasGalat(res, err, "Gagal membatalkan perjalanan dinas");
    }
  });

  app.post("/api/kwitansi/perjalanan/:id/pulihkan", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      // Peserta yang dibatalkan sebagian dikembalikan ke isian.
      const kembali = (baris.pembatalan || [])
        .filter((e) => !e.seluruh)
        .flatMap((e) => e.peserta.map(({ biaya_hangus: _, ...p }) => p));
      const isian = { ...baris.isian, peserta: [...(baris.isian?.peserta || []), ...kembali] };
      const kegiatan = hitungKegiatan(isian);
      res.json(await db.pulihkan(baris.id, { isian, kegiatan, oleh: req.operator.nama }));
    } catch (err) {
      balasGalat(res, err, "Gagal memulihkan perjalanan dinas");
    }
  });

  app.delete("/api/kwitansi/perjalanan/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      await db.hapus(baris.id);
      console.log(`[PERDIN] #${baris.id} (${baris.bidang}) dihapus oleh ${req.operator.nama}`);
      res.status(204).end();
    } catch (err) {
      balasGalat(res, err, "Gagal menghapus perjalanan dinas");
    }
  });

  // PDF perjalanan dinas tersimpan, disusun ulang dari isiannya.
  app.get("/api/kwitansi/perjalanan/:id/pdf", auth.wajibLogin, async (req, res) => {
    let kegiatan;
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      kegiatan = hitungKegiatan(baris.isian);
    } catch (err) {
      return balasGalat(res, err, "Gagal menyusun PDF perjalanan dinas");
    }
    kirimPdf(req, res, kegiatan);
  });

  // Surat Pernyataan Pembatalan (+ Pembebanan Biaya bila ada biaya yang
  // hangus) untuk setiap peserta yang dibatalkan.
  app.get("/api/kwitansi/perjalanan/:id/surat-batal", auth.wajibLogin, async (req, res) => {
    let data;
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      const pembatalan = baris.pembatalan || [];
      if (!pembatalan.length) throw new GalatKwitansi("Belum ada pembatalan pada perjalanan dinas ini.");
      // Maksud, tanggal, tempat, dan SPD diambil dari isian perjalanan.
      const isian = baris.isian?.peserta?.length ? baris.isian : { ...baris.isian, peserta: pembatalan[0].peserta };
      data = { kegiatan: hitungKegiatan(isian), pembatalan, kepalaBiro: await db.kepalaBiro() };
    } catch (err) {
      return balasGalat(res, err, "Gagal menyusun surat pembatalan");
    }
    const nama = `Surat_Pembatalan_${data.kegiatan.kotaTujuan}_${data.kegiatan.tanggalBerangkat}.pdf`.replace(/[^\w.-]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nama}"`);
    try {
      tulisSuratBatalPdf(data, res);
    } catch (err) {
      console.error("[API] Gagal membuat surat pembatalan:", err?.message || err);
      if (!res.headersSent) res.status(500).json({ error: "Gagal membuat surat pembatalan" });
      else res.end();
    }
  });

  // Pagu, realisasi SPJ, dan sisa anggaran. Operator hanya bidangnya.
  app.get("/api/kwitansi/pagu", auth.wajibLogin, async (req, res) => {
    try {
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? Number(req.query.tahun) : new Date().getFullYear();
      const bidang = auth.lihatSemua(req.operator) ? req.query.bidang || null : req.operator.bidang;
      res.json(await dbPagu.ringkasAnggaran({ tahun, bidang }));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat pagu anggaran");
    }
  });

  app.put("/api/kwitansi/pagu", auth.wajibLogin, auth.wajibAdmin, async (req, res) => {
    try {
      const { tahun, bidang, kode_akun, uraian, pagu } = req.body || {};
      if (!/^20\d{2}$/.test(String(tahun || ""))) throw new GalatKwitansi("Tahun tidak sah.");
      if (!auth.BIDANG.includes(bidang)) throw new GalatKwitansi("Bidang tidak sah.");
      if (!/^\d{6}$/.test(String(kode_akun || ""))) throw new GalatKwitansi("Kode akun harus 6 digit.");
      if (!Number.isSafeInteger(pagu) || pagu < 0) throw new GalatKwitansi("Pagu harus angka bulat, minimal 0.");
      res.json(await dbPagu.simpanPagu({
        tahun: Number(tahun), bidang, kode_akun: String(kode_akun), uraian: String(uraian || "").trim().slice(0, 200),
        pagu, oleh: req.operator.nama,
      }));
    } catch (err) {
      balasGalat(res, err, "Gagal menyimpan pagu anggaran");
    }
  });

  // Fitur Administrasi Rokeu lain (konsumsi, langganan aplikasi, ...),
  // masing-masing di features/fitur/<slug>/rute.js.
  const spby = require("./spbyServisPdf");
  pasangSemuaFitur(app, {
    auth,
    GalatKwitansi,
    balasGalat,
    pejabat,
    halamanSpby: spby.halamanSpby,
    pasangFontSpby: spby.pasangFont,
    terbilangRupiah: spby.terbilangRupiah,
    tanggalPanjang: spby.tanggalPanjang,
  });
}

module.exports = { pasangRuteKwitansi };
