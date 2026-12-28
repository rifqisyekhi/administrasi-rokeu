// =========================================================
// RUTE API PERSETUJUAN PPK DAN BUKU BKU
// =========================================================
//
//   GET  /api/kwitansi/persetujuan?tahun=           dokumen + status pengajuan
//   POST /api/kwitansi/persetujuan/ajukan           operator { jenis, id }
//   POST /api/kwitansi/persetujuan/:id/tarik        operator, selama menunggu PPK
//   POST /api/kwitansi/persetujuan/:id/setujui      PPK (bukan pengajunya) → terbit Nomor BKU
//   POST /api/kwitansi/persetujuan/:id/kembalikan   PPK { catatan }
//   POST /api/kwitansi/persetujuan/:id/batalkan     PPK { alasan } → BKU batal
//   GET  /api/kwitansi/persetujuan/bku?tahun=       isi Buku BKU
//
// Operator hanya melihat bidangnya; admin, PPK, dan bendahara semua bidang.
// Dokumen yang sedang diajukan atau sudah disetujui dikunci (penjagaKunci).

const auth = require("./kwitansiAuth");
const db = require("../db/persetujuan");
const dbUm = require("../db/uangMuka");
const dbPeriksa = require("../db/pemeriksaanPpk");
const { JENIS } = require("./persetujuanJenis");

const teks = (v, max) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const idSah = (v) => (/^\d+$/.test(String(v || "")) ? Number(v) : null);

function balas(res, err, umum) {
  if (err instanceof db.GalatPersetujuan) return res.status(err.kode).json({ error: err.message });
  console.error(`[PERSETUJUAN] ${umum}:`, err?.message || err);
  res.status(500).json({ error: umum });
}

// Penjaga satu pintu untuk rute fitur: dokumen yang sedang di PPK atau
// sudah disetujui tidak bisa diubah, dibatalkan, dipulihkan, atau
// dihapus. Dipasang sebelum rute fitur, jadi berkas fitur tidak diubah.
//   PUT/DELETE /api/kwitansi/<slug>/:id
//   POST       /api/kwitansi/<slug>/:id/(batal|batalkan|pulihkan|selesaikan|kembali-uang-muka)
// Perjalanan dinas memakai alamat lama /api/kwitansi/perjalanan/:id.
const ALAMAT_JENIS = { perjalanan: "perjalanan-dinas" };
const POLA_UBAH = new RegExp(
  `^/api/kwitansi/(${["perjalanan", ...Object.keys(JENIS).filter((j) => j !== "perjalanan-dinas")].join("|")})` +
    "/(\\d+)(?:/(batal|batalkan|pulihkan|selesaikan|kembali-uang-muka))?/?$",
);

function penjagaKunci(req, res, next) {
  const m = POLA_UBAH.exec(req.path);
  if (!m) return next();
  const ubah = m[3] ? req.method === "POST" : req.method === "PUT" || req.method === "DELETE";
  if (!ubah) return next();
  // Tanpa login ditolak 401, sama seperti rute aslinya.
  auth.wajibLogin(req, res, () => kunciPersetujuan(ALAMAT_JENIS[m[1]] || m[1], Number(m[2]))(req, res, next));
}

function ambilKodeAkunBody(body) {
  if (!body || typeof body !== "object") return "";
  const isian = body.isian && typeof body.isian === "object" ? body.isian : {};
  const kandidat = [
    isian.akun_kode,
    isian.kode_akun,
    isian.akun,
    body.akun_kode,
    body.kode_akun,
    body.akun,
  ];
  for (const val of kandidat) {
    const cocok = String(val || "").match(/\b5\d{5}\b/);
    if (cocok) return cocok[0];
  }
  return "";
}

function kunciPersetujuan(jenis, id) {
  return async (req, res, next) => {
    try {
      const status = await db.statusDokumen(jenis, id);
      if (status === "diajukan") {
        return res.status(409).json({ error: "Dokumen ini sedang diajukan ke PPK. Tarik dulu pengajuannya di menu Pengajuan ke PPK untuk mengubahnya." });
      }
      if (status === "disetujui") {
        return res.status(409).json({ error: "Dokumen ini sudah disetujui PPK dan punya Nomor BKU. Minta PPK membatalkan persetujuannya dulu." });
      }
      if (req.method === "PUT") {
        const tautan = await dbUm.tautanSpj(jenis, id).catch(() => null);
        const akunBaru = ambilKodeAkunBody(req.body);
        if (tautan && akunBaru && akunBaru !== String(tautan.kode_akun || "").trim()) {
          return res.status(409).json({
            error: `Kode akun (${akunBaru}) tidak dapat diubah karena SPJ ini sudah terhubung ke Uang Muka #${tautan.uang_muka_id} (${tautan.kode_akun}).`,
          });
        }
      }
      next();
    } catch (err) {
      // Tabel belum siap (migrasi gagal) tidak boleh menghentikan fitur lama.
      if (err?.code === "42P01") return next();
      balas(res, err, "Gagal memeriksa status persetujuan");
    }
  };
}

// Dipanggil SEBELUM rute perjalanan dinas dan fitur lain dipasang.
function pasangRutePersetujuan(app) {
  db.pastikanSkema();
  app.use(penjagaKunci);
  const alamat = "/api/kwitansi/persetujuan";

  app.get(alamat, auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? teks(req.query.bidang, 20) || null : op.bidang;
      const tahun = idSah(req.query.tahun);
      let [dokumen, uangMuka] = await Promise.all([db.daftarDokumen({ bidang, tahun }), dbUm.daftar({ bidang, tahun })]);
      // Sisa pagu dan selisih kas untuk PPK. Kalau gagal, antreannya tetap tampil.
      if (op.peran === "ppk") {
        try {
          ({ dokumen, uangMuka } = await dbPeriksa.lengkapi({ dokumen, uangMuka, bidang }));
        } catch (err) {
          console.error("[PERSETUJUAN] Gagal memuat bahan pemeriksaan PPK:", err?.message || err);
        }
      }
      res.json({
        // ajuan_sendiri: PPK ini juga yang mengajukan, jadi tidak bisa menyetujui.
        dokumen: dokumen.map((d) => ({ ...d, ajuan_sendiri: db.ajuanSendiri(d, op) })),
        // Uang muka disetujui lewat rutenya sendiri dan tidak mendapat Nomor BKU.
        uangMuka: uangMuka.map((u) => ({ ...u, ajuan_sendiri: db.ajuanSendiri(u, op) })),
        jenis: Object.fromEntries(Object.entries(JENIS).map(([k, j]) => [k, j.label])),
      });
    } catch (err) {
      balas(res, err, "Gagal memuat daftar pengajuan");
    }
  });

  app.get(`${alamat}/bku`, auth.wajibLogin, async (req, res) => {
    try {
      const op = req.operator;
      const bidang = auth.lihatSemua(op) ? teks(req.query.bidang, 20) || null : op.bidang;
      const tahun = idSah(req.query.tahun) || new Date().getFullYear();
      res.json({ tahun, baris: await db.daftarBku({ tahun, bidang }) });
    } catch (err) {
      balas(res, err, "Gagal memuat Buku BKU");
    }
  });

  app.post(`${alamat}/ajukan`, auth.wajibLogin, auth.wajibOperator, async (req, res) => {
    try {
      const jenis = teks(req.body?.jenis, 50);
      const id = idSah(req.body?.id);
      if (!JENIS[jenis] || !id) throw new db.GalatPersetujuan("Dokumen yang diajukan tidak sah.");
      const hasil = await db.ajukan(jenis, id, req.operator);
      console.log(`[PERSETUJUAN] ${req.operator.nama} mengajukan ${jenis} #${id} ke PPK.`);
      res.json(hasil);
    } catch (err) {
      balas(res, err, "Gagal mengajukan ke PPK");
    }
  });

  app.post(`${alamat}/:id/tarik`, auth.wajibLogin, auth.wajibOperator, async (req, res) => {
    try {
      const id = idSah(req.params.id);
      if (!id) throw new db.GalatPersetujuan("Pengajuan tidak sah.");
      res.json(await db.tarik(id, req.operator));
    } catch (err) {
      balas(res, err, "Gagal menarik pengajuan");
    }
  });

  app.post(`${alamat}/:id/setujui`, auth.wajibLogin, auth.wajibPpk, async (req, res) => {
    try {
      const id = idSah(req.params.id);
      if (!id) throw new db.GalatPersetujuan("Pengajuan tidak sah.");
      const hasil = await db.setujui(id, req.operator);
      console.log(`[PERSETUJUAN] ${req.operator.nama} menyetujui pengajuan #${id}: BKU ${hasil.nomor.join(", ")}/${hasil.tahun}.`);
      res.json(hasil);
    } catch (err) {
      balas(res, err, "Gagal menyetujui pengajuan");
    }
  });

  app.post(`${alamat}/:id/kembalikan`, auth.wajibLogin, auth.wajibPpk, async (req, res) => {
    try {
      const id = idSah(req.params.id);
      const catatan = teks(req.body?.catatan, 500);
      if (!id) throw new db.GalatPersetujuan("Pengajuan tidak sah.");
      if (!catatan) throw new db.GalatPersetujuan("Tulis catatan perbaikan untuk operator.");
      res.json(await db.kembalikan(id, catatan, req.operator));
    } catch (err) {
      balas(res, err, "Gagal mengembalikan pengajuan");
    }
  });

  app.post(`${alamat}/:id/batalkan`, auth.wajibLogin, auth.wajibPpk, async (req, res) => {
    try {
      const id = idSah(req.params.id);
      const alasan = teks(req.body?.alasan, 500);
      if (!id) throw new db.GalatPersetujuan("Pengajuan tidak sah.");
      if (!alasan) throw new db.GalatPersetujuan("Tulis alasan pembatalan persetujuan.");
      const hasil = await db.batalkanPersetujuan(id, alasan, req.operator);
      console.log(`[PERSETUJUAN] ${req.operator.nama} membatalkan persetujuan #${id}: BKU ${hasil.nomorBatal} batal.`);
      res.json(hasil);
    } catch (err) {
      balas(res, err, "Gagal membatalkan persetujuan");
    }
  });
}

module.exports = { pasangRutePersetujuan };
