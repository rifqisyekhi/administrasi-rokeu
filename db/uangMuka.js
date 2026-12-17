// =========================================================
// AKSES DATA UANG MUKA & TAUTAN SPJ
// =========================================================
//
// Menggunakan Postgres jika tersambung. Jika server lokal berjalan tanpa
// Postgres, otomatis memakai penyimpanan memori sementara (RAM) sehingga
// data tidak pernah masuk ke repo/GitHub dan otomatis terhapus saat
// server lokal dimatikan.

const fs = require("fs");
const path = require("path");
const { kueri, satuBaris, semuaBaris } = require("./kolam");

const BERKAS_SKEMA = path.join(__dirname, "018-uang-muka.sql");

const KOLOM = `
  u.id, u.bidang, u.tahun, to_char(u.tanggal, 'YYYY-MM-DD') AS tanggal,
  u.kode_akun, u.keperluan, u.nominal::bigint AS nominal, u.status, u.catatan_ppk,
  u.dibuat_oleh, u.diajukan_pada, u.diputus_oleh, u.diputus_pada, u.riwayat,
  u.dibuat_pada, u.diubah_pada,
  COALESCE((SELECT SUM(s.nilai) FROM uang_muka_spj s WHERE s.uang_muka_id = u.id), 0)::bigint AS total_spj,
  COALESCE((SELECT COUNT(*) FROM uang_muka_spj s WHERE s.uang_muka_id = u.id), 0)::int AS jumlah_spj
`;

let siap = false;
let seqUm = 1;
let seqSpj = 1;
const memUm = [];
const memSpj = [];

async function pastikanSkema() {
  try {
    await kueri(await fs.promises.readFile(BERKAS_SKEMA, "utf8"));
    siap = true;
    console.log("[UANG MUKA] Tabel uang_muka & uang_muka_spj siap.");
  } catch (err) {
    siap = false;
    console.warn("[UANG MUKA] Postgres tidak aktif, memakai memori lokal sementara:", err?.message || err);
  }
  return siap;
}

const jejak = (oleh, aksi, catatan = "") => [{ waktu: new Date().toISOString(), oleh, aksi, catatan }];

function ringkasMem(u) {
  const spj = memSpj.filter((s) => s.uang_muka_id === u.id);
  const total_spj = spj.reduce((a, s) => a + (Number(s.nilai) || 0), 0);
  return { ...u, total_spj, jumlah_spj: spj.length };
}

async function daftar({ bidang = null, tahun = null } = {}) {
  if (siap) {
    try {
      return await semuaBaris(
        `SELECT ${KOLOM} FROM uang_muka u
          WHERE ($1::text IS NULL OR u.bidang = $1)
            AND ($2::int IS NULL OR u.tahun = $2)
          ORDER BY u.tanggal DESC, u.id DESC`,
        [bidang || null, tahun ? Number(tahun) : null],
      );
    } catch {
      siap = false;
    }
  }
  return memUm
    .filter((u) => (!bidang || u.bidang === bidang) && (!tahun || u.tahun === Number(tahun)))
    .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id - a.id)
    .map(ringkasMem);
}

async function satu(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return null;
  if (siap) {
    try {
      const um = await satuBaris(`SELECT ${KOLOM} FROM uang_muka u WHERE u.id = $1`, [n]);
      if (!um) return null;
      const spj = await semuaBaris(
        `SELECT id, uang_muka_id, jenis, ref_id, uraian, nilai::bigint AS nilai, dibuat_oleh, dibuat_pada
         FROM uang_muka_spj WHERE uang_muka_id = $1 ORDER BY id DESC`,
        [n],
      );
      return { ...um, spj };
    } catch {
      siap = false;
    }
  }
  const um = memUm.find((u) => u.id === n);
  if (!um) return null;
  const spj = memSpj.filter((s) => s.uang_muka_id === n).sort((a, b) => b.id - a.id);
  return { ...ringkasMem(um), spj };
}

async function buat({ bidang, tahun, tanggal, kode_akun, keperluan, nominal, oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `INSERT INTO uang_muka (bidang, tahun, tanggal, kode_akun, keperluan, nominal, dibuat_oleh, riwayat)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [bidang, Number(tahun), tanggal, kode_akun, keperluan, Number(nominal), oleh, JSON.stringify(jejak(oleh, "dibuat"))],
      );
    } catch {
      siap = false;
    }
  }
  const now = new Date().toISOString();
  const baru = {
    id: seqUm++,
    bidang,
    tahun: Number(tahun),
    tanggal,
    kode_akun,
    keperluan,
    nominal: Number(nominal),
    status: "draft",
    catatan_ppk: "",
    dibuat_oleh: oleh,
    diajukan_pada: null,
    diputus_oleh: "",
    diputus_pada: null,
    riwayat: jejak(oleh, "dibuat"),
    dibuat_pada: now,
    diubah_pada: now,
  };
  memUm.push(baru);
  return { id: baru.id };
}

async function ubah(id, { tanggal, kode_akun, keperluan, nominal, oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE uang_muka SET
           tanggal = $2, kode_akun = $3, keperluan = $4, nominal = $5,
           riwayat = riwayat || $6::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING id`,
        [Number(id), tanggal, kode_akun, keperluan, Number(nominal), JSON.stringify(jejak(oleh, "diubah"))],
      );
    } catch {
      siap = false;
    }
  }
  const u = memUm.find((x) => x.id === Number(id));
  if (!u) return null;
  Object.assign(u, { tanggal, kode_akun, keperluan, nominal: Number(nominal), diubah_pada: new Date().toISOString() });
  u.riwayat.push(...jejak(oleh, "diubah"));
  return { id: u.id };
}

async function ajukan(id, { oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE uang_muka SET
           status = 'diajukan', catatan_ppk = '', diajukan_pada = now(),
           riwayat = riwayat || $2::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING id`,
        [Number(id), JSON.stringify(jejak(oleh, "diajukan ke PPK"))],
      );
    } catch {
      siap = false;
    }
  }
  const u = memUm.find((x) => x.id === Number(id));
  if (!u) return null;
  u.status = "diajukan";
  u.catatan_ppk = "";
  u.diajukan_pada = new Date().toISOString();
  u.diubah_pada = new Date().toISOString();
  u.riwayat.push(...jejak(oleh, "diajukan ke PPK"));
  return { id: u.id };
}

async function tarik(id, { oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE uang_muka SET
           status = 'draft',
           riwayat = riwayat || $2::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING id`,
        [Number(id), JSON.stringify(jejak(oleh, "ditarik oleh operator"))],
      );
    } catch {
      siap = false;
    }
  }
  const u = memUm.find((x) => x.id === Number(id));
  if (!u) return null;
  u.status = "draft";
  u.diubah_pada = new Date().toISOString();
  u.riwayat.push(...jejak(oleh, "ditarik oleh operator"));
  return { id: u.id };
}

async function putus(id, { status, catatan, oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE uang_muka SET
           status = $2, catatan_ppk = $3, diputus_oleh = $4, diputus_pada = now(),
           riwayat = riwayat || $5::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING id`,
        [Number(id), status, catatan || "", oleh, JSON.stringify(jejak(oleh, status, catatan || ""))],
      );
    } catch {
      siap = false;
    }
  }
  const u = memUm.find((x) => x.id === Number(id));
  if (!u) return null;
  u.status = status;
  u.catatan_ppk = catatan || "";
  u.diputus_oleh = oleh;
  u.diputus_pada = new Date().toISOString();
  u.diubah_pada = new Date().toISOString();
  u.riwayat.push(...jejak(oleh, status, catatan || ""));
  return { id: u.id };
}

async function cairkan(id, { oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE uang_muka SET
           status = 'cair',
           riwayat = riwayat || $2::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING id`,
        [Number(id), JSON.stringify(jejak(oleh, "dicairkan oleh bendahara"))],
      );
    } catch {
      siap = false;
    }
  }
  const u = memUm.find((x) => x.id === Number(id));
  if (!u) return null;
  u.status = "cair";
  u.diubah_pada = new Date().toISOString();
  u.riwayat.push(...jejak(oleh, "dicairkan oleh bendahara"));
  return { id: u.id };
}

async function selesaikan(id, { oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `UPDATE uang_muka SET
           status = 'selesai',
           riwayat = riwayat || $2::jsonb, diubah_pada = now()
         WHERE id = $1
         RETURNING id`,
        [Number(id), JSON.stringify(jejak(oleh, "diselesaikan (pertanggungjawaban SPJ)"))],
      );
    } catch {
      siap = false;
    }
  }
  const u = memUm.find((x) => x.id === Number(id));
  if (!u) return null;
  u.status = "selesai";
  u.diubah_pada = new Date().toISOString();
  u.riwayat.push(...jejak(oleh, "diselesaikan (pertanggungjawaban SPJ)"));
  return { id: u.id };
}

async function hapus(id) {
  if (siap) {
    try {
      const { rowCount } = await kueri("DELETE FROM uang_muka WHERE id = $1", [Number(id)]);
      return rowCount > 0;
    } catch {
      siap = false;
    }
  }
  const idx = memUm.findIndex((x) => x.id === Number(id));
  if (idx < 0) return false;
  memUm.splice(idx, 1);
  return true;
}

async function tambahSpj({ uang_muka_id, jenis, ref_id, uraian, nilai, oleh }) {
  if (siap) {
    try {
      return await satuBaris(
        `INSERT INTO uang_muka_spj (uang_muka_id, jenis, ref_id, uraian, nilai, dibuat_oleh)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING *`,
        [Number(uang_muka_id), jenis, Number(ref_id), uraian, Number(nilai), oleh],
      );
    } catch {
      siap = false;
    }
  }
  const item = {
    id: seqSpj++,
    uang_muka_id: Number(uang_muka_id),
    jenis,
    ref_id: Number(ref_id),
    uraian,
    nilai: Number(nilai),
    dibuat_oleh: oleh,
    dibuat_pada: new Date().toISOString(),
  };
  memSpj.push(item);
  return item;
}

async function lepasSpj(uang_muka_id, spj_id) {
  if (siap) {
    try {
      const { rowCount } = await kueri(
        "DELETE FROM uang_muka_spj WHERE id = $1 AND uang_muka_id = $2",
        [Number(spj_id), Number(uang_muka_id)],
      );
      return rowCount > 0;
    } catch {
      siap = false;
    }
  }
  const idx = memSpj.findIndex((s) => s.id === Number(spj_id) && s.uang_muka_id === Number(uang_muka_id));
  if (idx < 0) return false;
  memSpj.splice(idx, 1);
  return true;
}

const SUMBER_SPJ = [
  {
    jenis: "perjalanan-dinas",
    label: "Perjalanan Dinas",
    sql: `SELECT 'perjalanan-dinas'::text AS jenis, id AS ref_id, to_char(tanggal_kembali, 'YYYY-MM-DD') AS tanggal,
                 COALESCE(NULLIF(maksud, ''), 'Perjalanan dinas ' || kota_tujuan) AS uraian, total::bigint AS nilai
          FROM perjalanan_dinas WHERE status = 'aktif' AND bidang = $1`,
  },
  {
    jenis: "konsumsi",
    label: "Konsumsi",
    sql: `SELECT 'konsumsi'::text AS jenis, id AS ref_id, to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal,
                 nama_kegiatan AS uraian, total::bigint AS nilai
          FROM konsumsi WHERE status = 'aktif' AND bidang = $1`,
  },
  {
    jenis: "fotokopi",
    label: "Fotokopi / Sewa",
    sql: `SELECT 'fotokopi'::text AS jenis, id AS ref_id, to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal,
                 nama_kegiatan AS uraian, total::bigint AS nilai
          FROM fotokopi WHERE status = 'aktif' AND bidang = $1`,
  },
  {
    jenis: "langganan-aplikasi",
    label: "Langganan Aplikasi",
    sql: `SELECT 'langganan-aplikasi'::text AS jenis, id AS ref_id, to_char(tanggal_bayar, 'YYYY-MM-DD') AS tanggal,
                 'Langganan ' || nama_aplikasi AS uraian, total::bigint AS nilai
          FROM langganan_aplikasi WHERE status = 'aktif' AND bidang = $1`,
  },
  {
    jenis: "bbm-kepala-biro",
    label: "BBM Kepala Biro",
    sql: `SELECT 'bbm-kepala-biro'::text AS jenis, id AS ref_id, to_char(tanggal_bayar, 'YYYY-MM-DD') AS tanggal,
                 COALESCE(NULLIF(keperluan, ''), 'BBM ' || jenis_bbm) AS uraian, total::bigint AS nilai
          FROM bbm_kepala_biro WHERE status = 'aktif' AND bidang = $1`,
  },
  {
    jenis: "spby-umum",
    label: "SPBY Umum",
    sql: `SELECT jenis, id AS ref_id, to_char(tanggal, 'YYYY-MM-DD') AS tanggal,
                 uraian, total::bigint AS nilai
          FROM spby_umum WHERE bidang = $1`,
  },
  {
    jenis: "honor-narasumber",
    label: "Honor Narasumber / Tim",
    sql: `SELECT 'honor-narasumber'::text AS jenis, id AS ref_id, to_char(tanggal_kegiatan, 'YYYY-MM-DD') AS tanggal,
                 nama_kegiatan AS uraian, total::bigint AS nilai
          FROM honor_narasumber WHERE status = 'aktif' AND bidang = $1`,
  },
];

async function spjTersedia(bidang) {
  let terpakai = memSpj.map((s) => ({ jenis: s.jenis, ref_id: s.ref_id }));
  if (siap) {
    try {
      terpakai = await semuaBaris("SELECT jenis, ref_id FROM uang_muka_spj");
    } catch {
      // Gunakan memSpj
    }
  }
  const kunciTerpakai = new Set(terpakai.map((t) => `${t.jenis}:${t.ref_id}`));
  const hasil = [];
  for (const s of SUMBER_SPJ) {
    try {
      const baris = await semuaBaris(s.sql, [bidang]);
      for (const b of baris) {
        if (!kunciTerpakai.has(`${b.jenis}:${b.ref_id}`)) {
          hasil.push({ ...b, label_jenis: s.label });
        }
      }
    } catch {
      // Tabel belum tersedia — lewati
    }
  }
  try {
    const dbHonor = require("./honorNarasumber");
    if (!dbHonor.sudahSiap()) {
      const daftarHonor = await dbHonor.daftar({ bidang, status: "aktif" });
      for (const h of daftarHonor) {
        if (!kunciTerpakai.has(`honor-narasumber:${h.id}`)) {
          hasil.push({
            jenis: "honor-narasumber",
            ref_id: h.id,
            uraian: h.nama_kegiatan,
            tanggal: h.tanggal_kegiatan,
            nilai: Number(h.total || 0),
            label_jenis: "Honor Tim/Narasumber",
          });
        }
      }
    }
  } catch {
    // Lewati jika modul honor belum tersedia
  }
  return hasil.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
}

module.exports = {
  pastikanSkema,
  sudahSiap: () => siap,
  daftar,
  satu,
  buat,
  ubah,
  ajukan,
  tarik,
  putus,
  cairkan,
  selesaikan,
  hapus,
  tambahSpj,
  lepasSpj,
  spjTersedia,
};
