// =========================================================
// AKSES DATA PAGU & REALISASI ANGGARAN ASLI
// =========================================================
//
// Menghitung pagu per (tahun, bidang, kode_akun) dari tabel pagu_anggaran,
// lalu menghitung realisasi asli dari seluruh tabel SPJ aktif dan uang
// muka aktif (status 'diajukan' / 'disetujui') yang belum selesai.

const fs = require("fs");
const path = require("path");
const { kueri, semuaBaris, dalamTransaksi } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "017-pagu-anggaran.sql");

const URAIAN_AKUN = {
  "524111": "Belanja Perjalanan Dinas Biasa",
  "524113": "Belanja Perjalanan Dinas Dalam Kota",
  "521119": "Belanja Barang Operasional Lainnya (konsumsi, fotokopi)",
  "521111": "Belanja Keperluan Perkantoran",
  "521211": "Belanja Bahan",
  "521219": "Belanja Barang Non Operasional Lainnya",
  "522119": "Belanja Langganan Daya dan Jasa Lainnya",
  "522141": "Belanja Sewa",
  "522151": "Belanja Jasa Profesi (Honor Narasumber/Tim)",
  "523121": "Belanja Pemeliharaan Peralatan dan Mesin (BBM/Komputer)",
  "523129": "Belanja Pemeliharaan Peralatan dan Mesin Lainnya (Servis)",
};

// Pagu awal bawaan bila tabel pagu_anggaran untuk tahun berjalan masih kosong.
const PAGU_AWAL_BAWAAN = {
  TU: [
    ["524111", 150_000_000],
    ["524113", 60_000_000],
    ["521119", 60_000_000],
    ["521111", 120_000_000],
    ["522119", 60_000_000],
    ["522141", 36_000_000],
    ["522151", 50_000_000],
    ["523121", 48_000_000],
    ["523129", 75_000_000],
  ],
  AKLAP: [
    ["524111", 200_000_000],
    ["524113", 50_000_000],
    ["521119", 35_000_000],
    ["522151", 40_000_000],
  ],
  BMN: [
    ["524111", 220_000_000],
    ["524113", 60_000_000],
    ["521119", 35_000_000],
    ["522151", 40_000_000],
  ],
  PA: [
    ["524111", 160_000_000],
    ["524113", 40_000_000],
    ["521119", 25_000_000],
    ["522151", 40_000_000],
  ],
  PTUK: [
    ["524111", 120_000_000],
    ["524113", 30_000_000],
    ["521119", 25_000_000],
    ["522151", 40_000_000],
  ],
};

let siap = false;
const memPagu = new Map();

function seedMemPagu(tahun) {
  const th = Number(tahun) || new Date().getFullYear();
  if (memPagu.has(th)) return memPagu.get(th);
  const daftar = [];
  for (const [bidang, items] of Object.entries(PAGU_AWAL_BAWAAN)) {
    for (const [kode, pagu] of items) {
      daftar.push({ tahun: th, bidang, kode_akun: kode, uraian: URAIAN_AKUN[kode] || kode, pagu });
    }
  }
  memPagu.set(th, daftar);
  return daftar;
}

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    siap = true;
    console.log("[PAGU] Tabel pagu_anggaran siap.");
  } catch (err) {
    siap = false;
    console.error("[PAGU] Migrasi db/017-pagu-anggaran.sql gagal:", err?.message || err);
  }
  return siap;
}

async function pastikanPaguTahun(tahun) {
  const th = Number(tahun);
  const { rows } = await kueri("SELECT COUNT(*)::int AS n FROM pagu_anggaran WHERE tahun = $1", [th]);
  if ((rows[0]?.n || 0) > 0) return;

  await dalamTransaksi(async (koneksi) => {
    for (const [bidang, daftar] of Object.entries(PAGU_AWAL_BAWAAN)) {
      for (const [kode, pagu] of daftar) {
        await koneksi.query(
          `INSERT INTO pagu_anggaran (tahun, bidang, kode_akun, uraian, pagu, diubah_oleh)
           VALUES ($1, $2, $3, $4, $5, 'sistem')
           ON CONFLICT (tahun, bidang, kode_akun) DO NOTHING`,
          [th, bidang, kode, URAIAN_AKUN[kode] || kode, pagu],
        );
      }
    }
  });
}

// Kueri gabungan realisasi dari seluruh tabel SPJ yang tersedia.
// Setiap sub-kueri dibungkus aman jika ada tabel yang belum dibuat.
const SUMBER_REALISASI = [
  {
    tabel: "perjalanan_dinas",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'akun','') FROM '52\\d{4}'), ''), '524111') AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_kembali)::int AS bulan, total::bigint AS nilai
          FROM perjalanan_dinas
          WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kembali) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    tabel: "konsumsi",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'akun','') FROM '52\\d{4}'), ''), '521119') AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_kegiatan)::int AS bulan, total::bigint AS nilai
          FROM konsumsi
          WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kegiatan) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    tabel: "fotokopi",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'akun','') FROM '52\\d{4}'), ''), '522141') AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_kegiatan)::int AS bulan, total::bigint AS nilai
          FROM fotokopi
          WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kegiatan) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    tabel: "langganan_aplikasi",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', isian->>'akun', '') FROM '52\\d{4}'), ''), '522119') AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_bayar)::int AS bulan, total::bigint AS nilai
          FROM langganan_aplikasi
          WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_bayar) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    tabel: "bbm_kepala_biro",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', isian->>'akun', '') FROM '52\\d{4}'), ''), '523121') AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_bayar)::int AS bulan, total::bigint AS nilai
          FROM bbm_kepala_biro
          WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_bayar) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    tabel: "spby_umum",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', '') FROM '52\\d{4}'), ''),
                 CASE WHEN jenis = 'pemeliharaan-komputer' THEN '523121' WHEN jenis = 'peralatan-kantor' THEN '521111' ELSE '521119' END) AS kode_akun,
                 EXTRACT(MONTH FROM tanggal)::int AS bulan, total::bigint AS nilai
          FROM spby_umum
          WHERE EXTRACT(YEAR FROM tanggal) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
  {
    tabel: "servis_kendaraan",
    sql: `SELECT 'TU'::text AS bidang, '523129'::text AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_servis)::int AS bulan, biaya::bigint AS nilai
          FROM servis_kendaraan
          WHERE EXTRACT(YEAR FROM tanggal_servis) = $1 AND ($2::text IS NULL OR 'TU' = $2)`,
  },
  {
    tabel: "honor_narasumber",
    sql: `SELECT bidang, COALESCE(NULLIF(substring(COALESCE(isian->>'kode_akun', isian->>'akun', '') FROM '52\\d{4}'), ''), '522151') AS kode_akun,
                 EXTRACT(MONTH FROM tanggal_kegiatan)::int AS bulan, total::bigint AS nilai
          FROM honor_narasumber
          WHERE status = 'aktif' AND EXTRACT(YEAR FROM tanggal_kegiatan) = $1 AND ($2::text IS NULL OR bidang = $2)`,
  },
];

async function ambilRealisasi(tahun, bidang = null) {
  const hasil = [];
  for (const s of SUMBER_REALISASI) {
    try {
      const baris = await semuaBaris(s.sql, [Number(tahun), bidang || null]);
      hasil.push(...baris);
    } catch {
      // Tabel belum dibuat — lewati
    }
  }
  try {
    const dbHonor = require("./honorNarasumber");
    if (!dbHonor.sudahSiap()) {
      const daftarHonor = await dbHonor.daftar({
        tahun: Number(tahun),
        bidang: bidang || undefined,
        status: "aktif",
      });
      for (const h of daftarHonor) {
        const kode = String(h.isian?.kode_akun || h.isian?.akun || "").match(/52\d{4}/)?.[0] || "522151";
        hasil.push({
          bidang: h.bidang || "TU",
          kode_akun: kode,
          nominal: Number(h.total || 0),
        });
      }
    }
  } catch {
    // Lewati jika modul honor belum tersedia
  }
  return hasil;
}

async function ambilUangMukaAktif(tahun, bidang = null) {
  let baris = [];
  try {
    baris = await semuaBaris(
      `SELECT bidang, kode_akun, nominal::bigint AS nominal
       FROM uang_muka
       WHERE tahun = $1 AND status IN ('diajukan', 'disetujui', 'cair')
         AND ($2::text IS NULL OR bidang = $2)`,
      [Number(tahun), bidang || null],
    );
  } catch {
    baris = [];
  }
  try {
    const dbUm = require("./uangMuka");
    if (!dbUm.sudahSiap()) {
      const daftarUm = await dbUm.daftar({
        tahun: Number(tahun),
        bidang: bidang || undefined,
      });
      for (const u of daftarUm) {
        if (["diajukan", "disetujui", "cair"].includes(u.status)) {
          baris.push({
            bidang: u.bidang || "TU",
            kode_akun: u.kode_akun || "",
            nominal: Number(u.nominal || 0),
          });
        }
      }
    }
  } catch {
    // Lewati jika modul uang muka belum tersedia
  }
  return baris;
}

async function ringkasAnggaran({ tahun, bidang = null } = {}) {
  const th = Number(tahun) || new Date().getFullYear();
  let daftarPagu;
  if (siap) {
    try {
      await pastikanPaguTahun(th);
      daftarPagu = await semuaBaris(
        `SELECT bidang, kode_akun, uraian, pagu::bigint AS pagu
         FROM pagu_anggaran
         WHERE tahun = $1 AND ($2::text IS NULL OR bidang = $2)
         ORDER BY bidang, kode_akun`,
        [th, bidang || null],
      );
    } catch {
      siap = false;
    }
  }
  if (!siap) {
    daftarPagu = seedMemPagu(th).filter((p) => !bidang || p.bidang === bidang);
  }

  const realisasiRows = await ambilRealisasi(th, bidang);
  const uangMukaRows = await ambilUangMukaAktif(th, bidang);

  const perAkunMap = new Map();
  const perBidangMap = new Map();
  const bulanan = Array(12).fill(0);

  for (const p of daftarPagu) {
    const k = p.kode_akun;
    if (!perAkunMap.has(k)) {
      perAkunMap.set(k, { kode: k, uraian: p.uraian || URAIAN_AKUN[k] || k, pagu: 0, realisasi: 0, uangMuka: 0 });
    }
    perAkunMap.get(k).pagu += Number(p.pagu) || 0;

    if (!perBidangMap.has(p.bidang)) {
      perBidangMap.set(p.bidang, { bidang: p.bidang, pagu: 0, realisasi: 0, uangMuka: 0 });
    }
    perBidangMap.get(p.bidang).pagu += Number(p.pagu) || 0;
  }

  for (const r of realisasiRows) {
    const val = Number(r.nilai) || 0;
    const k = r.kode_akun || "521119";
    if (!perAkunMap.has(k)) {
      perAkunMap.set(k, { kode: k, uraian: URAIAN_AKUN[k] || k, pagu: 0, realisasi: 0, uangMuka: 0 });
    }
    perAkunMap.get(k).realisasi += val;

    if (!perBidangMap.has(r.bidang)) {
      perBidangMap.set(r.bidang, { bidang: r.bidang, pagu: 0, realisasi: 0, uangMuka: 0 });
    }
    perBidangMap.get(r.bidang).realisasi += val;

    const m = Number(r.bulan) || 1;
    if (m >= 1 && m <= 12) bulanan[m - 1] += val;
  }

  for (const u of uangMukaRows) {
    const val = Number(u.nominal) || 0;
    const k = u.kode_akun || "521119";
    if (perAkunMap.has(k)) perAkunMap.get(k).uangMuka += val;
    if (perBidangMap.has(u.bidang)) perBidangMap.get(u.bidang).uangMuka += val;
  }

  const akun = Array.from(perAkunMap.values()).map((a) => ({
    ...a,
    sisa: a.pagu - a.realisasi - a.uangMuka,
  }));
  const perBidang = Array.from(perBidangMap.values()).map((b) => ({
    ...b,
    sisa: b.pagu - b.realisasi - b.uangMuka,
  }));

  const pagu = akun.reduce((s, a) => s + a.pagu, 0);
  const realisasi = akun.reduce((s, a) => s + a.realisasi, 0);
  const uangMuka = akun.reduce((s, a) => s + a.uangMuka, 0);

  return {
    tahun: th,
    bidang: bidang || null,
    pagu,
    realisasi,
    uangMuka,
    sisa: pagu - realisasi - uangMuka,
    akun,
    perBidang,
    bulanan,
  };
}

async function cekSisaPagu({ tahun, bidang, kode_akun }) {
  const r = await ringkasAnggaran({ tahun, bidang });
  const item = r.akun.find((a) => a.kode === kode_akun);
  if (!item) {
    return { pagu: 0, realisasi: 0, uangMuka: 0, sisa: 0, totalBidangSisa: r.sisa };
  }
  return { ...item, totalBidangSisa: r.sisa };
}

async function simpanPagu({ tahun, bidang, kode_akun, uraian, pagu, oleh }) {
  const th = Number(tahun) || new Date().getFullYear();
  if (!siap) {
    const daftar = seedMemPagu(th);
    const idx = daftar.findIndex((p) => p.bidang === bidang && p.kode_akun === kode_akun);
    const baris = { tahun: th, bidang, kode_akun, uraian: uraian || URAIAN_AKUN[kode_akun] || kode_akun, pagu: Number(pagu) || 0, diubah_oleh: oleh };
    if (idx >= 0) daftar[idx] = baris;
    else daftar.push(baris);
    return baris;
  }
  const [baris] = await semuaBaris(
    `INSERT INTO pagu_anggaran (tahun, bidang, kode_akun, uraian, pagu, diubah_oleh)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (tahun, bidang, kode_akun) DO UPDATE
       SET pagu = EXCLUDED.pagu, uraian = COALESCE(NULLIF(EXCLUDED.uraian, ''), pagu_anggaran.uraian),
           diubah_oleh = EXCLUDED.diubah_oleh, diubah_pada = now()
     RETURNING *`,
    [th, bidang, kode_akun, uraian || URAIAN_AKUN[kode_akun] || kode_akun, Number(pagu) || 0, oleh],
  );
  return baris;
}

module.exports = {
  URAIAN_AKUN,
  pastikanSkema,
  ringkasAnggaran,
  cekSisaPagu,
  simpanPagu,
};
