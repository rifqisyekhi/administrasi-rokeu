// =========================================================
// AKSES DATA PAGU & REALISASI ANGGARAN
// =========================================================
//
// Lihat db/024-pagu-subkomponen.sql dan 026-pagu-sumber-dana.sql. Pagu per bidang + subkomponen + akun,
// diisi admin dan tidak pernah diisi otomatis: kalau belum ada, pagunya 0.
// Realisasi dijumlah dari SPJ yang tersimpan (db/spj.js). Tidak ada
// cadangan: galat Postgres dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");
const { SQL_SPJ } = require("./spj");
const dbUm = require("./uangMuka");

const BERKAS_SKEMA = ["024-pagu-subkomponen.sql", "026-pagu-sumber-dana.sql"];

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
  "524114": "Belanja Perjalanan Dinas Paket Meeting Dalam Kota",
  "524119": "Belanja Perjalanan Dinas Paket Meeting Luar Kota",
};

async function pastikanSkema() {
  try {
    for (const f of BERKAS_SKEMA) await kueri(await fs.promises.readFile(path.join(__dirname, f), "utf8"));
    console.log("[PAGU] Tabel pagu_subkomponen siap.");
    return true;
  } catch (err) {
    console.error(
      "[PAGU] Migrasi db/024-pagu-subkomponen.sql atau db/026-pagu-sumber-dana.sql gagal:",
      err?.message || err,
      "\n       Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/024-pagu-subkomponen.sql -f db/026-pagu-sumber-dana.sql",
    );
    return false;
  }
}

// bidang null = semua bidang.
//   akun     dijumlah per kode akun, untuk dashboard
//   rincian  per bidang + subkomponen + akun; id null = belum ada pagunya
async function ringkasAnggaran({ tahun, bidang = null }) {
  const th = Number(tahun);
  const [pagu, realisasi, uangMuka] = await Promise.all([
    semuaBaris(
      "SELECT id, bidang, subkomponen, nama, kode_akun, uraian, sumber_dana, pagu FROM pagu_subkomponen WHERE tahun = $1 AND ($2::text IS NULL OR bidang = $2)",
      [th, bidang],
    ),
    semuaBaris(
      `SELECT s.bidang, s.subkomponen, s.kode_akun, substr(s.tanggal, 6, 2)::int AS bulan, sum(s.bruto)::bigint AS nilai
         FROM (${SQL_SPJ}) s
        WHERE left(s.tanggal, 4) = $1 AND ($2::text IS NULL OR s.bidang = $2)
        GROUP BY 1, 2, 3, 4`,
      [String(th), bidang],
    ),
    dbUm.terikatPagu({ tahun: th, bidang }),
  ]);

  const perAkun = new Map();
  const perBidang = new Map();
  const perRincian = new Map();
  const bulanan = Array(12).fill(0);
  const tambah = (b, kolom, nilai) => {
    const n = Number(nilai) || 0;
    if (!perAkun.has(b.kode_akun)) {
      perAkun.set(b.kode_akun, { kode: b.kode_akun, uraian: URAIAN_AKUN[b.kode_akun] || b.kode_akun, pagu: 0, realisasi: 0, uangMuka: 0 });
    }
    if (!perBidang.has(b.bidang)) perBidang.set(b.bidang, { bidang: b.bidang, pagu: 0, realisasi: 0, uangMuka: 0 });
    const kunci = [b.bidang, b.subkomponen, b.kode_akun].join("|");
    if (!perRincian.has(kunci)) {
      perRincian.set(kunci, {
        id: null, bidang: b.bidang, subkomponen: b.subkomponen, nama: "", kode_akun: b.kode_akun,
        uraian: URAIAN_AKUN[b.kode_akun] || "", sumber_dana: "", pagu: 0, realisasi: 0, uangMuka: 0,
      });
    }
    const r = perRincian.get(kunci);
    if (b.id) Object.assign(r, { id: Number(b.id), nama: b.nama, uraian: b.uraian || r.uraian, sumber_dana: b.sumber_dana });
    r[kolom] += n;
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
    rincian: [...perRincian.values()]
      .map(denganSisa)
      .sort((a, b) => [a.bidang, a.subkomponen, a.kode_akun].join("|").localeCompare([b.bidang, b.subkomponen, b.kode_akun].join("|"))),
    perBidang: [...perBidang.values()].map(denganSisa),
    bulanan,
  };
}

// Akun yang dikenal, untuk pilihan di form.
const daftarAkun = () => Object.entries(URAIAN_AKUN).map(([kode, uraian]) => ({ kode, uraian }));

// Baris pagu satu bidang beserta sisanya. Kosong = pagunya belum diisi.
async function paguBidang({ tahun, bidang }) {
  return (await ringkasAnggaran({ tahun, bidang })).rincian.filter((r) => r.id);
}

// false kalau pagu bidang itu sudah mulai diisi tetapi akun ini tidak ada di dalamnya.
async function akunBolehDipakai({ tahun, bidang, subkomponen, kode_akun }) {
  const b = await satuBaris(
    `SELECT count(*)::int AS ada, count(*) FILTER (WHERE subkomponen = $3 AND kode_akun = $4)::int AS cocok
       FROM pagu_subkomponen WHERE tahun = $1 AND bidang = $2`,
    [Number(tahun), bidang, subkomponen, kode_akun],
  );
  return !b.ada || b.cocok > 0;
}

// Nama subkomponen sama di semua barisnya.
const samakanNama = (b) =>
  kueri("UPDATE pagu_subkomponen SET nama = $3 WHERE tahun = $1 AND subkomponen = $2 AND nama <> $3", [b.tahun, b.subkomponen, b.nama]);

// null kalau bidang + subkomponen + akun itu sudah ada.
async function tambahPagu({ tahun, bidang, subkomponen, nama, kode_akun, uraian, sumber_dana, pagu, oleh }) {
  const b = await satuBaris(
    `INSERT INTO pagu_subkomponen (tahun, bidang, subkomponen, nama, kode_akun, uraian, sumber_dana, pagu, diubah_oleh)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (tahun, bidang, subkomponen, kode_akun) DO NOTHING RETURNING *`,
    [tahun, bidang, subkomponen, nama, kode_akun, uraian, sumber_dana, pagu, oleh],
  );
  if (b) await samakanNama(b);
  return b;
}

async function satuPagu(id) {
  return satuBaris("SELECT * FROM pagu_subkomponen WHERE id = $1", [id]);
}

async function ubahPagu(id, { nama, uraian, sumber_dana, pagu, oleh }) {
  const b = await satuBaris(
    `UPDATE pagu_subkomponen SET nama = $2, uraian = $3, sumber_dana = $4, pagu = $5, diubah_oleh = $6, diubah_pada = now()
      WHERE id = $1 RETURNING *`,
    [id, nama, uraian, sumber_dana, pagu, oleh],
  );
  if (b) await samakanNama(b);
  return b;
}

const hapusPagu = (id) => satuBaris("DELETE FROM pagu_subkomponen WHERE id = $1 RETURNING id", [id]);

module.exports = {
  pastikanSkema, ringkasAnggaran, daftarAkun, paguBidang, akunBolehDipakai, tambahPagu, satuPagu, ubahPagu, hapusPagu,
};
