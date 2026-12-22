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
  if (v < 0) return `-${singkat(-v)}`;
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

function TandaContoh({ ket }) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200" title={ket}>
      <Info className="w-3 h-3" /> Data contoh
    </span>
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
        {!pakaiAsli && <TandaContoh ket="Pagu tahun ini belum diisi, jadi angka ini hanya contoh tampilan, bukan data DIPA/POK sebenarnya." />}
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
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{k}</p>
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

      {/* Realisasi per bidang & per akun bersebelahan */}
      <div
        className={`grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 mt-4 ${
          pantau && !bidang ? "md:grid-cols-2" : ""
        }`}
      >
        {/* Per bidang: pemantau, tampilan semua bidang */}
        {pantau && !bidang && <KartuPerBidang daftar={perBidang} onPilih={setPilihan} />}

        {/* Per akun */}
        <KartuPerAkun daftar={akun} lingkup={lingkup} />
      </div>

      {/* Uang Persediaan & Realisasi bulanan */}
      <div
        className={`grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 mt-4 ${
          pantau ? "md:grid-cols-2" : ""
        }`}
      >
        {/* Uang Persediaan: dipegang bendahara untuk seluruh Biro */}
        {pantau && <KartuUp />}
        <KartuBulanan bulanan={bulanan} lingkup={lingkup} />
      </div>
    </section>
  );
}

function KartuPerAkun({ daftar = [], lingkup }) {
  const [kodePilih, setKodePilih] = useState("");
  const aktif = daftar.find((x) => x.kode === kodePilih) || daftar[0] || null;

  return (
    <div className={`${kelasKartu} flex flex-col justify-between min-w-0`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-brand shrink-0" />
            <p className="text-sm font-extrabold truncate">Realisasi per akun</p>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            026.01.WA.{KEGIATAN}.002.A.&lt;akun&gt; • {lingkup}
          </p>
        </div>

        {aktif && (
          <select
            aria-label="Pilih akun untuk melihat realisasi"
            value={aktif.kode}
            onChange={(e) => setKodePilih(e.target.value)}
            className="w-full sm:w-auto sm:max-w-[200px] rounded-xl border border-mist bg-paper px-3 py-2 text-xs font-bold text-navy outline-none focus:bg-white focus:border-brand cursor-pointer shrink-0 tabular-nums"
          >
            {daftar.map((x) => (
              <option key={x.kode} value={x.kode}>
                {x.kode} — {x.uraian} ({fmtPersen(persen(x.realisasi, x.pagu))})
              </option>
            ))}
          </select>
        )}
      </div>

      {!aktif ? (
        <p className="text-sm text-slate-400 font-semibold">Belum ada data akun.</p>
      ) : (
        (() => {
          const p = persen(aktif.realisasi, aktif.pagu);
          return (
            <div className="rounded-2xl bg-paper/60 border border-mist p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold min-w-0 truncate" title={aktif.uraian}>
                  <span className="font-black tabular-nums">{aktif.kode}</span>
                  <span className="text-slate-500 font-medium"> • {aktif.uraian}</span>
                </p>
                <p className={`text-xs font-black tabular-nums shrink-0 ${p >= 90 ? "text-rose-600" : "text-navy"}`}>
                  {fmtPersen(p)}
                </p>
              </div>
              <div className="mt-2">
                <Batang nilai={p} />
              </div>
              <p className="text-[11px] text-slate-500 tabular-nums mt-2 truncate">
                {rupiah(aktif.realisasi)} dari {rupiah(aktif.pagu)} • sisa {rupiah(aktif.sisa ?? aktif.pagu - aktif.realisasi)}
              </p>
            </div>
          );
        })()
      )}
    </div>
  );
}

function KartuPerBidang({ daftar: sumber = [], onPilih }) {
  const daftar = [...sumber].sort((a, b) => persen(b.realisasi, b.pagu) - persen(a.realisasi, a.pagu));
  const [bidangPilih, setBidangPilih] = useState("");
  const aktif = daftar.find((d) => d.bidang === bidangPilih) || daftar[0] || null;

  if (!aktif) return null;
  const p = persen(aktif.realisasi, aktif.pagu);

  return (
    <div className={`${kelasKartu} flex flex-col justify-between min-w-0`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-brand shrink-0" />
            <p className="text-sm font-extrabold truncate">Realisasi per bidang</p>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Pilih bidang lewat dropdown di samping</p>
        </div>

        <select
          aria-label="Pilih bidang untuk melihat realisasi"
          value={aktif.bidang}
          onChange={(e) => setBidangPilih(e.target.value)}
          className="rounded-xl border border-mist bg-paper px-3 py-2 text-xs font-bold text-navy outline-none focus:bg-white focus:border-brand cursor-pointer shrink-0 tabular-nums"
        >
          {daftar.map((d) => (
            <option key={d.bidang} value={d.bidang}>
              {d.bidang} ({fmtPersen(persen(d.realisasi, d.pagu))})
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl bg-paper/60 border border-mist p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-black text-navy">{aktif.bidang}</span>
          <span className={`text-xs font-black tabular-nums ${p >= 90 ? "text-rose-600" : "text-navy"}`}>
            {fmtPersen(p)}
          </span>
        </div>
        <div className="mt-2">
          <Batang nilai={p} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500 tabular-nums min-w-0 truncate">
            {rupiah(aktif.realisasi)} dari {rupiah(aktif.pagu)} • sisa {rupiah(aktif.sisa ?? aktif.pagu - aktif.realisasi)}
          </p>
          <button
            type="button"
            onClick={() => onPilih(aktif.bidang)}
            className="text-xs font-bold text-brand hover:underline shrink-0 cursor-pointer"
          >
            Lihat rincian →
          </button>
        </div>
      </div>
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
        <TandaContoh ket="Uang Persediaan belum dicatat di aplikasi, jadi angka ini hanya contoh tampilan." />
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
  const total = bulanan.reduce((a, v) => a + v, 0);
  const iMaks = bulanan.findIndex((v) => v === maks);
  const bulanIni = new Date().getMonth();

  const W = 420;
  const H = 152;
  const padL = 46;
  const padR = 14;
  const padT = 22;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const langkahX = plotW / Math.max(1, bulanan.length - 1);

  const titik = bulanan.map((v, i) => ({
    x: padL + i * langkahX,
    y: padT + plotH - (v / maks) * plotH,
    v,
    i,
  }));

  const jalurGaris = titik.map((t, i) => `${i === 0 ? "M" : "L"}${t.x.toFixed(1)},${t.y.toFixed(1)}`).join(" ");
  const jalurArea = `${jalurGaris} L${titik[titik.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${titik[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const titikAktif = sorot !== null ? titik[sorot] : null;
  const tipX = titikAktif ? Math.min(W - 46, Math.max(padL + 38, titikAktif.x)) : 0;
  const tipY = titikAktif ? Math.max(12, titikAktif.y - 12) : 0;

  return (
    <div className={`${kelasKartu} flex flex-col justify-between min-w-0`}>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <p className="text-sm font-extrabold">Realisasi per bulan</p>
          <span className="text-[11px] font-bold text-navy tabular-nums">
            {sorot === null ? `Total Rp ${singkat(total)}` : `${BULAN[sorot]}: ${rupiah(bulanan[sorot])}`}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 mb-3 truncate">
          {lingkup} • arahkan ke titik grafik untuk melihat nominal
        </p>

        {/* Line Chart SVG responsif */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-40 overflow-visible select-none"
          role="img"
          aria-label={`Grafik garis realisasi per bulan ${lingkup}`}
          onMouseLeave={() => setSorot(null)}
        >
          <defs>
            <linearGradient id="area-realisasi" x1="0" y1="0" x2="0" y2="1" className="text-brand">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Garis bantu mendatar & sumbu Y */}
          {[1, 0.5, 0].map((fraksi) => {
            const y = padT + plotH - fraksi * plotH;
            const nilai = maks * fraksi;
            return (
              <g key={fraksi}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  className="stroke-mist"
                  strokeWidth="1"
                  strokeDasharray={fraksi === 0 ? undefined : "3 3"}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[9px] font-semibold tabular-nums"
                >
                  {nilai > 0 ? singkat(nilai) : "0"}
                </text>
              </g>
            );
          })}

          {/* Area & garis utama */}
          <path d={jalurArea} fill="url(#area-realisasi)" />
          <path
            d={jalurGaris}
            fill="none"
            className="stroke-brand"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Garis pandu vertikal saat disorot */}
          {titikAktif && (
            <line
              x1={titikAktif.x}
              y1={padT}
              x2={titikAktif.x}
              y2={padT + plotH}
              className="stroke-navy/30"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Titik data & area sentuh per bulan */}
          {titik.map((t) => {
            const aktif = sorot === t.i;
            const puncak = t.i === iMaks && t.v > 0;
            return (
              <g key={BULAN[t.i]}>
                <circle
                  cx={t.x}
                  cy={t.y}
                  r={aktif ? 5 : puncak ? 4 : 3}
                  className={aktif || puncak ? "fill-navy stroke-white" : "fill-white stroke-brand"}
                  strokeWidth="2"
                />
                <text
                  x={t.x}
                  y={H - 6}
                  textAnchor="middle"
                  className={`text-[9px] font-bold ${
                    aktif || t.i === bulanIni ? "fill-navy" : "fill-slate-400"
                  }`}
                >
                  {BULAN[t.i]}
                </text>
                <rect
                  x={t.x - langkahX / 2}
                  y={padT - 8}
                  width={langkahX}
                  height={plotH + padB + 8}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setSorot(t.i)}
                />
              </g>
            );
          })}

          {/* Tooltip nilai melayang di atas titik yang disorot */}
          {titikAktif && (
            <g className="pointer-events-none">
              <rect
                x={tipX - 38}
                y={tipY - 11}
                width={76}
                height={18}
                rx={6}
                className="fill-navy"
              />
              <text
                x={tipX}
                y={tipY + 1}
                textAnchor="middle"
                className="fill-white text-[9px] font-bold tabular-nums"
              >
                {titikAktif.v > 0 ? `Rp ${singkat(titikAktif.v)}` : "Rp 0"}
              </text>
            </g>
          )}
        </svg>
      </div>

      <p className="text-[11px] text-slate-500 mt-2 pt-2.5 border-t border-mist/70 tabular-nums">
        Tertinggi: {iMaks >= 0 && maks > 0 ? `${BULAN[iMaks]} (Rp ${singkat(maks)})` : "-"}
      </p>
    </div>
  );
}
