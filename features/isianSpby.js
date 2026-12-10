// =========================================================
// PEMERIKSA ISIAN SPBY (BERSAMA)
// =========================================================
//
// Dipakai servis kendaraan dan SPBY tanpa rincian (spbyUmum.js).
// GalatKwitansi dioper dari `alat` supaya pesannya dibalas 400.

const { kompresFoto } = require("./spbyServisPdf");

const MAKS_BYTE_FOTO = 1024 * 1024; // per foto, sesudah dikompres browser
const BATAS_ANGKA = 1e12;

const teks = (v, n) => String(v ?? "").trim().slice(0, n);

// YYYY-MM-DD yang benar-benar ada di kalender.
function tanggalSah(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || ""));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

// Nominal rupiah bulat > 0; titik ribuan diterima.
function periksaNominal(v, nama, GalatKwitansi) {
  const mentah = String(v ?? "").trim();
  const n = /^[\d.]+$/.test(mentah) ? Number(mentah.replace(/\./g, "")) : 0;
  if (!Number.isSafeInteger(n) || n <= 0) throw new GalatKwitansi(`${nama} wajib diisi (lebih dari Rp 0).`);
  if (n > BATAS_ANGKA) throw new GalatKwitansi(`${nama} terlalu besar.`);
  return n;
}

// Foto form → [{jenis, nama, dataUrl}] JPEG yang sudah diputar sesuai EXIF
// dan diperkecil. `batas` = {jenis: jumlah maksimal}; foto yang sudah
// tersimpan (`tersimpan`) tidak dikompres lagi.
async function periksaFoto(mentah, { batas, tersimpan = [], GalatKwitansi }) {
  if (mentah === undefined || mentah === null) return [];
  if (!Array.isArray(mentah)) throw new GalatKwitansi("Format foto tidak dikenali.");
  const lama = new Set(tersimpan.map((f) => f.dataUrl));
  const jumlah = {};
  const hasil = [];
  for (const f of mentah) {
    const jenis = Object.hasOwn(batas, f?.jenis) ? f.jenis : "nota";
    const nama = teks(f?.nama, 150) || `Foto ${jenis}`;
    jumlah[jenis] = (jumlah[jenis] || 0) + 1;
    if (jumlah[jenis] > batas[jenis]) throw new GalatKwitansi(`Foto ${jenis} paling banyak ${batas[jenis]}.`);
    const dataUrl = String(f?.dataUrl || "");
    if (lama.has(dataUrl)) {
      hasil.push({ jenis, nama, dataUrl });
      continue;
    }
    const m = /^data:(image\/(?:jpe?g|png));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!m) throw new GalatKwitansi(`Foto "${nama}" harus gambar JPG atau PNG.`);
    if (Buffer.byteLength(m[2], "base64") > MAKS_BYTE_FOTO) throw new GalatKwitansi(`Foto "${nama}" terlalu besar (maksimal 1 MB).`);
    try {
      const jpeg = await kompresFoto(m[2], m[1]);
      const mime = jpeg[0] === 0x89 ? "image/png" : "image/jpeg";
      hasil.push({ jenis, nama, dataUrl: `data:${mime};base64,${jpeg.toString("base64")}` });
    } catch {
      throw new GalatKwitansi(`Foto "${nama}" rusak atau tidak bisa dibaca.`);
    }
  }
  return hasil;
}

const bufferFoto = (foto) => foto.map((f) => ({ buffer: Buffer.from(String(f.dataUrl).split(",")[1] || "", "base64") }));

module.exports = { teks, tanggalSah, periksaNominal, periksaFoto, bufferFoto };
