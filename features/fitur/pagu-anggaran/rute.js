// =========================================================
// API PENGISIAN PAGU, BATAS GUP & REKANAN — /api/kwitansi/pagu-anggaran/...
// =========================================================
//
// Perubahan hanya oleh admin. Membaca pagu dan sisanya lewat
// GET /api/kwitansi/pagu (features/ruteKwitansi.js). Nilai pagu tidak pernah
// ditulis ke log.

const db = require("../../../db/paguAnggaran");
const dbMaster = require("../../../db/batasGupRekanan");
const { teks } = require("../../isianSpby");
const { POLA_SUBKOMPONEN, tanpaAwalan } = require("../../mak");

const MAKS_PAGU = 1e13;

function singkatRupiah(n) {
  const v = Number(n) || 0;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  if (v >= 1e9) return `Rp ${f(v / 1e9)} M`;
  if (v >= 1e6) return `Rp ${f(v / 1e6)} jt`;
  if (v >= 1e3) return `Rp ${f(v / 1e3)} rb`;
  return `Rp ${v.toLocaleString("id-ID")}`;
}

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat } = alat;
  const alamat = "/api/kwitansi/pagu-anggaran";
  dbMaster.pastikanSkema();

  const wajibAdmin = [auth.wajibLogin, (req, res, next) => {
    if (req.operator.peran !== "admin") return res.status(403).json({ error: "Hanya admin yang bisa mengubah pengaturan anggaran dan master." });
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
    if (!["RM", "PNBP"].includes(sumber_dana)) throw new GalatKwitansi("Pilih SD/CP: RM atau PNP.");
    const pagu = Number(String(b.pagu ?? "").trim() || NaN);
    if (!Number.isSafeInteger(pagu) || pagu <= 0 || pagu > MAKS_PAGU) throw new GalatKwitansi("Pagu wajib diisi, angka bulat lebih dari Rp 0.");
    return { nama, uraian, sumber_dana, pagu };
  }

  function periksaRekanan(body) {
    const b = body && typeof body === "object" ? body : {};
    const nama = teks(b.nama, 200);
    if (!nama) throw new GalatKwitansi("Nama rekanan / penyedia wajib diisi.");
    const kategori = teks(b.kategori, 80) || "Lainnya";
    const npwp = teks(b.npwp, 40);
    const bank = teks(b.bank, 80);
    const rekening = teks(b.rekening, 60);
    const atas_nama = teks(b.atas_nama ?? b.atasNama, 200);
    const alamatRek = teks(b.alamat, 400);
    const status = b.status === "Nonaktif" ? "Nonaktif" : "Aktif";
    return { nama, kategori, npwp, bank, rekening, atas_nama, alamat: alamatRek, status };
  }

  async function ambil(req, res) {
    const baris = /^\d{1,15}$/.test(req.params.id) ? await db.satuPagu(Number(req.params.id)) : null;
    if (!baris) res.status(404).json({ error: "Data pagu tidak ditemukan." });
    return baris;
  }

  async function ambilRekanan(req, res) {
    const baris = /^\d{1,15}$/.test(req.params.id) ? await dbMaster.satuRekanan(Number(req.params.id)) : null;
    if (!baris) res.status(404).json({ error: "Data rekanan tidak ditemukan." });
    return baris;
  }

  // ---------- Batas GUP (RM & PNBP) ----------

  app.get(`${alamat}/batas-gup`, auth.wajibLogin, rute("Gagal memuat batas GUP", async (req, res) => {
    const tahun = /^20\d{2}$/.test(String(req.query.tahun || ""))
      ? Number(req.query.tahun)
      : new Date().getFullYear();
    res.json(await dbMaster.daftarBatasGup(tahun));
  }));

  app.put(`${alamat}/batas-gup/:sumber`, ...wajibAdmin, rute("Gagal menyimpan batas GUP", async (req, res) => {
    const sumber = String(req.params.sumber || "").trim().toUpperCase();
    if (sumber !== "RM" && sumber !== "PNBP") {
      throw new GalatKwitansi("Sumber dana batas GUP harus RM atau PNBP.");
    }
    const b = req.body && typeof req.body === "object" ? req.body : {};
    const tahun = /^20\d{2}$/.test(String(b.tahun || "")) ? Number(b.tahun) : 0;
    if (!tahun) throw new GalatKwitansi("Tahun tidak sah.");
    const batas_pengajuan = Number(String(b.batas_pengajuan ?? "").trim() || NaN);
    if (!Number.isSafeInteger(batas_pengajuan) || batas_pengajuan <= 0 || batas_pengajuan > MAKS_PAGU) {
      throw new GalatKwitansi(`Batas per pengajuan batch GUP ${sumber} harus angka bulat lebih dari Rp 0.`);
    }
    const dasar_hitung = b.dasar_hitung === "netto" ? "netto" : "bruto";
    const catatan = teks(b.catatan, 300);
    const ringkasan = `Batas per pengajuan batch GUP ${sumber} ${singkatRupiah(batas_pengajuan)} • Dasar nilai ${dasar_hitung}`;
    const hasil = await dbMaster.simpanBatasGup({
      tahun,
      sumber,
      batas_pengajuan,
      dasar_hitung,
      catatan,
      ringkasan,
      oleh: req.operator.nama,
    });
    res.json(hasil);
  }));

  // ---------- Data Rekanan ----------

  // Berisi rekening dan NPWP, jadi membacanya pun hanya untuk admin.
  app.get(`${alamat}/rekanan`, ...wajibAdmin, rute("Gagal memuat data rekanan", async (req, res) => {
    const s = req.query.status;
    const status = s === "Aktif" || s === "Nonaktif" ? s : null;
    res.json(await dbMaster.daftarRekanan({ status }));
  }));

  app.post(`${alamat}/rekanan`, ...wajibAdmin, rute("Gagal menambah data rekanan", async (req, res) => {
    const isi = periksaRekanan(req.body);
    const baru = await dbMaster.tambahRekanan({ ...isi, oleh: req.operator.nama });
    res.status(201).json(baru);
  }));

  app.put(`${alamat}/rekanan/:id`, ...wajibAdmin, rute("Gagal mengubah data rekanan", async (req, res) => {
    const baris = await ambilRekanan(req, res);
    if (!baris) return;
    const isi = periksaRekanan(req.body);
    res.json(await dbMaster.ubahRekanan(baris.id, { ...isi, oleh: req.operator.nama }));
  }));

  app.delete(`${alamat}/rekanan/:id`, ...wajibAdmin, rute("Gagal menghapus data rekanan", async (req, res) => {
    const baris = await ambilRekanan(req, res);
    if (!baris) return;
    await dbMaster.hapusRekanan(baris.id);
    res.status(204).end();
  }));

  // ---------- Pagu Subkomponen ----------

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
