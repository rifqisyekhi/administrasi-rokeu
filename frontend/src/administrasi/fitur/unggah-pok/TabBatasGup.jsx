import { useState } from "react";
import { Clock, RotateCcw, Save, SlidersHorizontal, Wallet } from "lucide-react";
import {
  BATAS_GUP_AWAL,
  fmtPersen,
  kelasInput,
  kelasKartu,
  persen,
  rupiah,
  singkat,
  waktuSekarangLabel,
} from "./dataContoh";

// =========================================================
// TAB 4: MENGATUR BATAS GUP RM DAN PNBP
// =========================================================

function InputRupiah({ id, value, onChange }) {
  const tampil = value === "" || value === undefined ? "" : Number(value).toLocaleString("id-ID");
  return (
    <input
      id={id}
      inputMode="numeric"
      value={tampil}
      onChange={(e) => onChange(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
      className={`${kelasInput} tabular-nums`}
    />
  );
}

function KartuPengaturanGup({ kunci, data, onUbah, onSimpan, onReset }) {
  const sisa = Math.max(0, data.totalUp - data.terpakaiContoh);
  const pPakai = persen(data.terpakaiContoh, data.totalUp);
  const perluGup = pPakai >= data.minimalPersenGup;
  const menipis = pPakai >= data.ambangPeringatan;
  const warnaBar = menipis ? "bg-rose-500" : perluGup ? "bg-amber-600" : "bg-brand";

  return (
    <div className={`${kelasKartu} flex flex-col justify-between gap-4 min-w-0`}>
      <div className="space-y-4 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-brand shrink-0" />
              <h3 className="text-sm font-extrabold truncate">{data.judul}</h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{data.catatan}</p>
          </div>
          <span
            className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
              data.sumber === "RM"
                ? "bg-brand/10 text-brand border-brand/20"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {data.sumber}
          </span>
        </div>

        {/* Pratinjau posisi UP/GUP saat ini */}
        <div className="rounded-2xl bg-paper border border-mist p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-600">Simulasi posisi UP saat ini</span>
            <span
              className={`font-extrabold tabular-nums ${
                menipis ? "text-rose-600" : perluGup ? "text-amber-700" : "text-navy"
              }`}
            >
              {fmtPersen(pPakai)} terpakai
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-mist overflow-hidden" role="presentation">
            <div className={`h-full rounded-full ${warnaBar}`} style={{ width: `${Math.min(100, pPakai)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
            <span>Terpakai {rupiah(data.terpakaiContoh)}</span>
            <span>Sisa UP {rupiah(sisa)}</span>
          </div>
          <p className="text-[11px] font-semibold">
            {menipis ? (
              <span className="text-rose-600">Peringatan: melewati ambang {data.ambangPeringatan}%, segera ajukan GUP.</span>
            ) : perluGup ? (
              <span className="text-amber-700">Sudah memenuhi syarat minimal GUP ({data.minimalPersenGup}%).</span>
            ) : (
              <span className="text-emerald-700">Masih aman di bawah batas minimal GUP ({data.minimalPersenGup}%).</span>
            )}
          </p>
        </div>

        {/* Form batas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`up-${kunci}`}>
              Total UP {data.sumber} (Rp)
            </label>
            <InputRupiah
              id={`up-${kunci}`}
              value={data.totalUp}
              onChange={(v) => onUbah(kunci, "totalUp", v)}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`maks-${kunci}`}>
              Maks. per transaksi SPBY (Rp)
            </label>
            <InputRupiah
              id={`maks-${kunci}`}
              value={data.maksPerSpby}
              onChange={(v) => onUbah(kunci, "maksPerSpby", v)}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`min-${kunci}`}>
              Minimal pengajuan GUP (%)
            </label>
            <input
              id={`min-${kunci}`}
              type="number"
              min={1}
              max={100}
              value={data.minimalPersenGup}
              onChange={(e) => onUbah(kunci, "minimalPersenGup", Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
              className={`${kelasInput} tabular-nums`}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`warn-${kunci}`}>
              Ambang peringatan menipis (%)
            </label>
            <input
              id={`warn-${kunci}`}
              type="number"
              min={1}
              max={100}
              value={data.ambangPeringatan}
              onChange={(e) => onUbah(kunci, "ambangPeringatan", Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
              className={`${kelasInput} tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`hari-${kunci}`}>
              Pengingat jatuh tempo revolving (hari sejak GUP terakhir)
            </label>
            <input
              id={`hari-${kunci}`}
              type="number"
              min={1}
              max={60}
              value={data.hariPengingat}
              onChange={(e) => onUbah(kunci, "hariPengingat", Math.min(60, Math.max(1, Number(e.target.value) || 1)))}
              className={`${kelasInput} tabular-nums`}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-2 border-t border-mist">
        <button
          type="button"
          onClick={() => onReset(kunci)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-mist hover:bg-paper text-xs font-bold text-slate-600 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Bawaan
        </button>
        <button
          type="button"
          onClick={() => onSimpan(kunci)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-navy text-white text-sm font-bold cursor-pointer"
        >
          <Save className="w-4 h-4" /> Simpan Batas {data.sumber}
        </button>
      </div>
    </div>
  );
}

export default function TabBatasGup({ operator, batasGup, setBatasGup, riwayatGup, setRiwayatGup, tampilKabar }) {
  const [draf, setDraf] = useState(batasGup);

  const ubah = (kunci, field, nilai) => {
    setDraf((prev) => ({
      ...prev,
      [kunci]: { ...prev[kunci], [field]: nilai },
    }));
  };

  const simpan = (kunci) => {
    const item = draf[kunci];
    if (item.totalUp <= 0) {
      tampilKabar(`Total UP ${item.sumber} harus lebih dari Rp 0.`, "galat");
      return;
    }
    if (item.ambangPeringatan < item.minimalPersenGup) {
      tampilKabar("Ambang peringatan menipis tidak boleh lebih kecil dari minimal pengajuan GUP.", "galat");
      return;
    }
    setBatasGup((prev) => ({ ...prev, [kunci]: item }));
    setRiwayatGup((lama) => [
      {
        id: Date.now(),
        waktu: waktuSekarangLabel(),
        oleh: operator?.nama || "Admin Biro",
        sumber: item.sumber,
        ringkasan: `Total UP Rp ${singkat(item.totalUp)} • Min. GUP ${item.minimalPersenGup}% • Peringatan ${item.ambangPeringatan}% • Maks. SPBY Rp ${singkat(item.maksPerSpby)}`,
      },
      ...lama,
    ]);
    tampilKabar(`Pengaturan batas GUP ${item.sumber} disimpan (data contoh).`);
  };

  const reset = (kunci) => {
    setDraf((prev) => ({ ...prev, [kunci]: { ...BATAS_GUP_AWAL[kunci] } }));
    tampilKabar(`Isian batas GUP ${BATAS_GUP_AWAL[kunci].sumber} dikembalikan ke nilai bawaan.`);
  };

  const totalUpGabungan = draf.rm.totalUp + draf.pnbp.totalUp;
  const totalTerpakai = draf.rm.terpakaiContoh + draf.pnbp.terpakaiContoh;

  return (
    <div className="space-y-6">
      {/* Ringkasan Gabungan UP RM + PNBP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          ["Total UP Gabungan", totalUpGabungan, "RM + PNBP", "text-navy"],
          ["Batas UP RM", draf.rm.totalUp, `Min. GUP ${draf.rm.minimalPersenGup}%`, "text-brand"],
          ["Batas UP PNBP", draf.pnbp.totalUp, `Min. GUP ${draf.pnbp.minimalPersenGup}%`, "text-emerald-700"],
          ["Terpakai (Contoh)", totalTerpakai, `${fmtPersen(persen(totalTerpakai, totalUpGabungan))} dari total UP`, "text-amber-700"],
        ].map(([label, nilai, ket, warna]) => (
          <div key={label} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">{label}</p>
            <p className={`text-base sm:text-xl font-black tabular-nums mt-1 truncate ${warna}`} title={rupiah(nilai)}>
              Rp {singkat(nilai)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">{rupiah(nilai)}</p>
            <p className="text-[11px] text-slate-400 truncate">{ket}</p>
          </div>
        ))}
      </section>

      {/* Dua Kartu Pengaturan: RM & PNBP */}
      <section className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-4 sm:gap-5">
        <KartuPengaturanGup kunci="rm" data={draf.rm} onUbah={ubah} onSimpan={simpan} onReset={reset} />
        <KartuPengaturanGup kunci="pnbp" data={draf.pnbp} onUbah={ubah} onSimpan={simpan} onReset={reset} />
      </section>

      {/* Riwayat Perubahan Batas GUP */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
        <div className="px-5 pt-5 pb-3 border-b border-mist flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-brand shrink-0" />
          <h3 className="text-sm font-extrabold">Riwayat Perubahan Batas GUP</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                <th className="py-3 px-4 font-bold">SUMBER</th>
                <th className="py-3 px-4 font-bold col-nama">PERUBAHAN</th>
                <th className="py-3 px-4 font-bold">DIUBAH OLEH</th>
                <th className="py-3 px-4 font-bold">WAKTU</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist/70">
              {riwayatGup.map((r) => (
                <tr key={r.id} className="hover:bg-paper/50 transition-colors">
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                        r.sumber === "RM"
                          ? "bg-brand/10 text-brand"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {r.sumber}
                    </span>
                  </td>
                  <td className="py-3 px-4 col-nama font-semibold text-navy">{r.ringkasan}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{r.oleh}</td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {r.waktu}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
