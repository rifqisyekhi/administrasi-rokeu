// =========================================================
// API PENGISIAN PAGU — /api/kwitansi/pagu-anggaran/...
// =========================================================
//
// Hanya admin. Membaca pagu dan sisanya lewat GET /api/kwitansi/pagu
// (features/ruteKwitansi.js). Nilai pagu tidak pernah ditulis ke log.

const db = require("../../../db/paguAnggaran");
const { teks } = require("../../isianSpby");
const { POLA_SUBKOMPONEN, tanpaAwalan } = require("../../mak");

const MAKS_PAGU = 1e13;

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat } = alat;
  const alamat = "/api/kwitansi/pagu-anggaran";
  const wajibAdmin = [auth.wajibLogin, (req, res, next) => {
    if (req.operator.peran !== "admin") return res.status(403).json({ error: "Hanya admin yang bisa mengisi pagu." });
    next();
  }];

  const rute = (pesan, kerja) => async (req, res) => {
    try {
      await kerja(req, res);
    } catch (err) {
      balasGalat(res, err, pesan);
    }
  };

  function periksaIsi(b) {
    const nama = teks(b.nama, 200);
    if (!nama) throw new GalatKwitansi("Nama subkomponen wajib diisi.");
    const uraian = teks(b.uraian, 200);
    if (!uraian) throw new GalatKwitansi("Nama akun wajib diisi.");
    const sumber_dana = String(b.sumber_dana || "");
    if (!["RM", "PNBP"].includes(sumber_dana)) throw new GalatKwitansi("Pilih SD/CP: RM atau PNBP.");
    const pagu = Number(String(b.pagu ?? "").trim() || NaN);
    if (!Number.isSafeInteger(pagu) || pagu <= 0 || pagu > MAKS_PAGU) throw new GalatKwitansi("Pagu wajib diisi, angka bulat lebih dari Rp 0.");
    return { nama, uraian, sumber_dana, pagu };
  }

  async function ambil(req, res) {
    const baris = /^\d{1,15}$/.test(req.params.id) ? await db.satuPagu(Number(req.params.id)) : null;
    if (!baris) res.status(404).json({ error: "Data pagu tidak ditemukan." });
    return baris;
  }

  app.post(alamat, ...wajibAdmin, rute("Gagal menyimpan pagu", async (req, res) => {
    const b = req.body && typeof req.body === "object" ? req.body : {};
    const tahun = /^20\d{2}$/.test(String(b.tahun || "")) ? Number(b.tahun) : 0;
    if (!tahun) throw new GalatKwitansi("Tahun tidak sah.");
    if (!auth.BIDANG.includes(b.bidang)) throw new GalatKwitansi("Pilih bidang.");
    const subkomponen = tanpaAwalan(b.subkomponen);
    if (!POLA_SUBKOMPONEN.test(subkomponen)) throw new GalatKwitansi("Kode subkomponen harus seperti 2158.EBA.956.051.A.");
    const kode_akun = teks(b.kode_akun, 10);
    if (!/^52\d{4}$/.test(kode_akun)) throw new GalatKwitansi("Kode akun harus 6 angka berawalan 52.");
    const isi = periksaIsi(b);
    const baru = await db.tambahPagu({ tahun, bidang: b.bidang, subkomponen, kode_akun, ...isi, oleh: req.operator.nama });
    if (!baru) throw new GalatKwitansi("Akun ini sudah ada di subkomponen dan bidang itu. Ubah lewat tabelnya.");
    res.status(201).json(baru);
  }));

  app.put(`${alamat}/:id`, ...wajibAdmin, rute("Gagal mengubah pagu", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    res.json(await db.ubahPagu(baris.id, { ...periksaIsi(req.body || {}), oleh: req.operator.nama }));
  }));

  app.delete(`${alamat}/:id`, ...wajibAdmin, rute("Gagal menghapus pagu", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const r = (await db.paguBidang({ tahun: baris.tahun, bidang: baris.bidang })).find((x) => x.id === Number(baris.id));
    if (r && (r.realisasi || r.uangMuka)) throw new GalatKwitansi("Pagu ini sudah dipakai SPJ atau uang muka, jadi tidak bisa dihapus.");
    await db.hapusPagu(baris.id);
    res.status(204).end();
  }));
}

module.exports = { pasang };
