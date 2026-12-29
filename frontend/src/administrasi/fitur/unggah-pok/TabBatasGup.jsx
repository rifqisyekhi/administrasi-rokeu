import { useState } from "react";
import { Clock, Info, RotateCcw, Save, SlidersHorizontal, Wallet } from "lucide-react";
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
// ATUR BATAS GUP RM DAN PNBP (FASE A & FASE D)
// =========================================================
//
// Sesuai dokumen Proses Bisnis Pengelolaan Keuangan (halaman 4, 7, 8):
//   - Admin mengatur batas nilai per pengajuan batch GUP ke SAKTI untuk
//     sumber dana RM dan PNBP (contoh spesifikasi: RM Rp 200 jt, PNBP Rp 100 jt).
//   - Hanya SPTB berstatus Settled yang bisa masuk batch GUP.
//   - Jika plafon tidak cukup, SPTB dinonaktifkan dan menunggu siklus berikutnya.
//   - SPTB yang sudah masuk batch dikunci agar tidak diajukan dua kali.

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

function KartuBatasGup({ kunci, data, onUbah, onSimpan, onReset }) {
  const sisaPlafon = Math.max(0, data.batasPengajuan - data.terpakaiBatchContoh);
  const melebihi = data.terpakaiBatchContoh > data.batasPengajuan;
  const pPakai = persen(data.terpakaiBatchContoh, data.batasPengajuan);
  const warnaBar = melebihi ? "bg-rose-500" : pPakai >= 85 ? "bg-amber-600" : "bg-brand";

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

        {/* Simulasi plafon batch GUP (Fase D) */}
        <div className="rounded-2xl bg-paper border border-mist p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-600">
              Simulasi batch GUP ({data.jumlahSptbContoh} SPTB Settled)
            </span>
            <span
              className={`font-extrabold tabular-nums ${
                melebihi ? "text-rose-600" : pPakai >= 85 ? "text-amber-700" : "text-navy"
              }`}
            >
              {fmtPersen(pPakai)} plafon
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-mist overflow-hidden" role="presentation">
            <div className={`h-full rounded-full ${warnaBar}`} style={{ width: `${Math.min(100, pPakai)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
            <span>Terpilih {rupiah(data.terpakaiBatchContoh)}</span>
            <span>Sisa plafon {rupiah(sisaPlafon)}</span>
          </div>
          <p className="text-[11px] font-semibold">
            {melebihi ? (
              <span className="text-rose-600">
                Melebihi batas per pengajuan: SPTB berlebih dinonaktifkan dan menunggu siklus GUP berikutnya.
              </span>
            ) : (
              <span className="text-emerald-700">
                Plafon masih cukup — Bendahara bisa memfinalisasi batch GUP {data.sumber} ini ke SAKTI.
              </span>
            )}
          </p>
        </div>

        {/* Form pengaturan batas per pengajuan */}
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`batas-${kunci}`}>
              Batas nilai per pengajuan batch GUP {data.sumber} (Rp) <span className="text-rose-500">*</span>
            </label>
            <InputRupiah
              id={`batas-${kunci}`}
              value={data.batasPengajuan}
              onChange={(v) => onUbah(kunci, "batasPengajuan", v)}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`dasar-${kunci}`}>
              Dasar perhitungan batas GUP
            </label>
            <select
              id={`dasar-${kunci}`}
              value={data.dasarHitung}
              onChange={(e) => onUbah(kunci, "dasarHitung", e.target.value)}
              className={kelasInput}
            >
              <option value="bruto">Nilai bruto (sebelum potongan pajak)</option>
              <option value="netto">Nilai netto (setelah potongan pajak)</option>
            </select>
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`catatan-${kunci}`}>
              Catatan aturan batch
            </label>
            <input
              id={`catatan-${kunci}`}
              value={data.catatan}
              onChange={(e) => onUbah(kunci, "catatan", e.target.value)}
              placeholder="Keterangan singkat aturan batas pengajuan"
              className={kelasInput}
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
    if (item.batasPengajuan <= 0) {
      tampilKabar(`Batas per pengajuan batch GUP ${item.sumber} harus lebih dari Rp 0.`, "galat");
      return;
    }
    setBatasGup((prev) => ({ ...prev, [kunci]: item }));
    setRiwayatGup((lama) => [
      {
        id: Date.now(),
        waktu: waktuSekarangLabel(),
        oleh: operator?.nama || "Admin Biro",
        sumber: item.sumber,
        ringkasan: `Batas per pengajuan batch GUP ${item.sumber} Rp ${singkat(item.batasPengajuan)} • Dasar nilai ${item.dasarHitung}`,
      },
      ...lama,
    ]);
    tampilKabar(`Batas per pengajuan batch GUP ${item.sumber} disimpan (data contoh).`);
  };

  const reset = (kunci) => {
    setDraf((prev) => ({ ...prev, [kunci]: { ...BATAS_GUP_AWAL[kunci] } }));
    tampilKabar(`Isian batas GUP ${BATAS_GUP_AWAL[kunci].sumber} dikembalikan ke nilai bawaan spesifikasi.`);
  };

  const totalPlafon = draf.rm.batasPengajuan + draf.pnbp.batasPengajuan;
  const totalSimulasi = draf.rm.terpakaiBatchContoh + draf.pnbp.terpakaiBatchContoh;

  return (
    <div className="space-y-6">
      {/* Ringkasan Batas Pengajuan GUP RM + PNBP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          ["Total Plafon GUP", totalPlafon, "RM + PNBP per siklus"],
          ["Batas GUP RM", draf.rm.batasPengajuan, `Dasar nilai ${draf.rm.dasarHitung}`],
          ["Batas GUP PNBP", draf.pnbp.batasPengajuan, `Dasar nilai ${draf.pnbp.dasarHitung}`],
          ["Simulasi Batch", totalSimulasi, `${fmtPersen(persen(totalSimulasi, totalPlafon))} dari total plafon`],
        ].map(([label, nilai, ket]) => (
          <div key={label} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">{label}</p>
            <p className="text-base sm:text-xl font-black text-navy tabular-nums mt-1 truncate" title={rupiah(nilai)}>
              Rp {singkat(nilai)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">{rupiah(nilai)}</p>
            <p className="text-[11px] text-slate-500 truncate">{ket}</p>
          </div>
        ))}
      </section>

      {/* Aturan Kendali Batch GUP (Halaman 7–8) */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs px-5 py-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 space-y-1">
          <p className="font-extrabold text-navy">Aturan penyusunan batch GUP ke SAKTI (dikerjakan Bendahara):</p>
          <ul className="list-disc pl-4 space-y-0.5">
            <li>Hanya SPTB berstatus <strong>Settled</strong> (selisih uang muka sudah selesai) yang bisa masuk batch GUP.</li>
            <li>Bila total SPTB yang dicentang melebihi batas pengajuan RM atau PNBP, SPTB dinonaktifkan dan menunggu siklus berikutnya.</li>
            <li>SPTB yang sudah difinalisasi ke batch GUP dikunci otomatis agar tidak diajukan dua kali.</li>
          </ul>
        </div>
      </section>

      {/* Dua Kartu Pengaturan: GUP RM & GUP PNBP */}
      <section className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-4 sm:gap-5">
        <KartuBatasGup kunci="rm" data={draf.rm} onUbah={ubah} onSimpan={simpan} onReset={reset} />
        <KartuBatasGup kunci="pnbp" data={draf.pnbp} onUbah={ubah} onSimpan={simpan} onReset={reset} />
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
