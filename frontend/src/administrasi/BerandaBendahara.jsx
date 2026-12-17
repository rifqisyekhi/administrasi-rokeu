import { Info } from "lucide-react";
import { hariIni, rupiah, tgl } from "./bersama/alat";
import PanelAnggaran from "./PanelAnggaran";
import { PERJALANAN_CONTOH, PERSETUJUAN_CONTOH } from "./bendaharaContoh";

// =========================================================
// DASHBOARD BENDAHARA (HALAMAN AWAL /administrasi UNTUK PERAN BENDAHARA)
// =========================================================
//
// Dipilih oleh Beranda.jsx saat yang login berperan bendahara. SEMENTARA
// hanya tampilan: semua angka dari data contoh (bendaharaContoh.js), tanpa
// tombol aksi. Gaya mengikuti Dashboard operator (Beranda.jsx).

// 3.920.500 → "Rp 3,92 jt" untuk kartu ringkasan yang sempit.
function rupiahSingkat(n) {
  const v = Number(n) || 0;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  if (v >= 1e9) return `Rp ${f(v / 1e9)} M`;
  if (v >= 1e6) return `Rp ${f(v / 1e6)} jt`;
  return rupiah(v);
}

function sapaan() {
  const jam = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()));
  return jam < 11 ? "Selamat pagi" : jam < 15 ? "Selamat siang" : jam < 18 ? "Selamat sore" : "Selamat malam";
}

// Antrean pencairan: perjalanan dinas luar kota yang aktif dan masih di tahap uang muka.
const ANTREAN = PERJALANAN_CONTOH.filter((p) => p.jenis === "luar" && p.status === "aktif" && p.tahap === "uang_muka");

// Selisih: tahap selesai, ada uang muka, dan SPJ-nya sudah disetujui PPK.
// selisih > 0 kurang bayar (Bendahara membayar), < 0 lebih bayar (Operator menyetor).
const BKU_DISETUJUI = new Map(PERSETUJUAN_CONTOH.filter((s) => s.status === "disetujui").map((s) => [s.id, s.nomor_bku]));
const SELISIH = PERJALANAN_CONTOH.filter((p) => p.status === "aktif" && p.tahap === "selesai" && p.uang_muka > 0 && BKU_DISETUJUI.has(p.id)).map(
  (p) => ({ ...p, selisih: p.total - p.uang_muka, nomor_bku: BKU_DISETUJUI.get(p.id) }),
);

const BELUM_CAIR = ANTREAN.reduce((a, p) => a + p.uang_muka, 0);
const KURANG_BAYAR = SELISIH.reduce((a, p) => a + Math.max(p.selisih, 0), 0);

function LabelSelisih({ selisih }) {
  const [label, kelas] =
    selisih > 0
      ? ["Kurang bayar", "bg-amber-50 text-amber-700 border-amber-200"]
      : selisih < 0
        ? ["Lebih bayar", "bg-emerald-50 text-emerald-700 border-emerald-200"]
        : ["Nihil", "bg-paper text-slate-500 border-mist"];
  return <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap ${kelas}`}>{label}</span>;
}

export default function BerandaBendahara({ operator }) {
  const tahun = hariIni().slice(0, 4);
  const namaDepan = String(operator.nama || "").split(/[ ,]/)[0];

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">Dashboard</h1>
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"
                title="Angka karangan untuk contoh tampilan, bukan data sebenarnya."
              >
                <Info className="w-3 h-3" /> Data contoh
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium truncate">Administrasi Rokeu • Semua bidang • Tahun {tahun}</p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Sambutan */}
        <section className="rounded-3xl bg-gradient-to-br from-navy via-nav-hover to-brand text-white p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <p className="text-sm text-white/80 font-semibold">{sapaan()},</p>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-1">{namaDepan || "Pegawai"} 👋</h2>
          <p className="text-sm text-white/80 mt-2 max-w-xl">Cairkan uang muka dan bereskan selisih SPJ seluruh bidang.</p>
        </section>

        {/* Ringkasan */}
        <section>
          <h3 className="text-sm font-extrabold mb-3">Ringkasan bendahara</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              ["Antrean pencairan", ANTREAN.length],
              ["Uang muka belum cair", rupiahSingkat(BELUM_CAIR), rupiah(BELUM_CAIR)],
              ["Selisih belum beres", SELISIH.length],
              ["Kurang bayar", rupiahSingkat(KURANG_BAYAR), rupiah(KURANG_BAYAR)],
            ].map(([l, v, lengkap]) => (
              <div key={l} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{l}</p>
                <p className="text-lg sm:text-2xl font-black tabular-nums mt-1 truncate" title={lengkap}>
                  {v}
                </p>
                {lengkap && <p className="text-[11px] text-slate-500 tabular-nums truncate">{lengkap}</p>}
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-6">
          {/* Antrean pencairan uang muka */}
          <section className="min-w-0">
            <h3 className="text-sm font-extrabold mb-3">Antrean pencairan uang muka</h3>
            <div className="bg-white rounded-2xl border border-mist shadow-2xs divide-y divide-mist">
              {ANTREAN.map((p) => (
                <div key={p.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{p.maksud}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {p.bidang} • {p.kota_tujuan} • {tgl(p.tanggal_berangkat)} • {p.jumlah_peserta} orang
                    </p>
                  </div>
                  <p className="text-sm font-extrabold tabular-nums whitespace-nowrap">{rupiah(p.uang_muka)}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Selisih SPJ yang sudah disetujui PPK */}
          <section className="min-w-0">
            <h3 className="text-sm font-extrabold mb-3">Selisih SPJ</h3>
            <div className="bg-white rounded-2xl border border-mist shadow-2xs divide-y divide-mist">
              {SELISIH.map((p) => (
                <div key={p.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{p.maksud}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {p.bidang} • {p.kota_tujuan} • BKU {p.nomor_bku}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <LabelSelisih selisih={p.selisih} />
                    {p.selisih !== 0 && <p className="text-sm font-extrabold tabular-nums whitespace-nowrap">{rupiah(Math.abs(p.selisih))}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Pagu & realisasi anggaran (komponen yang sudah ada, data contoh) */}
        <PanelAnggaran operator={operator} />
      </main>
    </div>
  );
}
