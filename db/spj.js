// =========================================================
// SEMUA SPJ DARI SEMUA FITUR, DALAM SATU BENTUK
// =========================================================
//
// Dipakai pagu & realisasi, uang muka, dan Rekap SPTB supaya angkanya
// selalu sama. Daftar tabelnya dari features/persetujuanJenis.js, jadi
// fitur baru cukup ditambahkan di sana.
//
// Hanya SPJ yang aktif dan sudah siap (perjalanan dinas yang masih di
// tahap uang muka belum dihitung).

const { semuaBaris } = require("./kolam");
const { JENIS } = require("../features/persetujuanJenis");

// Akun dan pajak tidak seragam antar fitur.
//   akun   kode akun kalau isian tidak memuatnya
//   pajak  ekspresi SQL potongan pajak
const TAMBAHAN = {
  "perjalanan-dinas": { akun: "524111" },
  konsumsi: { akun: "521119", pajak: "t.pajak_pph23" },
  fotokopi: { akun: "522141", pajak: "t.pajak_pph" },
  "langganan-aplikasi": { akun: "522119" },
  "bbm-kepala-biro": { akun: "523121" },
  // Semua servis dihitung, termasuk laporan lewat WhatsApp yang tidak
  // punya baris spby_servis. Tabel ini tidak punya kolom isian.
  "servis-kendaraan": {
    akun: "523129",
    gabung: "LEFT JOIN spby_servis w ON w.servis_id = t.id",
    saring: "",
  },
  "peralatan-kantor": { akun: "521111" },
  "pemeliharaan-komputer": { akun: "523121" },
  "spby-manual": { akun: "521119" },
  "honor-narasumber": { akun: "522151", pajak: "t.pajak_pph" },
};

// Enam angka berawalan 52, dari "521119" maupun "026.01.WA....521119".
const kolomAkun = (x) =>
  x.kolomAkun
    ? `COALESCE(NULLIF(${x.kolomAkun}, ''), '${x.akun}')`
    : `COALESCE(
         substring(t.isian->>'akun_kode' FROM '52[0-9]{4}'),
         substring(t.isian->>'kode_akun' FROM '52[0-9]{4}'),
         substring(t.isian->>'akun' FROM '52[0-9]{4}'),
         '${x.akun}')`;

// Kolom: jenis, id, bidang, tanggal (teks yyyy-mm-dd), uraian, kode_akun, bruto, pajak, netto, dibuat_pada.
const SQL_SPJ = Object.entries(JENIS)
  .map(([jenis, asal]) => {
    const x = { akun: "521119", ...TAMBAHAN[jenis] };
    const j = { ...asal, ...x };
    const total = `COALESCE(${j.total || "t.total"}, 0)`;
    const pajak = x.pajak ? `COALESCE(${x.pajak}, 0)` : "0";
    return `
    SELECT '${jenis}'::text AS jenis, t.id::bigint AS id, ${j.bidang || "t.bidang"} AS bidang,
           to_char(${j.tanggal}, 'YYYY-MM-DD') AS tanggal, (${j.uraian})::text AS uraian,
           ${kolomAkun(j)}::text AS kode_akun,
           ${total}::bigint AS bruto, ${pajak}::bigint AS pajak, (${total} - ${pajak})::bigint AS netto,
           t.dibuat_pada::timestamptz AS dibuat_pada
      FROM ${j.tabel} t ${j.gabung || ""}
     WHERE (${j.aktif}) AND (${j.siap}) ${j.saring ? `AND ${j.saring}` : ""}`;
  })
  .join("\n UNION ALL ");

const denganLabel = (b) => ({ ...b, label_jenis: JENIS[b.jenis]?.label || b.jenis });

// bidang null = semua bidang; tahun null = semua tahun.
async function daftar({ bidang = null, tahun = null, bulan = null, kodeAkun = null } = {}) {
  const baris = await semuaBaris(
    `SELECT s.* FROM (${SQL_SPJ}) s
      WHERE ($1::text IS NULL OR s.bidang = $1)
        AND ($2::text IS NULL OR left(s.tanggal, 4) = $2)
        AND ($3::text IS NULL OR substr(s.tanggal, 6, 2) = $3)
        AND ($4::text IS NULL OR s.kode_akun = $4)
      ORDER BY s.dibuat_pada DESC NULLS LAST, s.id DESC`,
    [bidang, tahun ? String(tahun) : null, bulan ? String(bulan).padStart(2, "0") : null, kodeAkun],
  );
  return baris.map(denganLabel);
}

module.exports = { SQL_SPJ, denganLabel, daftar };
