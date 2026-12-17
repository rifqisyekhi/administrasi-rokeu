// =========================================================
// AKSES DATA PERSETUJUAN PPK DAN NOMOR BKU
// =========================================================
//
// Lihat db/016-persetujuan-bku.sql dan features/persetujuanJenis.js.
// Tidak ada cadangan: galat Postgres dilempar ke pemanggil.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris, dalamTransaksi } = require("./kolam");
const dbAkses = require("./aksesAdministrasi");
const { JENIS } = require("../features/persetujuanJenis");

const BERKAS_SKEMA = path.join(__dirname, "016-persetujuan-bku.sql");

// Galat yang pesannya boleh ditampilkan ke pengguna.
class GalatPersetujuan extends Error {
  constructor(pesan, kode = 400) {
    super(pesan);
    this.kode = kode;
  }
}

let skema = null;
let siap = false;
const memPengajuan = [];
const memBku = [];
const memBkuUrut = {};
let seqPengajuan = 1;
let seqBku = 1;

function pastikanSkema() {
  skema ??= (async () => {
    try {
      // 016 mengubah tabel akses (012), jadi 012 harus selesai dulu.
      await dbAkses.pastikanSkema();
      await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
      siap = true;
      console.log("[PERSETUJUAN] Tabel persetujuan PPK dan BKU siap.");
      return true;
    } catch (err) {
      siap = false;
      console.error(
        "[PERSETUJUAN] Migrasi db/016-persetujuan-bku.sql gagal (pakai mode memori lokal):",
        err?.message || err,
      );
      return false;
    }
  })();
  return skema;
}

function ambilDbHonor() {
  try {
    return require("./honorNarasumber");
  } catch {
    return null;
  }
}

async function daftarDokumenMem({ bidang = null, tahun = null } = {}) {
  const hasil = [];
  const dbHonor = ambilDbHonor();
  if (dbHonor && !dbHonor.sudahSiap()) {
    const daftarHonor = await dbHonor.daftar({
      bidang: bidang || undefined,
      tahun: tahun || undefined,
      status: "aktif",
    });
    for (const h of daftarHonor) {
      const p = memPengajuan.find((x) => x.jenis === "honor-narasumber" && x.ref_id === h.id);
      const nomorBkuList = p
        ? memBku.filter((b) => b.pengajuan_id === p.id && !b.batal).map((b) => nomorBku(b.nomor)).join(", ")
        : "";
      hasil.push({
        jenis: "honor-narasumber",
        id: h.id,
        bidang: h.bidang,
        uraian: h.nama_kegiatan,
        tanggal: String(h.tanggal_kegiatan || "").slice(0, 10),
        nilai: Number(h.total) || 0,
        dibuat_oleh: h.dibuat_oleh || "",
        siap: true,
        pengajuan_id: p?.id || null,
        status: p?.status || "belum",
        catatan: p?.catatan || "",
        diajukan_oleh: p?.diajukan_oleh || "",
        diajukan_pada: p?.diajukan_pada || null,
        diputus_oleh: p?.diputus_oleh || "",
        diputus_pada: p?.diputus_pada || null,
        nomor_bku: nomorBkuList || null,
        label: JENIS["honor-narasumber"]?.label || "Honor Tim / Narasumber",
        belumSiap: "",
      });
    }
  }
  return hasil.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id - a.id);
}

const jejak = (oleh, aksi, catatan = "") => JSON.stringify([{ waktu: new Date().toISOString(), oleh, aksi, catatan }]);

// Tahun anggaran = tahun kalender di Jakarta saat PPK menyetujui.
const tahunJakarta = () =>
  Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric" }).format(new Date()));

const nomorBku = (n) => String(n).padStart(5, "0");

const KOLOM_PENGAJUAN = `
  p.id AS pengajuan_id, p.status, p.catatan, p.diajukan_oleh, p.diajukan_pada,
  p.diputus_oleh, p.diputus_pada
`;

// Kolom yang namanya bisa berbeda antar tabel fitur.
const kolom = (j) => ({
  bidang: j.bidang || "t.bidang",
  total: j.total || "t.total",
  dibuatOleh: j.dibuatOleh || "t.dibuat_oleh",
});

// Semua dokumen SPBY (semua jenis) beserta status pengajuannya.
// bidang null = semua bidang; tahun null = semua tahun.
async function daftarDokumen({ bidang = null, tahun = null } = {}) {
  if (siap) {
    try {
      const bagian = Object.entries(JENIS).map(
        ([jenis, j]) => `
        SELECT '${jenis}' AS jenis, t.id, ${kolom(j).bidang} AS bidang, ${j.uraian} AS uraian,
               to_char(${j.tanggal}, 'YYYY-MM-DD') AS tanggal, ${kolom(j).total} AS nilai,
               ${kolom(j).dibuatOleh} AS dibuat_oleh, (${j.siap}) AS siap, ${KOLOM_PENGAJUAN},
               (SELECT string_agg(lpad(b.nomor::text, 5, '0'), ', ' ORDER BY b.nomor)
                  FROM bku b WHERE b.pengajuan_id = p.id AND NOT b.batal) AS nomor_bku
          FROM ${j.tabel} t ${j.gabung || ""}
          LEFT JOIN pengajuan_spj p ON p.jenis = '${jenis}' AND p.ref_id = t.id
         WHERE (${j.aktif}) ${j.saring ? `AND ${j.saring}` : ""}
           AND ($1::text IS NULL OR ${kolom(j).bidang} = $1)
           AND ($2::int IS NULL OR EXTRACT(YEAR FROM ${j.tanggal}) = $2)`,
      );
      const baris = await semuaBaris(
        `${bagian.join("\n UNION ALL ")}
         ORDER BY tanggal DESC, jenis, id DESC`,
        [bidang, tahun ? Number(tahun) : null],
      );
      return baris.map((b) => ({
        ...b,
        nilai: Number(b.nilai) || 0,
        label: JENIS[b.jenis].label,
        status: b.status || "belum",
        belumSiap: b.siap ? "" : JENIS[b.jenis].belumSiap || "Dokumen belum bisa diajukan.",
      }));
    } catch {
      siap = false;
    }
  }
  return daftarDokumenMem({ bidang, tahun });
}

// Status pengajuan satu dokumen, atau null kalau belum pernah diajukan.
async function statusDokumen(jenis, refId) {
  if (siap) {
    try {
      const p = await satuBaris("SELECT status FROM pengajuan_spj WHERE jenis = $1 AND ref_id = $2", [jenis, refId]);
      return p?.status || null;
    } catch {
      siap = false;
    }
  }
  const p = memPengajuan.find((x) => x.jenis === jenis && x.ref_id === Number(refId));
  return p?.status || null;
}

// Baris dokumen dari tabel fiturnya, dikunci sampai transaksi selesai.
async function dokumenTerkunci(koneksi, jenis, refId) {
  const j = JENIS[jenis];
  const { rows } = await koneksi.query(
    `SELECT t.*, ${kolom(j).bidang} AS bidang, ${kolom(j).total} AS total,
            ${j.uraian} AS uraian_ringkas, (${j.aktif}) AS aktif, (${j.siap}) AS siap
       FROM ${j.tabel} t ${j.gabung || ""}
      WHERE t.id = $1 ${j.saring ? `AND ${j.saring}` : ""}
      FOR UPDATE OF t`,
    [refId],
  );
  return rows[0] || null;
}

// Menulis Nomor BKU ke dokumen supaya tercetak di PDF.
// nomor = { kunci: "00013" }; nilai kosong = nomor dihapus.
async function tulisNomor(koneksi, j, d, nomor) {
  if (!Object.keys(nomor).length) return;
  if (j.tulisNomor) return j.tulisNomor(koneksi, d.id, nomor);
  await koneksi.query(`UPDATE ${j.tabel} SET isian = $2::jsonb WHERE id = $1`, [
    d.id, JSON.stringify({ ...(d.isian || {}), ...nomor }),
  ]);
}

async function pengajuanTerkunci(koneksi, id) {
  const { rows } = await koneksi.query("SELECT * FROM pengajuan_spj WHERE id = $1 FOR UPDATE", [id]);
  if (!rows[0]) throw new GalatPersetujuan("Pengajuan tidak ditemukan.", 404);
  return rows[0];
}

async function ambilDokumenMem(jenis, refId) {
  if (jenis === "honor-narasumber") {
    const dbHonor = ambilDbHonor();
    const h = dbHonor ? await dbHonor.satu(refId) : null;
    if (!h) return null;
    return {
      id: h.id,
      bidang: h.bidang,
      total: Number(h.total) || 0,
      pajak_pph: Number(h.pajak_pph) || 0,
      netto: Number(h.netto) || 0,
      uraian_ringkas: h.nama_kegiatan,
      aktif: h.status === "aktif",
      siap: true,
      isian: h.isian || {},
    };
  }
  return null;
}

// Operator mengajukan dokumen bidangnya. Boleh mengajukan ulang dokumen
// yang dikembalikan PPK.
async function ajukan(jenis, refId, op) {
  if (!JENIS[jenis]) throw new GalatPersetujuan("Jenis dokumen tidak dikenal.");
  if (siap) {
    try {
      return await dalamTransaksi(async (k) => {
        const d = await dokumenTerkunci(k, jenis, refId);
        if (!d || (op.bidang && d.bidang !== op.bidang)) throw new GalatPersetujuan("Dokumen tidak ditemukan di bidang Anda.", 404);
        if (!d.aktif) throw new GalatPersetujuan("Dokumen yang dibatalkan tidak bisa diajukan.");
        if (!d.siap) throw new GalatPersetujuan(JENIS[jenis].belumSiap || "Dokumen belum bisa diajukan.");
        if (!(Number(d.total) > 0)) throw new GalatPersetujuan("Nilai dokumen masih nol.");

        const { rows } = await k.query(
          `INSERT INTO pengajuan_spj (jenis, ref_id, bidang, uraian, nilai, status, diajukan_oleh, riwayat)
           VALUES ($1, $2, $3, $4, $5, 'diajukan', $6, $7::jsonb)
           ON CONFLICT (jenis, ref_id) DO UPDATE
             SET status = 'diajukan', uraian = EXCLUDED.uraian, nilai = EXCLUDED.nilai, bidang = EXCLUDED.bidang,
                 catatan = '', diajukan_oleh = EXCLUDED.diajukan_oleh, diajukan_pada = now(),
                 diputus_oleh = '', diputus_pada = NULL,
                 riwayat = pengajuan_spj.riwayat || EXCLUDED.riwayat
           WHERE pengajuan_spj.status = 'dikembalikan'
           RETURNING id, status`,
          [jenis, refId, d.bidang, String(d.uraian_ringkas || "").slice(0, 500), Number(d.total), op.nama, jejak(op.nama, "diajukan")],
        );
        if (!rows[0]) throw new GalatPersetujuan("Dokumen ini sudah diajukan atau sudah disetujui.", 409);
        return rows[0];
      });
    } catch (err) {
      if (err instanceof GalatPersetujuan) throw err;
      siap = false;
    }
  }
  const d = await ambilDokumenMem(jenis, refId);
  if (!d || (op.bidang && d.bidang !== op.bidang)) throw new GalatPersetujuan("Dokumen tidak ditemukan di bidang Anda.", 404);
  if (!d.aktif) throw new GalatPersetujuan("Dokumen yang dibatalkan tidak bisa diajukan.");
  if (!d.siap) throw new GalatPersetujuan(JENIS[jenis].belumSiap || "Dokumen belum bisa diajukan.");
  if (!(Number(d.total) > 0)) throw new GalatPersetujuan("Nilai dokumen masih nol.");

  const ada = memPengajuan.find((p) => p.jenis === jenis && p.ref_id === Number(refId));
  if (ada) {
    if (ada.status !== "dikembalikan") throw new GalatPersetujuan("Dokumen ini sudah diajukan atau sudah disetujui.", 409);
    ada.status = "diajukan";
    ada.uraian = String(d.uraian_ringkas || "").slice(0, 500);
    ada.nilai = Number(d.total);
    ada.bidang = d.bidang;
    ada.catatan = "";
    ada.diajukan_oleh = op.nama;
    ada.diajukan_pada = new Date().toISOString();
    ada.diputus_oleh = "";
    ada.diputus_pada = null;
    return { id: ada.id, status: ada.status };
  }
  const baru = {
    id: seqPengajuan++,
    jenis,
    ref_id: Number(refId),
    bidang: d.bidang,
    uraian: String(d.uraian_ringkas || "").slice(0, 500),
    nilai: Number(d.total),
    status: "diajukan",
    catatan: "",
    diajukan_oleh: op.nama,
    diajukan_pada: new Date().toISOString(),
    diputus_oleh: "",
    diputus_pada: null,
  };
  memPengajuan.push(baru);
  return { id: baru.id, status: baru.status };
}

// Operator menarik pengajuan yang belum diputus PPK (untuk diperbaiki).
async function tarik(id, op) {
  if (siap) {
    try {
      return await dalamTransaksi(async (k) => {
        const p = await pengajuanTerkunci(k, id);
        if (op.bidang && p.bidang !== op.bidang) throw new GalatPersetujuan("Pengajuan tidak ditemukan di bidang Anda.", 404);
        if (p.status !== "diajukan") throw new GalatPersetujuan("Hanya pengajuan yang menunggu PPK yang bisa ditarik.", 409);
        await k.query(
          `UPDATE pengajuan_spj SET status = 'dikembalikan', catatan = 'Ditarik operator', diputus_oleh = $2,
                  diputus_pada = now(), riwayat = riwayat || $3::jsonb WHERE id = $1`,
          [id, op.nama, jejak(op.nama, "ditarik")],
        );
        return { id, status: "dikembalikan" };
      });
    } catch (err) {
      if (err instanceof GalatPersetujuan) throw err;
      siap = false;
    }
  }
  const p = memPengajuan.find((x) => x.id === Number(id));
  if (!p || (op.bidang && p.bidang !== op.bidang)) throw new GalatPersetujuan("Pengajuan tidak ditemukan di bidang Anda.", 404);
  if (p.status !== "diajukan") throw new GalatPersetujuan("Hanya pengajuan yang menunggu PPK yang bisa ditarik.", 409);
  p.status = "dikembalikan";
  p.catatan = "Ditarik operator";
  p.diputus_oleh = op.nama;
  p.diputus_pada = new Date().toISOString();
  return { id: p.id, status: p.status };
}

// PPK mengembalikan pengajuan untuk diperbaiki, wajib dengan catatan.
async function kembalikan(id, catatan, op) {
  if (siap) {
    try {
      return await dalamTransaksi(async (k) => {
        const p = await pengajuanTerkunci(k, id);
        if (p.status !== "diajukan") throw new GalatPersetujuan("Pengajuan ini tidak sedang menunggu persetujuan.", 409);
        await k.query(
          `UPDATE pengajuan_spj SET status = 'dikembalikan', catatan = $2, diputus_oleh = $3,
                  diputus_pada = now(), riwayat = riwayat || $4::jsonb WHERE id = $1`,
          [id, catatan, op.nama, jejak(op.nama, "dikembalikan", catatan)],
        );
        return { id, status: "dikembalikan" };
      });
    } catch (err) {
      if (err instanceof GalatPersetujuan) throw err;
      siap = false;
    }
  }
  const p = memPengajuan.find((x) => x.id === Number(id));
  if (!p) throw new GalatPersetujuan("Pengajuan tidak ditemukan.", 404);
  if (p.status !== "diajukan") throw new GalatPersetujuan("Pengajuan ini tidak sedang menunggu persetujuan.", 409);
  p.status = "dikembalikan";
  p.catatan = catatan;
  p.diputus_oleh = op.nama;
  p.diputus_pada = new Date().toISOString();
  return { id: p.id, status: p.status };
}

// PPK menyetujui: setiap baris transaksi mendapat Nomor BKU berurutan,
// dan nomornya ditulis ke isian dokumen supaya tercetak di PDF.
async function setujui(id, op) {
  if (siap) {
    try {
      return await dalamTransaksi(async (k) => {
        const p = await pengajuanTerkunci(k, id);
        if (p.status !== "diajukan") throw new GalatPersetujuan("Pengajuan ini tidak sedang menunggu persetujuan.", 409);
        const j = JENIS[p.jenis];
        const d = j && (await dokumenTerkunci(k, p.jenis, p.ref_id));
        if (!d || !d.aktif) throw new GalatPersetujuan("Dokumennya sudah dihapus atau dibatalkan. Kembalikan ke operator.", 409);

        const baris = j.baris(d).filter((b) => b.bruto > 0 || b.netto > 0);
        if (!baris.length) throw new GalatPersetujuan("Dokumen tidak punya transaksi bernilai.", 409);

        const tahun = tahunJakarta();
        const { rows } = await k.query(
          `INSERT INTO bku_urut (tahun, terakhir) VALUES ($1, $2)
           ON CONFLICT (tahun) DO UPDATE SET terakhir = bku_urut.terakhir + $2, diubah_pada = now()
           RETURNING terakhir`,
          [tahun, baris.length],
        );
        const awal = rows[0].terakhir - baris.length + 1;
        const kodeAkun = String((j.kodeAkun ? j.kodeAkun() : d.isian?.kode_akun) || "").slice(0, 50);

        const nomor = [];
        const tercetak = {};
        for (const [i, b] of baris.entries()) {
          const n = awal + i;
          nomor.push(nomorBku(n));
          await k.query(
            `INSERT INTO bku (tahun, nomor, pengajuan_id, jenis, ref_id, bidang, kunci_isian, kode_akun,
                              uraian, bruto, pajak, netto, disetujui_oleh)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
            [tahun, n, p.id, p.jenis, p.ref_id, p.bidang, b.kunci, kodeAkun,
              String(b.uraian || d.uraian_ringkas || "").slice(0, 500), b.bruto, b.pajak, b.netto, op.nama],
          );
          if (b.kunci) tercetak[b.kunci] = nomorBku(n);
        }
        await tulisNomor(k, j, d, tercetak);
        await k.query(
          `UPDATE pengajuan_spj SET status = 'disetujui', catatan = '', diputus_oleh = $2, diputus_pada = now(),
                  riwayat = riwayat || $3::jsonb WHERE id = $1`,
          [id, op.nama, jejak(op.nama, "disetujui", `BKU ${nomor.join(", ")}`)],
        );
        return { id, status: "disetujui", tahun, nomor };
      });
    } catch (err) {
      if (err instanceof GalatPersetujuan) throw err;
      siap = false;
    }
  }
  const p = memPengajuan.find((x) => x.id === Number(id));
  if (!p) throw new GalatPersetujuan("Pengajuan tidak ditemukan.", 404);
  if (p.status !== "diajukan") throw new GalatPersetujuan("Pengajuan ini tidak sedang menunggu persetujuan.", 409);
  const j = JENIS[p.jenis];
  const d = j && (await ambilDokumenMem(p.jenis, p.ref_id));
  if (!d || !d.aktif) throw new GalatPersetujuan("Dokumennya sudah dihapus atau dibatalkan. Kembalikan ke operator.", 409);
  const baris = j.baris(d).filter((b) => b.bruto > 0 || b.netto > 0);
  if (!baris.length) throw new GalatPersetujuan("Dokumen tidak punya transaksi bernilai.", 409);

  const tahun = tahunJakarta();
  const awal = (memBkuUrut[tahun] || 0) + 1;
  memBkuUrut[tahun] = awal + baris.length - 1;
  const kodeAkun = String((j.kodeAkun ? j.kodeAkun() : d.isian?.kode_akun || d.isian?.akun) || "").slice(0, 50);

  const nomor = [];
  for (const [i, b] of baris.entries()) {
    const n = awal + i;
    nomor.push(nomorBku(n));
    memBku.push({
      id: seqBku++,
      tahun,
      nomor: n,
      pengajuan_id: p.id,
      jenis: p.jenis,
      ref_id: p.ref_id,
      bidang: p.bidang,
      kunci_isian: b.kunci,
      kode_akun: kodeAkun,
      uraian: String(b.uraian || d.uraian_ringkas || "").slice(0, 500),
      bruto: Number(b.bruto) || 0,
      pajak: Number(b.pajak) || 0,
      netto: Number(b.netto) || 0,
      disetujui_oleh: op.nama,
      disetujui_pada: new Date().toISOString(),
      batal: false,
      alasan_batal: "",
      dibatalkan_oleh: "",
      dibatalkan_pada: null,
    });
  }
  p.status = "disetujui";
  p.catatan = "";
  p.diputus_oleh = op.nama;
  p.diputus_pada = new Date().toISOString();
  return { id: p.id, status: "disetujui", tahun, nomor };
}

// PPK membatalkan persetujuan (mis. ada kesalahan setelah disetujui).
// Nomor BKU-nya ditandai batal, tidak dipakai ulang, dan dihapus dari
// isian dokumen; pengajuan kembali ke operator.
async function batalkanPersetujuan(id, alasan, op) {
  if (siap) {
    try {
      return await dalamTransaksi(async (k) => {
        const p = await pengajuanTerkunci(k, id);
        if (p.status !== "disetujui") throw new GalatPersetujuan("Pengajuan ini belum disetujui.", 409);
        const j = JENIS[p.jenis];
        const { rows: dibatalkan } = await k.query(
          `UPDATE bku SET batal = true, alasan_batal = $2, dibatalkan_oleh = $3, dibatalkan_pada = now()
            WHERE pengajuan_id = $1 AND NOT batal RETURNING nomor, kunci_isian`,
          [id, alasan, op.nama],
        );
        const kunci = dibatalkan.map((b) => b.kunci_isian).filter(Boolean);
        if (j && kunci.length) {
          const d = await dokumenTerkunci(k, p.jenis, p.ref_id);
          if (d) await tulisNomor(k, j, d, Object.fromEntries(kunci.map((kc) => [kc, ""])));
        }
        const daftarNomor = dibatalkan.map((b) => nomorBku(b.nomor)).join(", ");
        await k.query(
          `UPDATE pengajuan_spj SET status = 'dikembalikan', catatan = $2, diputus_oleh = $3, diputus_pada = now(),
                  riwayat = riwayat || $4::jsonb WHERE id = $1`,
          [id, `Persetujuan dibatalkan: ${alasan}`, op.nama, jejak(op.nama, "persetujuan dibatalkan", `BKU ${daftarNomor} batal. ${alasan}`)],
        );
        return { id, status: "dikembalikan", nomorBatal: daftarNomor };
      });
    } catch (err) {
      if (err instanceof GalatPersetujuan) throw err;
      siap = false;
    }
  }
  const p = memPengajuan.find((x) => x.id === Number(id));
  if (!p) throw new GalatPersetujuan("Pengajuan tidak ditemukan.", 404);
  if (p.status !== "disetujui") throw new GalatPersetujuan("Pengajuan ini belum disetujui.", 409);
  const dibatalkan = memBku.filter((b) => b.pengajuan_id === p.id && !b.batal);
  for (const b of dibatalkan) {
    b.batal = true;
    b.alasan_batal = alasan;
    b.dibatalkan_oleh = op.nama;
    b.dibatalkan_pada = new Date().toISOString();
  }
  const daftarNomor = dibatalkan.map((b) => nomorBku(b.nomor)).join(", ");
  p.status = "dikembalikan";
  p.catatan = `Persetujuan dibatalkan: ${alasan}`;
  p.diputus_oleh = op.nama;
  p.diputus_pada = new Date().toISOString();
  return { id: p.id, status: "dikembalikan", nomorBatal: daftarNomor };
}

// Isi Buku BKU satu tahun. bidang null = semua bidang.
async function daftarBku({ tahun, bidang = null }) {
  if (siap) {
    try {
      const baris = await semuaBaris(
        `SELECT b.id, b.tahun, lpad(b.nomor::text, 5, '0') AS nomor, b.jenis, b.ref_id, b.bidang, b.kode_akun,
                b.uraian, b.bruto, b.pajak, b.netto, b.disetujui_oleh, b.disetujui_pada,
                b.batal, b.alasan_batal, b.dibatalkan_oleh, b.dibatalkan_pada
           FROM bku b
          WHERE b.tahun = $1 AND ($2::text IS NULL OR b.bidang = $2)
          ORDER BY b.nomor`,
        [Number(tahun), bidang],
      );
      return baris.map((b) => ({
        ...b,
        bruto: Number(b.bruto),
        pajak: Number(b.pajak),
        netto: Number(b.netto),
        label: JENIS[b.jenis]?.label || b.jenis,
      }));
    } catch {
      siap = false;
    }
  }
  return memBku
    .filter((b) => b.tahun === Number(tahun) && (!bidang || b.bidang === bidang))
    .sort((a, b) => a.nomor - b.nomor)
    .map((b) => ({
      ...b,
      nomor: nomorBku(b.nomor),
      label: JENIS[b.jenis]?.label || b.jenis,
    }));
}

async function satuPengajuan(id) {
  if (siap) {
    try {
      return await satuBaris("SELECT * FROM pengajuan_spj WHERE id = $1", [id]);
    } catch {
      siap = false;
    }
  }
  return memPengajuan.find((x) => x.id === Number(id)) || null;
}

module.exports = {
  GalatPersetujuan,
  pastikanSkema,
  sudahSiap: () => siap,
  daftarDokumen,
  statusDokumen,
  satuPengajuan,
  ajukan,
  tarik,
  kembalikan,
  setujui,
  batalkanPersetujuan,
  daftarBku,
};
