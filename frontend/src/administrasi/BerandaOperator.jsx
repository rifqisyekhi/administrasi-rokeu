import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Coins,
  Plus,
  Wallet,
} from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import { labelUm } from "./bersama/pagu";
import { BIDANG_ANGGARAN, KEGIATAN, akunAnggaran, realisasiBulanan } from "./anggaranContoh";
import { tgl } from "./bersama/alat";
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
  const [daftarPerdin, setDaftarPerdin] = useState(null);
  const [daftarUm, setDaftarUm] = useState([]);
  const [galatPerdin, setGalatPerdin] = useState("");
  const [kodeDipilih, setKodeDipilih] = useState("");
  const [bulanDipilih, setBulanDipilih] = useState(bulanIniIdx);

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams({ tahun: String(tahun) });
    if (bidang) q.set("bidang", bidang);
    apiKwitansi({ url: `api/kwitansi/pagu?${q}` })
      .then((r) => !usang && setDataPagu(r))
      .catch(() => !usang && setDataPagu(null));
    apiKwitansi({ url: `api/kwitansi/perjalanan?tahun=${tahun}` })
      .then((r) => !usang && (setDaftarPerdin(Array.isArray(r) ? r : []), setGalatPerdin("")))
      .catch((e) => !usang && (setDaftarPerdin([]), setGalatPerdin(e.message || "Gagal memuat perjalanan dinas")));
    apiKwitansi({ url: `api/kwitansi/uang-muka?tahun=${tahun}` })
      .then((r) => !usang && setDaftarUm(Array.isArray(r) ? r : []))
      .catch(() => !usang && setDaftarUm([]));
    return () => {
      usang = true;
    };
  }, [tahun, bidang]);

  const umSiap = useMemo(
    () => daftarUm.filter((u) => u.status === "cair" && Number(u.jumlah_spj || 0) === 0),
    [daftarUm],
  );

  const bidangValid = BIDANG_ANGGARAN.includes(bidang);
  const pakaiAsli = Number(dataPagu?.pagu) > 0;
  const akun = useMemo(() => {
    const sumber = pakaiAsli ? dataPagu.akun || [] : bidangValid ? akunAnggaran(bidang) : [];
    return sumber.slice().sort((a, b) => persen(b.realisasi, b.pagu) - persen(a.realisasi, a.pagu));
  }, [pakaiAsli, dataPagu, bidangValid, bidang]);

  const akunAktif = useMemo(() => {
    if (!akun.length) return null;
    return akun.find((a) => a.kode === kodeDipilih) || akun[0];
  }, [akun, kodeDipilih]);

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

  const ringkasPerdin = useMemo(() => {
    const aktif = (daftarPerdin || []).filter((d) => d.status === "aktif");
    const bulanPrefix = tanggal.slice(0, 7);
    let dalamKota = 0;
    let luarKota = 0;
    const hitungTujuan = new Map();
    for (const d of aktif) {
      const nilai = Number(d.total) || 0;
      const jenis = d.jenis;
      if (jenis === "dalam") dalamKota += nilai;
      else luarKota += nilai;
      const tujuan = String(d.kota_tujuan || "").trim();
      if (tujuan) hitungTujuan.set(tujuan, (hitungTujuan.get(tujuan) || 0) + 1);
    }
    const totalBiaya = aktif.reduce((a, d) => a + (Number(d.total) || 0), 0);
    const totalJenis = dalamKota + luarKota;
    const pDalam = totalJenis > 0 ? Math.round((dalamKota / totalJenis) * 100) : 0;
    const pLuar = totalJenis > 0 ? 100 - pDalam : 0;
    const tujuanTerbanyak = [...hitungTujuan.entries()].sort((a, b) => b[1] - a[1])[0];
    const terbaru = [...aktif].sort((a, b) => String(b.diubah_pada || "").localeCompare(String(a.diubah_pada || ""))).slice(0, 1)[0] || null;
    return {
      aktifCount: aktif.length,
      bulanIni: aktif.filter((d) => String(d.tanggal_berangkat || "").startsWith(bulanPrefix)).length,
      peserta: aktif.reduce((a, d) => a + (Number(d.jumlah_peserta) || 0), 0),
      totalBiaya,
      dalamKota,
      luarKota,
      pDalam,
      pLuar,
      tujuanTerbanyak,
      terbaru,
    };
  }, [daftarPerdin, tanggal]);

  const pAkun = akunAktif ? persen(akunAktif.realisasi, akunAktif.pagu) : 0;
  const gayaAkun = statusSerapan(pAkun);
  const sisaAkun = akunAktif ? Number(akunAktif.sisa ?? akunAktif.pagu - akunAktif.realisasi) || 0 : 0;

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
        {umSiap.length > 0 && (
          <section className="bg-white rounded-3xl border border-emerald-200 shadow-2xs p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                  Siap dipakai
                </span>
                <h2 className="text-sm font-extrabold text-navy truncate">
                  Uang muka siap dipakai ({umSiap.length})
                </h2>
              </div>
              <Link to={jalur("uang-muka")} className="text-xs font-bold text-brand hover:underline inline-flex items-center gap-1 shrink-0">
                Lihat semua <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {umSiap.map((u) => (
                <li key={u.id}>
                  <Link
                    to={jalur("uang-muka", u.id)}
                    className="block rounded-2xl border border-mist bg-paper/40 hover:bg-emerald-50/40 hover:border-emerald-200 p-3.5 transition-colors min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-slate-500 truncate min-w-0" title={labelUm(u)}>{labelUm(u)}</span>
                      <span className="text-xs font-black text-emerald-700 tabular-nums shrink-0">{rupiah(u.nominal)}</span>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-navy mt-1 truncate" title={u.keperluan}>
                      {u.keperluan}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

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
              {rupiah(pagu)} • {KEGIATAN}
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

        {/* Realisasi per Akun & Realisasi per Bulan */}
        <section className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2 gap-6">
          {/* Kiri: Realisasi per Akun */}
          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold">Realisasi per Akun</h2>
                <p className="text-xs text-slate-500 mt-0.5">Pilih akun untuk melihat rincian anggaran</p>
              </div>
              {akunAktif && (
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border whitespace-nowrap ${gayaAkun.lencana}`}>
                  {gayaAkun.label}
                </span>
              )}
            </div>

            <div>
              <label htmlFor="pilih-akun-operator" className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                Pilih Kode &amp; Nama Akun
              </label>
              <select
                id="pilih-akun-operator"
                value={akunAktif?.kode || ""}
                onChange={(e) => setKodeDipilih(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-mist bg-white text-sm font-semibold text-navy focus:outline-none focus:border-brand"
              >
                {akun.length ? (
                  akun.map((a) => (
                    <option key={a.kode} value={a.kode}>
                      {a.kode} {a.uraian} - {persen(a.realisasi, a.pagu).toFixed(1)}%
                    </option>
                  ))
                ) : (
                  <option value="">Belum ada data akun</option>
                )}
              </select>
            </div>

            {akunAktif ? (
              <div className="rounded-2xl border border-mist p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-paper border border-mist text-slate-600 tabular-nums">
                        {akunAktif.kode}
                      </span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${gayaAkun.lencana}`}>
                        {gayaAkun.label}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base font-extrabold mt-2 truncate" title={akunAktif.uraian}>
                      {akunAktif.uraian}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Penyerapan</p>
                    <p className={`text-xl sm:text-2xl font-black tabular-nums ${gayaAkun.teks}`}>{fmtPersen(pAkun)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-mist p-3 min-w-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Pagu</p>
                    <p className="text-sm sm:text-base font-extrabold tabular-nums mt-1 truncate">{rupiah(akunAktif.pagu)}</p>
                  </div>
                  <div className="rounded-xl border border-mist p-3 min-w-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Realisasi</p>
                    <p className="text-sm sm:text-base font-extrabold tabular-nums mt-1 truncate">{rupiah(akunAktif.realisasi)}</p>
                  </div>
                  <div className="rounded-xl border border-mist p-3 min-w-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Sisa Pagu</p>
                    <p className={`text-sm sm:text-base font-extrabold tabular-nums mt-1 truncate ${gayaAkun.teks}`}>
                      {rupiah(sisaAkun)}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1.5">
                    <span>Progres Penyerapan Anggaran</span>
                    <span className="tabular-nums">Sisa {fmtPersen(Math.max(0, 100 - pAkun))}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-mist overflow-hidden" role="presentation">
                    <div
                      className={`h-full rounded-full ${gayaAkun.batang}`}
                      style={{ width: `${Math.min(100, Math.max(0, pAkun))}%` }}
                    />
                  </div>
                </div>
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

        {/* Baris Bawah: Ringkasan Perjalanan Dinas & Terakhir Diubah */}
        <section className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[1.35fr_1fr] gap-6">
          {/* Kiri: Ringkasan Perjalanan Dinas */}
          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-5 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-extrabold">Ringkasan Perjalanan Dinas {tahun}</h2>
              <Link to={jalur("perjalanan-dinas")} className="text-xs font-bold text-navy hover:text-brand inline-flex items-center gap-1 shrink-0">
                Lihat semua <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {galatPerdin ? (
              <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{galatPerdin}</p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    ["Perjalanan Aktif", ringkasPerdin.aktifCount],
                    ["Berangkat Bulan Ini", ringkasPerdin.bulanIni],
                    ["Jumlah Peserta", ringkasPerdin.peserta],
                    ["Total Biaya", `Rp ${singkat(ringkasPerdin.totalBiaya)}`],
                  ].map(([l, v]) => (
                    <div key={l} className="rounded-2xl border border-mist p-3.5 min-w-0">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide truncate">{l}</p>
                      <p className="text-lg sm:text-xl font-black tabular-nums mt-1.5 truncate">
                        {daftarPerdin ? v : <Loader2 className="w-4 h-4 text-brand animate-spin" />}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-navy">Dalam Kota vs Luar Kota</span>
                    <span className="text-slate-500">
                      Tujuan terbanyak:{" "}
                      <span className="font-bold text-navy">
                        {ringkasPerdin.tujuanTerbanyak
                          ? `${ringkasPerdin.tujuanTerbanyak[0]} (${ringkasPerdin.tujuanTerbanyak[1]}x)`
                          : "-"}
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-mist overflow-hidden flex" role="presentation">
                    <div className="h-full bg-navy" style={{ width: `${ringkasPerdin.pDalam}%` }} />
                    <div className="h-full bg-brand" style={{ width: `${ringkasPerdin.pLuar}%` }} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <span className="w-2 h-2 rounded-full bg-navy inline-block" />
                      Dalam kota: <strong className="text-navy">{ringkasPerdin.pDalam}%</strong> • {rupiah(ringkasPerdin.dalamKota)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <span className="w-2 h-2 rounded-full bg-brand inline-block" />
                      Luar kota: <strong className="text-navy">{ringkasPerdin.pLuar}%</strong> • {rupiah(ringkasPerdin.luarKota)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Kanan: Terakhir Diubah */}
          <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">Terakhir Diubah</h2>
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            {!daftarPerdin ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-5 h-5 text-brand animate-spin" />
              </div>
            ) : !ringkasPerdin.terbaru ? (
              <p className="text-sm text-slate-400 font-semibold py-6 text-center">Belum ada perjalanan dinas tahun ini.</p>
            ) : (
              <div className="rounded-2xl border border-mist p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold truncate">
                      {ringkasPerdin.terbaru.maksud || "(tanpa nama kegiatan)"}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 truncate">
                      {ringkasPerdin.terbaru.kota_tujuan || "-"} • {tgl(ringkasPerdin.terbaru.tanggal_berangkat)} •{" "}
                      {ringkasPerdin.terbaru.jumlah_peserta || 0} orang • {rupiah(ringkasPerdin.terbaru.total)}
                    </p>
                  </div>
                  {ringkasPerdin.terbaru.tahap === "uang_muka" && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-paper border border-mist text-slate-600 shrink-0">
                      Tahap uang muka
                    </span>
                  )}
                </div>

                <div className="pt-3 border-t border-mist flex items-center justify-between gap-3">
                  <span className="text-sm font-black tabular-nums">{rupiah(ringkasPerdin.terbaru.total)}</span>
                  <Link
                    to={jalur("perjalanan-dinas", ringkasPerdin.terbaru.id)}
                    className="text-xs font-bold text-navy hover:text-brand inline-flex items-center gap-1 shrink-0"
                  >
                    Buka <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
