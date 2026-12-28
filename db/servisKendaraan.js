// =========================================================
// AKSES DATA SPBY SERVIS KENDARAAN
// =========================================================
//
// Tabel servis_kendaraan dan kendaraan milik bot SisKA (dipakai bersama
// rekap :8004). Di sini: kendaraan HANYA DIBACA; servis_kendaraan dibaca,
// ditambah (sumber 'web-spby'), dan dikoreksi. Nomor SPBY dan foto untuk
// baris dari web ada di spby_servis (db/014-spby-servis.sql).

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris, dalamTransaksi } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "014-spby-servis.sql");

const KOLOM = `
  s.id, s.kendaraan_id, s.nama_kendaraan, s.plat, s.jenis,
  to_char(s.tanggal_servis, 'YYYY-MM-DD') AS tanggal_servis,
  s.bengkel, s.biaya, s.keterangan, s.pelapor_nama, s.pelapor_nip,
  s.jumlah_foto_nota, s.jumlah_foto_dokumentasi, s.berkas_pdf, s.sumber,
  s.dibuat_pada, s.diubah_pada,
  COALESCE(w.nomor_spby, '') AS nomor_spby,
  COALESCE(w.no_bku, '') AS no_bku,
  COALESCE(w.ttd_penerima_nama, '') AS ttd_penerima_nama,
  COALESCE(w.ttd_penerima_nip, '') AS ttd_penerima_nip,
  COALESCE(w.kegiatan, '') AS kegiatan,
  COALESCE(w.kode_akun, '') AS kode_akun,
  COALESCE(w.diubah_oleh, '') AS diubah_oleh
`;
const DARI = "FROM servis_kendaraan s LEFT JOIN spby_servis w ON w.servis_id = s.id";

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    console.log("[SERVIS] Tabel SPBY servis kendaraan siap.");
    return true;
  } catch (err) {
    console.error(
      "[SERVIS] Migrasi db/014-spby-servis.sql gagal:",
      err?.message || err,
      "\n         Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/014-spby-servis.sql",
    );
    return false;
  }
}

// Tahun null = semua tahun.
async function daftar({ tahun = null } = {}) {
  return semuaBaris(
    `SELECT ${KOLOM} ${DARI}
      ${tahun ? "WHERE EXTRACT(YEAR FROM s.tanggal_servis) = $1" : ""}
      ORDER BY s.tanggal_servis DESC, s.id DESC`,
    tahun ? [Number(tahun)] : [],
  );
}

async function satu(id) {
  return satuBaris(`SELECT ${KOLOM}, COALESCE(w.foto, '[]'::jsonb) AS foto ${DARI} WHERE s.id = $1`, [Number(id)]);
}

async function daftarKendaraan() {
  return semuaBaris("SELECT id, nama, plat, jenis FROM kendaraan ORDER BY jenis, nama, plat");
}

async function satuKendaraan(id) {
  return satuBaris("SELECT id, nama, plat, jenis FROM kendaraan WHERE id = $1", [Number(id)]);
}

const jumlahFoto = (foto, jenis) => foto.filter((f) => f.jenis === jenis).length;

async function buat({ isian, operator }) {
  const id = await dalamTransaksi(async (koneksi) => {
    const { rows } = await koneksi.query(
      `INSERT INTO servis_kendaraan
         (kendaraan_id, nama_kendaraan, plat, jenis, tanggal_servis, bengkel, biaya, keterangan,
          pelapor_nama, pelapor_nip, jumlah_foto_nota, jumlah_foto_dokumentasi, sumber)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'web-spby')
       RETURNING id`,
      [
        isian.kendaraan_id, isian.nama_kendaraan, isian.plat, isian.jenis, isian.tanggal_servis, isian.bengkel,
        isian.biaya, isian.keterangan, operator.nama, operator.nip || "",
        jumlahFoto(isian.foto, "nota"), jumlahFoto(isian.foto, "dokumentasi"),
      ],
    );
    await koneksi.query(
      `INSERT INTO spby_servis
         (servis_id, nomor_spby, no_bku, ttd_penerima_nama, ttd_penerima_nip, foto, dibuat_oleh, diubah_oleh, kegiatan, kode_akun)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9)`,
      [
        rows[0].id,
        isian.nomor_spby,
        isian.no_bku || "",
        isian.ttd_penerima_nama || "",
        isian.ttd_penerima_nip || "",
        JSON.stringify(isian.foto),
        operator.nama,
        isian.kegiatan,
        isian.kode_akun,
      ],
    );
    return rows[0].id;
  });
  return satu(id);
}

// Baris dari web: semua isian. Baris WhatsApp/:8004: hanya koreksi data,
// tanpa foto (PDF laporan WhatsApp tidak disusun ulang).
async function ubah(id, { isian, dariWeb, operator }) {
  await dalamTransaksi(async (koneksi) => {
    await koneksi.query(
      `UPDATE servis_kendaraan SET
         kendaraan_id = $2, nama_kendaraan = $3, plat = $4, jenis = $5, tanggal_servis = $6,
         bengkel = $7, biaya = $8, keterangan = $9, diubah_pada = now()
         ${dariWeb ? ", jumlah_foto_nota = $10, jumlah_foto_dokumentasi = $11" : ""}
       WHERE id = $1`,
      [
        Number(id), isian.kendaraan_id, isian.nama_kendaraan, isian.plat, isian.jenis, isian.tanggal_servis,
        isian.bengkel, isian.biaya, isian.keterangan,
        ...(dariWeb ? [jumlahFoto(isian.foto, "nota"), jumlahFoto(isian.foto, "dokumentasi")] : []),
      ],
    );
    if (dariWeb) {
      await koneksi.query(
        `INSERT INTO spby_servis
           (servis_id, nomor_spby, no_bku, ttd_penerima_nama, ttd_penerima_nip, foto, dibuat_oleh, diubah_oleh, kegiatan, kode_akun)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9)
         ON CONFLICT (servis_id) DO UPDATE
           SET nomor_spby = EXCLUDED.nomor_spby,
               no_bku = EXCLUDED.no_bku,
               ttd_penerima_nama = EXCLUDED.ttd_penerima_nama,
               ttd_penerima_nip = EXCLUDED.ttd_penerima_nip,
               foto = EXCLUDED.foto,
               kegiatan = EXCLUDED.kegiatan,
               kode_akun = EXCLUDED.kode_akun,
               diubah_oleh = EXCLUDED.diubah_oleh,
               diubah_pada = now()`,
        [
          Number(id),
          isian.nomor_spby,
          isian.no_bku || "",
          isian.ttd_penerima_nama || "",
          isian.ttd_penerima_nip || "",
          JSON.stringify(isian.foto),
          operator.nama,
          isian.kegiatan,
          isian.kode_akun,
        ],
      );
    }
  });
  return satu(id);
}

async function hapus(id) {
  return dalamTransaksi(async (koneksi) => {
    await koneksi.query("DELETE FROM spby_servis WHERE servis_id = $1", [Number(id)]);
    const { rowCount } = await koneksi.query("DELETE FROM servis_kendaraan WHERE id = $1", [Number(id)]);
    return rowCount > 0;
  });
}

module.exports = { pastikanSkema, daftar, satu, daftarKendaraan, satuKendaraan, buat, ubah, hapus };
