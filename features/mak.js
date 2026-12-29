// =========================================================
// KODE ANGGARAN LENGKAP (SUBKOMPONEN + AKUN)
// =========================================================
//
//   026.01.WA.2158.EBA.956.051.A.521211
//   └ awalan ┘└──  subkomponen ──┘└akun┘
//
// Isian SPJ menyimpannya dengan dua cara: satu teks lengkap di `akun`, atau
// terpisah di `kegiatan` dan `kode_akun`. Data lama di `kegiatan` hanya
// sampai "2158.EBA.994"; PDF selalu mencetaknya dengan ".002.A".
// Versi SQL-nya ada di db/spj.js; keduanya harus sama.

const AWALAN = "026.01.WA";
const BAWAAN = "2158.EBA.994.002.A";
const POLA_SUBKOMPONEN = /^2158(?:\.[A-Z0-9]{2,5}){3}\.[A-Z0-9]{1,4}$/;

const tanpaAwalan = (v) => String(v || "").trim().toUpperCase().replace(/^026\.01\.WA\./, "");

// `kegiatan` → kode sampai subkomponen.
function subkomponenDari(kegiatan) {
  const k = tanpaAwalan(kegiatan);
  if (POLA_SUBKOMPONEN.test(k)) return k;
  return /^\d{4}\.[A-Z0-9]{2,5}\.[A-Z0-9]{2,5}$/.test(k) ? `${k}.002.A` : BAWAAN;
}

// Isian SPJ → { subkomponen, kode_akun }; kode_akun "" kalau tidak diisi.
function bacaAkun(isian) {
  const i = isian && typeof isian === "object" ? isian : {};
  const kode = [i.akun_kode, i.kode_akun, i.akun].map((v) => /\b5\d{5}\b/.exec(String(v || ""))?.[0]).find(Boolean) || "";
  const penuh = /(\d{4}(?:\.[A-Z0-9]{2,5}){3}\.[A-Z0-9]{1,4})\.5\d{5}/.exec(String(i.akun || ""));
  return { subkomponen: penuh ? penuh[1] : subkomponenDari(i.kegiatan), kode_akun: kode };
}

// Akun lengkap di kwitansi. Kode yang bentuknya lain dicetak apa adanya.
function akunLengkap(kegiatan, kodeAkun) {
  const k = String(kegiatan || "").trim() || BAWAAN;
  const a = String(kodeAkun || "").trim();
  const depan = /^\d{3}\./.test(k) ? k : `${AWALAN}.${POLA_SUBKOMPONEN.test(k) ? k : `${k}.002.A`}`;
  return a ? `${depan}.${a}` : depan;
}

// "Kegiatan, Output, MAK" di SPBY hanya sampai 2158.EBA.994, seperti contoh Tata Usaha.
function kegiatanSpby(kegiatan) {
  const k = tanpaAwalan(kegiatan);
  return POLA_SUBKOMPONEN.test(k) ? k.split(".").slice(0, 3).join(".") : kegiatan;
}

const labelAkun = ({ subkomponen, kode_akun }) =>
  subkomponen ? `${subkomponen.replace(/^2158\./, "")}.${kode_akun}` : String(kode_akun || "");

// Uang muka lama belum punya subkomponen: cukup kode akunnya yang sama.
function akunCocok(um, spj) {
  const a = String(um.kode_akun || "").trim();
  const b = String(spj.kode_akun || "").trim();
  if (a && b && a !== b) return false;
  return !um.subkomponen || !spj.subkomponen || um.subkomponen === spj.subkomponen;
}

// Satu uang muka bisa berisi beberapa akun: SPJ cukup cocok dengan salah satunya.
const akunUm = (um) => (um.rincian?.length ? um.rincian : [um]);
const akunDalamUm = (um, spj) => akunUm(um).some((r) => akunCocok(r, spj));
const labelUm = (um) => [...new Set(akunUm(um).map(labelAkun))].join(", ");
// Uang muka lama tanpa subkomponen: tampilkan 6 angka akunnya saja.
const labelSpjUm = (um, spj) => (akunUm(um).some((r) => r.subkomponen) ? labelAkun(spj) : spj.kode_akun);

module.exports = { AWALAN, BAWAAN, POLA_SUBKOMPONEN, tanpaAwalan, bacaAkun, akunLengkap, kegiatanSpby, labelAkun, akunCocok, akunDalamUm, labelUm, labelSpjUm };
