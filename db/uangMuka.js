// =========================================================
// AKSES DATA UANG MUKA & TAUTAN SPJ
// =========================================================
//
// Lihat db/019-uang-muka.sql. Tidak ada cadangan: galat Postgres dilempar
// ke pemanggil.
//
// Alur: draft → diajukan → disetujui (PPK) → cair (Bendahara) → selesai (Bendahara),
// atau diajukan → dikembalikan (PPK) → diajukan lagi, atau selesai → cair (Bendahara buka kembali).
// hanya berlaku dari status yang benar (dicek di WHERE), jadi dua orang
// yang menekan tombol bersamaan tidak bisa saling menimpa.
//
// Nilai SPJ dibaca langsung dari dokumennya (db/spj.js), bukan disalin:
// SPJ yang diubah ikut berubah, yang dihapus atau dibatalkan tidak dihitung.

const fs = require("fs");
const path = require("path");
const { dalamTransaksi, kueri, satuBaris, semuaBaris } = require("./kolam");
const { SQL_SPJ, denganLabel } = require("./spj");
const { BAWAAN } = require("../features/mak");

const BERKAS_SKEMA = ["019-uang-muka.sql", "021-uang-muka-rincian.sql", "025-uang-muka-subkomponen.sql"].map((f) =>
  path.join(__dirname, f),
);

const DARI = `
  FROM uang_muka u
  LEFT JOIN (
    SELECT l.uang_muka_id, sum(s.bruto)::bigint AS total_spj, count(*)::int AS jumlah_spj
      FROM uang_muka_spj l JOIN (${SQL_SPJ}) s ON s.jenis = l.jenis AND s.id = l.ref_id
     GROUP BY 1
  ) x ON x.uang_muka_id = u.id
`;
const KOLOM = `
  u.id, u.bidang, u.tahun, to_char(u.tanggal, 'YYYY-MM-DD') AS tanggal,
  u.subkomponen, u.kode_akun, u.keperluan, u.nominal, u.status, u.catatan_ppk, u.dibuat_oleh,
  u.diajukan_oleh, u.diajukan_id, u.diajukan_pada, u.diputus_oleh, u.diputus_pada, u.riwayat,
  u.dibuat_pada, u.diubah_pada,
  COALESCE(x.total_spj, 0)::bigint AS total_spj, COALESCE(x.jumlah_spj, 0) AS jumlah_spj
`;

// Buku Kas ikut menunggu ini, jadi migrasinya cukup berjalan sekali.
let skemaBerjalan = null;
const pastikanSkema = () => (skemaBerjalan ??= jalankanSkema());

async function jalankanSkema() {
  try {
    for (const f of BERKAS_SKEMA) await kueri(await fs.promises.readFile(f, "utf8"));
    console.log("[UANG MUKA] Tabel uang_muka dan uang_muka_rincian siap.");
    return true;
  } catch (err) {
    console.error(
      "[UANG MUKA] Migrasi db/019, 021, atau 025 (uang muka) gagal:",
      err?.message || err,
      "\n            Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/019-uang-muka.sql -f db/021-uang-muka-rincian.sql -f db/025-uang-muka-subkomponen.sql",
    );
    return false;
  }
}

const jejak = (oleh, aksi, catatan = "") =>
  JSON.stringify([{ waktu: new Date().toISOString(), oleh, aksi, catatan }]);

function susunRincian(um, barisRincian) {
  const daftar = (barisRincian || []).length
    ? barisRincian.map((r, i) => ({
        id: r.id,
        urutan: Number(r.urutan) || i + 1,
        sumber_dana: r.sumber_dana === "PNBP" ? "PNBP" : "RM",
        subkomponen: String(r.subkomponen || ""),
        kode_akun: String(r.kode_akun || um.kode_akun || ""),
        jenis: String(r.jenis || ""),
        uraian: String(r.uraian || ""),
        nominal: Number(r.nominal) || 0,
      }))
    : [
        {
          id: null,
          urutan: 1,
          sumber_dana: "RM",
          subkomponen: String(um.subkomponen || ""),
          kode_akun: String(um.kode_akun || ""),
          jenis: "",
          uraian: "",
          nominal: Number(um.nominal) || 0,
        },
      ];
  const sumber_dana = daftar[0]?.sumber_dana || "RM";
  const daftar_akun = [...new Set(daftar.map((r) => r.kode_akun).filter(Boolean))];
  return { ...um, sumber_dana, daftar_akun, rincian: daftar };
}

function normalisasiRincianSimpan({ subkomponen = "", kode_akun, nominal, sumber_dana, rincian }) {
  const sumber = sumber_dana === "PNBP" ? "PNBP" : "RM";
  if (Array.isArray(rincian) && rincian.length) {
    return rincian.map((r, idx) => ({
      urutan: idx + 1,
      sumber_dana: r.sumber_dana === "PNBP" ? "PNBP" : sumber,
      subkomponen: String(r.subkomponen || ""),
      kode_akun: String(r.kode_akun || kode_akun || ""),
      jenis: String(r.jenis || ""),
      uraian: String(r.uraian || ""),
      nominal: Number(r.nominal) || 0,
    }));
  }
  return [
    {
      urutan: 1,
      sumber_dana: sumber,
      subkomponen: String(subkomponen || ""),
      kode_akun: String(kode_akun || ""),
      jenis: "",
      uraian: "",
      nominal: Number(nominal) || 0,
    },
  ];
}

async function simpanRincianTx(koneksi, uangMukaId, daftarRincian) {
  await koneksi.query("DELETE FROM uang_muka_rincian WHERE uang_muka_id = $1", [uangMukaId]);
  for (const r of daftarRincian) {
    await koneksi.query(
      `INSERT INTO uang_muka_rincian (uang_muka_id, urutan, sumber_dana, kode_akun, jenis, uraian, nominal, subkomponen)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [uangMukaId, r.urutan, r.sumber_dana, r.kode_akun, r.jenis, r.uraian, r.nominal, r.subkomponen],
    );
  }
}

// bidang null = semua bidang; tahun null = semua tahun.
async function daftar({ bidang = null, tahun = null } = {}) {
  const baris = await semuaBaris(
    `SELECT ${KOLOM} ${DARI}
      WHERE ($1::text IS NULL OR u.bidang = $1) AND ($2::int IS NULL OR u.tahun = $2)
      ORDER BY u.id DESC`,
    [bidang, tahun ? Number(tahun) : null],
  );
  if (!baris.length) return [];
  const ids = baris.map((b) => Number(b.id));
  const [rincianSemua, spjAkun] = await Promise.all([
    semuaBaris(
      `SELECT id, uang_muka_id, urutan, sumber_dana, subkomponen, kode_akun, jenis, uraian, nominal
         FROM uang_muka_rincian
        WHERE uang_muka_id = ANY($1::bigint[])
        ORDER BY urutan ASC, id ASC`,
      [ids],
    ),
    semuaBaris(
      `SELECT l.uang_muka_id, s.kode_akun, sum(s.bruto)::bigint AS total
         FROM uang_muka_spj l
         JOIN (${SQL_SPJ}) s ON s.jenis = l.jenis AND s.id = l.ref_id
        WHERE l.uang_muka_id = ANY($1::bigint[]) GROUP BY 1, 2`,
      [ids],
    ),
  ]);
  const perUm = new Map();
  for (const r of rincianSemua) {
    const k = Number(r.uang_muka_id);
    if (!perUm.has(k)) perUm.set(k, []);
    perUm.get(k).push(r);
  }
  // spj_akun: total SPJ terhubung per kode akun, untuk rekap di dashboard operator.
  return baris.map((u) => ({
    ...susunRincian(u, perUm.get(Number(u.id))),
    spj_akun: spjAkun
      .filter((s) => Number(s.uang_muka_id) === Number(u.id))
      .map((s) => ({ kode_akun: s.kode_akun, total: Number(s.total) })),
  }));
}

async function satu(id) {
  const um = await satuBaris(`SELECT ${KOLOM} ${DARI} WHERE u.id = $1`, [id]);
  if (!um) return null;
  const [spj, rincian] = await Promise.all([
    semuaBaris(
      `SELECT l.id, s.jenis, s.id AS ref_id, s.uraian, s.tanggal, s.subkomponen, s.kode_akun, s.bruto AS nilai,
              COALESCE(p.status, 'belum') AS status_ppk, p.catatan AS catatan_ppk, p.diajukan_oleh,
              (SELECT string_agg(lpad(b.nomor::text, 5, '0'), ', ' ORDER BY b.nomor)
                 FROM bku b WHERE b.pengajuan_id = p.id AND NOT b.batal) AS nomor_bku
         FROM uang_muka_spj l
         JOIN (${SQL_SPJ}) s ON s.jenis = l.jenis AND s.id = l.ref_id
         LEFT JOIN pengajuan_spj p ON p.jenis = s.jenis AND p.ref_id = s.id
        WHERE l.uang_muka_id = $1 ORDER BY l.id DESC`,
      [id],
    ),
    semuaBaris(
      `SELECT id, uang_muka_id, urutan, sumber_dana, subkomponen, kode_akun, jenis, uraian, nominal
         FROM uang_muka_rincian
        WHERE uang_muka_id = $1
        ORDER BY urutan ASC, id ASC`,
      [id],
    ),
  ]);
  return { ...susunRincian(um, rincian), spj: spj.map(denganLabel) };
}

async function buat({ bidang, tanggal, subkomponen, kode_akun, keperluan, nominal, sumber_dana = "RM", rincian = null, oleh }) {
  const daftarRincian = normalisasiRincianSimpan({ subkomponen, kode_akun, nominal, sumber_dana, rincian });
  const kodeUtama = daftarRincian[0]?.kode_akun || kode_akun;
  const totalNominal = daftarRincian.reduce((a, r) => a + r.nominal, 0);
  return dalamTransaksi(async (koneksi) => {
    const { rows } = await koneksi.query(
      `INSERT INTO uang_muka (bidang, tahun, tanggal, kode_akun, keperluan, nominal, dibuat_oleh, riwayat, subkomponen)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [bidang, Number(tanggal.slice(0, 4)), tanggal, kodeUtama, keperluan, totalNominal, oleh, jejak(oleh, "dibuat"), daftarRincian[0].subkomponen],
    );
    const hasil = rows[0];
    await simpanRincianTx(koneksi, hasil.id, daftarRincian);
    return hasil;
  });
}

// Semua fungsi pengubah di bawah mengembalikan null kalau statusnya sudah berubah.
async function ubah(id, { tanggal, subkomponen, kode_akun, keperluan, nominal, sumber_dana = "RM", rincian = null, oleh }) {
  const daftarRincian = normalisasiRincianSimpan({ subkomponen, kode_akun, nominal, sumber_dana, rincian });
  const kodeUtama = daftarRincian[0]?.kode_akun || kode_akun;
  const totalNominal = daftarRincian.reduce((a, r) => a + r.nominal, 0);
  return dalamTransaksi(async (koneksi) => {
    const { rows } = await koneksi.query(
      `UPDATE uang_muka SET tanggal = $2, tahun = $3, kode_akun = $4, keperluan = $5, nominal = $6,
              subkomponen = $8, riwayat = riwayat || $7::jsonb, diubah_pada = now()
        WHERE id = $1 AND status IN ('draft', 'dikembalikan') RETURNING id`,
      [id, tanggal, Number(tanggal.slice(0, 4)), kodeUtama, keperluan, totalNominal, jejak(oleh, "diubah"), daftarRincian[0].subkomponen],
    );
    const hasil = rows[0] || null;
    if (!hasil) return null;
    await simpanRincianTx(koneksi, hasil.id, daftarRincian);
    return hasil;
  });
}

async function ajukan(id, op) {
  return satuBaris(
    `UPDATE uang_muka SET status = 'diajukan', catatan_ppk = '', diajukan_oleh = $2, diajukan_id = $3,
            diajukan_pada = now(), diputus_oleh = '', diputus_pada = NULL,
            riwayat = riwayat || $4::jsonb, diubah_pada = now()
      WHERE id = $1 AND status IN ('draft', 'dikembalikan') RETURNING id`,
    [id, op.nama, op.id || null, jejak(op.nama, "diajukan ke PPK")],
  );
}

// status: 'disetujui' atau 'dikembalikan'.
async function putus(id, { status, catatan, oleh }) {
  return satuBaris(
    `UPDATE uang_muka SET status = $2, catatan_ppk = $3, diputus_oleh = $4, diputus_pada = now(),
            riwayat = riwayat || $5::jsonb, diubah_pada = now()
      WHERE id = $1 AND status = 'diajukan' RETURNING id`,
    [id, status, catatan, oleh, jejak(oleh, status, catatan)],
  );
}

async function cairkan(id, oleh) {
  return satuBaris(
    `UPDATE uang_muka SET status = 'cair', riwayat = riwayat || $2::jsonb, diubah_pada = now()
      WHERE id = $1 AND status = 'disetujui' RETURNING id`,
    [id, jejak(oleh, "dicairkan bendahara")],
  );
}

async function selesaikan(id, oleh, catatan = "") {
  return satuBaris(
    `UPDATE uang_muka SET status = 'selesai', riwayat = riwayat || $2::jsonb, diubah_pada = now()
      WHERE id = $1 AND status = 'cair'
        AND EXISTS (
          SELECT 1 FROM uang_muka_spj l
          JOIN (${SQL_SPJ}) s ON s.jenis = l.jenis AND s.id = l.ref_id
          WHERE l.uang_muka_id = uang_muka.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM uang_muka_spj l
          JOIN (${SQL_SPJ}) s ON s.jenis = l.jenis AND s.id = l.ref_id
          LEFT JOIN pengajuan_spj p ON p.jenis = s.jenis AND p.ref_id = s.id
          WHERE l.uang_muka_id = uang_muka.id AND COALESCE(p.status, 'belum') <> 'disetujui'
        )
      RETURNING id`,
    [id, jejak(oleh, "pertanggungjawaban selesai", catatan)],
  );
}

async function bukaKembali(id, { alasan, oleh }) {
  return satuBaris(
    `UPDATE uang_muka SET status = 'cair', riwayat = riwayat || $2::jsonb, diubah_pada = now()
      WHERE id = $1 AND status = 'selesai' RETURNING id`,
    [id, jejak(oleh, "dibuka kembali", alasan)],
  );
}

async function hapus(id) {
  return satuBaris("DELETE FROM uang_muka WHERE id = $1 AND status IN ('draft', 'dikembalikan') RETURNING id", [id]);
}

// SPJ bidang ini yang belum dihubungkan ke uang muka mana pun.
async function spjTersedia(bidang) {
  const baris = await semuaBaris(
    `SELECT s.jenis, s.id AS ref_id, s.tanggal, s.uraian, s.subkomponen, s.kode_akun, s.bruto AS nilai FROM (${SQL_SPJ}) s
      WHERE s.bidang = $1
        AND NOT EXISTS (SELECT 1 FROM uang_muka_spj l WHERE l.jenis = s.jenis AND l.ref_id = s.id)
      ORDER BY s.dibuat_pada DESC NULLS LAST, s.id DESC`,
    [bidang],
  );
  return baris.map(denganLabel);
}

// `rincian` = semua akun yang boleh dipakai SPJ di uang muka itu.
async function tautanSpj(jenis, refId) {
  return satuBaris(
    `SELECT u.id AS uang_muka_id, u.subkomponen, u.kode_akun, u.bidang,
            COALESCE(
              (SELECT jsonb_agg(jsonb_build_object('subkomponen', r.subkomponen, 'kode_akun', r.kode_akun) ORDER BY r.urutan, r.id)
                 FROM uang_muka_rincian r WHERE r.uang_muka_id = u.id),
              jsonb_build_array(jsonb_build_object('subkomponen', u.subkomponen, 'kode_akun', u.kode_akun))
            ) AS rincian
       FROM uang_muka_spj l
       JOIN uang_muka u ON u.id = l.uang_muka_id
      WHERE l.jenis = $1 AND l.ref_id = $2`,
    [jenis, Number(refId)],
  );
}

// Satu SPJ hanya untuk satu uang muka (UNIQUE): null kalau sudah terpakai.
async function tambahSpj(id, { jenis, ref_id, oleh }) {
  return satuBaris(
    `INSERT INTO uang_muka_spj (uang_muka_id, jenis, ref_id, dibuat_oleh)
     SELECT u.id, $2, $3, $4 FROM uang_muka u WHERE u.id = $1 AND u.status = 'cair'
     ON CONFLICT (jenis, ref_id) DO NOTHING RETURNING id`,
    [id, jenis, ref_id, oleh],
  );
}

async function lepasSpj(id, spjId) {
  return satuBaris(
    `DELETE FROM uang_muka_spj l USING uang_muka u
      WHERE l.id = $2 AND l.uang_muka_id = $1 AND u.id = l.uang_muka_id AND u.status IN ('disetujui', 'cair')
      RETURNING l.id`,
    [id, spjId],
  );
}

// Uang muka berjalan yang mengurangi sisa pagu, dihitung per
// subkomponen + akun. Uang muka lama tanpa subkomponen memakai subkomponen bawaan.
// Bagian yang SPJ-nya sudah dihubungkan pada akun sama tidak dihitung lagi
// karena sudah masuk realisasi.
async function terikatPagu({ tahun, bidang = null }) {
  return semuaBaris(
    `WITH aktif AS (
       SELECT u.id, u.bidang, u.subkomponen, u.kode_akun, u.nominal
         FROM uang_muka u
        WHERE u.tahun = $1
          AND ($2::text IS NULL OR u.bidang = $2)
          AND u.status IN ('diajukan', 'disetujui', 'cair')
     ),
     rencana AS (
       SELECT a.id AS uang_muka_id, a.bidang, r.subkomponen, r.kode_akun, sum(r.nominal)::bigint AS nominal
         FROM aktif a
         JOIN uang_muka_rincian r ON r.uang_muka_id = a.id
        GROUP BY 1, 2, 3, 4
       UNION ALL
       SELECT a.id AS uang_muka_id, a.bidang, a.subkomponen, a.kode_akun, a.nominal::bigint AS nominal
         FROM aktif a
        WHERE NOT EXISTS (SELECT 1 FROM uang_muka_rincian r WHERE r.uang_muka_id = a.id)
     ),
     spj_per_akun AS (
       SELECT l.uang_muka_id, s.subkomponen, s.kode_akun, sum(s.bruto)::bigint AS total_spj
         FROM uang_muka_spj l
         JOIN (${SQL_SPJ}) s ON s.jenis = l.jenis AND s.id = l.ref_id
        WHERE l.uang_muka_id IN (SELECT id FROM aktif)
        GROUP BY 1, 2, 3
     )
     SELECT rc.bidang, COALESCE(NULLIF(rc.subkomponen, ''), '${BAWAAN}') AS subkomponen, rc.kode_akun,
            sum(GREATEST(rc.nominal - COALESCE((
              SELECT sum(sp.total_spj) FROM spj_per_akun sp
               WHERE sp.uang_muka_id = rc.uang_muka_id AND sp.kode_akun = rc.kode_akun
                 AND (rc.subkomponen = '' OR sp.subkomponen = rc.subkomponen)), 0), 0))::bigint AS nilai
       FROM rencana rc
      GROUP BY 1, 2, 3`,
    [Number(tahun), bidang],
  );
}

module.exports = {
  pastikanSkema,
  daftar,
  satu,
  buat,
  ubah,
  ajukan,
  putus,
  cairkan,
  selesaikan,
  bukaKembali,
  hapus,
  spjTersedia,
  tautanSpj,
  tambahSpj,
  lepasSpj,
  terikatPagu,
};
