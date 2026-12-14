// =========================================================
// AKSES DATA SURAT TUGAS (ADMINISTRASI ROKEU)
// =========================================================
//
// Satu baris = satu Surat Tugas. Lihat db/013-surat-tugas.sql. Isian
// form (sudah diperiksa oleh features/suratTugas.js) disimpan utuh;
// kolom ringkasan untuk daftar dan filter. Tidak ada cadangan: galat
// Postgres dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "013-surat-tugas.sql");

// Ringkasan + perjalanan dinas yang dibuat dari surat tugas ini (bila ada).
const KOLOM_RINGKAS = `
  st.id, st.bidang, st.nomor, to_char(st.tanggal, 'YYYY-MM-DD') AS tanggal,
  st.jenis, st.maksud, st.tempat, st.kota_tujuan,
  to_char(st.tanggal_mulai, 'YYYY-MM-DD') AS tanggal_mulai,
  to_char(st.tanggal_selesai, 'YYYY-MM-DD') AS tanggal_selesai,
  st.jumlah_peserta, st.nama_peserta, st.dibuat_oleh, st.diubah_oleh,
  st.dibuat_pada, st.diubah_pada,
  pd.id AS perjalanan_id, pd.status AS perjalanan_status,
  COALESCE(pd.isian->>'tahap', 'selesai') AS perjalanan_tahap
`;
const DARI = "FROM surat_tugas st LEFT JOIN perjalanan_dinas pd ON pd.surat_tugas_id = st.id";

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    console.log("[SURAT TUGAS] Tabel surat tugas siap.");
    return true;
  } catch (err) {
    console.error(
      "[SURAT TUGAS] Migrasi db/013-surat-tugas.sql gagal:",
      err?.message || err,
      "\n              Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/013-surat-tugas.sql",
    );
    return false;
  }
}

function ringkasan(isian) {
  return {
    nomor: isian.nomor,
    tanggal: isian.tanggal,
    jenis: isian.jenis,
    maksud: isian.maksud,
    tempat: isian.tempat,
    kota_tujuan: isian.jenis === "luar" ? isian.kota_tujuan || isian.provinsi : "Jakarta",
    tanggal_mulai: isian.tanggal_mulai,
    tanggal_selesai: isian.tanggal_selesai,
    jumlah_peserta: isian.peserta.length,
    nama_peserta: isian.peserta.map((p) => p.nama).join(", "),
  };
}

const jejak = (oleh, aksi, catatan = "") => JSON.stringify([{ waktu: new Date().toISOString(), oleh, aksi, catatan }]);

// bidang null = semua bidang (admin/bendahara).
async function daftar({ bidang = null, tahun = null } = {}) {
  const syarat = [];
  const nilai = [];
  if (bidang) {
    nilai.push(bidang);
    syarat.push(`st.bidang = $${nilai.length}`);
  }
  if (tahun) {
    nilai.push(Number(tahun));
    syarat.push(`EXTRACT(YEAR FROM st.tanggal_mulai) = $${nilai.length}`);
  }
  return semuaBaris(
    `SELECT ${KOLOM_RINGKAS} ${DARI}
      ${syarat.length ? "WHERE " + syarat.join(" AND ") : ""}
      ORDER BY st.tanggal_mulai DESC, st.id DESC`,
    nilai,
  );
}

async function satu(id) {
  return satuBaris(`SELECT ${KOLOM_RINGKAS}, st.isian, st.riwayat ${DARI} WHERE st.id = $1`, [Number(id)]);
}

async function buat({ bidang, isian, oleh }) {
  const r = ringkasan(isian);
  const b = await satuBaris(
    `INSERT INTO surat_tugas
       (bidang, nomor, tanggal, jenis, maksud, tempat, kota_tujuan, tanggal_mulai, tanggal_selesai,
        jumlah_peserta, nama_peserta, isian, dibuat_oleh, diubah_oleh, riwayat)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13,$14)
     RETURNING id`,
    [
      bidang, r.nomor, r.tanggal, r.jenis, r.maksud, r.tempat, r.kota_tujuan, r.tanggal_mulai, r.tanggal_selesai,
      r.jumlah_peserta, r.nama_peserta, JSON.stringify(isian), oleh, jejak(oleh, "dibuat"),
    ],
  );
  return satu(b.id);
}

async function ubah(id, { isian, oleh }) {
  const r = ringkasan(isian);
  await kueri(
    `UPDATE surat_tugas SET
       nomor = $2, tanggal = $3, jenis = $4, maksud = $5, tempat = $6, kota_tujuan = $7,
       tanggal_mulai = $8, tanggal_selesai = $9, jumlah_peserta = $10, nama_peserta = $11,
       isian = $12, diubah_oleh = $13, riwayat = riwayat || $14::jsonb, diubah_pada = now()
     WHERE id = $1`,
    [
      Number(id), r.nomor, r.tanggal, r.jenis, r.maksud, r.tempat, r.kota_tujuan, r.tanggal_mulai, r.tanggal_selesai,
      r.jumlah_peserta, r.nama_peserta, JSON.stringify(isian), oleh, jejak(oleh, "diubah"),
    ],
  );
  return satu(id);
}

async function hapus(id) {
  const { rowCount } = await kueri("DELETE FROM surat_tugas WHERE id = $1", [Number(id)]);
  return rowCount > 0;
}

module.exports = { pastikanSkema, daftar, satu, buat, ubah, hapus };
