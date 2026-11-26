// =========================================================
// DATA CONTOH (DUMMY) PAGU DAN REALISASI ANGGARAN PER BIDANG
// =========================================================
//
// SEMENTARA, hanya untuk tampilan Dashboard. Angka di sini KARANGAN,
// bukan data DIPA/POK sebenarnya. Nanti diganti API dari server
// (mis. GET /api/kwitansi/anggaran) yang membaca tabel pagu per bidang
// di Postgres dan menjumlah realisasi dari SPBY yang tersimpan.
//
// Kode akun mengikuti akun SPBY Tata Usaha:
//   026.01.WA.2158.EBA.994.002.A.<akun>

export const URAIAN_AKUN = {
  524111: "Belanja Perjalanan Dinas Biasa",
  524113: "Belanja Perjalanan Dinas Dalam Kota",
  521119: "Belanja Barang Operasional Lainnya (konsumsi, fotokopi)",
  521811: "Belanja Barang Persediaan Konsumsi (keperluan perkantoran)",
  522119: "Belanja Langganan Daya dan Jasa Lainnya (langganan aplikasi)",
  523121: "Belanja Pemeliharaan Peralatan dan Mesin (BBM)",
  523129: "Belanja Pemeliharaan Peralatan dan Mesin Lainnya (servis kendaraan)",
  522141: "Belanja Sewa (sewa TV)",
};

// Per bidang: [kode akun, pagu, realisasi]. TU memegang belanja
// operasional Biro (BBM, servis, sewa, langganan, keperluan kantor).
const PER_BIDANG = {
  TU: [
    ["524111", 150_000_000, 104_300_000],
    ["524113", 60_000_000, 44_850_000],
    ["521119", 60_000_000, 49_125_000],
    ["521811", 120_000_000, 64_200_000],
    ["522119", 60_000_000, 41_400_000],
    ["523121", 48_000_000, 43_560_000],
    ["523129", 75_000_000, 38_900_000],
    ["522141", 36_000_000, 33_000_000],
  ],
  AKLAP: [
    ["524111", 200_000_000, 151_200_000],
    ["524113", 50_000_000, 33_450_000],
    ["521119", 35_000_000, 27_300_000],
  ],
  BMN: [
    ["524111", 220_000_000, 168_750_000],
    ["524113", 60_000_000, 46_800_000],
    ["521119", 35_000_000, 29_700_000],
  ],
  PA: [
    ["524111", 160_000_000, 109_600_000],
    ["524113", 40_000_000, 27_150_000],
    ["521119", 25_000_000, 17_850_000],
  ],
  PTUK: [
    ["524111", 120_000_000, 78_600_000],
    ["524113", 30_000_000, 19_050_000],
    ["521119", 25_000_000, 15_850_000],
  ],
};

// Pola penyerapan per bulan (Jan–Des, bulan berjalan November). Realisasi
// bulanan tiap bidang = total realisasinya dibagi menurut pola ini.
const POLA_BULANAN = [3.4, 5.3, 7.4, 8.1, 8.9, 8.5, 10.4, 9.6, 10.9, 11.5, 16.0, 0];

export const BIDANG_ANGGARAN = Object.keys(PER_BIDANG);

export const TAHUN_ANGGARAN = 2026;
export const KEGIATAN = "2158.EBA.994";

// Uang Persediaan dipegang Bendahara Pengeluaran untuk seluruh Biro.
export const UP_CONTOH = {
  besaran: 150_000_000, // UP yang diterima bendahara
  spbyBelumGup: 62_340_000, // sudah dibayar lewat SPBY, belum diganti (GUP)
  gupTerakhir: "2026-11-14",
};

// Akun milik satu bidang, atau gabungan semua bidang (bidang = null).
export function akunAnggaran(bidang) {
  const daftar = bidang ? [bidang] : BIDANG_ANGGARAN;
  const gabung = new Map();
  for (const b of daftar) {
    for (const [kode, pagu, realisasi] of PER_BIDANG[b] || []) {
      const x = gabung.get(kode) || { kode, uraian: URAIAN_AKUN[kode], pagu: 0, realisasi: 0 };
      x.pagu += pagu;
      x.realisasi += realisasi;
      gabung.set(kode, x);
    }
  }
  return [...gabung.values()];
}

export function realisasiBulanan(bidang) {
  const total = akunAnggaran(bidang).reduce((a, x) => a + x.realisasi, 0);
  const jumlahPola = POLA_BULANAN.reduce((a, x) => a + x, 0);
  const bulanan = POLA_BULANAN.map((p) => Math.round((total * p) / jumlahPola / 1000) * 1000);
  // Selisih pembulatan ditaruh di bulan berjalan supaya jumlahnya pas.
  const selisih = total - bulanan.reduce((a, x) => a + x, 0);
  bulanan[10] += selisih;
  return bulanan;
}

// Ringkasan per bidang untuk pemantauan bendahara/admin.
export function ringkasPerBidang() {
  return BIDANG_ANGGARAN.map((b) => {
    const akun = akunAnggaran(b);
    return {
      bidang: b,
      pagu: akun.reduce((a, x) => a + x.pagu, 0),
      realisasi: akun.reduce((a, x) => a + x.realisasi, 0),
    };
  });
}
