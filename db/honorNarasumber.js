// =========================================================
// AKSES DATA HONOR TIM / NARASUMBER
// =========================================================
//
// Menggunakan Postgres jika tersambung, atau memori sementara (RAM) bila
// server lokal berjalan tanpa Postgres (data terhapus saat server dimatikan).

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "019-honor-narasumber.sql");

const KOLOM = `
  id, bidang, status, nama_kegiatan,
  to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal_kegiatan,
  nomor_spby, penerima_utama, jumlah_penerima, total, pajak_pph, netto,
  alasan_batal, to_char(tanggal_batal, 'YYYY-MM-DD') AS tanggal_batal,
  dibatalkan_oleh, dibuat_oleh, diubah_oleh, dibuat_pada, diubah_pada
`;

let siap = false;
let seqHonor = 1;
const memHonor = [];

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    siap = true;
    console.log("[HONOR] Tabel honor_narasumber siap.");
  } catch (err) {
    siap = false;
    console.warn("[HONOR] Postgres tidak aktif, memakai memori lokal sementara:", err?.message || err);
  }
  return siap;
}

const jejak = (oleh, aksi, catatan = "") => [{ waktu: new Date().toISOString(), oleh, aksi, catatan }];

async function daftar({ bidang = null, tahun = null, status = null } = {}) {
  if (siap) {
    try {
      return await semuaBaris(
        `SELECT ${KOLOM}, isian FROM honor_narasumber
          WHERE ($1::text IS NULL OR bidang = $1)
            AND ($2::int IS NULL OR EXTRACT(YEAR FROM tanggal_kegiatan) = $2)
            AND ($3::text IS NULL OR status = $3)
          ORDER BY tanggal_kegiatan DESC, id DESC`,
        [bidang || null, tahun ? Number(tahun) : null, status || null],
      );
    } catch {
      siap = false;
    }
  }
  return memHonor
    .filter(
      (h) =>
        (!bidang || h.bidang === bidang) &&
        (!tahun || String(h.tanggal_kegiatan).slice(0, 4) === String(tahun)) &&
        (!status || h.status === status),
    )
    .sort((a, b) => String(b.tanggal_kegiatan).localeCompare(String(a.tanggal_kegiatan)) || b.id - a.id);
}

async function satu(id) {
  const n = Number(id);
  if (siap) {
    try {
      return await satuBaris(`SELECT ${KOLOM}, isian, riwayat FROM honor_narasumber WHERE id = $1`, [n]);
    } catch {
      siap = false;
    }
  }
  return memHonor.find((h) => h.id === n) || null;
}

async function buat({ bidang, isian, hitungan, oleh }) {
  const utama = isian.penerima?.[0]?.nama || "Tim / Narasumber";
  if (siap) {
    try {
      return await satuBaris(
        `INSERT INTO honor_narasumber
           (bidang, nama_kegiatan, tanggal_kegiatan, nomor_spby, penerima_utama, jumlah_penerima,
            total, pajak_pph, netto, isian, dibuat_oleh, diubah_oleh, riwayat)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12)
         RETURNING ${KOLOM}`,
        [
          bidang,
          isian.dalam_rangka,
          isian.tanggal_kegiatan,
          isian.nomor_spby || "",
          utama,
          hitungan.penerima.length,
          hitungan.total,
          hitungan.pajak,
          hitungan.netto,
          JSON.stringify(isian),
          oleh,
          JSON.stringify(jejak(oleh, "dibuat")),
        ],
      );
    } catch {
      siap = false;
    }
  }
  const now = new Date().toISOString();
  const baris = {
    id: seqHonor++,
    bidang,
    status: "aktif",
    nama_kegiatan: isian.dalam_rangka,
    tanggal_kegiatan: isian.tanggal_kegiatan,
    nomor_spby: isian.nomor_spby || "",
    penerima_utama: utama,
    jumlah_penerima: hitungan.penerima.length,
    total: hitungan.total,
    pajak_pph: hitungan.pajak,
    netto: hitungan.netto,
    isian,
    alasan_batal: "",
    tanggal_batal: null,
    dibatalkan_oleh: "",
    dibuat_oleh: oleh,
    diubah_oleh: oleh,
    riwayat: jejak(oleh, "dibuat"),
    dibuat_pada: now,
    diubah_pada: now,
  };
  memHonor.push(baris);
  return baris;
}

async function ubah(id, { isian, hitungan, oleh }) {
  const utama = isian.penerima?.[0]?.nama || "Tim / Narasumber";
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE honor_narasumber SET
           nama_kegiatan = $2, tanggal_kegiatan = $3, nomor_spby = $4, penerima_utama = $5,
           jumlah_penerima = $6, total = $7, pajak_pph = $8, netto = $9, isian = $10,
           diubah_oleh = $11, riwayat = riwayat || $12::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING ${KOLOM}`,
        [
          Number(id),
          isian.dalam_rangka,
          isian.tanggal_kegiatan,
          isian.nomor_spby || "",
          utama,
          hitungan.penerima.length,
          hitungan.total,
          hitungan.pajak,
          hitungan.netto,
          JSON.stringify(isian),
          oleh,
          JSON.stringify(jejak(oleh, "diubah")),
        ],
      );
    } catch {
      siap = false;
    }
  }
  const h = memHonor.find((x) => x.id === Number(id));
  if (!h) return null;
  Object.assign(h, {
    nama_kegiatan: isian.dalam_rangka,
    tanggal_kegiatan: isian.tanggal_kegiatan,
    nomor_spby: isian.nomor_spby || "",
    penerima_utama: utama,
    jumlah_penerima: hitungan.penerima.length,
    total: hitungan.total,
    pajak_pph: hitungan.pajak,
    netto: hitungan.netto,
    isian,
    diubah_oleh: oleh,
    diubah_pada: new Date().toISOString(),
  });
  h.riwayat.push(...jejak(oleh, "diubah"));
  return h;
}

async function batalkan(id, { alasan, oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE honor_narasumber SET
           status = 'dibatalkan', alasan_batal = $2,
           tanggal_batal = (now() AT TIME ZONE 'Asia/Jakarta')::date,
           dibatalkan_oleh = $3, diubah_oleh = $3,
           riwayat = riwayat || $4::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING ${KOLOM}`,
        [Number(id), alasan, oleh, JSON.stringify(jejak(oleh, "dibatalkan", alasan))],
      );
    } catch {
      siap = false;
    }
  }
  const h = memHonor.find((x) => x.id === Number(id));
  if (!h) return null;
  h.status = "dibatalkan";
  h.alasan_batal = alasan;
  h.dibatalkan_oleh = oleh;
  h.diubah_oleh = oleh;
  return h;
}

async function pulihkan(id, { oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE honor_narasumber SET
           status = 'aktif', alasan_batal = '', tanggal_batal = NULL,
           dibatalkan_oleh = '', diubah_oleh = $2,
           riwayat = riwayat || $3::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING ${KOLOM}`,
        [Number(id), oleh, JSON.stringify(jejak(oleh, "dipulihkan"))],
      );
    } catch {
      siap = false;
    }
  }
  const h = memHonor.find((x) => x.id === Number(id));
  if (!h) return null;
  h.status = "aktif";
  h.alasan_batal = "";
  h.dibatalkan_oleh = "";
  h.diubah_oleh = oleh;
  return h;
}

async function hapus(id) {
  if (siap) {
    try {
      const { rowCount } = await kueri("DELETE FROM honor_narasumber WHERE id = $1", [Number(id)]);
      return rowCount > 0;
    } catch {
      siap = false;
    }
  }
  const idx = memHonor.findIndex((x) => x.id === Number(id));
  if (idx < 0) return false;
  memHonor.splice(idx, 1);
  return true;
}

module.exports = {
  pastikanSkema,
  sudahSiap: () => siap,
  daftar,
  satu,
  buat,
  ubah,
  batalkan,
  pulihkan,
  hapus,
};
