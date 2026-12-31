// =========================================================
// AKSES DATA BUKU KAS BENDAHARA
// =========================================================
//
// Lihat db/022-buku-kas.sql. Baris uang muka ditulis dari
// features/fitur/uang-muka/rute.js (Cairkan, Selesaikan, Buka kembali);
// UP dan GUP diketik Bendahara dari halaman Buku Kas.
//
// Pencatatan dari uang muka tidak boleh menggagalkan aksi uang mukanya:
// galatnya dicatat di log, dan pencairan/selisih yang belum tercatat
// diisi lagi dari riwayat uang muka saat server menyala berikutnya.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");
const dbUm = require("./uangMuka");

const BERKAS_SKEMA = path.join(__dirname, "022-buku-kas.sql");

// YYYY-MM-DD menurut WIB.
const tanggalWib = (waktu = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(waktu));

async function aman(nama, kerja) {
  try {
    return await kerja();
  } catch (err) {
    console.error(`[BUKU KAS] Gagal ${nama}:`, err?.message || err);
    return null;
  }
}

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    console.log("[BUKU KAS] Tabel buku_kas siap.");
  } catch (err) {
    console.error(
      "[BUKU KAS] Migrasi db/022 (buku kas) gagal:",
      err?.message || err,
      "\n            Jalankan tangan: psql -h 127.0.0.1 -U siska -d db_siska -w -v ON_ERROR_STOP=1 -f db/022-buku-kas.sql",
    );
    return false;
  }
  if (await dbUm.pastikanSkema()) await aman("mengisi dari uang muka", isiDariUangMuka);
  return true;
}

const BARIS_UM = `INSERT INTO buku_kas (tanggal, jenis, nominal, sumber_dana, uang_muka_id, bidang, uraian, dicatat_oleh)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  ON CONFLICT DO NOTHING RETURNING id`;
const isiUm = (um, tanggal, jenis, nominal, oleh) => [
  tanggal,
  jenis,
  nominal,
  um.sumber_dana === "PNBP" ? "PNBP" : "RM",
  Number(um.id),
  um.bidang || "",
  um.keperluan || "",
  oleh || "",
];

// Indeks unik di 022 menolak pencairan kedua untuk uang muka yang sama.
const catatPencairan = (um, oleh, tanggal = tanggalWib()) =>
  aman(`mencatat pencairan uang muka #${um.id}`, () =>
    satuBaris(BARIS_UM, isiUm(um, tanggal, "pencairan", Number(um.nominal), oleh)),
  );

// Selisih = total SPJ − uang muka: positif dibayar Bendahara (keluar),
// negatif disetor Operator (masuk). Nihil tidak dicatat.
function catatSelisih(um, oleh, tanggal = tanggalWib()) {
  const selisih = Number(um.total_spj || 0) - Number(um.nominal || 0);
  if (!selisih) return Promise.resolve(null);
  const jenis = selisih > 0 ? "kurang_bayar" : "lebih_bayar";
  return aman(`mencatat selisih uang muka #${um.id}`, () =>
    satuBaris(BARIS_UM, isiUm(um, tanggal, jenis, Math.abs(selisih), oleh)),
  );
}

// Uang muka dibuka kembali: selisih lama tidak berlaku lagi.
const batalkanSelisih = (umId, { alasan, oleh }) =>
  aman(`membatalkan selisih uang muka #${umId}`, () =>
    kueri(
      `UPDATE buku_kas SET batal = true, alasan_batal = $2, dibatalkan_oleh = $3, dibatalkan_pada = now()
        WHERE uang_muka_id = $1 AND jenis IN ('kurang_bayar', 'lebih_bayar') AND NOT batal`,
      [Number(umId), `Uang muka dibuka kembali: ${alasan}`, oleh || ""],
    ),
  );

// Waktu dan pelaku dari entri riwayat terakhir yang cocok.
function dariRiwayat(um, pola) {
  const r = [...(um.riwayat || [])].reverse().find((x) => pola.test(String(x?.aksi || "")));
  return { tanggal: tanggalWib(r?.waktu || um.diubah_pada || new Date()), oleh: r?.oleh || "" };
}

// Uang muka yang cair/selesai sebelum Buku Kas ada, atau yang gagal tercatat.
// Aman diulang: yang sudah tercatat ditolak indeks unik.
async function isiDariUangMuka() {
  for (const um of await dbUm.daftar()) {
    if (!["cair", "selesai"].includes(um.status)) continue;
    const cair = dariRiwayat(um, /cair/i);
    await catatPencairan(um, cair.oleh, cair.tanggal);
    if (um.status === "selesai") {
      const selesai = dariRiwayat(um, /selesai/i);
      await catatSelisih(um, selesai.oleh, selesai.tanggal);
    }
  }
}

// Semua baris satu tahun, urut buku (tanggal lalu urutan dicatat).
async function daftar({ tahun }) {
  const baris = await semuaBaris(
    `SELECT k.id, to_char(k.tanggal, 'YYYY-MM-DD') AS tanggal, k.jenis, k.nominal, k.sumber_dana,
            k.uang_muka_id, k.bidang, k.uraian, k.dicatat_oleh, k.dicatat_pada,
            k.batal, k.alasan_batal, k.dibatalkan_oleh, k.dibatalkan_pada,
            COALESCE(
              (SELECT string_agg(DISTINCT r.kode_akun, ', ' ORDER BY r.kode_akun)
                 FROM uang_muka_rincian r WHERE r.uang_muka_id = k.uang_muka_id),
              u.kode_akun, ''
            ) AS akun
       FROM buku_kas k
       LEFT JOIN uang_muka u ON u.id = k.uang_muka_id
      WHERE k.tanggal >= make_date($1::int, 1, 1) AND k.tanggal < make_date($1::int + 1, 1, 1)
      ORDER BY k.tanggal, k.id`,
    [Number(tahun)],
  );
  return baris.map((b) => ({
    ...b,
    id: Number(b.id),
    nominal: Number(b.nominal),
    uang_muka_id: b.uang_muka_id == null ? null : Number(b.uang_muka_id),
  }));
}

// UP atau GUP yang diketik Bendahara.
async function tambah({ tanggal, jenis, sumber_dana, nominal, uraian, oleh }) {
  return satuBaris(
    `INSERT INTO buku_kas (tanggal, jenis, nominal, sumber_dana, uraian, dicatat_oleh)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [tanggal, jenis, nominal, sumber_dana, uraian, oleh],
  );
}

// Hanya baris ketikan Bendahara; null kalau tidak ada atau sudah batal.
async function batalkan(id, { alasan, oleh }) {
  return satuBaris(
    `UPDATE buku_kas SET batal = true, alasan_batal = $2, dibatalkan_oleh = $3, dibatalkan_pada = now()
      WHERE id = $1 AND uang_muka_id IS NULL AND NOT batal RETURNING id`,
    [Number(id), alasan, oleh],
  );
}

module.exports = {
  pastikanSkema,
  catatPencairan,
  catatSelisih,
  batalkanSelisih,
  daftar,
  tambah,
  batalkan,
};
