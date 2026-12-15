// =========================================================
// AKSES DATA HAK AKSES PEGAWAI (ADMINISTRASI ROKEU)
// =========================================================
//
// Satu baris = satu pegawai yang diberi peran oleh admin. Lihat
// db/012-akses-administrasi.sql. Tidak ada cadangan: galat Postgres
// dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");
const { tanpaGelar } = require("../features/tanpaGelar");

const BERKAS_SKEMA = path.join(__dirname, "012-akses-administrasi.sql");

// Sekali saja per proses: migrasi 016 (persetujuan) menunggu ini selesai.
let skema = null;
function pastikanSkema() {
  skema ??= (async () => {
    try {
      await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
      console.log("[AKSES] Tabel akses administrasi siap.");
      return true;
    } catch (err) {
      console.error(
        "[AKSES] Migrasi db/012-akses-administrasi.sql gagal:",
        err?.message || err,
        "\n        Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/012-akses-administrasi.sql",
      );
      skema = null;
      return false;
    }
  })();
  return skema;
}

// Peran satu pegawai, atau null kalau belum diberi akses.
async function satuPerPegawai(pegawaiId) {
  return satuBaris("SELECT pegawai_id, peran, bidang FROM akses_administrasi WHERE pegawai_id = $1", [pegawaiId]);
}

// Semua akses beserta data pegawainya (LEFT JOIN: pegawai yang sudah
// dihapus dari Master Data tetap tampil supaya bisa dicabut).
async function daftar() {
  const baris = await semuaBaris(`
    SELECT a.pegawai_id, a.peran, a.bidang, a.dibuat_oleh, a.diubah_oleh,
           a.dibuat_pada, a.diubah_pada,
           p.nama, p.nip, p.jabatan, p.sub_unit, (p.id IS NULL) AS terhapus
      FROM akses_administrasi a
      LEFT JOIN pegawai p ON p.id = a.pegawai_id
     ORDER BY CASE a.peran WHEN 'admin' THEN 0 WHEN 'ppk' THEN 1 WHEN 'bendahara' THEN 2 ELSE 3 END,
              a.bidang NULLS FIRST, p.nama
  `);
  // Nama tampil tanpa gelar, sama seperti di seluruh Administrasi Rokeu.
  return baris.map((b) => ({ ...b, nama: b.nama ? tanpaGelar(b.nama) : b.nama }));
}

// Tambah atau ubah peran (upsert).
async function simpan(pegawaiId, { peran, bidang }, oleh) {
  return satuBaris(
    `INSERT INTO akses_administrasi (pegawai_id, peran, bidang, dibuat_oleh, diubah_oleh)
     VALUES ($1, $2, $3, $4, $4)
     ON CONFLICT (pegawai_id) DO UPDATE
       SET peran = EXCLUDED.peran, bidang = EXCLUDED.bidang,
           diubah_oleh = EXCLUDED.diubah_oleh, diubah_pada = now()
     RETURNING pegawai_id, peran, bidang`,
    [pegawaiId, peran, bidang || null, String(oleh || "").slice(0, 200)],
  );
}

// Cabut akses. true kalau ada baris yang dihapus.
async function hapus(pegawaiId) {
  const { rowCount } = await kueri("DELETE FROM akses_administrasi WHERE pegawai_id = $1", [pegawaiId]);
  return rowCount > 0;
}

module.exports = { pastikanSkema, satuPerPegawai, daftar, simpan, hapus };
