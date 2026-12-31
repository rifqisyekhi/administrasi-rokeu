// =========================================================
// DAFTAR FITUR ADMINISTRASI ROKEU
// =========================================================
//
// Satu baris = satu menu sidebar + satu route /administrasi/<slug>/*.
// Halaman tiap fitur ada di folder ./fitur/<slug>/index.jsx dan mengatur
// sub-halamannya sendiri (daftar, form baru, ubah) dengan <Routes>.
//
// Anak magang cukup mengerjakan folder fiturnya; baris di sini sudah
// tersambung. Fitur baru: tambah folder + satu baris di bawah. nginx tidak
// perlu diubah — :8005 sudah meneruskan semua /administrasi/....

import { AppWindow, Award, Banknote, ClipboardList, Coffee, FilePenLine, FileUp, Fuel, MonitorCog, PackageOpen, Plane, Printer, ScrollText, Wallet, Wrench } from "lucide-react";
import { jalur } from "./jalur";
import SuratTugas from "./fitur/surat-tugas";
import PerjalananDinas from "./fitur/perjalanan-dinas";
import LanggananAplikasi from "./fitur/langganan-aplikasi";
import Fotokopi from "./fitur/fotokopi";
import BbmKepalaBiro from "./fitur/bbm-kepala-biro";
import Konsumsi from "./fitur/konsumsi";
import PeralatanKantor from "./fitur/peralatan-kantor";
import ServisKendaraan from "./fitur/servis-kendaraan";
import PemeliharaanKomputer from "./fitur/pemeliharaan-komputer";
import SpbyManual from "./fitur/spby-manual";
import UangMuka from "./fitur/uang-muka";
import HonorNarasumber from "./fitur/honor-narasumber";
import RekapSptb from "./fitur/rekap-sptb";
import BukuKas from "./fitur/buku-kas";
import UnggahPok from "./fitur/unggah-pok";

export const MENU_ADMINISTRASI = [
  {
    slug: "surat-tugas",
    label: "Surat Tugas",
    Ikon: ScrollText,
    keterangan: "Tahap 1 perjalanan dinas: surat tugas dan pegawai yang ditugaskan.",
    Halaman: SuratTugas,
  },
  {
    slug: "perjalanan-dinas",
    label: "Perjalanan Dinas",
    Ikon: Plane,
    keterangan: "Tahap 2 dari surat tugas: SPBY, kwitansi, rincian, SPD, dan nominatif.",
    Halaman: PerjalananDinas,
  },
  {
    slug: "langganan-aplikasi",
    label: "Langganan Aplikasi",
    Ikon: AppWindow,
    pisah: true,
    keterangan: "SPBY dan kwitansi pembayaran langganan aplikasi/layanan daring.",
    Halaman: LanggananAplikasi,
  },
  {
    slug: "fotokopi",
    label: "Fotokopi",
    Ikon: Printer,
    keterangan: "SPBY dan kwitansi jasa fotokopi dan penggandaan.",
    Halaman: Fotokopi,
  },
  {
    slug: "bbm-kepala-biro",
    label: "BBM Kepala Biro",
    Ikon: Fuel,
    keterangan: "SPBY dan kwitansi pembelian bahan bakar kendaraan Kepala Biro.",
    Halaman: BbmKepalaBiro,
  },
  {
    slug: "konsumsi",
    label: "Konsumsi",
    Ikon: Coffee,
    keterangan: "SPBY dan kwitansi pembelian konsumsi rapat/kegiatan.",
    Halaman: Konsumsi,
  },
  {
    slug: "peralatan-kantor",
    label: "Peralatan Kantor",
    Ikon: PackageOpen,
    keterangan: "SPBY pembelian peralatan kantor, tanpa rincian barang.",
    Halaman: PeralatanKantor,
  },
  {
    slug: "servis-kendaraan",
    label: "Servis Kendaraan",
    Ikon: Wrench,
    keterangan: "SPBY servis mobil dan motor dinas dari WhatsApp dan web.",
    Halaman: ServisKendaraan,
    // Operator bidang lain tidak melihat menu ini; admin dan bendahara tetap.
    khususBidang: "TU",
  },
  {
    slug: "pemeliharaan-komputer",
    label: "Pemeliharaan Komputer",
    Ikon: MonitorCog,
    keterangan: "SPBY biaya pemeliharaan komputer, laptop, dan printer.",
    Halaman: PemeliharaanKomputer,
  },
  {
    slug: "spby-manual",
    label: "SPBY Manual",
    Ikon: FilePenLine,
    pisah: true,
    keterangan: "Satu SPBY yang semua isinya diketik sendiri.",
    Halaman: SpbyManual,
  },
  {
    slug: "honor-narasumber",
    label: "Honor Tim / Narasumber",
    Ikon: Award,
    keterangan: "SPBY, kwitansi, dan daftar nominatif honorarium.",
    Halaman: HonorNarasumber,
  },
  {
    slug: "uang-muka",
    label: "Uang Muka",
    Ikon: Wallet,
    pisah: true,
    keterangan: "Pengajuan, persetujuan, pencairan, dan SPJ uang muka.",
    peran: ["operator", "ppk", "bendahara", "admin"],
    Halaman: UangMuka,
  },
  {
    slug: "rekap-sptb",
    label: "Rekap SPTB",
    Ikon: ClipboardList,
    keterangan: "Rekap Surat Pernyataan Tanggung Jawab Belanja (SPTB) per bidang.",
    peran: ["operator", "ppk", "bendahara", "admin"],
    Halaman: RekapSptb,
  },
  {
    slug: "buku-kas",
    label: "Buku Kas",
    Ikon: Banknote,
    pisah: true,
    keterangan: "Uang keluar dan masuk Bendahara: pencairan uang muka, selisih, UP, dan GUP.",
    // Pemantau juga berperan bendahara: ikut melihat, tanpa tombol catat.
    peran: ["bendahara"],
    Halaman: BukuKas,
  },
  {
    slug: "unggah-pok",
    label: "Pagu Anggaran",
    Ikon: FileUp,
    pisah: true,
    keterangan: "Pagu per bidang, subkomponen, dan akun.",
    peran: ["admin"],
    Halaman: UnggahPok,
  },
].map((m) => ({ ...m, path: jalur(m.slug) }));

// Satu halaman /administrasi/persetujuan, beda tugas tiap peran: operator
// mengajukan, PPK menyetujui, Bendahara membaca Buku BKU, lainnya memantau.
export const namaPersetujuan = (operator) =>
  operator.peran === "operator"
    ? "Pengajuan ke PPK"
    : operator.peran === "ppk"
      ? "Persetujuan PPK"
      : operator.peran === "bendahara" && !operator.pemantau
        ? "Buku BKU"
        : "Pantau Persetujuan";

// Menu yang tampil untuk akun ini. Penolakan sebenarnya ada di server.
// Fitur tanpa `peran` = pembuatan SPJ: hanya operator (membuat) dan admin
// (membetulkan). PPK dan Bendahara membuka dokumennya dari Persetujuan.
// Pemantau melihat semua fitur SPJ, hanya baca.
const PERAN_SPJ = ["operator", "admin"];
// Menu SPJ dilipat jadi satu grup "Data SPJ" di sidebar dan Dashboard admin.
export const menuSpj = (m) => !m.peran;
export const menuUntuk = (operator) =>
  MENU_ADMINISTRASI.filter(
    (m) =>
      ((m.peran || PERAN_SPJ).includes(operator.peran) || (operator.pemantau && !m.peran)) &&
      (!m.khususBidang || operator.peran !== "operator" || operator.bidang === m.khususBidang),
  );

// Sidebar operator (dan pemantau) mengikuti urutan kerja: uang muka dan
// pengajuan, lalu SPJ, lalu laporan. SPJ baru yang belum ditulis di sini
// tetap tampil di akhir kelompok "Buat SPJ".
const KELOMPOK_OPERATOR = [
  { judul: "Uang muka & pengajuan", isi: ["uang-muka", "persetujuan"] },
  { judul: "Perjalanan dinas", isi: ["surat-tugas", "perjalanan-dinas"] },
  {
    judul: "Buat SPJ",
    isi: [
      "konsumsi", "fotokopi", "peralatan-kantor", "langganan-aplikasi", "honor-narasumber",
      "pemeliharaan-komputer", "servis-kendaraan", "bbm-kepala-biro", "spby-manual",
    ],
    sisanya: true,
  },
  { judul: "Laporan", isi: ["rekap-sptb", "buku-kas"] },
];
// `judul` hanya ada di menu pertama tiap kelompok.
export const susunOperator = (daftar) => {
  const tercantum = KELOMPOK_OPERATOR.flatMap((k) => k.isi);
  return KELOMPOK_OPERATOR.flatMap(({ judul, isi, sisanya }) =>
    [
      ...isi.map((slug) => daftar.find((m) => m.slug === slug)).filter(Boolean),
      ...(sisanya ? daftar.filter((m) => !tercantum.includes(m.slug)) : []),
    ].map((m, i) => ({ ...m, pisah: false, judul: i === 0 ? judul : undefined })),
  );
};
