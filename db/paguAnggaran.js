// =========================================================
// AKSES DATA PAGU & REALISASI ANGGARAN
// =========================================================
//
// Lihat db/018-pagu-anggaran.sql. Pagu diisi admin dan tidak pernah
// diisi otomatis: kalau belum ada, pagunya 0. Realisasi dijumlah dari SPJ
// yang tersimpan (db/spj.js). Tidak ada cadangan: galat Postgres
// dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");
const { SQL_SPJ } = require("./spj");
const dbUm = require("./uangMuka");

const BERKAS_SKEMA = path.join(__dirname, "018-pagu-anggaran.sql");

const URAIAN_AKUN = {
  "521111": "Belanja Keperluan Perkantoran",
  "521119": "Belanja Barang Operasional Lainnya",
  "521211": "Belanja Bahan",
  "521219": "Belanja Barang Non Operasional Lainnya",
  "521811": "Belanja Barang Persediaan Barang Konsumsi",
  "522119": "Belanja Langganan Daya dan Jasa Lainnya",
  "522141": "Belanja Sewa",
  "522151": "Belanja Jasa Profesi",
  "523121": "Belanja Pemeliharaan Peralatan dan Mesin",
  "523129": "Belanja Pemeliharaan Peralatan dan Mesin Lainnya",
  "524111": "Belanja Perjalanan Dinas Biasa",
  "524113": "Belanja Perjalanan Dinas Dalam Kota",
};

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    console.log("[PAGU] Tabel pagu_anggaran siap.");
    return true;
  } catch (err) {
    console.error(
      "[PAGU] Migrasi db/018-pagu-anggaran.sql gagal:",
      err?.message || err,
      "\n       Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/018-pagu-anggaran.sql",
    );
    return false;
  }
}

// bidang null = semua bidang.
async function ringkasAnggaran({ tahun, bidang = null }) {
  const th = Number(tahun);
  const [pagu, realisasi, uangMuka] = await Promise.all([
    semuaBaris(
      "SELECT bidang, kode_akun, uraian, pagu FROM pagu_anggaran WHERE tahun = $1 AND ($2::text IS NULL OR bidang = $2)",
      [th, bidang],
    ),
    semuaBaris(
      `SELECT s.bidang, s.kode_akun, substr(s.tanggal, 6, 2)::int AS bulan, sum(s.bruto)::bigint AS nilai
         FROM (${SQL_SPJ}) s
        WHERE left(s.tanggal, 4) = $1 AND ($2::text IS NULL OR s.bidang = $2)
        GROUP BY 1, 2, 3`,
      [String(th), bidang],
    ),
    dbUm.terikatPagu({ tahun: th, bidang }),
  ]);

  const perAkun = new Map();
  const perBidang = new Map();
  const bulanan = Array(12).fill(0);
  const tambah = (b, kolom, nilai) => {
    const n = Number(nilai) || 0;
    if (!perAkun.has(b.kode_akun)) {
      perAkun.set(b.kode_akun, { kode: b.kode_akun, uraian: URAIAN_AKUN[b.kode_akun] || b.kode_akun, pagu: 0, realisasi: 0, uangMuka: 0 });
    }
    if (!perBidang.has(b.bidang)) perBidang.set(b.bidang, { bidang: b.bidang, pagu: 0, realisasi: 0, uangMuka: 0 });
    perAkun.get(b.kode_akun)[kolom] += n;
    perBidang.get(b.bidang)[kolom] += n;
  };

  for (const p of pagu) {
    tambah(p, "pagu", p.pagu);
    if (p.uraian) perAkun.get(p.kode_akun).uraian = p.uraian;
  }
  for (const r of realisasi) {
    tambah(r, "realisasi", r.nilai);
    bulanan[r.bulan - 1] += Number(r.nilai) || 0;
  }
  for (const u of uangMuka) tambah(u, "uangMuka", u.nilai);

  const denganSisa = (x) => ({ ...x, sisa: x.pagu - x.realisasi - x.uangMuka });
  const akun = [...perAkun.values()].map(denganSisa).sort((a, b) => a.kode.localeCompare(b.kode));
  const jumlah = (kolom) => akun.reduce((a, x) => a + x[kolom], 0);
  return {
    tahun: th,
    bidang,
    pagu: jumlah("pagu"),
    realisasi: jumlah("realisasi"),
    uangMuka: jumlah("uangMuka"),
    sisa: jumlah("sisa"),
    akun,
    perBidang: [...perBidang.values()].map(denganSisa),
    bulanan,
  };
}

// Semua akun yang dikenal beserta sisa pagunya, untuk pilihan di form.
async function akunBidang({ tahun, bidang }) {
  const { akun } = await ringkasAnggaran({ tahun, bidang });
  const ada = new Set(akun.map((a) => a.kode));
  const kosong = Object.entries(URAIAN_AKUN)
    .filter(([kode]) => !ada.has(kode))
    .map(([kode, uraian]) => ({ kode, uraian, pagu: 0, realisasi: 0, uangMuka: 0, sisa: 0 }));
  return [...akun, ...kosong].sort((a, b) => a.kode.localeCompare(b.kode));
}

async function simpanPagu({ tahun, bidang, kode_akun, uraian, pagu, oleh }) {
  return satuBaris(
    `INSERT INTO pagu_anggaran (tahun, bidang, kode_akun, uraian, pagu, diubah_oleh)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (tahun, bidang, kode_akun) DO UPDATE
       SET pagu = EXCLUDED.pagu, uraian = COALESCE(NULLIF(EXCLUDED.uraian, ''), pagu_anggaran.uraian),
           diubah_oleh = EXCLUDED.diubah_oleh, diubah_pada = now()
     RETURNING *`,
    [tahun, bidang, kode_akun, uraian || "", pagu, oleh],
  );
}

module.exports = { pastikanSkema, ringkasAnggaran, akunBidang, simpanPagu };
