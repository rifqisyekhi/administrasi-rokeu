// =========================================================
// PENANDA TANGAN TETAP DI PDF (PPK DAN BENDAHARA)
// =========================================================
//
// Nama dan NIP diambil dari pegawai yang berperan PPK / Bendahara di
// halaman Kelola Akses (nama & NIP dari Master Data). Kalau lebih dari
// satu orang berperan sama, dipakai yang aksesnya terakhir disimpan.
// KWITANSI_PPK_* / KWITANSI_BENDAHARA_* di .env hanya cadangan selama
// peran itu belum diberikan ke siapa pun.
//
// Pembuat PDF membaca `pejabat` secara sinkron, jadi objeknya satu dan
// isinya disegarkan middleware sebelum tiap permintaan (cache 30 detik).

const dbAkses = require("../db/aksesAdministrasi");
const { tanpaGelar } = require("./tanpaGelar");

const CACHE_MS = 30 * 1000;
const rapi = (nama, nip) => ({ nama: tanpaGelar(nama), nip: String(nip ?? "").replace(/\s+/g, "") });
const dariEnv = (peran) =>
  rapi(process.env[`KWITANSI_${peran.toUpperCase()}_NAMA`], process.env[`KWITANSI_${peran.toUpperCase()}_NIP`]);

const pejabat = { ppk: dariEnv("ppk"), bendahara: dariEnv("bendahara") };
let waktu = 0;

async function segarkan() {
  if (Date.now() - waktu < CACHE_MS) return;
  const baris = await dbAkses.penandaTangan();
  for (const peran of ["ppk", "bendahara"]) {
    const p = baris.find((b) => b.peran === peran);
    pejabat[peran] = p ? rapi(p.nama, p.nip) : dariEnv(peran);
  }
  waktu = Date.now();
}

// Gagal membaca database: nama terakhir yang diketahui tetap dipakai dan
// dicoba lagi di permintaan berikutnya.
async function segarkanPejabat(req, res, next) {
  try {
    await segarkan();
  } catch (err) {
    console.error("[PEJABAT] Gagal membaca PPK/bendahara dari Kelola Akses:", err?.message || err);
  }
  next();
}

// Dipanggil setelah akses diubah, supaya PDF berikutnya langsung ikut.
const lupakanPejabat = () => {
  waktu = 0;
};

module.exports = { pejabat, segarkanPejabat, lupakanPejabat };
