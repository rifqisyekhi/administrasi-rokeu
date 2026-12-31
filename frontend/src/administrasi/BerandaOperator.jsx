import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Info,
  Coins,
  Plus,
  Wallet,
} from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import { BIDANG_ANGGARAN, KEGIATAN, akunAnggaran, realisasiBulanan } from "./anggaranContoh";
import { jalur } from "./jalur";

// =========================================================
// DASHBOARD OPERATOR (HALAMAN AWAL /administrasi UNTUK OPERATOR)
// =========================================================
//
// Tampilan khusus akun Operator: ringkasan pagu & realisasi bidangnya,
// rincian realisasi per akun, grafik realisasi bulanan, ringkasan
// perjalanan dinas, dan item terakhir diubah.

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const persen = (a, b) => (b > 0 ? (a / b) * 100 : 0);
const fmtPersen = (p) => `${p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function singkat(n) {
  const v = Number(n) || 0;
  if (v < 0) return `-${singkat(-v)}`;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  if (v >= 1e9) return `${f(v / 1e9)} M`;
  if (v >= 1e6) return `${f(v / 1e6)} jt`;
  if (v >= 1e3) return `${f(v / 1e3)} rb`;
  return String(Math.round(v));
}

function statusSerapan(p) {
  if (p >= 90) return { label: "Kritis", lencana: "bg-rose-50 text-rose-700 border-rose-200", teks: "text-rose-600", batang: "bg-rose-600" };
  if (p >= 75) return { label: "Perhatian", lencana: "bg-amber-50 text-amber-700 border-amber-200", teks: "text-amber-600", batang: "bg-amber-500" };
  return { label: "Aman", lencana: "bg-emerald-50 text-emerald-700 border-emerald-200", teks: "text-emerald-700", batang: "bg-brand" };
}

const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export default function BerandaOperator({ operator }) {
  const tanggal = hariIni();
  const tahun = Number(tanggal.slice(0, 4));
  const bulanIniIdx = Math.max(0, Math.min(11, Number(tanggal.slice(5, 7)) - 1));
  const bidang = operator?.bidang || "TU";

  const [dataPagu, setDataPagu] = useState(null);
  const [daftarUm, setDaftarUm] = useState([]);
  const [bulanDipilih, setBulanDipilih] = useState(bulanIniIdx);

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams({ tahun: String(tahun) });
    if (bidang) q.set("bidang", bidang);
    apiKwitansi({ url: `api/kwitansi/pagu?${q}` })
      .then((r) => !usang && setDataPagu(r))
      .catch(() => !usang && setDataPagu(null));
    apiKwitansi({ url: `api/kwitansi/uang-muka?tahun=${tahun}` })
      .then((r) => !usang && setDaftarUm(Array.isArray(r) ? r : []))
      .catch(() => !usang && setDaftarUm([]));
    return () => {
      usang = true;
    };
  }, [tahun, bidang]);

  const bidangValid = BIDANG_ANGGARAN.includes(bidang);
  const pakaiAsli = Number(dataPagu?.pagu) > 0;
  const akun = useMemo(() => {
    const sumber = pakaiAsli ? dataPagu.akun || [] : bidangValid ? akunAnggaran(bidang) : [];
    return sumber.slice().sort((a, b) => persen(b.realisasi, b.pagu) - persen(a.realisasi, a.pagu));
  }, [pakaiAsli, dataPagu, bidangValid, bidang]);

  const rekapAkun = useMemo(
    () =>
      akun.map((a) => {
        // Satu uang muka bisa berisi beberapa akun, jadi dihitung dari bagian akun ini saja.
        const umAkun = daftarUm
          .filter((u) => u.status === "cair" && (u.rincian || []).some((r) => r.kode_akun === String(a.kode)))
          .map((u) => ({
            nominal: u.rincian.reduce((s, r) => s + (r.kode_akun === String(a.kode) ? Number(r.nominal) : 0), 0),
            spj: Number((u.spj_akun || []).find((s) => s.kode_akun === String(a.kode))?.total || 0),
          }));
        const dicairkan = umAkun.reduce((s, u) => s + u.nominal, 0);
        const sudahSpj = umAkun.filter((u) => u.spj > 0);
        const kurangBayar = sudahSpj.reduce((s, u) => s + Math.max(0, u.spj - u.nominal), 0);
        const lebihBayar = sudahSpj.reduce((s, u) => s + Math.max(0, u.nominal - u.spj), 0);
        const belumSpj = umAkun.some((u) => !u.spj);
        const status = belumSpj
          ? ["Belum SPJ", "bg-amber-50 text-amber-700 border-amber-200"]
          : kurangBayar > 0 || lebihBayar > 0
            ? ["Menunggu Selesai", "bg-amber-50 text-amber-700 border-amber-200"]
            : ["Lunas", "bg-emerald-50 text-emerald-700 border-emerald-200"];
        return {
          kode: a.kode,
          uraian: a.uraian,
          pagu: Number(a.pagu || 0),
          realisasi: Number(a.realisasi || 0),
          sisa: Number(a.sisa ?? Number(a.pagu || 0) - Number(a.realisasi || 0)),
          dicairkan,
          kurangBayar,
          lebihBayar,
          status,
        };
      }),
    [akun, daftarUm],
  );

  const pagu = pakaiAsli ? Number(dataPagu.pagu) || 0 : akun.reduce((a, x) => a + Number(x.pagu || 0), 0);
  const realisasi = pakaiAsli ? Number(dataPagu.realisasi) || 0 : akun.reduce((a, x) => a + Number(x.realisasi || 0), 0);
  const uangMuka = pakaiAsli ? Number(dataPagu.uangMuka) || 0 : 0;
  const sisa = pakaiAsli ? Number(dataPagu.sisa) || 0 : pagu - realisasi;
  const pReal = persen(realisasi + uangMuka, pagu);
  const bulanan = useMemo(
    () => (pakaiAsli ? dataPagu?.bulanan || Array(12).fill(0) : bidangValid ? realisasiBulanan(bidang) : Array(12).fill(0)),
    [pakaiAsli, dataPagu, bidangValid, bidang],
  );
  const maxBulan = Math.max(1, ...bulanan.map((v) => Number(v) || 0));

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">Dashboard</h1>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <p className="text-xs sm:text-sm text-slate-500 font-medium truncate">
              Bidang {bidang} • TA {tahun}
            </p>
            {!pakaiAsli && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"
                title="Pagu tahun ini belum diisi, jadi angka anggaran ini hanya contoh tampilan."
              >
                <Info className="w-3 h-3" /> Data Contoh
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={jalur("spby-manual", "baru")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-mist bg-white hover:bg-paper text-xs sm:text-sm font-bold text-navy transition-colors"
            >
              <Plus className="w-4 h-4" /> SPBY Manual
            </Link>
            <Link
              to={jalur("surat-tugas", "baru")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy hover:bg-brand text-white text-xs sm:text-sm font-bold transition-colors"
            >
              <Plus className="w-4 h-4" /> Surat Tugas Baru
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* 4 Kartu Ringkasan */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Pagu</p>
              <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <p className="text-2xl font-black tabular-nums mt-2 truncate" title={rupiah(pagu)}>
              Rp {singkat(pagu)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1 truncate">
              {rupiah(pagu)}{!pakaiAsli && ` • ${KEGIATAN}`}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Realisasi</p>
              <CheckCircle2 className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <p className="text-2xl font-black tabular-nums mt-2 truncate" title={rupiah(realisasi)}>
              Rp {singkat(realisasi)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1 truncate">
              {rupiah(realisasi)} • {uangMuka > 0 ? `+ UM ${rupiah(uangMuka)}` : `${fmtPersen(pReal)} dari pagu`}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Sisa Pagu</p>
              <Coins className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <p className="text-2xl font-black tabular-nums mt-2 truncate" title={rupiah(sisa)}>
              Rp {singkat(sisa)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1 truncate">
              {rupiah(sisa)} • {fmtPersen(Math.max(0, 100 - pReal))} tersedia
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 min-w-0 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Penyerapan</p>
                <span className="text-xs font-semibold text-slate-500">Target Des</span>
              </div>
              <p className="text-2xl font-black tabular-nums mt-2">{fmtPersen(pReal)}</p>
            </div>
            <div className="h-2 rounded-full bg-mist overflow-hidden mt-3" role="presentation">
              <div
                className={`h-full rounded-full ${pReal >= 90 ? "bg-rose-600" : "bg-navy"}`}
                style={{ width: `${Math.min(100, Math.max(0, pReal))}%` }}
              />
            </div>
          </div>
        </section>

        {/* Rekap per Akun */}
        {rekapAkun.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold">Rekap per akun {tahun}</h2>
              {!pakaiAsli && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"
                  title="Pagu tahun ini belum diisi, jadi angka pagu & realisasi pada tabel ini adalah data contoh."
                >
                  <Info className="w-3 h-3" /> Data contoh
                </span>
              )}
            </div>
            <div className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
              {/* Tampilan HP & Tablet Kecil: Kartu per Akun (tanpa geser ke samping) */}
              <ul className="lg:hidden divide-y divide-mist/70">
                {rekapAkun.map((r, idx) => (
                  <li key={r.kode} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-paper border border-mist text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-extrabold text-navy tabular-nums">{r.kode}</span>
                        </div>
                        {r.uraian && (
                          <p className="text-xs text-slate-500 mt-1 leading-snug break-words">{r.uraian}</p>
                        )}
                      </div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 ${r.status[1]}`}
                      >
                        {r.status[0]}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-paper/60 border border-mist p-3 grid grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Total Pagu</p>
                        <p className="text-xs font-bold text-navy tabular-nums mt-0.5 truncate">{rupiah(r.pagu)}</p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Realisasi SPJ</p>
                        <p className="text-xs font-bold text-navy tabular-nums mt-0.5 truncate">{rupiah(r.realisasi)}</p>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-mist flex items-center justify-between gap-2 min-w-0">
                        <span className="text-xs font-bold text-slate-600">Sisa Pagu</span>
                        <span className="text-xs font-extrabold text-navy tabular-nums">{rupiah(r.sisa)}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs px-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Uang muka dicairkan</span>
                        <span className="font-semibold text-navy tabular-nums whitespace-nowrap">
                          {r.dicairkan > 0 ? rupiah(r.dicairkan) : "–"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Kurang bayar (belum dibayar)</span>
                        <span
                          className={`tabular-nums whitespace-nowrap ${
                            r.kurangBayar > 0 ? "font-bold text-rose-600" : "text-slate-400"
                          }`}
                        >
                          {r.kurangBayar > 0 ? rupiah(r.kurangBayar) : "–"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Lebih bayar (belum dikembalikan)</span>
                        <span
                          className={`tabular-nums whitespace-nowrap ${
                            r.lebihBayar > 0 ? "font-bold text-rose-600" : "text-slate-400"
                          }`}
                        >
                          {r.lebihBayar > 0 ? rupiah(r.lebihBayar) : "–"}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Tampilan Laptop: Tabel Penuh */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-xs xl:text-sm">
                  <thead>
                    <tr className="text-[11px] text-slate-500 border-b border-mist bg-paper/40 uppercase tracking-wide">
                      <th className="py-3 px-3 font-bold w-12">No</th>
                      <th className="py-3 px-3 font-bold col-nama">Akun</th>
                      <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Total Pagu</th>
                      <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Realisasi SPJ</th>
                      <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Sisa Pagu</th>
                      <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Uang Muka Dicairkan</th>
                      <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                        Kurang Bayar
                        <span className="block text-[10px] font-semibold text-slate-400 normal-case tracking-normal">
                          Belum dibayar
                        </span>
                      </th>
                      <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                        Lebih Bayar
                        <span className="block text-[10px] font-semibold text-slate-400 normal-case tracking-normal">
                          Belum dikembalikan
                        </span>
                      </th>
                      <th className="py-3 px-3 font-bold whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-mist/60">
                    {rekapAkun.map((r, idx) => (
                      <tr key={r.kode} className="hover:bg-paper/40">
                        <td className="py-3 px-3 tabular-nums text-slate-500">{idx + 1}</td>
                        <td className="py-3 px-3 col-nama min-w-44">
                          <span className="font-bold text-navy tabular-nums">{r.kode}</span>
                          {r.uraian && <span className="block text-xs text-slate-500 truncate max-w-56" title={r.uraian}>{r.uraian}</span>}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap">{rupiah(r.pagu)}</td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap">{rupiah(r.realisasi)}</td>
                        <td className="py-3 px-3 text-right font-bold text-navy tabular-nums whitespace-nowrap">{rupiah(r.sisa)}</td>
                        <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">{r.dicairkan > 0 ? rupiah(r.dicairkan) : "–"}</td>
                        <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${r.kurangBayar > 0 ? "font-bold text-rose-600" : "text-slate-400"}`}>
                          {r.kurangBayar > 0 ? rupiah(r.kurangBayar) : "–"}
                        </td>
                        <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${r.lebihBayar > 0 ? "font-bold text-rose-600" : "text-slate-400"}`}>
                          {r.lebihBayar > 0 ? rupiah(r.lebihBayar) : "–"}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border whitespace-nowrap ${r.status[1]}`}>
                            {r.status[0]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Realisasi per Akun & Realisasi per Bulan */}
        <section className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2 gap-6">
          {/* Kiri: Realisasi anggaran per akun */}
          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 flex flex-col justify-between gap-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold">Realisasi anggaran per akun</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sisa = pagu − realisasi − uang muka berjalan
                </p>
              </div>
              {!pakaiAsli && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap shrink-0"
                  title="Pagu tahun ini belum diisi, jadi angka ini adalah data contoh."
                >
                  <Info className="w-3 h-3" /> Data contoh
                </span>
              )}
            </div>

            <div className="rounded-2xl bg-paper border border-mist px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-bold text-navy">Sisa Pagu Total</span>
              <span className="text-xs sm:text-sm font-extrabold tabular-nums text-navy">{rupiah(sisa)}</span>
            </div>

            {akun.length ? (
              <div className="flex-1 flex flex-col justify-between gap-3 min-w-0">
                <div className="space-y-2">
                  <div className="hidden sm:grid sm:grid-cols-[minmax(120px,1fr)_1.3fr_64px_100px] gap-2.5 text-[11px] font-bold text-slate-500 pb-2 border-b border-mist">
                    <span>Akun</span>
                    <span>Realisasi dari pagu</span>
                    <span className="text-right">Terpakai</span>
                    <span className="text-right">Sisa pagu</span>
                  </div>

                  <ul className="divide-y divide-mist/70 max-h-56 overflow-y-auto pr-1">
                    {akun.map((a) => {
                      const p = persen(a.realisasi, a.pagu);
                      const gaya = statusSerapan(p);
                      const sisaItem = Number(a.sisa ?? Number(a.pagu || 0) - Number(a.realisasi || 0));
                      return (
                        <li
                          key={a.kode}
                          className="py-2.5 first:pt-1 last:pb-1 grid grid-cols-1 sm:grid-cols-[minmax(120px,1fr)_1.3fr_64px_100px] gap-2 sm:gap-2.5 items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-extrabold text-navy tabular-nums">{a.kode}</span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${gaya.lencana}`}>
                                {gaya.label}
                              </span>
                            </div>
                            {a.uraian && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5" title={a.uraian}>
                                {a.uraian}
                              </p>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="h-2.5 rounded-full bg-mist overflow-hidden" role="presentation">
                              <div
                                className={`h-full rounded-full ${gaya.batang}`}
                                style={{ width: `${Math.min(100, Math.max(0, p))}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-slate-500 tabular-nums truncate">
                              Pagu: {rupiah(a.pagu)} • Realisasi: {rupiah(a.realisasi)}
                            </p>
                          </div>

                          <div className="flex sm:block items-center justify-between text-xs sm:text-right">
                            <span className="sm:hidden text-slate-500 font-semibold">Terpakai</span>
                            <span className={`font-extrabold tabular-nums ${p >= 90 ? gaya.teks : "text-navy"}`}>
                              {fmtPersen(p)}
                            </span>
                          </div>

                          <div className="flex sm:block items-center justify-between text-xs sm:text-right">
                            <span className="sm:hidden text-slate-500 font-semibold">Sisa pagu</span>
                            <span className={`font-bold tabular-nums whitespace-nowrap ${p >= 90 ? gaya.teks : "text-slate-700"}`}>
                              {rupiah(sisaItem)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <p className="text-xs text-slate-500">
                  Total <span className="font-bold text-navy tabular-nums">{akun.length} akun</span> • batang merah = penyerapan ≥ 90%
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-400 font-semibold py-8 text-center">Belum ada rincian akun.</p>
            )}
          </div>

          {/* Kanan: Realisasi per Bulan */}
          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 flex flex-col justify-between gap-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold">Realisasi per Bulan</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bidang {bidang} • TA {tahun}
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-paper border border-mist text-slate-600 shrink-0">
                Jan–Des
              </span>
            </div>

            <div className="rounded-2xl bg-paper border border-mist px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-bold text-navy">
                {BULAN_PANJANG[bulanDipilih]} {tahun}
              </span>
              <span className="text-xs sm:text-sm font-extrabold tabular-nums text-navy">
                {rupiah(bulanan[bulanDipilih] || 0)}
              </span>
            </div>

            <div className="pt-2">
              <div className="h-44 flex items-end gap-1.5 sm:gap-2.5 border-b border-mist pb-2">
                {bulanan.map((nilai, idx) => {
                  const tinggi = Math.max(6, Math.round(((Number(nilai) || 0) / maxBulan) * 100));
                  const aktif = idx === bulanDipilih;
                  const iniBulanSekarang = idx === bulanIniIdx;
                  return (
                    <button
                      key={BULAN_PENDEK[idx]}
                      type="button"
                      onClick={() => setBulanDipilih(idx)}
                      title={`${BULAN_PANJANG[idx]} ${tahun}: ${rupiah(nilai)}`}
                      className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`w-full max-w-[22px] rounded-t-md transition-colors ${
                          iniBulanSekarang
                            ? "bg-navy"
                            : aktif
                              ? "bg-brand"
                              : "bg-mist group-hover:bg-brand/40"
                        }`}
                        style={{ height: `${tinggi}%` }}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5 sm:gap-2.5 pt-2">
                {BULAN_PENDEK.map((b, idx) => (
                  <span
                    key={b}
                    className={`flex-1 text-center text-[10px] sm:text-[11px] ${
                      idx === bulanIniIdx ? "font-extrabold text-navy" : "font-medium text-slate-400"
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Tertinggi: <span className="font-bold text-navy tabular-nums">Rp {singkat(maxBulan)}</span> • batang gelap = bulan ini
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
