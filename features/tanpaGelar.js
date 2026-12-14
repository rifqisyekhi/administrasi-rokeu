// =========================================================
// NAMA TANPA GELAR
// =========================================================
//
// Dipakai saat membaca nama dari Master Data (db/pegawai.js) dan untuk
// nama penanda tangan di semua PDF Administrasi Rokeu.

// Nama di Master Data memuat gelar ("Nama, S.E., M.M.", "Nama. S.Pd.").
// Administrasi Rokeu memakai nama TANPA gelar: gelar selalu ditulis di
// belakang, dipisah koma (atau titik + spasi sebelum gelar seperti
// "S.Pd."). Singkatan nama di depan ("M. Nama") bukan gelar, tidak dibuang.
function tanpaGelar(nama) {
  let n = String(nama ?? "").trim();
  const koma = n.indexOf(",");
  if (koma > 0) n = n.slice(0, koma);
  // "Nama. S.Pd." / "Nama. A.Md." — titik + spasi + singkatan gelar di akhir.
  // Gelar selalu bertitik di dalam ("S.Pd.", "A.Md."), jadi nama seperti
  // "Andi M. Sutrisno" tidak ikut terpotong.
  n = n.replace(/\.\s+(?:[SMD]\.|A\.?Md\.?|Ir\.|Dr\.)[A-Za-z.]*(?:\s+[A-Z][A-Za-z]*\.[A-Za-z.]*)*\s*$/, "");
  return n.replace(/[\s.,]+$/, "").trim();
}

module.exports = { tanpaGelar };
