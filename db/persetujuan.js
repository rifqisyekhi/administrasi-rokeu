// =========================================================
// AKSES DATA PERSETUJUAN PPK DAN NOMOR BKU
// =========================================================
//
// Lihat db/016-persetujuan-bku.sql dan features/persetujuanJenis.js.
// Tidak ada cadangan: galat Postgres dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris, dalamTransaksi } = require("./kolam");
const dbAkses = require("./aksesAdministrasi");
const { JENIS } = require("../features/persetujuanJenis");

const BERKAS_SKEMA = path.join(__dirname, "016-persetujuan-bku.sql");

// Galat yang pesannya boleh ditampilkan ke pengguna.
class GalatPersetujuan extends Error {
  constructor(pesan, kode = 400) {
    super(pesan);
    this.kode = kode;
  }
}

let skema = null;
function pastikanSkema() {
  skema ??= (async () => {
    try {
      // 016 mengubah tabel akses (012), jadi 012 harus selesai dulu.
      await dbAkses.pastikanSkema();
      await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
      console.log("[PERSETUJUAN] Tabel persetujuan PPK dan BKU siap.");
      return true;
    } catch (err) {
      console.error(
        "[PERSETUJUAN] Migrasi db/016-persetujuan-bku.sql gagal:",
        err?.message || err,
        "\n             Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/016-persetujuan-bku.sql",
      );
      skema = null;
      return false;
    }
  })();
  return skema;
}

const jejak = (oleh, aksi, catatan = "") => JSON.stringify([{ waktu: new Date().toISOString(), oleh, aksi, catatan }]);

// Tahun anggaran = tahun kalender di Jakarta saat PPK menyetujui.
const tahunJakarta = () =>
  Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric" }).format(new Date()));

const nomorBku = (n) => String(n).padStart(5, "0");

const KOLOM_PENGAJUAN = `
  p.id AS pengajuan_id, p.status, p.catatan, p.diajukan_oleh, p.diajukan_id, p.diajukan_pada,
  p.diputus_oleh, p.diputus_pada
`;

// Pengaju dan penyetuju harus orang berbeda, walau satu pegawai memegang
// peran operator sekaligus PPK. Pengajuan lama tanpa id dicocokkan namanya.
const ajuanSendiri = (p, op) =>
  p.diajukan_id != null ? Number(p.diajukan_id) === Number(op.id) : Boolean(p.diajukan_oleh) && p.diajukan_oleh === op.nama;

// Kolom yang namanya bisa berbeda antar tabel fitur.
const kolom = (j) => ({
  bidang: j.bidang || "t.bidang",
  total: j.total || "t.total",
  dibuatOleh: j.dibuatOleh || "t.dibuat_oleh",
});

// Semua dokumen SPBY (semua jenis) beserta status pengajuannya.
// bidang null = semua bidang; tahun null = semua tahun.
async function daftarDokumen({ bidang = null, tahun = null } = {}) {
  const bagian = Object.entries(JENIS).map(
    ([jenis, j]) => `
    SELECT '${jenis}' AS jenis, t.id, ${kolom(j).bidang} AS bidang, ${j.uraian} AS uraian,
           to_char(${j.tanggal}, 'YYYY-MM-DD') AS tanggal, ${kolom(j).total} AS nilai,
           ${kolom(j).dibuatOleh} AS dibuat_oleh, (${j.siap}) AS siap, ${KOLOM_PENGAJUAN},
           GREATEST(t.dibuat_pada::timestamptz, p.diajukan_pada) AS waktu,
           (SELECT string_agg(lpad(b.nomor::text, 5, '0'), ', ' ORDER BY b.nomor)
              FROM bku b WHERE b.pengajuan_id = p.id AND NOT b.batal) AS nomor_bku
      FROM ${j.tabel} t ${j.gabung || ""}
      LEFT JOIN pengajuan_spj p ON p.jenis = '${jenis}' AND p.ref_id = t.id
     WHERE (${j.aktif}) ${j.saring ? `AND ${j.saring}` : ""}
       AND ($1::text IS NULL OR ${kolom(j).bidang} = $1)
       AND ($2::int IS NULL OR EXTRACT(YEAR FROM ${j.tanggal}) = $2)`,
  );
  const baris = await semuaBaris(
    `${bagian.join("\n UNION ALL ")}
     ORDER BY waktu DESC NULLS LAST, id DESC`,
    [bidang, tahun ? Number(tahun) : null],
  );
  return baris.map((b) => ({
    ...b,
    nilai: Number(b.nilai) || 0,
    label: JENIS[b.jenis].label,
    status: b.status || "belum",
    belumSiap: b.siap ? "" : JENIS[b.jenis].belumSiap || "Dokumen belum bisa diajukan.",
  }));
}

// Status pengajuan satu dokumen, atau null kalau belum pernah diajukan.
async function statusDokumen(jenis, refId) {
  const p = await satuBaris("SELECT status FROM pengajuan_spj WHERE jenis = $1 AND ref_id = $2", [jenis, refId]);
  return p?.status || null;
}

// Baris dokumen dari tabel fiturnya, dikunci sampai transaksi selesai.
async function dokumenTerkunci(koneksi, jenis, refId) {
  const j = JENIS[jenis];
  const { rows } = await koneksi.query(
    `SELECT t.*, ${kolom(j).bidang} AS bidang, ${kolom(j).total} AS total,
            ${j.kolomAkun || "NULL"} AS akun_dokumen, ${j.uraian} AS uraian_ringkas, (${j.aktif}) AS aktif, (${j.siap}) AS siap
       FROM ${j.tabel} t ${j.gabung || ""}
      WHERE t.id = $1 ${j.saring ? `AND ${j.saring}` : ""}
      FOR UPDATE OF t`,
    [refId],
  );
  return rows[0] || null;
}

// Menulis Nomor BKU ke dokumen supaya tercetak di PDF.
// nomor = { kunci: "00013" }; nilai kosong = nomor dihapus.
async function tulisNomor(koneksi, j, d, nomor) {
  if (!Object.keys(nomor).length) return;
  if (j.tulisNomor) return j.tulisNomor(koneksi, d.id, nomor);
  await koneksi.query(`UPDATE ${j.tabel} SET isian = $2::jsonb WHERE id = $1`, [
    d.id, JSON.stringify({ ...(d.isian || {}), ...nomor }),
  ]);
}

async function pengajuanTerkunci(koneksi, id) {
  const { rows } = await koneksi.query("SELECT * FROM pengajuan_spj WHERE id = $1 FOR UPDATE", [id]);
  if (!rows[0]) throw new GalatPersetujuan("Pengajuan tidak ditemukan.", 404);
  return rows[0];
}

// Operator mengajukan dokumen bidangnya. Boleh mengajukan ulang dokumen
// yang dikembalikan PPK.
async function ajukan(jenis, refId, op) {
  if (!JENIS[jenis]) throw new GalatPersetujuan("Jenis dokumen tidak dikenal.");
  return dalamTransaksi(async (k) => {
    const d = await dokumenTerkunci(k, jenis, refId);
    if (!d || d.bidang !== op.bidang) throw new GalatPersetujuan("Dokumen tidak ditemukan di bidang Anda.", 404);
    if (!d.aktif) throw new GalatPersetujuan("Dokumen yang dibatalkan tidak bisa diajukan.");
    if (!d.siap) throw new GalatPersetujuan(JENIS[jenis].belumSiap || "Dokumen belum bisa diajukan.");
    if (!(Number(d.total) > 0)) throw new GalatPersetujuan("Nilai dokumen masih nol.");

    const { rows } = await k.query(
      `INSERT INTO pengajuan_spj (jenis, ref_id, bidang, uraian, nilai, status, diajukan_oleh, riwayat, diajukan_id)
       VALUES ($1, $2, $3, $4, $5, 'diajukan', $6, $7::jsonb, $8)
       ON CONFLICT (jenis, ref_id) DO UPDATE
         SET status = 'diajukan', uraian = EXCLUDED.uraian, nilai = EXCLUDED.nilai, bidang = EXCLUDED.bidang,
             catatan = '', diajukan_oleh = EXCLUDED.diajukan_oleh, diajukan_id = EXCLUDED.diajukan_id, diajukan_pada = now(),
             diputus_oleh = '', diputus_pada = NULL,
             riwayat = pengajuan_spj.riwayat || EXCLUDED.riwayat
       WHERE pengajuan_spj.status = 'dikembalikan'
       RETURNING id, status`,
      [jenis, refId, d.bidang, String(d.uraian_ringkas || "").slice(0, 500), Number(d.total), op.nama, jejak(op.nama, "diajukan"), op.id || null],
    );
    if (!rows[0]) throw new GalatPersetujuan("Dokumen ini sudah diajukan atau sudah disetujui.", 409);
    return rows[0];
  });
}

// Operator menarik pengajuan yang belum diputus PPK (untuk diperbaiki).
async function tarik(id, op) {
  return dalamTransaksi(async (k) => {
    const p = await pengajuanTerkunci(k, id);
    if (p.bidang !== op.bidang) throw new GalatPersetujuan("Pengajuan tidak ditemukan di bidang Anda.", 404);
    if (p.status !== "diajukan") throw new GalatPersetujuan("Hanya pengajuan yang menunggu PPK yang bisa ditarik.", 409);
    await k.query(
      `UPDATE pengajuan_spj SET status = 'dikembalikan', catatan = 'Ditarik operator', diputus_oleh = $2,
              diputus_pada = now(), riwayat = riwayat || $3::jsonb WHERE id = $1`,
      [id, op.nama, jejak(op.nama, "ditarik")],
    );
    return { id, status: "dikembalikan" };
  });
}

// PPK mengembalikan pengajuan untuk diperbaiki, wajib dengan catatan.
async function kembalikan(id, catatan, op) {
  return dalamTransaksi(async (k) => {
    const p = await pengajuanTerkunci(k, id);
    if (p.status !== "diajukan") throw new GalatPersetujuan("Pengajuan ini tidak sedang menunggu persetujuan.", 409);
    await k.query(
      `UPDATE pengajuan_spj SET status = 'dikembalikan', catatan = $2, diputus_oleh = $3,
              diputus_pada = now(), riwayat = riwayat || $4::jsonb WHERE id = $1`,
      [id, catatan, op.nama, jejak(op.nama, "dikembalikan", catatan)],
    );
    return { id, status: "dikembalikan" };
  });
}

// PPK menyetujui: setiap baris transaksi mendapat Nomor BKU berurutan,
// dan nomornya ditulis ke isian dokumen supaya tercetak di PDF.
async function setujui(id, op) {
  return dalamTransaksi(async (k) => {
    const p = await pengajuanTerkunci(k, id);
    if (p.status !== "diajukan") throw new GalatPersetujuan("Pengajuan ini tidak sedang menunggu persetujuan.", 409);
    if (ajuanSendiri(p, op)) {
      throw new GalatPersetujuan("Anda yang mengajukan dokumen ini, jadi harus disetujui PPK lain.", 403);
    }
    const j = JENIS[p.jenis];
    const d = j && (await dokumenTerkunci(k, p.jenis, p.ref_id));
    if (!d || !d.aktif) throw new GalatPersetujuan("Dokumennya sudah dihapus atau dibatalkan. Kembalikan ke operator.", 409);

    const baris = j.baris(d).filter((b) => b.bruto > 0 || b.netto > 0);
    if (!baris.length) throw new GalatPersetujuan("Dokumen tidak punya transaksi bernilai.", 409);

    const tahun = tahunJakarta();
    // Mengunci baris penghitung tahun ini sampai COMMIT (row lock).
    const { rows } = await k.query(
      `INSERT INTO bku_urut (tahun, terakhir) VALUES ($1, $2)
       ON CONFLICT (tahun) DO UPDATE SET terakhir = bku_urut.terakhir + $2, diubah_pada = now()
       RETURNING terakhir`,
      [tahun, baris.length],
    );
    const awal = rows[0].terakhir - baris.length + 1;
    const kodeAkun = String((j.kolomAkun ? d.akun_dokumen || j.akunBawaan() : d.isian?.kode_akun) || "").slice(0, 50);

    const nomor = [];
    const tercetak = {};
    for (const [i, b] of baris.entries()) {
      const n = awal + i;
      nomor.push(nomorBku(n));
      await k.query(
        `INSERT INTO bku (tahun, nomor, pengajuan_id, jenis, ref_id, bidang, kunci_isian, kode_akun,
                          uraian, bruto, pajak, netto, disetujui_oleh)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [tahun, n, p.id, p.jenis, p.ref_id, p.bidang, b.kunci, kodeAkun,
          String(b.uraian || d.uraian_ringkas || "").slice(0, 500), b.bruto, b.pajak, b.netto, op.nama],
      );
      if (b.kunci) tercetak[b.kunci] = nomorBku(n);
    }
    await tulisNomor(k, j, d, tercetak);
    await k.query(
      `UPDATE pengajuan_spj SET status = 'disetujui', catatan = '', diputus_oleh = $2, diputus_pada = now(),
              riwayat = riwayat || $3::jsonb WHERE id = $1`,
      [id, op.nama, jejak(op.nama, "disetujui", `BKU ${nomor.join(", ")}`)],
    );
    return { id, status: "disetujui", tahun, nomor };
  });
}

// PPK membatalkan persetujuan (mis. ada kesalahan setelah disetujui).
// Nomor BKU-nya ditandai batal, tidak dipakai ulang, dan dihapus dari
// isian dokumen; pengajuan kembali ke operator.
async function batalkanPersetujuan(id, alasan, op) {
  return dalamTransaksi(async (k) => {
    const p = await pengajuanTerkunci(k, id);
    if (p.status !== "disetujui") throw new GalatPersetujuan("Pengajuan ini belum disetujui.", 409);
    // Selisih kasnya sudah dibereskan menurut nilai SPJ ini.
    const { rows: um } = await k.query(
      `SELECT u.id FROM uang_muka_spj l JOIN uang_muka u ON u.id = l.uang_muka_id
        WHERE l.jenis = $1 AND l.ref_id = $2 AND u.status = 'selesai'`,
      [p.jenis, p.ref_id],
    );
    if (um[0]) {
      throw new GalatPersetujuan(`SPJ ini bagian dari Uang Muka #${um[0].id} yang sudah selesai, jadi persetujuannya tidak bisa dibatalkan.`, 409);
    }
    const j = JENIS[p.jenis];
    const { rows: dibatalkan } = await k.query(
      `UPDATE bku SET batal = true, alasan_batal = $2, dibatalkan_oleh = $3, dibatalkan_pada = now()
        WHERE pengajuan_id = $1 AND NOT batal RETURNING nomor, kunci_isian`,
      [id, alasan, op.nama],
    );
    const kunci = dibatalkan.map((b) => b.kunci_isian).filter(Boolean);
    if (j && kunci.length) {
      const d = await dokumenTerkunci(k, p.jenis, p.ref_id);
      if (d) await tulisNomor(k, j, d, Object.fromEntries(kunci.map((kc) => [kc, ""])));
    }
    const daftarNomor = dibatalkan.map((b) => nomorBku(b.nomor)).join(", ");
    await k.query(
      `UPDATE pengajuan_spj SET status = 'dikembalikan', catatan = $2, diputus_oleh = $3, diputus_pada = now(),
              riwayat = riwayat || $4::jsonb WHERE id = $1`,
      [id, `Persetujuan dibatalkan: ${alasan}`, op.nama, jejak(op.nama, "persetujuan dibatalkan", `BKU ${daftarNomor} batal. ${alasan}`)],
    );
    return { id, status: "dikembalikan", nomorBatal: daftarNomor };
  });
}

// Isi Buku BKU satu tahun. bidang null = semua bidang.
async function daftarBku({ tahun, bidang = null }) {
  const baris = await semuaBaris(
    `SELECT b.id, b.tahun, lpad(b.nomor::text, 5, '0') AS nomor, b.jenis, b.ref_id, b.bidang, b.kode_akun,
            b.uraian, b.bruto, b.pajak, b.netto, b.disetujui_oleh, b.disetujui_pada,
            b.batal, b.alasan_batal, b.dibatalkan_oleh, b.dibatalkan_pada
       FROM bku b
      WHERE b.tahun = $1 AND ($2::text IS NULL OR b.bidang = $2)
      ORDER BY b.nomor DESC`,
    [Number(tahun), bidang],
  );
  return baris.map((b) => ({
    ...b,
    bruto: Number(b.bruto),
    pajak: Number(b.pajak),
    netto: Number(b.netto),
    label: JENIS[b.jenis]?.label || b.jenis,
  }));
}

async function satuPengajuan(id) {
  return satuBaris("SELECT * FROM pengajuan_spj WHERE id = $1", [id]);
}

module.exports = {
  GalatPersetujuan,
  pastikanSkema,
  daftarDokumen,
  ajuanSendiri,
  statusDokumen,
  satuPengajuan,
  ajukan,
  tarik,
  kembalikan,
  setujui,
  batalkanPersetujuan,
  daftarBku,
};
