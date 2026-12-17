// =========================================================
// AKSES DATA HAK AKSES PEGAWAI (ADMINISTRASI ROKEU)
// =========================================================
//
// Satu baris = satu peran milik satu pegawai (operator per bidang); satu
// pegawai boleh punya beberapa baris. Lihat db/012-akses-administrasi.sql
// dan db/017-peran-ganda.sql. Tidak ada cadangan: galat Postgres dilempar
// ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, semuaBaris, dalamTransaksi } = require("./kolam");
const { tanpaGelar } = require("../features/tanpaGelar");

const BERKAS_SKEMA = ["012-akses-administrasi.sql", "017-peran-ganda.sql"];

// Sekali saja per proses: migrasi 016 (persetujuan) menunggu ini selesai.
let skema = null;
function pastikanSkema() {
  skema ??= (async () => {
    let berkas;
    try {
      for (berkas of BERKAS_SKEMA) {
        await kueri(await fs.promises.readFile(path.join(__dirname, berkas), "utf8"));
      }
      console.log("[AKSES] Tabel akses administrasi siap.");
      return true;
    } catch (err) {
      console.error(
        `[AKSES] Migrasi db/${berkas} gagal:`,
        err?.message || err,
        `\n        Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/${berkas}`,
      );
      skema = null;
      return false;
    }
  })();
  return skema;
}

const URUTAN_PERAN = "CASE a.peran WHEN 'admin' THEN 0 WHEN 'ppk' THEN 1 WHEN 'bendahara' THEN 2 ELSE 3 END";

// Semua peran satu pegawai; kosong kalau belum diberi akses.
async function peranPerPegawai(pegawaiId) {
  return semuaBaris(
    `SELECT a.peran, a.bidang FROM akses_administrasi a WHERE a.pegawai_id = $1 ORDER BY ${URUTAN_PERAN}, a.bidang`,
    [pegawaiId],
  );
}

// Semua peran (satu baris per peran) beserta data pegawainya (LEFT JOIN: pegawai yang sudah
// dihapus dari Master Data tetap tampil supaya bisa dicabut).
async function daftar() {
  const baris = await semuaBaris(`
    SELECT a.pegawai_id, a.peran, a.bidang, a.dibuat_oleh, a.diubah_oleh,
           a.dibuat_pada, a.diubah_pada,
           p.nama, p.nip, p.no_wa, p.jabatan, p.sub_unit, (p.id IS NULL) AS terhapus
      FROM akses_administrasi a
      LEFT JOIN pegawai p ON p.id = a.pegawai_id
     ORDER BY ${URUTAN_PERAN},
              a.bidang NULLS FIRST, p.nama
  `);
  // Nama tampil tanpa gelar, sama seperti di seluruh Administrasi Rokeu.
  return baris.map((b) => ({ ...b, nama: b.nama ? tanpaGelar(b.nama) : b.nama }));
}

// Penanda tangan PDF: satu PPK dan satu bendahara, yaitu yang perannya
// terakhir diberikan atau dipilih admin (jadikanPenanda). Pegawai yang sudah dihapus dari Master Data dilewati.
async function penandaTangan() {
  return semuaBaris(`
    SELECT DISTINCT ON (a.peran) a.peran, a.pegawai_id, p.nama, p.nip
      FROM akses_administrasi a
      JOIN pegawai p ON p.id = a.pegawai_id
     WHERE a.peran IN ('ppk', 'bendahara')
     ORDER BY a.peran, a.diubah_pada DESC, a.pegawai_id
  `);
}

// Mengganti seluruh peran satu pegawai dengan `daftarPeran` [{ peran, bidang }].
// Peran yang tidak berubah dibiarkan (tanggalnya tetap), supaya menambah
// peran lain tidak ikut mengganti penanda tangan PDF.
async function simpan(pegawaiId, daftarPeran, oleh) {
  const peran = daftarPeran.map((p) => p.peran);
  const bidang = daftarPeran.map((p) => p.bidang || "");
  await dalamTransaksi(async (k) => {
    await k.query(
      `DELETE FROM akses_administrasi a
        WHERE a.pegawai_id = $1
          AND NOT EXISTS (SELECT 1 FROM unnest($2::text[], $3::text[]) AS b(peran, bidang)
                           WHERE b.peran = a.peran AND b.bidang = COALESCE(a.bidang, ''))`,
      [pegawaiId, peran, bidang],
    );
    await k.query(
      `INSERT INTO akses_administrasi (pegawai_id, peran, bidang, dibuat_oleh, diubah_oleh)
       SELECT $1, b.peran, NULLIF(b.bidang, ''), $4, $4 FROM unnest($2::text[], $3::text[]) AS b(peran, bidang)
       ON CONFLICT DO NOTHING`,
      [pegawaiId, peran, bidang, String(oleh || "").slice(0, 200)],
    );
  });
  return peranPerPegawai(pegawaiId);
}

// Menjadikan pegawai ini penanda tangan PDF untuk perannya (ppk/bendahara).
// false kalau ia tidak punya peran itu.
async function jadikanPenanda(pegawaiId, peran, oleh) {
  const { rowCount } = await kueri(
    "UPDATE akses_administrasi SET diubah_pada = now(), diubah_oleh = $3 WHERE pegawai_id = $1 AND peran = $2",
    [pegawaiId, peran, String(oleh || "").slice(0, 200)],
  );
  return rowCount > 0;
}

// Cabut semua peran satu pegawai. true kalau ada baris yang dihapus.
async function hapus(pegawaiId) {
  const { rowCount } = await kueri("DELETE FROM akses_administrasi WHERE pegawai_id = $1", [pegawaiId]);
  return rowCount > 0;
}

module.exports = { pastikanSkema, peranPerPegawai, daftar, penandaTangan, simpan, jadikanPenanda, hapus };
