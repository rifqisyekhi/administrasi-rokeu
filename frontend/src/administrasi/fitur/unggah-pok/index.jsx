import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  SlidersHorizontal,
  Split,
  Store,
  X,
} from "lucide-react";
import {
  BATAS_GUP_AWAL,
  DATA_AKUN_AWAL,
  DATA_REKANAN_AWAL,
  RIWAYAT_GUP_AWAL,
  RIWAYAT_POK_AWAL,
  TAHUN_PILIHAN,
} from "./dataContoh";
import TabPokFa from "./TabPokFa";
import TabBagiAkun from "./TabBagiAkun";
import TabRekanan from "./TabRekanan";
import TabBatasGup from "./TabBatasGup";

// =========================================================
// PENGATURAN ANGGARAN & MASTER ADMIN (KHUSUS ADMIN)
// =========================================================
//
// Menampung 4 kebutuhan utama peran Admin dalam satu halaman bertab:
//   1. Unggah POK & FA Detail
//   2. Membagi akun anggaran per bagian (TU, AKLAP, BMN, PA, PTUK)
//   3. Data rekanan / penyedia
//   4. Mengatur batas GUP RM dan PNBP
//
// Seluruh data masih berupa data contoh untuk purwarupa tampilan.

const TAB_ADMIN = [
  { kode: "pok", nomor: "1", label: "Unggah POK & FA Detail", ket: "Data anggaran setahun", Ikon: FileSpreadsheet },
  { kode: "bagi-akun", nomor: "2", label: "Petakan Akun ke Bagian", ket: "PA, AKLAP, BMN, TU, PTUK", Ikon: Split },
  { kode: "batas-gup", nomor: "3", label: "Atur Batas GUP", ket: "RM dan PNBP", Ikon: SlidersHorizontal },
  { kode: "rekanan", nomor: "4", label: "Data Rekanan / Penyedia", ket: "Vendor, NPWP & rekening", Ikon: Store },
];

export default function UnggahPok({ operator }) {
  const [tahun, setTahun] = useState("2026");
  const [tabAktif, setTabAktif] = useState("pok");
  const [daftarAkun, setDaftarAkun] = useState(DATA_AKUN_AWAL);
  const [riwayatPok, setRiwayatPok] = useState(RIWAYAT_POK_AWAL);
  const [rekanan, setRekanan] = useState(DATA_REKANAN_AWAL);
  const [batasGup, setBatasGup] = useState(BATAS_GUP_AWAL);
  const [riwayatGup, setRiwayatGup] = useState(RIWAYAT_GUP_AWAL);
  const [kabar, setKabar] = useState(null);

  const modePratinjauBukanAdmin = operator?.peran !== "admin";

  const tampilKabar = (teks, jenis = "sukses") => {
    setKabar({ teks, jenis });
  };

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="w-6 h-6 text-brand shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
                Pengaturan Anggaran &amp; Master Admin
              </h1>
              <p className="text-xs text-slate-500 font-medium truncate">
                Unggah POK &amp; FA Detail, pembagian akun per bagian, data rekanan, dan batas GUP RM/PNBP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="pilih-tahun-pok" className="text-xs font-bold text-slate-500">
              TA
            </label>
            <select
              id="pilih-tahun-pok"
              value={tahun}
              onChange={(e) => setTahun(e.target.value)}
              className="rounded-xl border border-mist bg-paper px-3 py-2 text-sm font-bold text-navy outline-none focus:border-brand tabular-nums"
            >
              {TAHUN_PILIHAN.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {modePratinjauBukanAdmin && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Mode pratinjau desain Admin (memakai data contoh). Nanti saat sudah terhubung ke server, halaman ini
              hanya bisa dibuka oleh akun dengan peran Admin.
            </span>
          </div>
        )}

        {/* Navigasi 4 Fitur Khusus Admin (semua tampil penuh tanpa geser samping) */}
        <nav aria-label="Menu pengaturan admin" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {TAB_ADMIN.map((t) => {
            const aktif = tabAktif === t.kode;
            const Ikon = t.Ikon;
            return (
              <button
                key={t.kode}
                type="button"
                onClick={() => {
                  setTabAktif(t.kode);
                  setKabar(null);
                }}
                className={`text-left rounded-2xl border p-3.5 flex items-center gap-3 transition-all cursor-pointer min-w-0 ${
                  aktif
                    ? "bg-navy text-white border-navy shadow-md"
                    : "bg-white text-navy border-mist hover:border-brand/50 shadow-2xs"
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    aktif ? "bg-white/15 text-white" : "bg-brand/10 text-brand"
                  }`}
                >
                  <Ikon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-extrabold truncate">
                    {t.nomor}. {t.label}
                  </span>
                  <span className={`block text-[11px] truncate mt-0.5 ${aktif ? "text-white/80" : "text-slate-500"}`}>
                    {t.ket}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Notifikasi aksi */}
        {kabar && (
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
              kabar.jenis === "galat"
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-700"
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {kabar.jenis === "galat" ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words">{kabar.teks}</span>
            </div>
            <button
              type="button"
              onClick={() => setKabar(null)}
              aria-label="Tutup pemberitahuan"
              className="p-1 rounded-lg hover:bg-white/60 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Isi tab aktif */}
        {tabAktif === "pok" && (
          <TabPokFa
            tahun={tahun}
            operator={operator}
            daftarAkun={daftarAkun}
            riwayat={riwayatPok}
            setRiwayat={setRiwayatPok}
            tampilKabar={tampilKabar}
          />
        )}

        {tabAktif === "bagi-akun" && (
          <TabBagiAkun
            daftarAkun={daftarAkun}
            setDaftarAkun={setDaftarAkun}
            tampilKabar={tampilKabar}
          />
        )}

        {tabAktif === "rekanan" && (
          <TabRekanan
            rekanan={rekanan}
            setRekanan={setRekanan}
            tampilKabar={tampilKabar}
          />
        )}

        {tabAktif === "batas-gup" && (
          <TabBatasGup
            operator={operator}
            batasGup={batasGup}
            setBatasGup={setBatasGup}
            riwayatGup={riwayatGup}
            setRiwayatGup={setRiwayatGup}
            tampilKabar={tampilKabar}
          />
        )}
      </main>
    </div>
  );
}
