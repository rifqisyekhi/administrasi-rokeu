// =========================================================
// AKSES DATA SPBY TANPA RINCIAN
// =========================================================
//
// Dipakai peralatan kantor, pemeliharaan komputer, dan SPBY manual.
// Lihat db/015-spby-umum.sql. Setiap kueri menyertakan `jenis`, jadi satu
// fitur tidak bisa membuka data fitur lain lewat id.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "015-spby-umum.sql");

const KOLOM = `
  id, jenis, bidang, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, nomor_spby,
  kepada, uraian, total, jsonb_array_length(foto) AS jumlah_foto,
  dibuat_oleh, diubah_oleh, dibuat_pada, diubah_pada
`;

let skema = null;

// Dipanggil tiga fitur; migrasinya cukup sekali.
function pastikanSkema() {
  skema ??= (async () => {
    try {
      await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
      console.log("[SPBY UMUM] Tabel SPBY tanpa rincian siap.");
      return true;
    } catch (err) {
      console.error(
        "[SPBY UMUM] Migrasi db/015-spby-umum.sql gagal:",
        err?.message || err,
        "\n            Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/015-spby-umum.sql",
      );
      return false;
    }
  })();
  return skema;
}

// bidang/tahun null = semua.
async function daftar(jenis, { bidang = null, tahun = null } = {}) {
  return semuaBaris(
    `SELECT ${KOLOM} FROM spby_umum
      WHERE jenis = $1
        AND ($2::text IS NULL OR bidang = $2)
        AND ($3::int IS NULL OR EXTRACT(YEAR FROM tanggal) = $3)
      ORDER BY tanggal DESC, id DESC`,
    [jenis, bidang, tahun ? Number(tahun) : null],
  );
}

async function satu(jenis, id) {
  return satuBaris(`SELECT ${KOLOM}, isian, foto FROM spby_umum WHERE jenis = $1 AND id = $2`, [jenis, id]);
}

async function buat(jenis, { bidang, data, oleh }) {
  return satuBaris(
    `INSERT INTO spby_umum
       (jenis, bidang, tanggal, nomor_spby, kepada, uraian, total, isian, foto, dibuat_oleh, diubah_oleh)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
     RETURNING ${KOLOM}`,
    [
      jenis, bidang, data.tanggal, data.nomor, data.kepada, data.uraian, data.total,
      JSON.stringify(data.isian), JSON.stringify(data.foto), oleh,
    ],
  );
}

async function ubah(jenis, id, { data, oleh }) {
  return satuBaris(
    `UPDATE spby_umum SET
       tanggal = $3, nomor_spby = $4, kepada = $5, uraian = $6, total = $7,
       isian = $8, foto = $9, diubah_oleh = $10, diubah_pada = now()
     WHERE jenis = $1 AND id = $2
     RETURNING ${KOLOM}`,
    [
      jenis, id, data.tanggal, data.nomor, data.kepada, data.uraian, data.total,
      JSON.stringify(data.isian), JSON.stringify(data.foto), oleh,
    ],
  );
}

async function hapus(jenis, id) {
  return !!(await satuBaris("DELETE FROM spby_umum WHERE jenis = $1 AND id = $2 RETURNING id", [jenis, id]));
}

module.exports = { pastikanSkema, daftar, satu, buat, ubah, hapus };
