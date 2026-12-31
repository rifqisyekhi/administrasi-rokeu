import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Info } from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import { jalur } from "./jalur";
import { hariIni, rupiah } from "./bersama/alat";
import { PAGU_CONTOH, UANG_MUKA_CONTOH } from "./bendaharaContoh";

// =========================================================
// DASHBOARD BENDAHARA (HALAMAN AWAL /administrasi UNTUK PERAN BENDAHARA)
// =========================================================
//
// Dipilih oleh Beranda.jsx saat yang login berperan bendahara. Hanya
// tampilan, tanpa tombol aksi. Data dari server:
//   GET api/kwitansi/uang-muka?tahun=  → kartu tindakan, posisi uang muka, rekap per bidang
//   GET api/kwitansi/pagu?tahun=       → realisasi per bulan, per bidang, pagu, rekap per bidang
// Kalau server tidak menjawab (pratinjau tanpa login) atau pagu belum diisi
// admin, kartu itu memakai bendaharaContoh.js.

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

// Urutan tahap uang muka. Draft dan dikembalikan tidak dihitung.
// Warna biru bertingkat (muda → tua) sudah dicek aman untuk buta warna.
const TAHAP = [
  { status: "diajukan", label: "Menunggu PPK", warna: "bg-[#9db6da]", teks: "text-[#0b2a48]" },
  { status: "disetujui", label: "Siap dicairkan", warna: "bg-[#7798cb]", teks: "text-[#0b2a48]" },
  { status: "cair", label: "Cair, belum selesai", warna: "bg-brand", teks: "text-white" },
  { status: "selesai", label: "Selesai", warna: "bg-navy", teks: "text-white" },
];

const kelasKartu = "bg-white rounded-lg border border-mist";
const jumlahkan = (baris, ambil) => baris.reduce((a, x) => a + (Number(ambil(x)) || 0), 0);
const persen = (a, b) => (b > 0 ? (a / b) * 100 : 0);
const fmtPersen = (p) => `${p.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
// Kurva gerak yang sama dengan animasi halaman-masuk di index.css.
const MULUS = "cubic-bezier(0.22, 1, 0.36, 1)";

// Animasi masuk grafik: kartu tampil dulu dalam keadaan awal (kosong), sesaat
// kemudian berganti ke keadaan akhir sehingga transisi CSS berjalan. Pengguna
// yang mematikan animasi di setelan sistem langsung melihat keadaan akhir.
function useMuncul() {
  const [muncul, setMuncul] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const t = setTimeout(() => setMuncul(true), 50);
    return () => clearTimeout(t);
  }, []);
  return muncul;
}

// 140.400.000 → "140,4 jt" untuk sumbu dan label grafik.
function singkat(n) {
  const v = Number(n) || 0;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  if (v >= 1e9) return `${f(v / 1e9)} M`;
  if (v >= 1e6) return `${f(v / 1e6)} jt`;
  if (v >= 1e3) return `${f(v / 1e3)} rb`;
  return f(v);
}

function TandaContoh() {
  return (
    <span
      className="inline-flex items-center gap-1 ml-2 align-middle text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"
      title="Data aslinya belum ada atau gagal dimuat, jadi angka ini hanya contoh tampilan."
    >
      <Info className="w-3 h-3" /> Data contoh
    </span>
  );
}

// Ikon "i": keterangan muncul saat ditunjuk mouse, disentuh, atau difokus keyboard.
// Letaknya mengikuti induk terdekat yang `relative` (judul atau kepala kolom):
// buka="kanan" rata kiri dengan induk, buka="kiri" rata kanan.
function InfoHover({ teks, buka = "kanan" }) {
  return (
    <span className="group ml-1 inline-flex align-middle">
      <button type="button" aria-label={teks} className="cursor-help text-slate-400 outline-none hover:text-brand focus-visible:text-brand">
        <Info className="w-3.5 h-3.5" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute top-full z-20 mt-1.5 w-60 max-w-[80vw] rounded-lg bg-navy px-3 py-2 text-left text-[11px] font-semibold normal-case leading-snug tracking-normal text-white opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${buka === "kiri" ? "right-0" : "left-0"}`}
      >
        {teks}
      </span>
    </span>
  );
}

function JudulKartu({ judul, info, kanan, contoh }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h4 className="relative text-sm font-extrabold">
          {judul}
          {info && <InfoHover teks={info} />}
          {contoh && <TandaContoh />}
        </h4>
      </div>
      {kanan}
    </div>
  );
}

function AngkaKanan({ label, nilai }) {
  return (
    <div className="text-right shrink-0">
      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="text-[15px] font-extrabold">{nilai}</p>
    </div>
  );
}

function Tautan({ children }) {
  return (
    <Link to={jalur("uang-muka")} className="inline-flex items-center gap-1.5 pt-1.5 text-[13px] font-bold text-brand hover:underline">
      {children} <ArrowRight className="w-4 h-4" />
    </Link>
  );
}

// ---------- Ringkasan dari daftar uang muka ----------
function ringkasUangMuka(baris) {
  const siap = baris.filter((u) => u.status === "disetujui");
  const selisih = baris.filter((u) => u.status === "cair" && u.jumlah_spj > 0).map((u) => Number(u.total_spj) - Number(u.nominal));
  const kurang = selisih.filter((s) => s > 0);
  const lebih = selisih.filter((s) => s < 0);
  return {
    siap: { jumlah: siap.length, nilai: jumlahkan(siap, (u) => u.nominal) },
    selisih: {
      jumlah: selisih.length,
      kurang: { jumlah: kurang.length, nilai: jumlahkan(kurang, (s) => s) },
      lebih: { jumlah: lebih.length, nilai: -jumlahkan(lebih, (s) => s) },
      nihil: selisih.length - kurang.length - lebih.length,
    },
    tahap: TAHAP.map((t) => {
      const b = baris.filter((u) => u.status === t.status);
      return { ...t, jumlah: b.length, nilai: jumlahkan(b, (u) => u.nominal) };
    }),
  };
}

function PerluTindakan({ ringkas, contoh }) {
  const { siap, selisih } = ringkas;
  const rincian = [
    selisih.kurang.jumlah && `${selisih.kurang.jumlah} kurang bayar ${rupiah(selisih.kurang.nilai)}`,
    selisih.lebih.jumlah && `${selisih.lebih.jumlah} lebih bayar ${rupiah(selisih.lebih.nilai)}`,
    selisih.nihil && `${selisih.nihil} nihil`,
  ].filter(Boolean);
  const kolom = "px-6 py-5 flex flex-col gap-1.5 min-w-0";
  const label = "relative text-[11px] font-bold text-slate-500 uppercase tracking-wide";
  return (
    <section>
      <h3 className="text-[15px] font-extrabold mb-2.5">Perlu tindakan Anda{contoh && <TandaContoh />}</h3>
      <div className={`${kelasKartu} grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-mist`}>
        <div className={kolom}>
          <p className={label}>
            Siap dicairkan
            <InfoHover
              teks={siap.jumlah > 0 ? "Sudah disetujui PPK. Serahkan dana ke operator bidang, lalu tandai cair." : "Tidak ada uang muka yang menunggu pencairan."}
            />
          </p>
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-[26px] font-extrabold">{siap.jumlah} uang muka</span>
            {siap.jumlah > 0 && <span className="text-base font-bold">{rupiah(siap.nilai)}</span>}
          </p>
          <Tautan>Buka Uang Muka</Tautan>
        </div>
        <div className={kolom}>
          <p className={label}>
            Selisih SPJ belum beres
            <InfoHover teks={selisih.jumlah > 0 ? `SPJ sudah terhubung. ${rincian.join(", ")}.` : "Tidak ada selisih yang perlu dibereskan."} />
          </p>
          <p className="text-[26px] font-extrabold">{selisih.jumlah} uang muka</p>
          <Tautan>Lihat di Uang Muka</Tautan>
        </div>
      </div>
    </section>
  );
}

// ---------- Grafik garis realisasi per bulan ----------
// Batas atas sumbu dibulatkan supaya garis bantunya angka yang rapi.
function batasAtas(maks) {
  if (maks <= 0) return 4e6;
  const kasar = maks / 4;
  const p = 10 ** Math.floor(Math.log10(kasar));
  return [1, 2, 2.5, 4, 5, 10].map((k) => k * p).find((s) => s >= kasar) * 4;
}

function GrafikBulanan({ bulanan, tahun, contoh }) {
  const muncul = useMuncul();
  const [aktif, setAktif] = useState(null);
  const sekarang = hariIni();
  const berjalan = String(tahun) === sekarang.slice(0, 4);
  const n = berjalan ? Number(sekarang.slice(5, 7)) : 12;
  const nilai = bulanan.slice(0, n).map((v) => Number(v) || 0);
  const total = jumlahkan(bulanan, (v) => v);
  const sampai = `${sekarang.slice(8, 10)}/${sekarang.slice(5, 7)}`;

  const W = 632, H = 212, X0 = 44, ATAS = 10, BAWAH = 188;
  const slot = (W - X0) / 12;
  const maks = batasAtas(Math.max(0, ...nilai));
  const x = (i) => X0 + slot * (i + 0.5);
  const y = (v) => BAWAH - (v / maks) * (BAWAH - ATAS);
  const titik = nilai.map((v, i) => [x(i), y(v)]);
  // Bulan berjalan belum lengkap: ruas terakhir digambar lebih muda.
  const muda = berjalan && n > 1;
  const penuh = muda ? titik.slice(0, -1) : titik;
  const garis = penuh.map(([a, b]) => `${a},${b}`).join(" ");
  const iMaks = nilai.indexOf(Math.max(...nilai));
  const iAkhir = n - 1;
  const labelDiBawah = (i) => i === iAkhir && i > 0 && nilai[i] < nilai[i - 1];

  // Animasi: garis tergambar dari kiri dengan kecepatan tetap, dan tiap titik
  // muncul saat garis sampai di titik itu.
  const jarakKe = [0];
  for (let i = 1; i < titik.length; i++) {
    jarakKe.push(jarakKe[i - 1] + Math.hypot(titik[i][0] - titik[i - 1][0], titik[i][1] - titik[i - 1][1]));
  }
  const JEDA = 200, LAMA = 900;
  const waktu = (d) => (d / (jarakKe.at(-1) || 1)) * LAMA;
  const gambar = (dari, ke) => {
    const p = ke - dari + 1;
    return {
      strokeDasharray: p,
      strokeDashoffset: muncul ? 0 : p + 1,
      transition: `stroke-dashoffset ${waktu(ke - dari)}ms linear ${JEDA + waktu(dari)}ms`,
    };
  };
  const tampak = (tunda, lama = 200) => ({ opacity: muncul ? 1 : 0, transition: `opacity ${lama}ms ease-out ${tunda}ms` });
  // Kotak angka saat hover: bergeser dari rata kiri (Jan) ke rata kanan (Des)
  // supaya tidak keluar kartu; pindah ke bawah titik kalau titiknya dekat atas.
  const tip = aktif !== null && {
    left: `${(x(aktif) / W) * 100}%`,
    top: `${(titik[aktif][1] / H) * 100}%`,
    transform: `translate(${-15 - (70 * aktif) / 11}%, ${titik[aktif][1] < 60 ? "12px" : "calc(-100% - 12px)"})`,
  };

  return (
    <div className={`${kelasKartu} p-5 flex flex-col gap-4 min-w-0`}>
      <JudulKartu
        contoh={contoh}
        judul="Realisasi SPJ per bulan"
        info={`Bruto semua SPJ aktif, semua bidang.${muda ? ` Garis muda = ${BULAN_PANJANG[iAkhir]}, baru sampai ${sampai}.` : ""}`}
        kanan={<AngkaKanan label={`Total ${tahun}`} nilai={rupiah(total)} />}
      />
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full h-auto overflow-visible"
          role="img"
          aria-label={`Realisasi SPJ per bulan tahun ${tahun}, total ${rupiah(total)}`}
          onPointerLeave={() => setAktif(null)}
        >
          {[0, 1, 2, 3, 4].map((k) => {
            const v = (maks / 4) * k;
            return (
              <g key={k}>
                <line x1={X0} x2={W} y1={y(v)} y2={y(v)} className={k === 0 ? "stroke-[#c9d3e1]" : "stroke-[#e9edf4]"} />
                <text x={36} y={y(v) + 4} textAnchor="end" className="fill-slate-500 text-[11px] font-medium">
                  {singkat(v)}
                </text>
              </g>
            );
          })}
          {BULAN.map((b, i) => (
            <text key={b} x={x(i)} y={206} textAnchor="middle" className={`text-[11px] ${i === aktif ? "fill-navy font-bold" : "fill-slate-500 font-medium"}`}>
              {b}
            </text>
          ))}
          {aktif !== null && <line x1={x(aktif)} x2={x(aktif)} y1={ATAS} y2={BAWAH} strokeDasharray="3 3" className="stroke-[#c9d3e1]" />}
          {penuh.length > 1 && (
            <polygon
              points={`${penuh[0][0]},${BAWAH} ${garis} ${penuh.at(-1)[0]},${BAWAH}`}
              className="fill-brand/10"
              style={tampak(JEDA + LAMA / 2, 500)}
            />
          )}
          <polyline
            points={garis}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            className="stroke-brand"
            style={gambar(0, jarakKe[penuh.length - 1])}
          />
          {muda && (
            <line
              x1={penuh.at(-1)[0]}
              y1={penuh.at(-1)[1]}
              x2={titik.at(-1)[0]}
              y2={titik.at(-1)[1]}
              strokeWidth={2}
              strokeLinecap="round"
              className="stroke-[#9db6da]"
              style={gambar(jarakKe[n - 2], jarakKe[n - 1])}
            />
          )}
          {titik.map(([a, b], i) => (
            <g key={i} style={tampak(JEDA + waktu(jarakKe[i]))}>
              <circle cx={a} cy={b} r={i === aktif ? 5.5 : 4} strokeWidth={2} className={`stroke-white ${muda && i === iAkhir ? "fill-[#9db6da]" : "fill-brand"}`} />
              {(i === iMaks || i === iAkhir) && nilai[i] > 0 && i !== aktif && (
                <text x={a} y={labelDiBawah(i) ? b + 20 : b - 11} textAnchor="middle" className="fill-slate-600 text-[11px] font-bold">
                  {singkat(nilai[i])}
                </text>
              )}
            </g>
          ))}
          {/* Bidang hover selebar satu bulan, di atas semua tanda. */}
          {titik.map((_, i) => (
            <rect key={i} x={X0 + slot * i} y={0} width={slot} height={BAWAH} fill="transparent" onPointerEnter={() => setAktif(i)} />
          ))}
        </svg>
        {tip && (
          <div className="absolute z-10 pointer-events-none bg-white border border-mist rounded-md shadow-md px-2.5 py-1.5 whitespace-nowrap" style={tip}>
            <p className="text-[11px] font-bold text-slate-500">
              {BULAN_PANJANG[aktif]} {tahun}
              {muda && aktif === iAkhir && `, sampai ${sampai}`}
            </p>
            <p className="text-sm font-extrabold tabular-nums">{rupiah(nilai[aktif])}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Batang bersegmen posisi uang muka ----------
function PosisiUangMuka({ tahap, tahun, contoh }) {
  const muncul = useMuncul();
  const jumlah = jumlahkan(tahap, (t) => t.jumlah);
  const nilai = jumlahkan(tahap, (t) => t.nilai);
  const isi = tahap.filter((t) => t.nilai > 0);
  // Persen dicetak di dalam segmen hanya kalau muat (≥ 10%); kalau tidak, di keterangan.
  const muat = (t) => t.nilai / nilai >= 0.1;
  const pct = (t) => `${Math.round((t.nilai / nilai) * 100)}%`;

  return (
    <div className={`${kelasKartu} p-5 flex flex-col gap-4 min-w-0`}>
      <JudulKartu contoh={contoh} judul={`Posisi uang muka ${tahun}`} info={`${jumlah} uang muka · ${rupiah(nilai)}, menurut tahapnya`} />
      {nilai > 0 ? (
        <>
          <div
            className="flex gap-0.5 h-7"
            role="img"
            aria-label={isi.map((t) => `${t.label} ${pct(t)}`).join(", ")}
            style={{ clipPath: muncul ? "inset(0 0 0 0)" : "inset(0 100% 0 0)", transition: `clip-path 800ms ${MULUS} 200ms` }}
          >
            {isi.map((t) => (
              <div
                key={t.status}
                className={`${t.warna} rounded flex items-center pl-2 overflow-hidden`}
                style={{ flex: `${t.nilai} 1 0` }}
                title={`${t.label}: ${rupiah(t.nilai)} (${pct(t)})`}
              >
                {muat(t) && <span className={`${t.teks} text-xs font-bold`}>{pct(t)}</span>}
              </div>
            ))}
          </div>
          <div className="divide-y divide-[#eef1f5]">
            {tahap.map((t) => (
              <div key={t.status} className="flex items-center gap-2.5 py-2">
                <span className={`${t.warna} w-2.5 h-2.5 rounded-sm shrink-0`} />
                <span className="text-[13px] font-semibold flex-1 min-w-0 truncate">
                  {t.label}
                  {t.nilai > 0 && !muat(t) && ` · ${pct(t)}`}
                </span>
                <span className="text-xs text-slate-500 font-medium w-24 text-right hidden sm:inline">{t.jumlah} uang muka</span>
                <span className="text-[13px] font-bold w-28 text-right tabular-nums">{rupiah(t.nilai)}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-400 font-semibold">Belum ada uang muka tahun ini.</p>
      )}
    </div>
  );
}

// ---------- Daftar meter realisasi per bidang ----------
function RealisasiBidang({ perBidang, sisa, contoh }) {
  const muncul = useMuncul();
  const urut = perBidang
    .map((b) => ({ ...b, p: b.pagu > 0 ? persen(b.realisasi, b.pagu) : null }))
    .sort((a, b) => (b.p ?? -1) - (a.p ?? -1));
  const kolomKepala = "text-[11px] font-bold text-slate-500";

  return (
    <div className={`${kelasKartu} p-5 flex flex-col gap-4 min-w-0`}>
      <JudulKartu
        contoh={contoh}
        judul="Realisasi anggaran per bidang"
        info="Sisa = pagu − realisasi − uang muka yang masih berjalan"
        kanan={<AngkaKanan label="Sisa pagu total" nilai={rupiah(sisa)} />}
      />
      <div className="divide-y divide-[#eef1f5]">
        <div className="flex items-center gap-2 sm:gap-4 pb-1.5">
          <span className={`${kolomKepala} w-12 sm:w-16`}>Bidang</span>
          <span className={`${kolomKepala} flex-1`}>Realisasi dari pagu</span>
          <span className={`${kolomKepala} w-14 text-right`}>Terpakai</span>
          <span className={`${kolomKepala} w-24 sm:w-32 text-right`}>Sisa pagu</span>
        </div>
        {urut.map((b, i) => (
          <div key={b.bidang} className="flex items-center gap-2 sm:gap-4 py-2.5">
            <span className="w-12 sm:w-16 text-[13px] font-bold">{b.bidang}</span>
            <div className="flex-1 h-2.5 rounded-full bg-mist overflow-hidden" title={`Realisasi ${rupiah(b.realisasi)} dari pagu ${rupiah(b.pagu)}`}>
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: muncul ? `${Math.min(100, b.p ?? 0)}%` : 0, transition: `width 800ms ${MULUS} ${200 + i * 60}ms` }}
              />
            </div>
            <span className="w-14 text-right text-[13px] font-bold tabular-nums">{b.p == null ? "—" : fmtPersen(b.p)}</span>
            <span className="w-24 sm:w-32 text-right text-[12.5px] font-medium text-slate-600 tabular-nums">{rupiah(b.sisa)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Donat pagu ----------
function DonatPagu({ pagu, realisasi, uangMuka, tahun, contoh }) {
  const muncul = useMuncul();
  // Bagian yang sedang di-hover (di donat atau di keterangannya).
  const [aktif, setAktif] = useState(null);
  const sisa = Math.max(0, pagu - realisasi - uangMuka);
  const bagian = [
    { label: "Realisasi", nilai: realisasi, warna: "stroke-navy", kotak: "bg-navy" },
    { label: "Uang muka berjalan", nilai: uangMuka, warna: "stroke-[#7798cb]", kotak: "bg-[#7798cb]" },
    { label: "Sisa pagu", nilai: sisa, warna: "stroke-mist", kotak: "bg-mist" },
  ];
  const total = jumlahkan(bagian, (b) => b.nilai);
  const R = 60, K = 2 * Math.PI * R;
  const celah = bagian.filter((b) => b.nilai > 0).length > 1 ? 2 : 0;
  const pilih = bagian.find((b) => b.label === aktif);
  const redup = (b) => aktif !== null && aktif !== b.label;
  const hover = (b) => ({ onPointerEnter: () => setAktif(b.label), onPointerLeave: () => setAktif(null) });
  let mulai = 0;

  return (
    <div className={`${kelasKartu} p-5 flex flex-col gap-4 min-w-0`}>
      <JudulKartu contoh={contoh} judul={`Pagu ${tahun}`} info={`${rupiah(pagu)} · semua bidang`} />
      <div className="flex items-center gap-6">
        <div className="relative w-[140px] h-[140px] shrink-0">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" role="img" aria-label={bagian.map((b) => `${b.label} ${rupiah(b.nilai)}`).join(", ")}>
            {total > 0 &&
              bagian.map((b) => {
                const panjang = (b.nilai / total) * K;
                // Animasi: semua bagian melebar bersama dari arah jam 12.
                const el = b.nilai > 0 && (
                  <circle
                    key={b.label}
                    cx={70}
                    cy={70}
                    r={R}
                    fill="none"
                    strokeWidth={20}
                    className={b.warna}
                    {...hover(b)}
                    style={{
                      strokeDasharray: `${muncul ? Math.max(0, panjang - celah) : 0} ${K}`,
                      strokeDashoffset: muncul ? -mulai : 0,
                      opacity: redup(b) ? 0.35 : 1,
                      transition: `stroke-dasharray 900ms ${MULUS} 200ms, stroke-dashoffset 900ms ${MULUS} 200ms, opacity 150ms`,
                    }}
                  />
                );
                mulai += panjang;
                return el;
              })}
          </svg>
          {/* Tengah donat: persen terpakai, atau persen bagian yang di-hover. */}
          <div className="absolute inset-0 px-6 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[22px] font-extrabold leading-7">{fmtPersen(pilih ? persen(pilih.nilai, total) : persen(realisasi + uangMuka, pagu))}</span>
            <span className="text-xs text-slate-500 font-medium leading-tight">{pilih ? pilih.label.toLowerCase() : "terpakai"}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3 min-w-0">
          {bagian.map((b) => (
            <div key={b.label} className={`min-w-0 cursor-default transition-opacity ${redup(b) ? "opacity-40" : ""}`} {...hover(b)}>
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                <span className={`${b.kotak} w-2.5 h-2.5 rounded-sm shrink-0`} /> {b.label}
              </p>
              <p className="text-base font-extrabold tabular-nums">{rupiah(b.nilai)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Tabel rekap per bidang ----------
// Selisih dihitung dari uang muka yang sudah dicairkan dan sudah punya SPJ:
// SPJ > uang muka = kurang bayar (dibayar Bendahara), SPJ < uang muka = lebih
// bayar (dikembalikan Operator). Kolom memuat total, termasuk yang sudah
// diselesaikan, supaya uangnya tetap terlacak; yang masih berstatus cair
// (belum diselesaikan Bendahara) membuat angkanya merah; kalau sudah beres, hijau.
function rekapBidang(perBidang, baris) {
  const urutan = [...new Set([...perBidang.map((b) => b.bidang), ...baris.map((u) => u.bidang)])];
  const selisihDari = (daftar) => daftar.filter((u) => u.jumlah_spj > 0).map((u) => Number(u.total_spj) - Number(u.nominal));
  const kurang = (selisih) => jumlahkan(selisih.filter((s) => s > 0), (s) => s);
  const lebih = (selisih) => -jumlahkan(selisih.filter((s) => s < 0), (s) => s);
  return urutan.map((bidang) => {
    const p = perBidang.find((b) => b.bidang === bidang);
    const dicairkan = baris.filter((u) => u.bidang === bidang && ["cair", "selesai"].includes(u.status));
    const berjalan = dicairkan.filter((u) => u.status === "cair");
    const semua = selisihDari(dicairkan);
    const belum = selisihDari(berjalan);
    const belumDibayar = kurang(belum);
    const belumDikembalikan = lebih(belum);
    // Tanpa uang muka yang dicairkan berarti tidak ada tunggakan: Lunas.
    const status = berjalan.some((u) => !u.jumlah_spj)
      ? "Belum SPJ"
      : belumDibayar || belumDikembalikan
        ? "Belum lunas"
        : "Lunas";
    return {
      bidang,
      p,
      dicairkan: jumlahkan(dicairkan, (u) => u.nominal),
      kurangBayar: kurang(semua),
      lebihBayar: lebih(semua),
      belumDibayar,
      belumDikembalikan,
      status,
    };
  });
}

const WARNA_STATUS = {
  Lunas: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Belum lunas": "bg-rose-50 text-rose-700 border-rose-200",
  "Belum SPJ": "bg-amber-50 text-amber-700 border-amber-200",
};

function RekapBidang({ perBidang, uangMuka, tahun, contoh }) {
  const baris = rekapBidang(perBidang, uangMuka);
  const kepala = "py-3 px-3 font-bold align-bottom";
  const angka = "py-3 px-3 whitespace-nowrap tabular-nums";
  const uang = (n) => (n > 0 ? rupiah(n) : "—");
  // Selisih: merah kalau masih ada yang belum beres, hijau kalau sudah beres semua.
  const warnaSelisih = (total, belum) => (total > 0 ? (belum > 0 ? "font-bold text-rose-700" : "font-bold text-emerald-700") : "");

  return (
    <section>
      <h3 className="text-[15px] font-extrabold mb-2.5">Rekap per bidang {tahun}{contoh && <TandaContoh />}</h3>
      {/* relative: teks sr-only di sel ikut terpotong kotak ini, tidak melebarkan halaman di HP. */}
      <div className={`${kelasKartu} relative overflow-x-auto`}>
        {baris.length ? (
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-slate-500 border-b border-mist bg-paper/40">
                <th className={`${kepala} w-12`}>No</th>
                <th className={kepala}>Bidang</th>
                <th className={kepala}>Total pagu</th>
                <th className={kepala}>Realisasi SPJ</th>
                <th className={kepala}>Sisa pagu</th>
                <th className={kepala}>Uang muka dicairkan</th>
                <th className={`${kepala} relative`}>
                  Kurang bayar
                  <InfoHover buka="kiri" teks="Dibayar Bendahara ke Operator. Merah: masih ada yang belum dibayar. Hijau: sudah dibayar semua." />
                </th>
                <th className={`${kepala} relative`}>
                  Lebih bayar
                  <InfoHover buka="kiri" teks="Dikembalikan Operator ke Bendahara. Merah: masih ada yang belum dikembalikan. Hijau: sudah dikembalikan semua." />
                </th>
                <th className={kepala}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist/60">
              {baris.map((b, i) => (
                <tr key={b.bidang} className="hover:bg-paper/40">
                  <td className="py-3 px-3 text-slate-500 tabular-nums">{i + 1}</td>
                  <td className="py-3 px-3 font-bold">{b.bidang}</td>
                  <td className={angka}>{b.p ? rupiah(b.p.pagu) : "—"}</td>
                  <td className={angka}>{b.p ? rupiah(b.p.realisasi) : "—"}</td>
                  <td className={`${angka} font-bold`}>{b.p ? rupiah(b.p.sisa) : "—"}</td>
                  <td className={angka}>{uang(b.dicairkan)}</td>
                  <td className={`${angka} ${warnaSelisih(b.kurangBayar, b.belumDibayar)}`}>
                    {uang(b.kurangBayar)}
                    {b.kurangBayar > 0 && <span className="sr-only">{b.belumDibayar > 0 ? ", masih ada yang belum dibayar" : ", sudah dibayar"}</span>}
                  </td>
                  <td className={`${angka} ${warnaSelisih(b.lebihBayar, b.belumDikembalikan)}`}>
                    {uang(b.lebihBayar)}
                    {b.lebihBayar > 0 && <span className="sr-only">{b.belumDikembalikan > 0 ? ", masih ada yang belum dikembalikan" : ", sudah dikembalikan"}</span>}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className={`inline-flex text-[11px] font-bold px-2 py-0.5 rounded-lg border ${WARNA_STATUS[b.status]}`}>{b.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-10 px-4 text-center text-sm font-semibold text-slate-400">Belum ada data pagu maupun uang muka tahun ini.</p>
        )}
      </div>
    </section>
  );
}

export default function BerandaBendahara() {
  const tahunIni = Number(hariIni().slice(0, 4));
  // Pilihan tahun sama dengan halaman Pagu Anggaran (unggah-pok): tahun depan, tahun ini, tahun lalu.
  const pilihanTahun = [tahunIni + 1, tahunIni, tahunIni - 1].map(String);
  const [tahun, setTahun] = useState(String(tahunIni));
  const tanggalPanjang = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  // undefined = sedang dimuat; null = server tidak menjawab.
  const [uangMuka, setUangMuka] = useState();
  const [pagu, setPagu] = useState();

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `api/kwitansi/uang-muka?tahun=${tahun}` })
      .then((r) => !usang && setUangMuka(Array.isArray(r) ? r : null))
      .catch(() => !usang && setUangMuka(null));
    apiKwitansi({ url: `api/kwitansi/pagu?tahun=${tahun}` })
      .then((r) => !usang && setPagu(Array.isArray(r?.bulanan) ? r : null))
      .catch(() => !usang && setPagu(null));
    return () => {
      usang = true;
    };
  }, [tahun]);

  const dimuat = uangMuka === undefined || pagu === undefined;
  const ringkas = ringkasUangMuka(uangMuka || UANG_MUKA_CONTOH);
  // Realisasi bulanan selalu asli kalau server menjawab; pagu baru dipakai
  // kalau admin sudah mengisinya (sama dengan PanelAnggaran.jsx).
  const bulananContoh = !pagu;
  const paguContoh = !(pagu?.pagu > 0);
  const dataBulanan = bulananContoh ? PAGU_CONTOH : pagu;
  const dataPagu = paguContoh ? PAGU_CONTOH : pagu;

  // Ganti tahun: tampilkan "Memuat data…" lagi sampai data tahun itu datang.
  const gantiTahun = (t) => {
    setTahun(t);
    setUangMuka(undefined);
    setPagu(undefined);
  };

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-20 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">Dashboard</h1>
            <p className="text-xs text-slate-500 font-medium truncate">
              Semua bidang · Tahun anggaran {tahun} · Keadaan per {tanggalPanjang}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="pilih-tahun-dashboard" className="text-xs font-bold text-slate-500">
              TA
            </label>
            <select
              id="pilih-tahun-dashboard"
              value={tahun}
              onChange={(e) => gantiTahun(e.target.value)}
              className="rounded-xl border border-mist bg-paper px-3 py-2 text-sm font-bold text-navy outline-none focus:border-brand tabular-nums"
            >
              {pilihanTahun.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 space-y-7">
        {dimuat ? (
          <p className="text-sm text-slate-400 font-semibold">Memuat data…</p>
        ) : (
          <>
            <PerluTindakan ringkas={ringkas} contoh={!uangMuka} />

            <RekapBidang
              contoh={!uangMuka || paguContoh}
              perBidang={dataPagu.perBidang || []}
              uangMuka={uangMuka || UANG_MUKA_CONTOH}
              tahun={tahun}
            />

            <section>
              <h3 className="text-[15px] font-extrabold mb-2.5">Uang muka dan belanja {tahun}</h3>
              <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_420px] gap-5">
                <GrafikBulanan contoh={bulananContoh} bulanan={dataBulanan.bulanan} tahun={tahun} />
                <PosisiUangMuka contoh={!uangMuka} tahap={ringkas.tahap} tahun={tahun} />
              </div>
            </section>

            <section>
              <h3 className="text-[15px] font-extrabold mb-2.5">Anggaran {tahun}</h3>
              <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_420px] gap-5">
                <RealisasiBidang contoh={paguContoh} perBidang={dataPagu.perBidang || []} sisa={Number(dataPagu.sisa) || 0} />
                <DonatPagu
                  contoh={paguContoh}
                  pagu={Number(dataPagu.pagu) || 0}
                  realisasi={Number(dataPagu.realisasi) || 0}
                  uangMuka={Number(dataPagu.uangMuka) || 0}
                  tahun={tahun}
                />
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
