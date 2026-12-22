// =========================================================
// DATA CONTOH & UTILITAS — PENGATURAN ADMIN ANGGARAN
// =========================================================
//
// Semua data di sini hanyalah data contoh untuk purwarupa tampilan
// (bukan data DIPA/POK, rekanan, atau rekening asli).

export const TAHUN_PILIHAN = ["2027", "2026", "2025"];
export const DAFTAR_BAGIAN = ["TU", "AKLAP", "BMN", "PA", "PTUK"];

export const KATEGORI_REKANAN = [
  "Restoran / Katering",
  "ATK & Peralatan",
  "Servis & Bengkel",
  "Penyedia Daring / Aplikasi",
  "Percetakan / Fotokopi",
  "Lainnya",
];

export const DATA_AKUN_AWAL = [
  {
    id: 1,
    mak: "2158.EBA.994.002.A.521119",
    kodeAkun: "521119",
    uraian: "Belanja Barang Operasional Lainnya",
    sumber: "RM",
    pagu: 180_000_000,
    realisasi: 158_400_000,
    blokir: 5_000_000,
    alokasi: { TU: 60_000_000, AKLAP: 35_000_000, BMN: 35_000_000, PA: 25_000_000, PTUK: 25_000_000 },
  },
  {
    id: 2,
    mak: "2158.EBA.994.002.A.521811",
    kodeAkun: "521811",
    uraian: "Belanja Barang Persediaan Barang Konsumsi",
    sumber: "RM",
    pagu: 120_000_000,
    realisasi: 74_200_000,
    blokir: 0,
    alokasi: { TU: 120_000_000 },
  },
  {
    id: 3,
    mak: "2158.EBA.994.002.A.522119",
    kodeAkun: "522119",
    uraian: "Belanja Langganan Daya dan Jasa Lainnya",
    sumber: "RM",
    pagu: 60_000_000,
    realisasi: 41_400_000,
    blokir: 0,
    alokasi: { TU: 60_000_000 },
  },
  {
    id: 4,
    mak: "2158.EBA.994.002.A.522141",
    kodeAkun: "522141",
    uraian: "Belanja Sewa",
    sumber: "PNBP",
    pagu: 45_000_000,
    realisasi: 39_600_000,
    blokir: 0,
    alokasi: { TU: 45_000_000 },
  },
  {
    id: 5,
    mak: "2158.EBA.994.002.A.523121",
    kodeAkun: "523121",
    uraian: "Belanja Pemeliharaan Peralatan dan Mesin",
    sumber: "RM",
    pagu: 123_000_000,
    realisasi: 82_460_000,
    blokir: 10_000_000,
    alokasi: { TU: 100_000_000, BMN: 23_000_000 },
  },
  {
    id: 6,
    mak: "2158.EBA.994.002.A.524111",
    kodeAkun: "524111",
    uraian: "Belanja Perjalanan Dinas Biasa",
    sumber: "RM",
    pagu: 640_000_000,
    realisasi: 412_500_000,
    blokir: 30_000_000,
    alokasi: { TU: 120_000_000, AKLAP: 160_000_000, BMN: 170_000_000, PA: 110_000_000, PTUK: 80_000_000 },
  },
  {
    id: 7,
    mak: "2158.EBA.994.002.A.524113",
    kodeAkun: "524113",
    uraian: "Belanja Perjalanan Dinas Dalam Kota",
    sumber: "PNBP",
    pagu: 182_000_000,
    realisasi: 114_300_000,
    blokir: 0,
    alokasi: { TU: 50_000_000, AKLAP: 40_000_000, BMN: 42_000_000 },
  },
];

export const RIWAYAT_POK_AWAL = [
  {
    id: 102,
    jenis: "FA",
    berkas: "FA_Detail_BiroKeu_2026-12-14.xlsx",
    tanggalData: "2026-12-14",
    waktuUnggah: "14 Des 2026, 09.15",
    oleh: "Admin Biro",
    baris: 7,
    total: 922_860_000,
    status: "Aktif",
  },
  {
    id: 101,
    jenis: "POK",
    berkas: "POK_Revisi2_TA2026_SAKTI.xlsx",
    tanggalData: "2026-12-01",
    waktuUnggah: "1 Des 2026, 14.30",
    oleh: "Admin Biro",
    baris: 7,
    total: 1_350_000_000,
    status: "Aktif",
  },
  {
    id: 100,
    jenis: "POK",
    berkas: "POK_Awal_TA2026_SAKTI.xlsx",
    tanggalData: "2026-01-12",
    waktuUnggah: "12 Jan 2026, 10.05",
    oleh: "Admin Biro",
    baris: 7,
    total: 1_290_000_000,
    status: "Arsip",
  },
];

export const DATA_REKANAN_AWAL = [
  {
    id: 1,
    nama: "RM Sari Rasa Nusantara",
    kategori: "Restoran / Katering",
    npwp: "01.234.567.8-012.000",
    bank: "BRI",
    rekening: "0123-01-004567-30-1",
    atasNama: "CV Sari Rasa Nusantara",
    alamat: "Jl. Gatot Subroto Kav. 10, Jakarta Selatan",
    status: "Aktif",
  },
  {
    id: 2,
    nama: "CV Prima Karya Perkasa",
    kategori: "ATK & Peralatan",
    npwp: "02.345.678.9-015.000",
    bank: "Mandiri",
    rekening: "124-00-0987654-3",
    atasNama: "CV Prima Karya Perkasa",
    alamat: "Jl. Prof. Dr. Satrio No. 22, Jakarta Selatan",
    status: "Aktif",
  },
  {
    id: 3,
    nama: "Bengkel Resmi Nusantara Motor",
    kategori: "Servis & Bengkel",
    npwp: "03.456.789.0-018.000",
    bank: "BNI",
    rekening: "0456789012",
    atasNama: "PT Nusantara Otomotif Sejahtera",
    alamat: "Jl. MT Haryono No. 15, Jakarta Timur",
    status: "Aktif",
  },
  {
    id: 4,
    nama: "Percetakan Sinar Grafika",
    kategori: "Percetakan / Fotokopi",
    npwp: "04.567.890.1-021.000",
    bank: "BRI",
    rekening: "0334-01-009988-50-2",
    atasNama: "Sinar Grafika Mandiri",
    alamat: "Jl. Tebet Raya No. 48, Jakarta Selatan",
    status: "Aktif",
  },
  {
    id: 5,
    nama: "Penyedia Layanan Cloud Contoh",
    kategori: "Penyedia Daring / Aplikasi",
    npwp: "",
    bank: "Kartu Kredit Pemerintah",
    rekening: "-",
    atasNama: "Penyedia Daring",
    alamat: "Layanan Daring Internasional",
    status: "Nonaktif",
  },
];

export const BATAS_GUP_AWAL = {
  rm: {
    sumber: "RM",
    judul: "Rupiah Murni (RM)",
    totalUp: 150_000_000,
    terpakaiContoh: 94_500_000,
    minimalPersenGup: 50,
    ambangPeringatan: 80,
    maksPerSpby: 50_000_000,
    hariPengingat: 25,
    catatan: "Revolving GUP RM minimal 50% terpakai paling lambat 1 bulan sekali.",
  },
  pnbp: {
    sumber: "PNBP",
    judul: "PNBP (Penerimaan Negara Bukan Pajak)",
    totalUp: 60_000_000,
    terpakaiContoh: 31_200_000,
    minimalPersenGup: 50,
    ambangPeringatan: 80,
    maksPerSpby: 25_000_000,
    hariPengingat: 25,
    catatan: "Mengikuti batas pencairan maksimal MP PNBP yang tersedia di SAKTI.",
  },
};

export const RIWAYAT_GUP_AWAL = [
  {
    id: 201,
    waktu: "10 Des 2026, 11.20",
    oleh: "Admin Biro",
    sumber: "RM",
    ringkasan: "Total UP Rp 150 jt • Min. GUP 50% • Maks. SPBY Rp 50 jt",
  },
  {
    id: 200,
    waktu: "10 Des 2026, 11.22",
    oleh: "Admin Biro",
    sumber: "PNBP",
    ringkasan: "Total UP Rp 60 jt • Min. GUP 50% • Maks. SPBY Rp 25 jt",
  },
];

export const kelasKartu = "bg-white rounded-3xl border border-mist shadow-2xs p-5";
export const kelasInput =
  "w-full rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/10 transition-all";

export const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
export const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
export const persen = (a, b) => (b > 0 ? (a / b) * 100 : 0);
export const fmtPersen = (p) => `${p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

export function singkat(n) {
  const v = Number(n) || 0;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  if (v >= 1e9) return `${f(v / 1e9)} M`;
  if (v >= 1e6) return `${f(v / 1e6)} jt`;
  if (v >= 1e3) return `${f(v / 1e3)} rb`;
  return String(v);
}

export function ukuranBerkas(byte) {
  const b = Number(byte) || 0;
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

export function waktuSekarangLabel() {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

export const totalAlokasiAkun = (alokasi = {}) =>
  Object.values(alokasi).reduce((a, v) => a + (Number(v) || 0), 0);
