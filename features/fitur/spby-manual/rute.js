// =========================================================
// API SPBY & KWITANSI MANUAL
// =========================================================

const db = require("../../../db/spbyUmum");
const { teks, tanggalSah, periksaNominal, periksaFoto, bufferFoto } = require("../../isianSpby");
const { isiTtdOperator } = require("../../ttdOperator");
const { tulisPdf } = require("./pdf");

const SLUG = "spby-manual";
const JUDUL = "SPBY Manual";
const ALAMAT = `/api/kwitansi/${SLUG}`;
const BATAS = { nota: 8 };

function susunUraian({ keperluan }, GalatKwitansi) {
  if (!keperluan) throw new GalatKwitansi('"Untuk pembayaran" wajib diisi.');
  return keperluan;
}

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat, pejabat } = alat;
  db.pastikanSkema();

  // PPK & bendahara dari Kelola Akses, tidak diketik. Data yang sudah tersimpan tetap
  // memakai nama saat dibuat, supaya dokumen lama tidak ikut berganti pejabat.
  function pejabatIsian(lama) {
    const hasil = {};
    for (const peran of ["ppk", "bendahara"]) {
      const nama = teks(lama?.[`${peran}_nama`], 150);
      hasil[`${peran}_nama`] = nama || pejabat[peran]?.nama || "";
      hasil[`${peran}_nip`] = nama ? teks(lama[`${peran}_nip`], 30).replace(/\s+/g, "") : pejabat[peran]?.nip || "";
    }
    return hasil;
  }

  // ttdLama = isian pemilik tanda tangan yang dipertahankan (lihat ttdOperator.js).
  async function periksa(mentah, op, { ttdLama, fotoLama } = {}) {
    const i = mentah && typeof mentah === "object" ? mentah : {};
    const isian = {
      tanggal: teks(i.tanggal, 10),
      nomor_spby: teks(i.nomor_spby, 100),
      no_bku: teks(i.no_bku, 50),
      kepada: teks(i.kepada, 200),
      keperluan: teks(i.keperluan, 450).replace(/\s+/g, " "),
      nominal: i.nominal,
      kegiatan: teks(i.kegiatan, 100),
      kode_akun: teks(i.kode_akun, 50),
      ...pejabatIsian(ttdLama),
    };
    isiTtdOperator(isian, op, ttdLama);
    if (!tanggalSah(isian.tanggal)) throw new GalatKwitansi("Tanggal SPBY tidak sah.");
    if (!isian.kepada) throw new GalatKwitansi('"Kepada" wajib diisi.');
    isian.nominal = periksaNominal(i.nominal, "Nominal", GalatKwitansi);
    const uraian = susunUraian(isian, GalatKwitansi);
    const foto = await periksaFoto(i.foto, { batas: BATAS, tersimpan: fotoLama, GalatKwitansi });
    return {
      tanggal: isian.tanggal,
      nomor: isian.nomor_spby,
      kepada: isian.kepada,
      uraian,
      total: isian.nominal,
      isian,
      foto,
    };
  }

  function kirimPdf(res, { isian, uraian, foto }) {
    const nama = `SPBY_Kwitansi_${JUDUL}_${isian.kepada}_${isian.tanggal}.pdf`.replace(/[^\w.-]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nama}"`);
    res.setHeader("Cache-Control", "no-store");
    const p = pejabatIsian(isian);
    const pejabatPakai = {
      ppk: { nama: p.ppk_nama, nip: p.ppk_nip },
      bendahara: { nama: p.bendahara_nama, nip: p.bendahara_nip },
    };
    try {
      tulisPdf({ isian, uraian, fotos: bufferFoto(foto), pejabat: pejabatPakai, streamRes: res });
    } catch (err) {
      console.error(`[${SLUG.toUpperCase()}] Gagal membuat PDF:`, err?.message || err);
      if (!res.headersSent) {
        res.removeHeader("Content-Type");
        res.removeHeader("Content-Disposition");
        balasGalat(res, err, `Gagal membuat PDF ${JUDUL}`);
      } else {
        res.end();
      }
    }
  }

  const rute = (pesan, kerja) => async (req, res) => {
    try {
      await kerja(req, res);
    } catch (err) {
      balasGalat(res, err, pesan);
    }
  };

  async function ambil(req, res) {
    const baris = /^\d{1,15}$/.test(req.params.id) ? await db.satu(SLUG, req.params.id) : null;
    if (!baris) {
      res.status(404).json({ error: `Data ${JUDUL} tidak ditemukan` });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: `Data ${JUDUL} ini milik bidang lain` });
      return null;
    }
    return baris;
  }

  app.get(`${ALAMAT}/referensi`, auth.wajibLogin, (req, res) => {
    res.json({ batas: BATAS });
  });

  app.post(`${ALAMAT}/pdf`, auth.wajibLogin, auth.wajibPengubah, rute("Gagal membuat pratinjau PDF", async (req, res) => {
    kirimPdf(res, await periksa(req.body?.isian, req.operator, { ttdLama: req.body?.isian }));
  }));

  app.get(ALAMAT, auth.wajibLogin, rute(`Gagal memuat daftar ${JUDUL}`, async (req, res) => {
    const op = req.operator;
    const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : null;
    const bidang = auth.lihatSemua(op) ? teks(req.query.bidang, 20) || null : op.bidang;
    res.json(await db.daftar(SLUG, { bidang, tahun }));
  }));

  app.post(ALAMAT, auth.wajibLogin, auth.wajibOperator, rute(`Gagal menyimpan ${JUDUL}`, async (req, res) => {
    const data = await periksa(req.body?.isian, req.operator);
    res.status(201).json(await db.buat(SLUG, { bidang: req.operator.bidang, data, oleh: req.operator.nama }));
  }));

  app.get(`${ALAMAT}/:id`, auth.wajibLogin, rute(`Gagal memuat ${JUDUL}`, async (req, res) => {
    const baris = await ambil(req, res);
    if (baris) res.json(baris);
  }));

  app.put(`${ALAMAT}/:id`, auth.wajibLogin, auth.wajibPengubah, rute(`Gagal mengubah ${JUDUL}`, async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const data = await periksa(req.body?.isian, req.operator, { ttdLama: baris.isian, fotoLama: baris.foto });
    res.json(await db.ubah(SLUG, baris.id, { data, oleh: req.operator.nama }));
  }));

  app.delete(`${ALAMAT}/:id`, auth.wajibLogin, auth.wajibPengubah, rute(`Gagal menghapus ${JUDUL}`, async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    await db.hapus(SLUG, baris.id);
    res.status(204).end();
  }));

  app.get(`${ALAMAT}/:id/pdf`, auth.wajibLogin, rute("Gagal membuat PDF SPBY & Kwitansi", async (req, res) => {
    const baris = await ambil(req, res);
    if (baris) kirimPdf(res, baris);
  }));
}

module.exports = { pasang };
