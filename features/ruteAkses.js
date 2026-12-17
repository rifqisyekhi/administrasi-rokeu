// =========================================================
// RUTE API KELOLA AKSES (KHUSUS ADMIN)
// =========================================================
//
//   GET    /api/kwitansi/akses              daftar akses + pilihan pegawai
//   PUT    /api/kwitansi/akses/:pegawaiId   ganti semua peran { peran: [{ peran, bidang }] }
//   PUT    /api/kwitansi/akses/:pegawaiId/penanda  jadikan penanda tangan PDF { peran }
//   DELETE /api/kwitansi/akses/:pegawaiId   cabut semua peran (204)
//
// Peran disimpan di tabel akses_administrasi (db/012, db/017); satu pegawai
// boleh punya beberapa. Peran admin dari KWITANSI_ADMIN di .env dan peran
// admin milik sendiri tidak bisa dilepas di sini (supaya tidak mengunci
// diri), tetapi peran lain boleh ditambahkan di sampingnya.

const auth = require("./kwitansiAuth");
const dbAkses = require("../db/aksesAdministrasi");
const dbPegawai = require("../db/pegawai");
const { lupakanPejabat } = require("./pejabat");

const PERAN = ["admin", "ppk", "bendahara", "operator"];
const labelPeran = (a) => `${a.peran}${a.bidang ? ` ${a.bidang}` : ""}`;

class GalatAkses extends Error {}

function pasangRuteAkses(app) {
  dbAkses.pastikanSkema();

  const balas = (res, err, umum) => {
    if (err instanceof GalatAkses) return res.status(400).json({ error: err.message });
    console.error(`[AKSES] ${umum}:`, err?.message || err);
    res.status(500).json({ error: umum });
  };

  const wajib = [auth.wajibLogin, auth.wajibAdmin];

  async function sasaran(req) {
    const id = String(req.params.pegawaiId || "");
    if (!/^\d+$/.test(id)) throw new GalatAkses("Id pegawai tidak sah.");
    const p = await dbPegawai.satuPerId(id);
    return {
      id: Number(id),
      pegawai: p,
      sendiri: Number(id) === Number(req.operator.id),
      adminAwal: Boolean(p && auth.adminEnv(p)),
    };
  }

  // Isian { peran: [{ peran, bidang }] } → daftar bersih tanpa kembar.
  function bacaPeran(isi) {
    if (!Array.isArray(isi)) throw new GalatAkses("Daftar peran tidak sah. Muat ulang halaman, lalu coba lagi.");
    const hasil = new Map();
    for (const a of isi) {
      const peran = String(a?.peran || "");
      if (!PERAN.includes(peran)) throw new GalatAkses("Pilih peran: admin, PPK, bendahara, atau operator.");
      const bidang = peran === "operator" ? String(a?.bidang || "").toUpperCase() : null;
      if (peran === "operator" && !auth.BIDANG.includes(bidang)) {
        throw new GalatAkses(`Operator wajib punya bidang: ${auth.BIDANG.join(", ")}.`);
      }
      hasil.set(labelPeran({ peran, bidang }), { peran, bidang });
    }
    return [...hasil.values()];
  }

  // Baris per peran → satu entri per pegawai dengan daftar perannya.
  function perPegawai(baris, ttd) {
    const penanda = new Set(ttd.map((t) => `${t.pegawai_id}/${t.peran}`));
    const hasil = new Map();
    for (const { peran, bidang, no_wa, ...a } of baris) {
      // no_wa hanya untuk mengenali admin awal, tidak dikirim ke browser.
      if (!hasil.has(a.pegawai_id)) hasil.set(a.pegawai_id, { ...a, adminAwal: auth.adminEnv({ ...a, no_wa }), peran: [] });
      const p = hasil.get(a.pegawai_id);
      // Yang ditampilkan: perubahan terakhir di antara semua perannya.
      if (a.diubah_pada > p.diubah_pada) Object.assign(p, { diubah_pada: a.diubah_pada, diubah_oleh: a.diubah_oleh });
      // penanda_tangan: namanya dicetak di PDF sebagai PPK / Bendahara.
      p.peran.push({ peran, bidang, penanda_tangan: penanda.has(`${a.pegawai_id}/${peran}`) });
    }
    return [...hasil.values()];
  }

  app.get("/api/kwitansi/akses", ...wajib, async (req, res) => {
    try {
      const [akses, pegawai, ttd] = await Promise.all([dbAkses.daftar(), dbPegawai.semua(), dbAkses.penandaTangan()]);
      res.json({
        akses: perPegawai(akses, ttd),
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
      const { id, pegawai, sendiri, adminAwal } = await sasaran(req);
      if (!pegawai) throw new GalatAkses("Pegawai tidak ditemukan di Master Data.");
      let daftar = bacaPeran(req.body?.peran);
      // Peran admin dari .env selalu ada, tidak perlu disimpan di tabel.
      if (adminAwal) daftar = daftar.filter((a) => a.peran !== "admin");
      else if (!daftar.length) throw new GalatAkses("Pilih minimal satu peran, atau cabut aksesnya.");
      else if (sendiri && !daftar.some((a) => a.peran === "admin")) {
        throw new GalatAkses("Anda tidak bisa melepas peran admin Anda sendiri.");
      }
      const hasil = await dbAkses.simpan(id, daftar, req.operator.nama);
      auth.lupakanPeran(id);
      lupakanPejabat();
      console.log(`[AKSES] ${req.operator.nama} mengatur peran ${pegawai.nama}: ${daftar.map(labelPeran).join(", ") || "(tanpa tambahan)"}.`);
      res.json({ pegawai_id: id, peran: hasil });
    } catch (err) {
      balas(res, err, "Gagal menyimpan akses");
    }
  });

  app.put("/api/kwitansi/akses/:pegawaiId/penanda", ...wajib, async (req, res) => {
    try {
      const { id, pegawai } = await sasaran(req);
      const peran = String(req.body?.peran || "");
      if (!["ppk", "bendahara"].includes(peran)) throw new GalatAkses("Penanda tangan PDF hanya PPK atau bendahara.");
      if (!pegawai || !(await dbAkses.jadikanPenanda(id, peran, req.operator.nama))) {
        throw new GalatAkses("Pegawai ini tidak punya peran itu.");
      }
      lupakanPejabat();
      console.log(`[AKSES] ${req.operator.nama} menjadikan ${pegawai.nama} penanda tangan ${peran} di PDF.`);
      res.status(204).end();
    } catch (err) {
      balas(res, err, "Gagal mengubah penanda tangan");
    }
  });

  app.delete("/api/kwitansi/akses/:pegawaiId", ...wajib, async (req, res) => {
    try {
      const { id, pegawai, sendiri } = await sasaran(req);
      if (sendiri) throw new GalatAkses("Anda tidak bisa mencabut akses Anda sendiri.");
      const ada = await dbAkses.hapus(id);
      if (!ada) return res.status(404).json({ error: "Pegawai ini memang belum punya akses." });
      auth.lupakanPeran(id);
      lupakanPejabat();
      console.log(`[AKSES] ${req.operator.nama} mencabut akses ${pegawai?.nama || `pegawai #${id}`}.`);
      res.status(204).end();
    } catch (err) {
      balas(res, err, "Gagal mencabut akses");
    }
  });
}

module.exports = { pasangRuteAkses };
