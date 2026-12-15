// =========================================================
// RUTE API KELOLA AKSES (KHUSUS ADMIN)
// =========================================================
//
//   GET    /api/kwitansi/akses              daftar akses + pilihan pegawai
//   PUT    /api/kwitansi/akses/:pegawaiId   beri/ubah peran { peran, bidang }
//   DELETE /api/kwitansi/akses/:pegawaiId   cabut akses (204)
//
// Peran disimpan di tabel akses_administrasi (db/012). Admin awal dari
// KWITANSI_ADMIN di .env tidak bisa diubah di sini, dan admin tidak bisa
// mengubah aksesnya sendiri (supaya tidak mengunci diri).

const auth = require("./kwitansiAuth");
const dbAkses = require("../db/aksesAdministrasi");
const dbPegawai = require("../db/pegawai");

const PERAN = ["admin", "ppk", "bendahara", "operator"];

class GalatAkses extends Error {}

function pasangRuteAkses(app) {
  dbAkses.pastikanSkema();

  const balas = (res, err, umum) => {
    if (err instanceof GalatAkses) return res.status(400).json({ error: err.message });
    console.error(`[AKSES] ${umum}:`, err?.message || err);
    res.status(500).json({ error: umum });
  };

  const wajib = [auth.wajibLogin, auth.wajibAdmin];

  // Pegawai sasaran: id sah, ada di Master Data, bukan diri sendiri dan
  // bukan admin awal dari .env.
  async function sasaran(req) {
    const id = String(req.params.pegawaiId || "");
    if (!/^\d+$/.test(id)) throw new GalatAkses("Id pegawai tidak sah.");
    if (Number(id) === Number(req.operator.id)) {
      throw new GalatAkses("Anda tidak bisa mengubah atau mencabut akses Anda sendiri.");
    }
    const p = await dbPegawai.satuPerId(id);
    if (p && auth.adminEnv(p)) {
      throw new GalatAkses(`${p.nama} adalah admin awal dari .env (KWITANSI_ADMIN); ubah di .env server.`);
    }
    return { id: Number(id), pegawai: p };
  }

  app.get("/api/kwitansi/akses", ...wajib, async (req, res) => {
    try {
      const [akses, pegawai] = await Promise.all([dbAkses.daftar(), dbPegawai.semua()]);
      res.json({
        akses,
        // Pilihan untuk form: tanpa nomor WA atau data pribadi lain.
        pegawai: pegawai.map((p) => ({
          id: p.id,
          nama: p.nama,
          nip: p.nip || "",
          jabatan: p.jabatan || "",
          sub_unit: p.sub_unit || "",
          adminAwal: auth.adminEnv(p),
        })),
        bidang: auth.BIDANG,
        saya: req.operator.id || null,
      });
    } catch (err) {
      balas(res, err, "Gagal memuat daftar akses");
    }
  });

  app.put("/api/kwitansi/akses/:pegawaiId", ...wajib, async (req, res) => {
    try {
      const { id, pegawai } = await sasaran(req);
      if (!pegawai) throw new GalatAkses("Pegawai tidak ditemukan di Master Data.");
      const peran = String(req.body?.peran || "");
      if (!PERAN.includes(peran)) throw new GalatAkses("Pilih peran: admin, PPK, bendahara, atau operator.");
      const bidang = peran === "operator" ? String(req.body?.bidang || "").toUpperCase() : null;
      if (peran === "operator" && !auth.BIDANG.includes(bidang)) {
        throw new GalatAkses(`Operator wajib punya bidang: ${auth.BIDANG.join(", ")}.`);
      }
      const hasil = await dbAkses.simpan(id, { peran, bidang }, req.operator.nama);
      auth.lupakanPeran(id);
      console.log(`[AKSES] ${req.operator.nama} memberi ${pegawai.nama} peran ${peran}${bidang ? ` ${bidang}` : ""}.`);
      res.json(hasil);
    } catch (err) {
      balas(res, err, "Gagal menyimpan akses");
    }
  });

  app.delete("/api/kwitansi/akses/:pegawaiId", ...wajib, async (req, res) => {
    try {
      const { id, pegawai } = await sasaran(req);
      const ada = await dbAkses.hapus(id);
      if (!ada) return res.status(404).json({ error: "Pegawai ini memang belum punya akses." });
      auth.lupakanPeran(id);
      console.log(`[AKSES] ${req.operator.nama} mencabut akses ${pegawai?.nama || `pegawai #${id}`}.`);
      res.status(204).end();
    } catch (err) {
      balas(res, err, "Gagal mencabut akses");
    }
  });
}

module.exports = { pasangRuteAkses };
