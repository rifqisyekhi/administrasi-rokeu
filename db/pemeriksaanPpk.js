// =========================================================
// BAHAN PEMERIKSAAN PPK
// =========================================================
//
// Melengkapi antrean persetujuan dengan yang perlu dilihat PPK sebelum
// menyetujui:
//   anggaran    { subkomponen, kode_akun, pagu, sisa } — sisa pagu akun itu. Pengajuan
//               yang menunggu sudah ikut dihitung (lihat db/paguAnggaran.js),
//               jadi ini sisa SETELAH disetujui.
//   daftar_anggaran  hanya uang muka: `anggaran` untuk setiap akun di rinciannya.
//   uang_muka   { id, nominal, total_spj, jumlah_spj } — hanya SPJ yang
//               dihubungkan ke uang muka.
// Hanya untuk pengajuan yang menunggu. Hanya membaca, tidak menolak apa pun.

const { semuaBaris } = require("./kolam");
const { SQL_SPJ } = require("./spj");
const dbPagu = require("./paguAnggaran");
const { BAWAAN } = require("../features/mak");

async function spjMenunggu(bidang) {
  return semuaBaris(
    `WITH s AS (${SQL_SPJ}),
          t AS (SELECT l.uang_muka_id, sum(s.bruto)::bigint AS total_spj, count(*)::int AS jumlah_spj
                  FROM uang_muka_spj l JOIN s ON s.jenis = l.jenis AND s.id = l.ref_id GROUP BY 1)
     SELECT s.jenis, s.id, s.bidang, left(s.tanggal, 4)::int AS tahun, s.subkomponen, s.kode_akun,
            u.id AS um_id, u.nominal, t.total_spj, t.jumlah_spj
       FROM s
       JOIN pengajuan_spj p ON p.jenis = s.jenis AND p.ref_id = s.id AND p.status = 'diajukan'
       LEFT JOIN uang_muka_spj l ON l.jenis = s.jenis AND l.ref_id = s.id
       LEFT JOIN uang_muka u ON u.id = l.uang_muka_id
       LEFT JOIN t ON t.uang_muka_id = u.id
      WHERE ($1::text IS NULL OR s.bidang = $1)`,
    [bidang],
  );
}

// dokumen & uangMuka: baris antrean dari db/persetujuan.js dan db/uangMuka.js.
async function lengkapi({ dokumen, uangMuka, bidang = null }) {
  const adaSpj = dokumen.some((d) => d.status === "diajukan");
  const spj = new Map((adaSpj ? await spjMenunggu(bidang) : []).map((s) => [`${s.jenis}-${s.id}`, s]));

  // Pagu dibaca sekali untuk tiap pasangan tahun dan bidang.
  const pagu = new Map();
  const anggaran = async ({ tahun, bidang: b, subkomponen: sub, kode_akun }) => {
    const subkomponen = sub || BAWAAN; // uang muka lama
    const kunci = `${tahun}-${b}`;
    if (!pagu.has(kunci)) pagu.set(kunci, (await dbPagu.ringkasAnggaran({ tahun, bidang: b })).rincian);
    const a = pagu.get(kunci).find((x) => x.subkomponen === subkomponen && x.kode_akun === kode_akun);
    return { subkomponen, kode_akun, pagu: a?.pagu || 0, sisa: a?.sisa || 0 };
  };

  const hasilDokumen = [];
  for (const d of dokumen) {
    const s = d.status === "diajukan" ? spj.get(`${d.jenis}-${d.id}`) : null;
    if (!s) hasilDokumen.push(d);
    else {
      hasilDokumen.push({
        ...d,
        anggaran: await anggaran(s),
        uang_muka: s.um_id ? { id: s.um_id, nominal: s.nominal, total_spj: s.total_spj, jumlah_spj: s.jumlah_spj } : null,
      });
    }
  }
  const hasilUangMuka = [];
  for (const u of uangMuka) {
    if (u.status !== "diajukan") {
      hasilUangMuka.push(u);
      continue;
    }
    const akun = new Map();
    for (const r of u.rincian) {
      const a = await anggaran({ ...u, subkomponen: r.subkomponen, kode_akun: r.kode_akun });
      akun.set(`${a.subkomponen}.${a.kode_akun}`, a);
    }
    const daftar = [...akun.values()];
    hasilUangMuka.push({ ...u, anggaran: daftar[0], daftar_anggaran: daftar });
  }
  return { dokumen: hasilDokumen, uangMuka: hasilUangMuka };
}

module.exports = { lengkapi };
