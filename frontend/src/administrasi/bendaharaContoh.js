// =========================================================
// DATA CONTOH (DUMMY) — DASHBOARD BENDAHARA
// =========================================================
//
// SEMENTARA, hanya untuk tampilan Dashboard Bendahara (BerandaBendahara.jsx).
// Semua nama, nomor, dan angka di sini KARANGAN, bukan data asli.
//
// Bentuk tiap baris SAMA dengan jawaban API asli, supaya nanti cukup
// mengganti sumber datanya:
//   PERJALANAN_CONTOH  = GET /api/kwitansi/perjalanan
//                        (db/perjalananDinas.js, KOLOM_RINGKAS)
//   PERSETUJUAN_CONTOH = GET /api/kwitansi/persetujuan, hanya baris
//                        jenis "perjalanan-dinas" (db/persetujuan.js,
//                        daftarDokumen). Perjalanan yang dibatalkan
//                        tidak ikut, sama seperti API asli.
//
// Hasil yang diharapkan di Dashboard Bendahara (dipakai sebagai daftar cek):
//   Antrean pencairan (luar kota, aktif, tahap uang muka):
//     9001, 9002, 9003, 9012
//   Penyelesaian selisih (tahap selesai, ada uang muka, SPJ disetujui PPK):
//     9004 kurang bayar 1.250.000
//     9005 lebih bayar    500.000
//     9006 nihil
//   Tidak boleh muncul di keduanya:
//     9007 SPJ masih menunggu PPK, 9008 SPJ dikembalikan PPK,
//     9009 dalam kota, 9010 dibatalkan, 9011 tanpa uang muka

const JABATAN = "Pelaksana";

function perjalanan({
  id,
  bidang,
  jenis = "luar",
  status = "aktif",
  tahap,
  maksud,
  provinsi,
  kota_tujuan,
  tanggal_berangkat,
  tanggal_kembali,
  peserta,
  total,
  uang_muka,
  cara_bayar = "tunai",
  alasan_batal = "",
  tanggal_batal = null,
  dibatalkan_oleh = "",
  jumlah_pembatalan = 0,
  peserta_batal = 0,
}) {
  const operator = `Operator Contoh ${bidang}`;
  return {
    id,
    bidang,
    status,
    nomor_nota_dinas: `ND-CONTOH/${id}/2026`,
    jenis,
    maksud,
    provinsi,
    kota_tujuan,
    tanggal_berangkat,
    tanggal_kembali,
    jumlah_peserta: peserta.length,
    nama_peserta: peserta.join(", "),
    total,
    uang_muka,
    surat_tugas_id: null,
    alasan_batal,
    tahap,
    cara_bayar,
    tanggal_batal,
    dibatalkan_oleh,
    dibuat_oleh: operator,
    diubah_oleh: operator,
    dibuat_pada: `${tanggal_berangkat}T02:00:00.000Z`,
    diubah_pada: `${tanggal_berangkat}T02:00:00.000Z`,
    jumlah_pembatalan,
    peserta_batal,
    daftar_peserta: peserta.map((nama) => ({ nama, jabatan: JABATAN })),
  };
}

export const PERJALANAN_CONTOH = [
  // --- Antrean pencairan uang muka ---
  perjalanan({
    id: 9001, bidang: "PA", tahap: "uang_muka",
    maksud: "Koordinasi penyusunan laporan keuangan semester",
    provinsi: "Jawa Timur", kota_tujuan: "Surabaya",
    tanggal_berangkat: "2026-12-21", tanggal_kembali: "2026-12-23",
    peserta: ["Pegawai Contoh Satu", "Pegawai Contoh Dua"],
    total: 9_450_000, uang_muka: 3_600_000,
  }),
  perjalanan({
    id: 9002, bidang: "BMN", tahap: "uang_muka", cara_bayar: "transfer",
    maksud: "Inventarisasi BMN di unit pelaksana teknis",
    provinsi: "Sumatera Utara", kota_tujuan: "Medan",
    tanggal_berangkat: "2026-12-28", tanggal_kembali: "2026-12-30",
    peserta: ["Pegawai Contoh Tiga", "Pegawai Contoh Empat", "Pegawai Contoh Lima"],
    total: 14_200_000, uang_muka: 5_130_000,
  }),
  perjalanan({
    id: 9003, bidang: "TU", tahap: "uang_muka",
    maksud: "Pendampingan pengelolaan arsip",
    provinsi: "Sulawesi Selatan", kota_tujuan: "Makassar",
    tanggal_berangkat: "2026-12-22", tanggal_kembali: "2026-12-24",
    peserta: ["Pegawai Contoh Enam"],
    total: 6_850_000, uang_muka: 1_710_000,
  }),
  // Satu peserta sudah dibatalkan sebagian; sisa 2 peserta tetap berangkat.
  perjalanan({
    id: 9012, bidang: "PA", tahap: "uang_muka",
    maksud: "Rekonsiliasi data realisasi anggaran",
    provinsi: "Kalimantan Barat", kota_tujuan: "Pontianak",
    tanggal_berangkat: "2026-12-29", tanggal_kembali: "2026-12-31",
    peserta: ["Pegawai Contoh Tujuh", "Pegawai Contoh Delapan"],
    total: 8_900_000, uang_muka: 3_420_000,
    jumlah_pembatalan: 1, peserta_batal: 1,
  }),

  // --- Penyelesaian selisih (SPJ sudah disetujui PPK) ---
  // Angka sama dengan contoh kasus di dokumen proses bisnis (bagian 9).
  perjalanan({
    id: 9004, bidang: "PA", tahap: "selesai",
    maksud: "Monitoring pelaksanaan anggaran daerah",
    provinsi: "Kalimantan Timur", kota_tujuan: "Balikpapan",
    tanggal_berangkat: "2026-11-09", tanggal_kembali: "2026-11-12",
    peserta: ["Pegawai Contoh Satu", "Pegawai Contoh Dua", "Pegawai Contoh Sembilan", "Pegawai Contoh Sepuluh"],
    total: 16_250_000, uang_muka: 15_000_000,
  }),
  perjalanan({
    id: 9005, bidang: "PTUK", tahap: "selesai",
    maksud: "Sosialisasi tata kelola perbendaharaan (kegiatan dipersingkat)",
    provinsi: "DI Yogyakarta", kota_tujuan: "Yogyakarta",
    tanggal_berangkat: "2026-11-16", tanggal_kembali: "2026-11-17",
    peserta: ["Pegawai Contoh Sebelas", "Pegawai Contoh Dua Belas"],
    total: 4_300_000, uang_muka: 4_800_000,
  }),
  perjalanan({
    id: 9006, bidang: "BMN", tahap: "selesai",
    maksud: "Verifikasi usulan penghapusan BMN",
    provinsi: "Jawa Barat", kota_tujuan: "Bandung",
    tanggal_berangkat: "2026-11-23", tanggal_kembali: "2026-11-24",
    peserta: ["Pegawai Contoh Tiga"],
    total: 3_900_000, uang_muka: 3_900_000,
  }),

  // --- Tidak boleh muncul di antrean maupun selisih ---
  perjalanan({
    id: 9007, bidang: "TU", tahap: "selesai",
    maksud: "Koordinasi pengadaan barang persediaan",
    provinsi: "Jawa Tengah", kota_tujuan: "Semarang",
    tanggal_berangkat: "2026-12-01", tanggal_kembali: "2026-12-03",
    peserta: ["Pegawai Contoh Enam", "Pegawai Contoh Tiga Belas"],
    total: 7_600_000, uang_muka: 2_400_000,
  }),
  perjalanan({
    id: 9008, bidang: "AKLAP", tahap: "selesai",
    maksud: "Asistensi penyusunan laporan keuangan",
    provinsi: "Sumatera Barat", kota_tujuan: "Padang",
    tanggal_berangkat: "2026-12-07", tanggal_kembali: "2026-12-09",
    peserta: ["Pegawai Contoh Empat Belas", "Pegawai Contoh Lima Belas"],
    total: 8_150_000, uang_muka: 2_700_000,
  }),
  perjalanan({
    id: 9009, bidang: "AKLAP", jenis: "dalam", tahap: "selesai",
    maksud: "Rapat koordinasi di kantor pusat",
    provinsi: "DKI Jakarta", kota_tujuan: "Jakarta",
    tanggal_berangkat: "2026-12-10", tanggal_kembali: "2026-12-10",
    peserta: ["Pegawai Contoh Empat Belas"],
    total: 600_000, uang_muka: 0,
  }),
  perjalanan({
    id: 9010, bidang: "PTUK", status: "dibatalkan", tahap: "uang_muka",
    maksud: "Bimbingan teknis aplikasi keuangan",
    provinsi: "Sumatera Selatan", kota_tujuan: "Palembang",
    tanggal_berangkat: "2026-12-14", tanggal_kembali: "2026-12-16",
    peserta: ["Pegawai Contoh Sebelas"],
    total: 6_100_000, uang_muka: 1_710_000,
    alasan_batal: "Kegiatan ditunda", tanggal_batal: "2026-12-11", dibatalkan_oleh: "Operator Contoh PTUK",
  }),
  perjalanan({
    id: 9011, bidang: "TU", tahap: "selesai",
    maksud: "Pengambilan dokumen arsip",
    provinsi: "Riau", kota_tujuan: "Pekanbaru",
    tanggal_berangkat: "2026-11-02", tanggal_kembali: "2026-11-03",
    peserta: ["Pegawai Contoh Enam"],
    total: 5_200_000, uang_muka: 0,
  }),
];

// Status pengajuan ke PPK per perjalanan dinas. Yang tidak tercantum
// belum pernah diajukan (status "belum").
const PENGAJUAN = {
  9004: { pengajuan_id: 801, status: "disetujui", nomor_bku: "00012", diajukan_pada: "2026-11-13T03:00:00.000Z", diputus_pada: "2026-11-16T04:00:00.000Z" },
  9005: { pengajuan_id: 802, status: "disetujui", nomor_bku: "00015", diajukan_pada: "2026-11-18T03:00:00.000Z", diputus_pada: "2026-11-19T04:00:00.000Z" },
  9006: { pengajuan_id: 803, status: "disetujui", nomor_bku: "00018", diajukan_pada: "2026-11-25T03:00:00.000Z", diputus_pada: "2026-11-26T04:00:00.000Z" },
  9007: { pengajuan_id: 804, status: "diajukan", nomor_bku: null, diajukan_pada: "2026-12-04T03:00:00.000Z", diputus_pada: null },
  9008: { pengajuan_id: 805, status: "dikembalikan", nomor_bku: null, catatan: "Lampirkan bukti penginapan.", diajukan_pada: "2026-12-10T03:00:00.000Z", diputus_pada: "2026-12-11T04:00:00.000Z" },
  9009: { pengajuan_id: 806, status: "disetujui", nomor_bku: "00019", diajukan_pada: "2026-12-11T03:00:00.000Z", diputus_pada: "2026-12-11T06:00:00.000Z" },
  9011: { pengajuan_id: 807, status: "disetujui", nomor_bku: "00020", diajukan_pada: "2026-11-04T03:00:00.000Z", diputus_pada: "2026-11-05T04:00:00.000Z" },
};

const BELUM_SIAP = "Perjalanan dinas masih di tahap uang muka. Lanjutkan ke tahap selesai dulu.";

export const PERSETUJUAN_CONTOH = PERJALANAN_CONTOH.filter((p) => p.status === "aktif").map((p) => {
  const a = PENGAJUAN[p.id];
  const diputus = a && a.status !== "diajukan";
  const siap = p.tahap !== "uang_muka";
  return {
    jenis: "perjalanan-dinas",
    id: p.id,
    bidang: p.bidang,
    uraian: p.maksud || `Perjalanan dinas ${p.kota_tujuan}`,
    tanggal: p.tanggal_kembali,
    nilai: p.total,
    dibuat_oleh: p.dibuat_oleh,
    siap,
    pengajuan_id: a ? a.pengajuan_id : null,
    status: a ? a.status : "belum",
    catatan: a?.catatan || (a ? "" : null),
    diajukan_oleh: a ? p.dibuat_oleh : null,
    diajukan_pada: a ? a.diajukan_pada : null,
    diputus_oleh: a ? (diputus ? "PPK Contoh" : "") : null,
    diputus_pada: a ? a.diputus_pada : null,
    nomor_bku: a ? a.nomor_bku : null,
    label: "Perjalanan Dinas",
    belumSiap: siap ? "" : BELUM_SIAP,
  };
});
