// =========================================================
// DATA CONTOH (DUMMY) — DASHBOARD BENDAHARA
// =========================================================
//
// Dipakai BerandaBendahara.jsx HANYA kalau API tidak menjawab (misalnya
// pratinjau tanpa login) atau pagu tahun ini belum diisi admin. Kartu yang
// memakainya diberi tanda "Data contoh". Semua nama dan angka KARANGAN.
//
// Bentuknya SAMA dengan jawaban API asli:
//   UANG_MUKA_CONTOH = GET /api/kwitansi/uang-muka?tahun=  (db/uangMuka.js, KOLOM)
//   PAGU_CONTOH      = GET /api/kwitansi/pagu?tahun=       (db/paguAnggaran.js, ringkasAnggaran)
//
// Hasil yang diharapkan di Dashboard (daftar cek):
//   Siap dicairkan: 44, 45, 46, 47 → 4 uang muka, Rp 13.860.000
//   Selisih SPJ belum beres: 40 kurang bayar 1.250.000, 41 lebih bayar
//     500.000, 42 nihil. 43 sudah cair tapi belum ada SPJ, jadi tidak ikut.
//   Posisi uang muka: 10 uang muka, Rp 45.060.000. 39 (dikembalikan) dan
//     49 (draft) tidak dihitung.
//   Rekap per bidang (dicairkan · belum dibayar · belum dikembalikan · status):
//     TU 2.500.000 · — · — · Belum SPJ (43)
//     AKLAP 3.000.000 · — · — · Lunas (38 selesai)
//     PTUK 6.000.000 · — · 500.000 · Belum lunas (41)
//     PA 8.000.000 · 1.250.000 · — · Belum lunas (40)
//     BMN 4.200.000 · — · — · Lunas (42 nihil)

const TAHUN = 2026;

function uangMuka({ id, bidang, tanggal, kode_akun, keperluan, nominal, status, total_spj = 0, jumlah_spj = 0, catatan_ppk = "" }) {
  const operator = `Operator Contoh ${bidang}`;
  const diajukan = status !== "draft";
  const diputus = ["disetujui", "cair", "selesai", "dikembalikan"].includes(status);
  return {
    id,
    bidang,
    tahun: TAHUN,
    tanggal,
    kode_akun,
    keperluan,
    nominal,
    status,
    catatan_ppk,
    dibuat_oleh: operator,
    diajukan_oleh: diajukan ? operator : "",
    diajukan_id: null,
    diajukan_pada: diajukan ? `${tanggal}T01:15:00.000Z` : null,
    diputus_oleh: diputus ? "PPK Contoh" : "",
    diputus_pada: diputus ? `${tanggal}T02:40:00.000Z` : null,
    riwayat: [],
    dibuat_pada: `${tanggal}T01:00:00.000Z`,
    diubah_pada: `${tanggal}T06:05:00.000Z`,
    total_spj,
    jumlah_spj,
  };
}

export const UANG_MUKA_CONTOH = [
  // --- Menunggu PPK ---
  uangMuka({ id: 48, bidang: "PA", tanggal: "2026-12-19", kode_akun: "521119", keperluan: "Bimbingan teknis aplikasi SAKTI", nominal: 7_500_000, status: "diajukan" }),
  // --- Siap dicairkan (disetujui PPK) ---
  uangMuka({ id: 47, bidang: "AKLAP", tanggal: "2026-12-18", kode_akun: "524111", keperluan: "Rekonsiliasi data realisasi anggaran", nominal: 3_420_000, status: "disetujui" }),
  uangMuka({ id: 46, bidang: "TU", tanggal: "2026-12-17", kode_akun: "521119", keperluan: "Konsumsi rapat pimpinan akhir tahun", nominal: 1_710_000, status: "disetujui" }),
  uangMuka({ id: 45, bidang: "BMN", tanggal: "2026-12-16", kode_akun: "524111", keperluan: "Inventarisasi BMN di unit pelaksana teknis", nominal: 5_130_000, status: "disetujui" }),
  uangMuka({ id: 44, bidang: "PA", tanggal: "2026-12-15", kode_akun: "521119", keperluan: "Rapat koordinasi penyusunan laporan keuangan semester II", nominal: 3_600_000, status: "disetujui" }),
  // --- Sudah cair ---
  uangMuka({ id: 43, bidang: "TU", tanggal: "2026-12-09", kode_akun: "523129", keperluan: "Pemeliharaan kendaraan dinas operasional", nominal: 2_500_000, status: "cair" }),
  uangMuka({ id: 42, bidang: "BMN", tanggal: "2026-12-05", kode_akun: "524111", keperluan: "Verifikasi usulan penghapusan BMN", nominal: 4_200_000, status: "cair", total_spj: 4_200_000, jumlah_spj: 1 }),
  uangMuka({ id: 41, bidang: "PTUK", tanggal: "2026-12-04", kode_akun: "524111", keperluan: "Sosialisasi tata kelola perbendaharaan", nominal: 6_000_000, status: "cair", total_spj: 5_500_000, jumlah_spj: 1 }),
  uangMuka({ id: 40, bidang: "PA", tanggal: "2026-12-02", kode_akun: "524111", keperluan: "Monitoring pelaksanaan anggaran daerah", nominal: 8_000_000, status: "cair", total_spj: 9_250_000, jumlah_spj: 1 }),
  // --- Selesai ---
  uangMuka({ id: 38, bidang: "AKLAP", tanggal: "2026-11-18", kode_akun: "521119", keperluan: "Penyusunan laporan keuangan triwulan III", nominal: 3_000_000, status: "selesai", total_spj: 2_750_000, jumlah_spj: 1 }),
  // --- Tidak dihitung ---
  uangMuka({ id: 39, bidang: "PTUK", tanggal: "2026-11-25", kode_akun: "521119", keperluan: "Konsumsi rapat evaluasi", nominal: 1_200_000, status: "dikembalikan", catatan_ppk: "Lengkapi rincian biaya." }),
  uangMuka({ id: 49, bidang: "TU", tanggal: "2026-12-20", kode_akun: "521111", keperluan: "Pembelian alat tulis kantor", nominal: 900_000, status: "draft" }),
];

// Sisa = pagu − realisasi − uang muka berjalan (diajukan, disetujui, cair;
// dikurangi SPJ yang sudah terhubung), sama dengan server.
const PER_BIDANG = [
  { bidang: "TU", pagu: 612_000_000, realisasi: 468_250_000, uangMuka: 4_210_000 },
  { bidang: "AKLAP", pagu: 236_000_000, realisasi: 172_300_000, uangMuka: 3_420_000 },
  { bidang: "PTUK", pagu: 254_000_000, realisasi: 171_905_000, uangMuka: 500_000 },
  { bidang: "PA", pagu: 298_000_000, realisasi: 201_480_000, uangMuka: 11_100_000 },
  { bidang: "BMN", pagu: 209_000_000, realisasi: 130_700_000, uangMuka: 5_130_000 },
].map((b) => ({ ...b, sisa: b.pagu - b.realisasi - b.uangMuka }));

const jumlah = (kolom) => PER_BIDANG.reduce((a, b) => a + b[kolom], 0);

export const PAGU_CONTOH = {
  tahun: TAHUN,
  bidang: null,
  pagu: jumlah("pagu"),
  realisasi: jumlah("realisasi"),
  uangMuka: jumlah("uangMuka"),
  sisa: jumlah("sisa"),
  akun: [], // tidak dipakai Dashboard Bendahara
  perBidang: PER_BIDANG,
  // Realisasi SPJ per bulan, Jan–Des. Jumlahnya sama dengan `realisasi`.
  bulanan: [
    25_300_000, 78_800_000, 104_300_000, 95_300_000, 116_700_000, 100_800_000,
    85_800_000, 123_900_000, 113_300_000, 140_400_000, 126_795_000, 33_240_000,
  ],
};
