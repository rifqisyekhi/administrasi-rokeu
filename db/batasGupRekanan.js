// =========================================================
// AKSES DATA BATAS GUP & MASTER REKANAN (ADMIN)
// =========================================================
//
// Lihat db/023-batas-gup-rekanan.sql. Tidak ada cadangan: galat
// Postgres dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { dalamTransaksi, kueri, satuBaris, semuaBaris } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "023-batas-gup-rekanan.sql");

const BAWAAN_BATAS_GUP = {
  RM: {
    sumber: "RM",
    batas_pengajuan: 200_000_000,
    dasar_hitung: "bruto",
    catatan: "Batas nilai per pengajuan batch GUP sumber dana RM ke SAKTI.",
  },
  PNBP: {
    sumber: "PNBP",
    batas_pengajuan: 100_000_000,
    dasar_hitung: "bruto",
    catatan: "Batas nilai per pengajuan batch GUP sumber dana PNBP ke SAKTI.",
  },
};

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    console.log("[MASTER ADMIN] Tabel rekanan, batas_gup, dan riwayat_batas_gup siap.");
    return true;
  } catch (err) {
    console.error(
      "[MASTER ADMIN] Migrasi db/023-batas-gup-rekanan.sql gagal:",
      err?.message || err,
      "\n               Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/023-batas-gup-rekanan.sql",
    );
    return false;
  }
}

// ---------- Batas GUP ----------

function formatBarisBatas(tahun, sumber, baris) {
  const bawaan = BAWAAN_BATAS_GUP[sumber];
  if (!baris) {
    return {
      id: null,
      tahun: Number(tahun),
      sumber,
      batas_pengajuan: bawaan.batas_pengajuan,
      dasar_hitung: bawaan.dasar_hitung,
      catatan: bawaan.catatan,
      diubah_oleh: "",
      diubah_pada: null,
      tersimpan: false,
    };
  }
  return {
    id: Number(baris.id),
    tahun: Number(baris.tahun),
    sumber: baris.sumber,
    batas_pengajuan: Number(baris.batas_pengajuan) || 0,
    dasar_hitung: baris.dasar_hitung === "netto" ? "netto" : "bruto",
    catatan: baris.catatan || "",
    diubah_oleh: baris.diubah_oleh || "",
    diubah_pada: baris.diubah_pada,
    tersimpan: true,
  };
}

async function daftarBatasGup(tahun) {
  const th = Number(tahun);
  const [baris, riwayat] = await Promise.all([
    semuaBaris(
      `SELECT id, tahun, sumber, batas_pengajuan, dasar_hitung, catatan, diubah_oleh, diubah_pada
         FROM batas_gup
        WHERE tahun = $1`,
      [th],
    ),
    semuaBaris(
      `SELECT id, tahun, sumber, batas_pengajuan, dasar_hitung, ringkasan, diubah_oleh, dibuat_pada
         FROM riwayat_batas_gup
        WHERE tahun = $1
        ORDER BY id DESC
        LIMIT 50`,
      [th],
    ),
  ]);

  const peta = new Map(baris.map((b) => [b.sumber, b]));
  return {
    tahun: th,
    batas: {
      rm: formatBarisBatas(th, "RM", peta.get("RM")),
      pnbp: formatBarisBatas(th, "PNBP", peta.get("PNBP")),
    },
    riwayat: riwayat.map((r) => ({
      id: Number(r.id),
      tahun: Number(r.tahun),
      sumber: r.sumber,
      batas_pengajuan: Number(r.batas_pengajuan) || 0,
      dasar_hitung: r.dasar_hitung,
      ringkasan: r.ringkasan,
      diubah_oleh: r.diubah_oleh,
      dibuat_pada: r.dibuat_pada,
    })),
  };
}

async function simpanBatasGup({ tahun, sumber, batas_pengajuan, dasar_hitung, catatan, ringkasan, oleh }) {
  const th = Number(tahun);
  await dalamTransaksi(async (koneksi) => {
    await koneksi.query(
      `INSERT INTO batas_gup (tahun, sumber, batas_pengajuan, dasar_hitung, catatan, diubah_oleh)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (tahun, sumber) DO UPDATE
         SET batas_pengajuan = EXCLUDED.batas_pengajuan,
             dasar_hitung = EXCLUDED.dasar_hitung,
             catatan = EXCLUDED.catatan,
             diubah_oleh = EXCLUDED.diubah_oleh,
             diubah_pada = now()`,
      [th, sumber, batas_pengajuan, dasar_hitung, catatan, oleh],
    );
    await koneksi.query(
      `INSERT INTO riwayat_batas_gup (tahun, sumber, batas_pengajuan, dasar_hitung, ringkasan, diubah_oleh)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [th, sumber, batas_pengajuan, dasar_hitung, ringkasan, oleh],
    );
  });
  return daftarBatasGup(th);
}

// ---------- Data Rekanan ----------

const KOLOM_REKANAN = `
  id, nama, kategori, npwp, bank, rekening, atas_nama, alamat, status,
  dibuat_oleh, diubah_oleh, dibuat_pada, diubah_pada
`;

async function daftarRekanan({ status = null } = {}) {
  return semuaBaris(
    `SELECT ${KOLOM_REKANAN}
       FROM rekanan
      WHERE ($1::text IS NULL OR status = $1)
      ORDER BY CASE WHEN status = 'Aktif' THEN 0 ELSE 1 END, lower(nama) ASC, id DESC`,
    [status],
  );
}

async function satuRekanan(id) {
  return satuBaris(`SELECT ${KOLOM_REKANAN} FROM rekanan WHERE id = $1`, [id]);
}

async function tambahRekanan({ nama, kategori, npwp, bank, rekening, atas_nama, alamat, status, oleh }) {
  return satuBaris(
    `INSERT INTO rekanan (nama, kategori, npwp, bank, rekening, atas_nama, alamat, status, dibuat_oleh, diubah_oleh)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
     RETURNING ${KOLOM_REKANAN}`,
    [nama, kategori, npwp, bank, rekening, atas_nama, alamat, status, oleh],
  );
}

async function ubahRekanan(id, { nama, kategori, npwp, bank, rekening, atas_nama, alamat, status, oleh }) {
  return satuBaris(
    `UPDATE rekanan
        SET nama = $2, kategori = $3, npwp = $4, bank = $5, rekening = $6,
            atas_nama = $7, alamat = $8, status = $9, diubah_oleh = $10, diubah_pada = now()
      WHERE id = $1
      RETURNING ${KOLOM_REKANAN}`,
    [id, nama, kategori, npwp, bank, rekening, atas_nama, alamat, status, oleh],
  );
}

async function hapusRekanan(id) {
  return satuBaris("DELETE FROM rekanan WHERE id = $1 RETURNING id", [id]);
}

module.exports = {
  pastikanSkema,
  daftarBatasGup,
  simpanBatasGup,
  daftarRekanan,
  satuRekanan,
  tambahRekanan,
  ubahRekanan,
  hapusRekanan,
};
