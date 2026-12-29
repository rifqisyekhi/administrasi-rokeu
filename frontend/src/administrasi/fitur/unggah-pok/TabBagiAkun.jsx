import { useMemo, useState } from "react";
import { Building2, Check, Pencil, Search, Split, X } from "lucide-react";
import {
  DAFTAR_BAGIAN,
  kelasInput,
  kelasKartu,
  rupiah,
  singkat,
  totalAlokasiAkun,
} from "./dataContoh";

// =========================================================
// TAB 2: MEMBAGI AKUN ANGGARAN PER BAGIAN
// =========================================================

export default function TabBagiAkun({ daftarAkun, setDaftarAkun, tampilKabar }) {
  const [cari, setCari] = useState("");
  const [filterBagian, setFilterBagian] = useState("semua");
  const [ubahId, setUbahId] = useState(null);
  const [drafAlokasi, setDrafAlokasi] = useState({});

  const ringkasPerBagian = useMemo(() => {
    return DAFTAR_BAGIAN.map((b) => {
      let pagu = 0;
      let jumlahAkun = 0;
      for (const akun of daftarAkun) {
        const nilai = Number(akun.alokasi?.[b]) || 0;
        if (nilai > 0) {
          pagu += nilai;
          jumlahAkun += 1;
        }
      }
      return { bagian: b, pagu, jumlahAkun };
    });
  }, [daftarAkun]);

  const akunTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftarAkun.filter((item) => {
      const total = totalAlokasiAkun(item.alokasi);
      if (filterBagian === "belum" && total >= item.pagu) return false;
      if (DAFTAR_BAGIAN.includes(filterBagian) && !(Number(item.alokasi?.[filterBagian]) > 0)) return false;
      if (!q) return true;
      return `${item.mak} ${item.kodeAkun} ${item.uraian}`.toLowerCase().includes(q);
    });
  }, [daftarAkun, cari, filterBagian]);

  const akunAktif = daftarAkun.find((a) => a.id === ubahId) || null;

  const bukaAtur = (akun) => {
    const awal = {};
    for (const b of DAFTAR_BAGIAN) {
      awal[b] = akun.alokasi?.[b] ? String(akun.alokasi[b]) : "";
    }
    setDrafAlokasi(awal);
    setUbahId(akun.id);
  };

  const ubahNilaiDraf = (bagian, teks) => {
    const angka = String(teks || "").replace(/[^\d]/g, "");
    setDrafAlokasi((d) => ({ ...d, [bagian]: angka }));
  };

  const isiPenuhSatuBagian = (bagian) => {
    if (!akunAktif) return;
    const baru = {};
    for (const b of DAFTAR_BAGIAN) {
      baru[b] = b === bagian ? String(akunAktif.pagu) : "";
    }
    setDrafAlokasi(baru);
  };

  const totalDraf = DAFTAR_BAGIAN.reduce((a, b) => a + (Number(drafAlokasi[b]) || 0), 0);
  const selisihDraf = akunAktif ? akunAktif.pagu - totalDraf : 0;

  const simpanAlokasi = () => {
    if (!akunAktif) return;
    if (totalDraf > akunAktif.pagu) {
      tampilKabar("Total pembagian melebihi pagu POK pada akun ini.", "galat");
      return;
    }
    const alokasiBersih = {};
    for (const b of DAFTAR_BAGIAN) {
      const n = Number(drafAlokasi[b]) || 0;
      if (n > 0) alokasiBersih[b] = n;
    }
    setDaftarAkun((lama) => lama.map((a) => (a.id === akunAktif.id ? { ...a, alokasi: alokasiBersih } : a)));
    setUbahId(null);
    tampilKabar(`Pembagian pagu akun ${akunAktif.kodeAkun} diperbarui (data contoh).`);
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan pagu per bagian */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-extrabold">Pemetaan Akun &amp; Pagu per Bagian</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Menentukan bagian mana yang boleh memakai tiap akun POK. Operator hanya melihat anggaran bagiannya sendiri.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">Klik kartu bagian untuk menyaring daftar akun</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {ringkasPerBagian.map((d) => {
            const aktif = filterBagian === d.bagian;
            return (
              <button
                key={d.bagian}
                type="button"
                onClick={() => setFilterBagian(aktif ? "semua" : d.bagian)}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer min-w-0 ${
                  aktif
                    ? "bg-navy text-white border-navy shadow-md"
                    : "bg-white text-navy border-mist hover:border-brand/40 shadow-2xs"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-extrabold uppercase tracking-wide ${aktif ? "text-white" : "text-brand"}`}>
                    {d.bagian}
                  </span>
                  <Building2 className={`w-4 h-4 shrink-0 ${aktif ? "text-white/80" : "text-slate-400"}`} />
                </div>
                <p className="text-base sm:text-lg font-black tabular-nums mt-1.5 truncate" title={rupiah(d.pagu)}>
                  Rp {singkat(d.pagu)}
                </p>
                <p className={`text-[11px] mt-0.5 truncate ${aktif ? "text-white/80" : "text-slate-500"}`}>
                  {d.jumlahAkun} akun dialokasikan
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Panel Atur Pembagian (muncul saat mengedit satu akun) */}
      {akunAktif && (
        <section className={`${kelasKartu} border-brand/40`}>
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Split className="w-4 h-4 text-brand shrink-0" />
                <h3 className="text-sm font-extrabold truncate">Atur Pembagian Akun {akunAktif.kodeAkun}</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                <span className="font-mono font-bold text-navy">{akunAktif.mak}</span> • {akunAktif.uraian}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUbahId(null)}
              aria-label="Tutup panel pembagian"
              className="p-1.5 rounded-lg border border-mist hover:bg-paper cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="text-[11px] font-bold text-slate-500">Isi penuh 100% ke:</span>
            {DAFTAR_BAGIAN.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => isiPenuhSatuBagian(b)}
                className="px-2.5 py-1 rounded-lg border border-mist bg-paper hover:border-brand text-xs font-bold text-navy cursor-pointer"
              >
                {b}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {DAFTAR_BAGIAN.map((b) => {
              const tampil = drafAlokasi[b] ? Number(drafAlokasi[b]).toLocaleString("id-ID") : "";
              return (
                <div key={b} className="min-w-0">
                  <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`alok-${b}`}>
                    Bagian {b} (Rp)
                  </label>
                  <input
                    id={`alok-${b}`}
                    inputMode="numeric"
                    value={tampil}
                    placeholder="0"
                    onChange={(e) => ubahNilaiDraf(b, e.target.value)}
                    className={`${kelasInput} tabular-nums`}
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-mist flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
              <span className="font-semibold text-slate-500">
                Pagu POK: <strong className="text-navy">{rupiah(akunAktif.pagu)}</strong>
              </span>
              <span className="font-semibold text-slate-500">
                Terbagi: <strong className="text-brand">{rupiah(totalDraf)}</strong>
              </span>
              <span
                className={`font-extrabold ${
                  selisihDraf < 0 ? "text-rose-600" : selisihDraf === 0 ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {selisihDraf < 0
                  ? `Melebihi ${rupiah(Math.abs(selisihDraf))}`
                  : selisihDraf === 0
                    ? "Pas 100% terbagi"
                    : `Sisa belum dibagi ${rupiah(selisihDraf)}`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUbahId(null)}
                className="px-4 py-2 rounded-xl border border-mist hover:bg-paper text-xs font-bold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={selisihDraf < 0}
                onClick={simpanAlokasi}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" /> Simpan Pembagian
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Tabel Pembagian Akun */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-mist grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto] gap-2.5">
          <div className="relative min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari kode MAK atau uraian akun…"
              className={`${kelasInput} pl-10`}
            />
          </div>
          <select
            aria-label="Saring bagian"
            value={filterBagian}
            onChange={(e) => setFilterBagian(e.target.value)}
            className="rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand"
          >
            <option value="semua">Semua bagian</option>
            {DAFTAR_BAGIAN.map((b) => (
              <option key={b} value={b}>
                Bagian {b}
              </option>
            ))}
            <option value="belum">Belum terbagi penuh</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                <th className="py-3 px-4 font-bold">KODE MAK</th>
                <th className="py-3 px-4 font-bold col-nama">URAIAN &amp; BAGIAN PEMEGANG</th>
                <th className="py-3 px-4 font-bold">PAGU POK</th>
                <th className="py-3 px-4 font-bold">TERBAGI</th>
                <th className="py-3 px-4 font-bold">STATUS</th>
                <th className="py-3 px-4 font-bold">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist/70">
              {akunTersaring.map((item) => {
                const terbagi = totalAlokasiAkun(item.alokasi);
                const penuh = terbagi === item.pagu;
                const kosong = terbagi === 0;
                const daftarEntri = DAFTAR_BAGIAN.filter((b) => Number(item.alokasi?.[b]) > 0);
                return (
                  <tr key={item.id} className="hover:bg-paper/50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-navy whitespace-nowrap tabular-nums">
                      {item.mak}
                    </td>
                    <td className="py-3 px-4 col-nama">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-navy">{item.uraian}</span>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            item.sumber === "RM"
                              ? "bg-brand/10 text-brand"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {item.sumber}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {daftarEntri.length ? (
                          daftarEntri.map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-paper border border-mist text-[11px] font-bold text-slate-600 tabular-nums"
                            >
                              <span className="text-brand">{b}</span> {singkat(item.alokasi[b])}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-rose-600 font-semibold">Belum dibagi ke bagian mana pun</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-bold text-navy tabular-nums whitespace-nowrap">
                      {rupiah(item.pagu)}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {rupiah(terbagi)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                          penuh
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : kosong
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {penuh ? "Terbagi penuh" : kosong ? "Belum dibagi" : "Sebagian"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => bukaAtur(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-mist bg-white hover:border-brand hover:text-brand text-xs font-bold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Atur
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
