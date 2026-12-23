import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import PanelAnggaran from "./PanelAnggaran";
import { PesanGalat } from "./bersama/Komponen";
import { hariIni, rupiah, tgl } from "./bersama/alat";
import { jalur } from "./jalur";

// =========================================================
// DASHBOARD PPK (HALAMAN AWAL /administrasi UNTUK PERAN PPK)
// =========================================================
//
// Yang menunggu keputusan PPK lebih dulu, lalu pagu semua bidang. Menyetujui
// dan mengembalikan tetap di halaman Persetujuan PPK. Antrean memuat semua
// tahun supaya pengajuan akhir tahun tidak terlewat setelah pergantian tahun.

const ALAMAT = jalur("persetujuan");
const TAMPIL = 5;

const lama = (iso) => {
  const hari = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return hari > 0 ? `${hari} hari` : "hari ini";
};

function KartuAntrean({ judul, baris, tab, kosong }) {
  const sendiri = baris.filter((b) => b.ajuan_sendiri).length;
  return (
    <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 min-w-0">
      <p className="text-xs font-bold text-slate-500">{judul}</p>
      <p className="flex flex-wrap items-baseline gap-x-3 mt-1">
        <span className="text-2xl font-black tabular-nums">{baris.length} pengajuan</span>
        {baris.length > 0 && <span className="text-sm font-bold tabular-nums">{rupiah(baris.reduce((a, b) => a + b.nilai, 0))}</span>}
      </p>
      {!baris.length && <p className="text-xs text-slate-500 mt-1">{kosong}</p>}
      {sendiri > 0 && <p className="text-xs font-semibold text-amber-700 mt-1">{sendiri} Anda ajukan sendiri, jadi harus disetujui PPK lain.</p>}
      <Link to={`${ALAMAT}?tab=${tab}`} className="inline-flex items-center gap-1.5 mt-3 text-sm font-bold text-brand hover:underline">
        {baris.length ? "Periksa" : "Buka"} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

export default function BerandaPpk({ operator }) {
  const [antrean, setAntrean] = useState(null);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: "api/kwitansi/persetujuan" })
      .then((r) => {
        if (usang) return;
        const menunggu = (d) => d.status === "diajukan";
        setAntrean({
          uangMuka: r.uangMuka.filter(menunggu).map((u) => ({ ...u, tab: "uang-muka", label: "Uang Muka", uraian: u.keperluan, nilai: Number(u.nominal) || 0 })),
          spj: r.dokumen.filter(menunggu).map((d) => ({ ...d, tab: "spj" })),
        });
      })
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat antrean persetujuan"));
    return () => {
      usang = true;
    };
  }, []);

  const terlama = antrean
    ? [...antrean.uangMuka, ...antrean.spj].sort((a, b) => String(a.diajukan_pada).localeCompare(String(b.diajukan_pada)))
    : [];

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">Dashboard</h1>
            <p className="text-xs text-slate-500 font-medium truncate">Semua bidang • Tahun anggaran {hariIni().slice(0, 4)}</p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        <section>
          <h3 className="text-sm font-extrabold mb-3">Menunggu persetujuan Anda</h3>
          {galat ? (
            <PesanGalat>{galat}</PesanGalat>
          ) : !antrean ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="w-6 h-6 text-brand animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
                <KartuAntrean judul="Uang muka" baris={antrean.uangMuka} tab="uang-muka" kosong="Tidak ada uang muka yang menunggu." />
                <KartuAntrean judul="SPJ" baris={antrean.spj} tab="spj" kosong="Tidak ada SPJ yang menunggu." />
              </div>

              <div className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
                <p className="px-5 pt-5 pb-3 text-sm font-extrabold">Paling lama menunggu</p>
                {!terlama.length ? (
                  <p className="px-5 pb-6 flex items-center gap-2 text-sm font-semibold text-slate-500">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Semua pengajuan sudah diputuskan.
                  </p>
                ) : (
                  <ul className="divide-y divide-mist/60 border-t border-mist/70">
                    {terlama.slice(0, TAMPIL).map((d) => (
                      <li key={`${d.tab}-${d.jenis || ""}-${d.id}`}>
                        <Link to={`${ALAMAT}?tab=${d.tab}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-paper transition-colors">
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">{d.uraian}</span>
                            <span className="block text-xs text-slate-500 truncate">
                              {d.bidang} • {d.label} • {tgl(d.tanggal)}
                            </span>
                          </span>
                          <span className="text-right shrink-0">
                            <span className="block text-sm font-extrabold tabular-nums">{rupiah(d.nilai)}</span>
                            <span className="block text-xs text-slate-500">{lama(d.diajukan_pada)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>

        <PanelAnggaran operator={operator} />
      </main>
    </div>
  );
}
