import { useState } from "react";
import { useLocation } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Landmark,
  SlidersHorizontal,
  Store,
  X,
} from "lucide-react";
import { TAHUN_PILIHAN } from "./dataContoh";
import TabPagu from "./TabPagu";
import { hariIni } from "../../bersama/alat";
import TabRekanan from "./TabRekanan";
import TabBatasGup from "./TabBatasGup";

// =========================================================
// PENGATURAN ANGGARAN & MASTER ADMIN (KHUSUS ADMIN)
// =========================================================
//
// Navigasi sub-menu ada di sidebar utama di bawah grup "Anggaran":
//   1. /administrasi/unggah-pok            → Pagu Anggaran (tersimpan di database)
//   2. /administrasi/unggah-pok/batas-gup  → Atur Batas GUP (tersimpan di database)
//   3. /administrasi/unggah-pok/rekanan    → Data Rekanan (tersimpan di database)

const INFO_HALAMAN = {
  pok: {
    judul: "Pagu Anggaran",
    ket: "Pagu per bidang, subkomponen, dan akun",
    Ikon: Landmark,
  },
  "batas-gup": {
    judul: "Atur Batas GUP",
    ket: "Batas nilai per pengajuan batch GUP ke SAKTI untuk sumber dana RM dan PNBP",
    Ikon: SlidersHorizontal,
  },
  rekanan: {
    judul: "Data Rekanan",
    ket: "Data referensi penyedia / vendor, NPWP, dan rekening penerima SPBY",
    Ikon: Store,
  },
};

export default function UnggahPok() {
  const { pathname } = useLocation();
  const segmen = pathname.replace(/\/$/, "").split("/").pop();
  const tabAktif = segmen in INFO_HALAMAN ? segmen : "pok";
  const halaman = INFO_HALAMAN[tabAktif];
  const IkonHalaman = halaman.Ikon;

  const [tahun, setTahun] = useState(() => hariIni().slice(0, 4));
  const [kabar, setKabar] = useState(null);

  const tampilKabar = (teks, jenis = "sukses") => {
    setKabar({ tab: tabAktif, teks, jenis });
  };

  const kabarAktif = kabar && kabar.tab === tabAktif ? kabar : null;

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 min-h-20 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <IkonHalaman className="w-6 h-6 text-brand shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
                {halaman.judul}
              </h1>
              <p className="text-xs text-slate-500 font-medium truncate">
                {halaman.ket}
              </p>
            </div>
          </div>

          {tabAktif !== "rekanan" && (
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
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Notifikasi aksi */}
        {kabarAktif && (
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
              kabarAktif.jenis === "galat"
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-700"
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {kabarAktif.jenis === "galat" ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words">{kabarAktif.teks}</span>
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

        {/* Isi halaman sesuai sub-menu sidebar */}
        {tabAktif === "pok" && (
          <TabPagu key={tahun} tahun={tahun} tampilKabar={tampilKabar} />
        )}

        {tabAktif === "batas-gup" && (
          <TabBatasGup key={tahun} tahun={tahun} tampilKabar={tampilKabar} />
        )}

        {tabAktif === "rekanan" && (
          <TabRekanan tampilKabar={tampilKabar} />
        )}
      </main>
    </div>
  );
}
