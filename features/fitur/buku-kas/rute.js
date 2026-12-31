// =========================================================
// API BUKU KAS BENDAHARA — /api/kwitansi/buku-kas/...
// =========================================================
//
// Baris pencairan dan kurang/lebih bayar dicatat otomatis oleh fitur Uang
// Muka (lihat db/bukuKas.js). Di sini Bendahara membaca buku kas, mencatat
// UP/GUP yang diterima, dan membatalkan catatannya sendiri dengan alasan.
// Akun Pemantau (juga berperan bendahara) hanya membaca.

const db = require("../../../db/bukuKas");
const { teks, periksaNominal, tanggalSah } = require("../../isianSpby");

const JENIS_MANUAL = ["terima_up", "terima_gup"];
const tahunSah = (v) => (/^\d{4}$/.test(String(v || "")) ? Number(v) : null);
const tahunIni = () => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric" }).format(new Date()));

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat } = alat;
  const alamat = "/api/kwitansi/buku-kas";
  db.pastikanSkema();

  const rute = (pesan, kerja) => async (req, res) => {
    try {
      await kerja(req, res);
    } catch (err) {
      balasGalat(res, err, pesan);
    }
  };

  const bacaBendahara = (req, res, next) => {
    if (req.operator.peran !== "bendahara") return res.status(403).json({ error: "Buku Kas hanya untuk Bendahara." });
    next();
  };
  const wajibBendahara = (req, res, next) => {
    if (req.operator.peran !== "bendahara" || req.operator.pemantau) {
      return res.status(403).json({ error: "Hanya Bendahara yang bisa mencatat di Buku Kas." });
    }
    next();
  };

  app.get(alamat, auth.wajibLogin, bacaBendahara, rute("Gagal memuat buku kas", async (req, res) => {
    res.json(await db.daftar({ tahun: tahunSah(req.query.tahun) || tahunIni() }));
  }));

  app.post(alamat, auth.wajibLogin, wajibBendahara, rute("Gagal mencatat uang masuk", async (req, res) => {
    const b = req.body && typeof req.body === "object" ? req.body : {};
    const tanggal = teks(b.tanggal, 10);
    if (!tanggalSah(tanggal)) throw new GalatKwitansi("Tanggal tidak sah.");
    if (!JENIS_MANUAL.includes(b.jenis)) throw new GalatKwitansi("Pilih jenis uang masuk: UP atau GUP.");
    const nominal = periksaNominal(b.nominal, "Nominal", GalatKwitansi);
    const hasil = await db.tambah({
      tanggal,
      jenis: b.jenis,
      sumber_dana: b.sumber_dana === "PNBP" ? "PNBP" : "RM",
      nominal,
      uraian: teks(b.uraian, 300),
      oleh: req.operator.nama,
    });
    res.status(201).json(hasil);
  }));

  app.post(`${alamat}/:id/batal`, auth.wajibLogin, wajibBendahara, rute("Gagal membatalkan baris kas", async (req, res) => {
    const id = /^\d{1,15}$/.test(req.params.id) ? Number(req.params.id) : 0;
    const alasan = teks(req.body?.alasan, 400);
    if (!alasan) throw new GalatKwitansi("Alasan pembatalan wajib diisi.");
    const hasil = await db.batalkan(id, { alasan, oleh: req.operator.nama });
    if (!hasil) throw new GalatKwitansi("Hanya baris UP/GUP yang diketik Bendahara dan belum batal yang bisa dibatalkan.");
    res.json(hasil);
  }));
}

module.exports = { pasang };
