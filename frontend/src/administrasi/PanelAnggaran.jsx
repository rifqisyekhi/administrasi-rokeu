import { useEffect, useState } from "react";
import { Info, Landmark, Users, Wallet } from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import {
  BIDANG_ANGGARAN,
  KEGIATAN,
  UP_CONTOH,
  akunAnggaran,
  realisasiBulanan,
  ringkasPerBidang,
} from "./anggaranContoh";
import { tgl } from "./bersama/alat";

// =========================================================
// PANEL PAGU & REALISASI ANGGARAN (DASHBOARD)
// =========================================================
//
// Pagu dan realisasi dari server (api/kwitansi/pagu). Selama pagu tahun ini
// belum diisi, memakai anggaranContoh.js dengan tanda "Data contoh". Kartu
// Uang Persediaan masih selalu data contoh.
//
// Mengikuti aturan bidang yang sama dengan server:
//   operator (TU/AKLAP/BMN/PA/PTUK) → hanya anggaran bidangnya;
//   bendahara/admin (pemantau)       → semua bidang, rincian per bidang,
//                                      bisa memilih satu bidang, dan posisi
//                                      Uang Persediaan (dipegang bendahara).

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const persen = (a, b) => (b > 0 ? (a / b) * 100 : 0);
const fmtPersen = (p) => `${p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function singkat(n) {
  const v = Number(n) || 0;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  if (v >= 1e9) return `${f(v / 1e9)} M`;
  if (v >= 1e6) return `${f(v / 1e6)} jt`;
  if (v >= 1e3) return `${f(v / 1e3)} rb`;
  return String(v);
}

// Penyerapan 90% ke atas ditandai merah: akun hampir habis.
const warnaBatang = (p) => (p >= 90 ? "bg-rose-500" : "bg-brand");

function Batang({ nilai }) {
  const p = Math.min(100, Math.max(0, nilai));
  return (
    <div className="h-2 rounded-full bg-mist overflow-hidden" role="presentation">
      <div className={`h-full rounded-full ${warnaBatang(p)}`} style={{ width: `${p}%` }} />
    </div>
  );
}

const kelasKartu = "bg-white rounded-3xl border border-mist shadow-2xs p-5";

export default function PanelAnggaran({ operator }) {
  const pantau = operator?.peran === "admin" || ["bendahara", "ppk"].includes(operator?.peran);
  const [pilihan, setPilihan] = useState(null); // null = semua bidang (khusus pemantau)
  const bidang = pantau ? pilihan : operator?.bidang || null;
  const tahun = new Date().getFullYear();
  const [dataAsli, setDataAsli] = useState(null);

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams({ tahun: String(tahun) });
    if (bidang) q.set("bidang", bidang);
    apiKwitansi({ url: `api/kwitansi/pagu?${q}` })
      .then((r) => !usang && setDataAsli(r))
      .catch(() => !usang && setDataAsli(null));
    return () => {
      usang = true;
    };
  }, [tahun, bidang]);

  if (!pantau && !BIDANG_ANGGARAN.includes(bidang)) {
    return (
      <section>
        <h3 className="text-sm font-extrabold mb-3">Pagu & realisasi anggaran {tahun}</h3>
        <p className={`${kelasKartu} text-sm text-slate-400 font-semibold`}>Belum ada data anggaran untuk bidang Anda.</p>
      </section>
    );
  }

  // Selama pagu tahun ini belum diisi admin, yang tampil tetap data contoh.
  const pakaiAsli = dataAsli?.pagu > 0;
  const akun = (pakaiAsli ? dataAsli.akun : akunAnggaran(bidang))
    .slice()
    .sort((a, b) => persen(b.realisasi, b.pagu) - persen(a.realisasi, a.pagu));
  const pagu = pakaiAsli ? Number(dataAsli.pagu) || 0 : akun.reduce((a, x) => a + x.pagu, 0);
  const realisasi = pakaiAsli ? Number(dataAsli.realisasi) || 0 : akun.reduce((a, x) => a + x.realisasi, 0);
  const uangMuka = pakaiAsli ? Number(dataAsli.uangMuka) || 0 : 0;
  const sisa = pakaiAsli ? Number(dataAsli.sisa) || 0 : pagu - realisasi;
  const pReal = persen(realisasi + uangMuka, pagu);
  const bulanan = pakaiAsli ? dataAsli.bulanan || Array(12).fill(0) : realisasiBulanan(bidang);
  const perBidang = pakaiAsli ? dataAsli.perBidang || [] : ringkasPerBidang();
  const lingkup = bidang ? `Bidang ${bidang}` : "Semua bidang";

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h3 className="text-sm font-extrabold">Pagu & realisasi anggaran {tahun}</h3>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-brand/10 text-brand">{lingkup}</span>
        {!pakaiAsli && (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200"
            title="Pagu tahun ini belum diisi, jadi angka ini hanya contoh tampilan, bukan data DIPA/POK sebenarnya."
          >
            <Info className="w-3 h-3" /> Data contoh
          </span>
        )}
      </div>

      {/* Pemilih bidang: hanya untuk bendahara/admin */}
      {pantau && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 mb-3" role="tablist" aria-label="Pilih bidang">
          {[null, ...BIDANG_ANGGARAN].map((b) => {
            const aktif = pilihan === b;
            return (
              <button
                key={b || "semua"}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => setPilihan(b)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  aktif ? "bg-navy text-white border-navy" : "bg-white text-slate-600 border-mist hover:border-brand/40"
                }`}
              >
                {b || "Semua bidang"}
              </button>
            );
          })}
        </div>
      )}

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          ["Pagu", pagu, `${lingkup} • ${KEGIATAN}`],
          ["Realisasi", realisasi, uangMuka > 0 ? `+ uang muka ${rupiah(uangMuka)}` : `${fmtPersen(pReal)} dari pagu`],
          ["Sisa pagu", sisa, `${fmtPersen(Math.max(0, 100 - pReal))} tersedia`],
        ].map(([l, v, k]) => (
          <div key={l} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{l}</p>
            <p className="text-base sm:text-xl font-black tabular-nums mt-1 truncate" title={rupiah(v)}>Rp {singkat(v)}</p>
            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">{rupiah(v)}</p>
            <p className="text-[11px] text-slate-500 truncate">{k}</p>
          </div>
        ))}
        <div className="bg-white rounded-2xl border border-mist shadow-2xs p-4">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Penyerapan</p>
          <p className="text-base sm:text-xl font-black tabular-nums mt-1">{fmtPersen(pReal)}</p>
          <div className="mt-2">
            <Batang nilai={pReal} />
          </div>
        </div>
      </div>

      {/* minmax(0,1fr): teks truncate di kolom kiri tidak boleh melebarkan grid. */}
      <div className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_360px] gap-4 sm:gap-6 mt-4">
        <div className="space-y-4 sm:space-y-6 min-w-0">
          {/* Per bidang: pemantau, tampilan semua bidang */}
          {pantau && !bidang && <KartuPerBidang daftar={perBidang} onPilih={setPilihan} />}

          {/* Per akun */}
          <div className={kelasKartu}>
            <div className="flex items-center gap-2 mb-1">
              <Landmark className="w-4 h-4 text-brand" />
              <p className="text-sm font-extrabold">Realisasi per akun</p>
            </div>
            <p className="text-[11px] text-slate-500 mb-4 truncate">
              026.01.WA.{KEGIATAN}.002.A.&lt;akun&gt; • {lingkup} • urut dari penyerapan tertinggi
            </p>
            <ul className="space-y-4">
              {akun.map((x) => {
                const p = persen(x.realisasi, x.pagu);
                return (
                  <li key={x.kode}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-semibold min-w-0 truncate" title={x.uraian}>
                        <span className="font-black tabular-nums">{x.kode}</span>
                        <span className="text-slate-500 font-medium"> • {x.uraian}</span>
                      </p>
                      <p className={`text-xs font-black tabular-nums shrink-0 ${p >= 90 ? "text-rose-600" : "text-navy"}`}>{fmtPersen(p)}</p>
                    </div>
                    <div className="mt-1.5">
                      <Batang nilai={p} />
                    </div>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-1">
                      {rupiah(x.realisasi)} dari {rupiah(x.pagu)} • sisa {rupiah(x.sisa ?? x.pagu - x.realisasi)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="space-y-4 sm:space-y-6 min-w-0">
          {/* Uang Persediaan: dipegang bendahara untuk seluruh Biro */}
          {pantau && <KartuUp />}
          <KartuBulanan bulanan={bulanan} lingkup={lingkup} />
        </div>
      </div>
    </section>
  );
}

function KartuPerBidang({ daftar: sumber = [], onPilih }) {
  const daftar = [...sumber].sort((a, b) => persen(b.realisasi, b.pagu) - persen(a.realisasi, a.pagu));
  return (
    <div className={kelasKartu}>
      <div className="flex items-center gap-2 mb-1">
        <Users className="w-4 h-4 text-brand" />
        <p className="text-sm font-extrabold">Realisasi per bidang</p>
      </div>
      <p className="text-[11px] text-slate-500 mb-4">Klik bidang untuk melihat rinciannya</p>
      <ul className="space-y-3">
        {daftar.map((d) => {
          const p = persen(d.realisasi, d.pagu);
          return (
            <li key={d.bidang}>
              <button
                type="button"
                onClick={() => onPilih(d.bidang)}
                className="w-full text-left rounded-xl -mx-2 px-2 py-1.5 hover:bg-paper transition-colors"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-black">{d.bidang}</span>
                  <span className={`text-xs font-black tabular-nums ${p >= 90 ? "text-rose-600" : "text-navy"}`}>{fmtPersen(p)}</span>
                </span>
                <span className="block mt-1.5">
                  <Batang nilai={p} />
                </span>
                <span className="block text-[11px] text-slate-500 tabular-nums mt-1 truncate">
                  {rupiah(d.realisasi)} dari {rupiah(d.pagu)} • sisa {rupiah(d.sisa ?? d.pagu - d.realisasi)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function KartuUp() {
  const up = UP_CONTOH;
  const kasUp = up.besaran - up.spbyBelumGup;
  const pUp = persen(up.spbyBelumGup, up.besaran);
  return (
    <div className={kelasKartu}>
      <div className="flex items-center gap-2 mb-1">
        <Wallet className="w-4 h-4 text-brand" />
        <p className="text-sm font-extrabold">Uang Persediaan (UP)</p>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">Data contoh</span>
      </div>
      <p className="text-[11px] text-slate-500 mb-4">Bendahara Pengeluaran • GUP terakhir {tgl(up.gupTerakhir)}</p>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-slate-500">Besaran UP</dt>
          <dd className="font-bold tabular-nums">{rupiah(up.besaran)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-slate-500">Dibayar (SPBY), belum GUP</dt>
          <dd className="font-bold tabular-nums">{rupiah(up.spbyBelumGup)}</dd>
        </div>
        <div className="flex justify-between gap-3 pt-2 border-t border-mist">
          <dt className="font-bold">Sisa kas UP</dt>
          <dd className="font-black tabular-nums">{rupiah(kasUp)}</dd>
        </div>
      </dl>
      <div className="mt-3">
        <Batang nilai={pUp} />
        <p className="text-[11px] text-slate-500 mt-1">
          {fmtPersen(pUp)} UP terpakai{pUp >= 50 ? " • sudah bisa diajukan GUP" : ""}
        </p>
      </div>
    </div>
  );
}

function KartuBulanan({ bulanan, lingkup }) {
  const [sorot, setSorot] = useState(null);
  const maks = Math.max(...bulanan, 1);
  const bulanIni = new Date().getMonth();
  return (
    <div className={kelasKartu}>
      <p className="text-sm font-extrabold">Realisasi per bulan</p>
      <p className="text-[11px] text-slate-500 mb-3 h-4 tabular-nums truncate">
        {sorot === null ? `${lingkup} • arahkan ke batang untuk melihat nilainya` : `${BULAN[sorot]}: ${rupiah(bulanan[sorot])}`}
      </p>
      <div className="flex items-end gap-1 h-32" onMouseLeave={() => setSorot(null)}>
        {bulanan.map((v, i) => (
          <button
            type="button"
            key={BULAN[i]}
            className="flex-1 h-full flex flex-col justify-end items-center group cursor-default"
            onMouseEnter={() => setSorot(i)}
            onFocus={() => setSorot(i)}
            onBlur={() => setSorot(null)}
            aria-label={`${BULAN[i]}: ${rupiah(v)}`}
          >
            <span
              className={`w-full rounded-t-md transition-colors ${
                i === bulanIni ? "bg-navy" : sorot === i ? "bg-brand" : "bg-brand/40 group-hover:bg-brand"
              }`}
              style={{ height: `${Math.max(v ? 3 : 0, (v / maks) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="flex gap-1 mt-1">
        {BULAN.map((b, i) => (
          <span key={b} className={`flex-1 text-center text-[9px] font-bold ${i === bulanIni ? "text-navy" : "text-slate-400"}`}>
            {b}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-slate-500 mt-2">Tertinggi: {singkat(maks)} • batang gelap = bulan ini</p>
    </div>
  );
}
