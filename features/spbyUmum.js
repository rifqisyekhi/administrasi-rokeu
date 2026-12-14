// =========================================================
// SPBY TANPA RINCIAN (MESIN BERSAMA)
// =========================================================
//
// Satu nominal, satu kalimat "Untuk pembayaran", dan foto bukti. Dipakai:
//   peralatan-kantor        pembelian, "dalam rangka" diketik sendiri
//   pemeliharaan-komputer   biaya servis komputer/laptop/printer
//   spby-manual             semua isi SPBY diketik sendiri
// Tiap fitur memanggil pasangSpbyUmum(app, alat, {...}) dari rute.js-nya:
//   GET/POST /api/kwitansi/<slug>, GET/PUT/DELETE /:id,
//   GET /:id/pdf, GET /referensi, POST /pdf (pratinjau)
//
// PDF: halaman 1 SPBY (tata letak sama dengan servis kendaraan), halaman
// berikutnya foto bukti.

const PDFDocument = require("pdfkit");
const db = require("../db/spbyUmum");
const { pasangFont, halamanSpby, halamanLampiran } = require("./spbyServisPdf");
const { teks, tanggalSah, periksaNominal, periksaFoto, bufferFoto } = require("./isianSpby");

const BATAS = { nota: 8 };
const AKHIRAN = "sesuai bukti/faktur terlampir";

// `susunUraian(isian)` mengembalikan kalimat "Untuk pembayaran", atau
// melempar GalatKwitansi bila isian khasnya kosong.
function pasangSpbyUmum(app, alat, { slug, judul, susunUraian, bawaan = {}, pejabatManual = false }) {
  const { auth, GalatKwitansi, balasGalat, pejabat } = alat;
  const alamat = `/api/kwitansi/${slug}`;

  db.pastikanSkema();

  async function periksa(mentah, tersimpan) {
    const i = mentah && typeof mentah === "object" ? mentah : {};
    const isian = {
      tanggal: teks(i.tanggal, 10),
      nomor_spby: teks(i.nomor_spby, 100),
      kepada: teks(i.kepada, 200),
      keperluan: teks(i.keperluan, 450).replace(/\s+/g, " "),
      nominal: i.nominal,
      kegiatan: teks(i.kegiatan, 100),
      kode_akun: teks(i.kode_akun, 50),
    };
    if (!tanggalSah(isian.tanggal)) throw new GalatKwitansi("Tanggal SPBY tidak sah.");
    if (!isian.kepada) throw new GalatKwitansi("\"Kepada\" wajib diisi.");
    isian.nominal = periksaNominal(i.nominal, "Nominal", GalatKwitansi);
    const uraian = susunUraian(isian, GalatKwitansi);

    if (pejabatManual) {
      for (const k of ["ppk_nama", "bendahara_nama"]) isian[k] = teks(i[k], 150);
      for (const k of ["ppk_nip", "bendahara_nip"]) isian[k] = teks(i[k], 30).replace(/\s+/g, "");
    }
    const foto = await periksaFoto(i.foto, { batas: BATAS, tersimpan, GalatKwitansi });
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
    const nama = `SPBY_${judul}_${isian.kepada}_${isian.tanggal}.pdf`.replace(/[^\w.-]+/g, "_");
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 40, bottom: 40, left: 36, right: 36 },
      info: { Title: `SPBY ${judul}`, Author: "Administrasi Rokeu Biro Keuangan dan BMN" },
    });
    pasangFont(doc);
    halamanSpby(doc, {
      tanggalSurat: isian.tanggal,
      tanggalServis: isian.tanggal,
      nomor: isian.nomor_spby,
      biaya: isian.nominal,
      bengkel: isian.kepada,
      uraianPembayaran: uraian,
      kegiatan: isian.kegiatan,
      akun: isian.kode_akun,
      bendahara: pejabatManual ? { nama: isian.bendahara_nama, nip: isian.bendahara_nip } : pejabat.bendahara,
      ppk: pejabatManual ? { nama: isian.ppk_nama, nip: isian.ppk_nip } : pejabat.ppk,
    });
    halamanLampiran(doc, { fotos: bufferFoto(foto) });
    // Dialirkan sesudah tergambar: galat gambar masih bisa dibalas JSON.
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nama}"`);
    res.setHeader("Cache-Control", "no-store");
    doc.pipe(res);
    doc.end();
  }

  const rute = (pesan, kerja) => async (req, res) => {
    try {
      await kerja(req, res);
    } catch (err) {
      balasGalat(res, err, pesan);
    }
  };

  // Baris bidang sendiri, atau balasan 404/403 sudah dikirim.
  async function ambil(req, res) {
    const baris = /^\d{1,15}$/.test(req.params.id) ? await db.satu(slug, req.params.id) : null;
    if (!baris) {
      res.status(404).json({ error: `Data ${judul} tidak ditemukan` });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: `Data ${judul} ini milik bidang lain` });
      return null;
    }
    return baris;
  }

  app.get(`${alamat}/referensi`, auth.wajibLogin, (req, res) => {
    const isi = { ...bawaan };
    if (pejabatManual) {
      Object.assign(isi, {
        ppk_nama: pejabat.ppk?.nama || "",
        ppk_nip: pejabat.ppk?.nip || "",
        bendahara_nama: pejabat.bendahara?.nama || "",
        bendahara_nip: pejabat.bendahara?.nip || "",
      });
    }
    res.json({ bawaan: isi, batas: BATAS });
  });

  app.post(`${alamat}/pdf`, auth.wajibLogin, auth.wajibPengubah, rute("Gagal membuat pratinjau PDF", async (req, res) => {
    kirimPdf(res, await periksa(req.body?.isian));
  }));

  app.get(alamat, auth.wajibLogin, rute(`Gagal memuat daftar ${judul}`, async (req, res) => {
    const op = req.operator;
    const tahun = /^\d{4}$/.test(String(req.query.tahun || "")) ? req.query.tahun : null;
    const bidang = auth.lihatSemua(op) ? teks(req.query.bidang, 20) || null : op.bidang;
    res.json(await db.daftar(slug, { bidang, tahun }));
  }));

  app.post(alamat, auth.wajibLogin, auth.wajibOperator, rute(`Gagal menyimpan ${judul}`, async (req, res) => {
    const data = await periksa(req.body?.isian);
    res.status(201).json(await db.buat(slug, { bidang: req.operator.bidang, data, oleh: req.operator.nama }));
  }));

  app.get(`${alamat}/:id`, auth.wajibLogin, rute(`Gagal memuat ${judul}`, async (req, res) => {
    const baris = await ambil(req, res);
    if (baris) res.json(baris);
  }));

  app.put(`${alamat}/:id`, auth.wajibLogin, auth.wajibPengubah, rute(`Gagal mengubah ${judul}`, async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const data = await periksa(req.body?.isian, baris.foto);
    res.json(await db.ubah(slug, baris.id, { data, oleh: req.operator.nama }));
  }));

  app.delete(`${alamat}/:id`, auth.wajibLogin, auth.wajibPengubah, rute(`Gagal menghapus ${judul}`, async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    await db.hapus(slug, baris.id);
    console.log(`[SPBY UMUM] ${slug} #${baris.id} (${baris.bidang}) dihapus oleh ${req.operator.nama}`);
    res.status(204).end();
  }));

  app.get(`${alamat}/:id/pdf`, auth.wajibLogin, rute("Gagal membuat PDF SPBY", async (req, res) => {
    const baris = await ambil(req, res);
    if (baris) kirimPdf(res, baris);
  }));
}

// "Pembelian ... dalam rangka X." → "..., sesuai bukti/faktur terlampir".
const denganAkhiran = (kalimat) =>
  /sesuai (dengan )?bukti/i.test(kalimat) ? kalimat : `${kalimat.replace(/[.,;\s]+$/, "")}, ${AKHIRAN}`;

module.exports = { pasangSpbyUmum, denganAkhiran };
