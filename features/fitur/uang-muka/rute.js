// =========================================================
// API UANG MUKA KE PPK & TAUTAN SPJ
// =========================================================

const db = require("../../../db/uangMuka");
const dbPagu = require("../../../db/paguAnggaran");

const teks = (v, n = 300) => String(v ?? "").trim().slice(0, n);
const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat } = alat;
  db.pastikanSkema();

  const ambilMilik = async (req, res) => {
    const baris = await db.satu(req.params.id);
    if (!baris) {
      res.status(404).json({ error: "Data uang muka tidak ditemukan." });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: "Data uang muka ini milik bidang lain." });
      return null;
    }
    return baris;
  };

  async function validasiSisaPagu({ tahun, bidang, kode_akun, nominal, abaikanNominal = 0 }) {
    const info = await dbPagu.cekSisaPagu({ tahun, bidang, kode_akun });
    const sisaTersedia = Number(info.sisa || 0) + Number(abaikanNominal || 0);
    if (info.pagu > 0 && nominal > sisaTersedia) {
      throw new GalatKwitansi(
        `Nominal uang muka (${rupiah(nominal)}) melebihi sisa pagu akun ${kode_akun} bidang ${bidang} (${rupiah(sisaTersedia)}).`,
      );
    }
    return sisaTersedia;
  }

  // Referensi akun + sisa pagu bidang operator
  app.get("/api/kwitansi/uang-muka/referensi", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const tahun = Number(req.query.tahun) || new Date().getFullYear();
      const bidang = auth.lihatSemua(op) ? req.query.bidang || "TU" : op.bidang;
      const ringkasan = await dbPagu.ringkasAnggaran({ tahun, bidang });
      res.json({ tahun, bidang, akun: ringkasan.akun, sisaTotal: ringkasan.sisa });
    } catch (err) {
      balasGalat(res, err, "Gagal memuat referensi uang muka");
    }
  });

  // Daftar SPJ yang belum dihubungkan ke uang muka mana pun
  app.get("/api/kwitansi/uang-muka/spj-tersedia", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || op.bidang : op.bidang;
      if (!bidang) return res.json([]);
      res.json(await db.spjTersedia(bidang));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar SPJ tersedia");
    }
  });

  app.get("/api/kwitansi/uang-muka", auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? req.query.bidang || null : op.bidang;
      const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : null;
      res.json(await db.daftar({ bidang, tahun }));
    } catch (err) {
      balasGalat(res, err, "Gagal memuat daftar uang muka");
    }
  });

  app.get("/api/kwitansi/uang-muka/:id", auth.wajibLogin, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (baris) res.json(baris);
    } catch (err) {
      balasGalat(res, err, "Gagal memuat detail uang muka");
    }
  });

  app.post("/api/kwitansi/uang-muka", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = op.bidang || req.body?.bidang || "TU";
      const tanggal = teks(req.body?.tanggal, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new GalatKwitansi("Tanggal tidak sah.");
      const tahun = Number(tanggal.slice(0, 4));
      const kode_akun = teks(req.body?.kode_akun, 30) || "521119";
      const keperluan = teks(req.body?.keperluan, 400);
      if (!keperluan) throw new GalatKwitansi("Keperluan uang muka wajib diisi.");
      const nominal = Math.round(Number(req.body?.nominal) || 0);
      if (nominal <= 0) throw new GalatKwitansi("Nominal uang muka harus lebih dari Rp 0.");

      await validasiSisaPagu({ tahun, bidang, kode_akun, nominal });
      const created = await db.buat({ bidang, tahun, tanggal, kode_akun, keperluan, nominal, oleh: op.nama });
      if (req.body?.langsung_ajukan) {
        await db.ajukan(created.id, { oleh: op.nama });
      }
      res.status(201).json(await db.satu(created.id));
    } catch (err) {
      balasGalat(res, err, "Gagal menyimpan uang muka");
    }
  });

  app.put("/api/kwitansi/uang-muka/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (!["draft", "dikembalikan"].includes(baris.status)) {
        throw new GalatKwitansi("Uang muka yang sudah diajukan/disetujui tidak bisa diubah.");
      }
      const tanggal = teks(req.body?.tanggal, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new GalatKwitansi("Tanggal tidak sah.");
      const kode_akun = teks(req.body?.kode_akun, 30) || baris.kode_akun;
      const keperluan = teks(req.body?.keperluan, 400);
      if (!keperluan) throw new GalatKwitansi("Keperluan uang muka wajib diisi.");
      const nominal = Math.round(Number(req.body?.nominal) || 0);
      if (nominal <= 0) throw new GalatKwitansi("Nominal uang muka harus lebih dari Rp 0.");

      await validasiSisaPagu({ tahun: Number(tanggal.slice(0, 4)), bidang: baris.bidang, kode_akun, nominal });
      await db.ubah(baris.id, { tanggal, kode_akun, keperluan, nominal, oleh: req.operator.nama });
      res.json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal mengubah uang muka");
    }
  });

  app.post("/api/kwitansi/uang-muka/:id/ajukan", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (!["draft", "dikembalikan"].includes(baris.status)) {
        throw new GalatKwitansi("Uang muka ini sudah diajukan.");
      }
      await validasiSisaPagu({
        tahun: baris.tahun,
        bidang: baris.bidang,
        kode_akun: baris.kode_akun,
        nominal: Number(baris.nominal),
      });
      await db.ajukan(baris.id, { oleh: req.operator.nama });
      res.json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal mengajukan uang muka ke PPK");
    }
  });

  app.post("/api/kwitansi/uang-muka/:id/tarik", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    return res.status(409).json({
      error: "Uang muka yang sudah diajukan ke PPK tidak dapat ditarik atau diubah; tunggu pemeriksaan/pengembalian dari PPK.",
    });
  });

  // Persetujuan PPK / Admin
  app.post("/api/kwitansi/uang-muka/:id/putus", auth.wajibLogin, async (req, res) => {
    try {
      if (!["ppk", "admin"].includes(req.operator.peran)) {
        return res.status(403).json({ error: "Hanya PPK atau Admin yang dapat memutus pengajuan uang muka." });
      }
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.status !== "diajukan") {
        throw new GalatKwitansi("Uang muka ini tidak dalam status diajukan.");
      }
      const statusBody = req.body?.status || req.body?.keputusan;
      const keputusan = statusBody === "dikembalikan" ? "dikembalikan" : "disetujui";
      const catatan = teks(req.body?.catatan, 400);
      if (keputusan === "dikembalikan" && !catatan) {
        throw new GalatKwitansi("Alasan pengembalian wajib diisi.");
      }
      await db.putus(baris.id, { status: keputusan, catatan, oleh: req.operator.nama });
      res.json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal memutus uang muka");
    }
  });

  app.post("/api/kwitansi/uang-muka/:id/cair", auth.wajibLogin, async (req, res) => {
    try {
      if (!["bendahara", "admin"].includes(req.operator.peran)) {
        return res.status(403).json({ error: "Hanya Bendahara atau Admin yang dapat mencairkan uang muka." });
      }
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (baris.status !== "disetujui") throw new GalatKwitansi("Uang muka harus berstatus disetujui PPK.");
      await db.cairkan(baris.id, { oleh: req.operator.nama });
      res.json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal mencairkan uang muka");
    }
  });

  // Hubungkan SPJ ke uang muka
  app.post("/api/kwitansi/uang-muka/:id/spj", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (!["disetujui", "cair", "selesai"].includes(baris.status)) {
        throw new GalatKwitansi("SPJ hanya bisa dihubungkan ke uang muka yang sudah disetujui PPK / cair.");
      }
      const jenis = teks(req.body?.jenis, 60);
      const ref_id = Number(req.body?.ref_id);
      const tersedia = await db.spjTersedia(baris.bidang);
      const cocok = tersedia.find((s) => s.jenis === jenis && Number(s.ref_id) === ref_id);
      if (!cocok) throw new GalatKwitansi("SPJ tidak ditemukan atau sudah terhubung ke uang muka lain.");

      await db.tambahSpj({
        uang_muka_id: baris.id,
        jenis: cocok.jenis,
        ref_id: cocok.ref_id,
        uraian: cocok.uraian,
        nilai: cocok.nilai,
        oleh: req.operator.nama,
      });
      res.status(201).json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal menghubungkan SPJ ke uang muka");
    }
  });

  app.delete("/api/kwitansi/uang-muka/:id/spj/:spjId", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      await db.lepasSpj(baris.id, req.params.spjId);
      res.json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal melepas tautan SPJ");
    }
  });

  app.post("/api/kwitansi/uang-muka/:id/selesai", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (!["disetujui", "cair"].includes(baris.status)) {
        throw new GalatKwitansi("Uang muka harus berstatus disetujui atau cair.");
      }
      await db.selesaikan(baris.id, { oleh: req.operator.nama });
      res.json(await db.satu(baris.id));
    } catch (err) {
      balasGalat(res, err, "Gagal menyelesaikan uang muka");
    }
  });

  app.delete("/api/kwitansi/uang-muka/:id", auth.wajibLogin, auth.wajibPengubah, async (req, res) => {
    try {
      const baris = await ambilMilik(req, res);
      if (!baris) return;
      if (!["draft", "dikembalikan"].includes(baris.status)) {
        throw new GalatKwitansi("Hanya draf atau ajuan yang dikembalikan yang bisa dihapus.");
      }
      await db.hapus(baris.id);
      res.status(204).end();
    } catch (err) {
      balasGalat(res, err, "Gagal menghapus uang muka");
    }
  });
}

module.exports = { pasang };
