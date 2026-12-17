// =========================================================
// AKSES DATA HONOR TIM / NARASUMBER
// =========================================================
//
// Lihat db/020-honor-narasumber.sql. Isian form (sudah diperiksa)
// disimpan utuh. Tidak ada cadangan: galat Postgres dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "020-honor-narasumber.sql");

const KOLOM = `
  id, bidang, status, nama_kegiatan,
  to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal_kegiatan,
  nomor_spby, penerima_utama, jumlah_penerima, total, pajak_pph, netto,
  dibuat_oleh, diubah_oleh, dibuat_pada, diubah_pada
`;

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    console.log("[HONOR] Tabel honor_narasumber siap.");
    return true;
  } catch (err) {
    console.error(
      "[HONOR] Migrasi db/020-honor-narasumber.sql gagal:",
      err?.message || err,
      "\n        Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/020-honor-narasumber.sql",
    );
    return false;
  }
}

const jejak = (oleh, aksi) => JSON.stringify([{ waktu: new Date().toISOString(), oleh, aksi, catatan: "" }]);

// bidang null = semua bidang; tahun null = semua tahun.
async function daftar({ bidang = null, tahun = null } = {}) {
  return semuaBaris(
    `SELECT ${KOLOM} FROM honor_narasumber
      WHERE status = 'aktif' AND ($1::text IS NULL OR bidang = $1)
        AND ($2::int IS NULL OR EXTRACT(YEAR FROM tanggal_kegiatan) = $2)
      ORDER BY tanggal_kegiatan DESC, id DESC`,
    [bidang, tahun ? Number(tahun) : null],
  );
}

async function satu(id) {
  return satuBaris(`SELECT ${KOLOM}, isian FROM honor_narasumber WHERE id = $1`, [Number(id)]);
}

const ringkasan = (isian, h) => [
  isian.dalam_rangka, isian.tanggal_kegiatan, isian.nomor_spby, h.penerima[0].nama, h.penerima.length,
  h.total, h.pajak, h.netto, JSON.stringify(isian),
];

async function buat({ bidang, isian, hitungan, oleh }) {
  return satuBaris(
    `INSERT INTO honor_narasumber
       (nama_kegiatan, tanggal_kegiatan, nomor_spby, penerima_utama, jumlah_penerima,
        total, pajak_pph, netto, isian, bidang, dibuat_oleh, diubah_oleh, riwayat)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12)
     RETURNING ${KOLOM}`,
    [...ringkasan(isian, hitungan), bidang, oleh, jejak(oleh, "dibuat")],
  );
}

async function ubah(id, { isian, hitungan, oleh }) {
  return satuBaris(
    `UPDATE honor_narasumber SET
       nama_kegiatan = $1, tanggal_kegiatan = $2, nomor_spby = $3, penerima_utama = $4, jumlah_penerima = $5,
       total = $6, pajak_pph = $7, netto = $8, isian = $9,
       diubah_oleh = $11, riwayat = riwayat || $12::jsonb, diubah_pada = now()
     WHERE id = $10
     RETURNING ${KOLOM}`,
    [...ringkasan(isian, hitungan), Number(id), oleh, jejak(oleh, "diubah")],
  );
}

async function hapus(id) {
  const { rowCount } = await kueri("DELETE FROM honor_narasumber WHERE id = $1", [Number(id)]);
  return rowCount > 0;
}

module.exports = { pastikanSkema, daftar, satu, buat, ubah, hapus };
