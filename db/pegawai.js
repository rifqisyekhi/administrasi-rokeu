// =========================================================
// AKSES DATA PEGAWAI (BACA-SAJA)
// =========================================================
//
// Tabel `pegawai` milik bot SisKA / Master Data (:8006). Repo ini
// HANYA MEMBACA: login dengan nomor WA, daftar peserta, dan Kepala
// Biro. Jangan menambah fungsi yang mengubah atau menghapus tabel
// pegawai di sini.

const { satuBaris, semuaBaris } = require("./kolam");
const { tanpaGelar } = require("../features/tanpaGelar");

const KOLOM = `
  id, no_wa, nip, nama, jabatan, sub_unit, email,
  kategori_pegawai, foto_profil, atasan_nip
`;

// `nama` tanpa gelar; nama lengkap dari Master Data tetap ada di
// `nama_lengkap` (dipakai mencocokkan daftar operator lama di .env).
function keBentukLama(b) {
  if (!b) return null;

  return { ...b, _id: b.id, nama: tanpaGelar(b.nama), nama_lengkap: b.nama };
}

// Seluruh pegawai, urut nama.
async function semua() {
  const baris = await semuaBaris(`SELECT ${KOLOM} FROM pegawai ORDER BY nama`);

  return baris.map(keBentukLama);
}

// Cari pegawai lewat nomor WA. Cocok PERSIS dengan bentuk 62… atau
// bentuk lokalnya 0…, bukan pencocokan sebagian: nomor yang beda satu
// digit adalah orang yang berbeda.
async function satuPerWaAtauNol(digits) {
  const d = String(digits || "");

  if (!d) return null;

  const varian = [d];

  if (d.startsWith("62")) varian.push(`0${d.slice(2)}`);

  return keBentukLama(
    await satuBaris(
      `SELECT ${KOLOM} FROM pegawai WHERE no_wa = ANY($1::text[]) LIMIT 1`,
      [varian],
    ),
  );
}

// Satu pegawai lewat id (dipakai pemeriksaan ulang peran tiap permintaan).
async function satuPerId(id) {
  const n = Number(id);

  if (!Number.isInteger(n) || n <= 0) return null;

  return keBentukLama(await satuBaris(`SELECT ${KOLOM} FROM pegawai WHERE id = $1`, [n]));
}

module.exports = {
  tanpaGelar,
  semua,
  satuPerWaAtauNol,
  satuPerId,
};
