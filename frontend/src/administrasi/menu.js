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

import { AppWindow, Award, ClipboardList, Coffee, FilePenLine, Fuel, MonitorCog, PackageOpen, Plane, Printer, ScrollText, Wallet, Wrench } from "lucide-react";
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
    keterangan: "Ajukan uang muka ke PPK dengan cek sisa pagu dan hubungkan SPJ.",
    Halaman: UangMuka,
  },
  {
    slug: "rekap-sptb",
    label: "Rekap SPTB",
    Ikon: ClipboardList,
    keterangan: "Rekap Surat Pernyataan Tanggung Jawab Belanja (SPTB) per bidang.",
    Halaman: RekapSptb,
  },
].map((m) => ({ ...m, path: jalur(m.slug) }));

// Menu yang tampil untuk akun ini. Penolakan sebenarnya ada di server.
export const menuUntuk = (operator) =>
  MENU_ADMINISTRASI.filter((m) => !m.khususBidang || operator.peran !== "operator" || operator.bidang === m.khususBidang);
