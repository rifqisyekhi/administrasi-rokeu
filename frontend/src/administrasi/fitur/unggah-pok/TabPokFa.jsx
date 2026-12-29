import { useMemo, useRef, useState } from "react";
import {
  Clock,
  FileSpreadsheet,
  FileUp,
  History,
  Info,
  Landmark,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  fmtPersen,
  hariIni,
  kelasInput,
  kelasKartu,
  persen,
  rupiah,
  singkat,
  ukuranBerkas,
  waktuSekarangLabel,
} from "./dataContoh";
import { konfirmasi } from "../../bersama/Dialog";

const warnaBatang = (p) => (p >= 90 ? "bg-rose-500" : p >= 75 ? "bg-amber-600" : "bg-brand");

function BatangSerapan({ nilai }) {
  const p = Math.min(100, Math.max(0, nilai));
  return (
    <div className="h-2 w-20 rounded-full bg-mist overflow-hidden mx-auto" role="presentation">
      <div className={`h-full rounded-full ${warnaBatang(p)}`} style={{ width: `${p}%` }} />
    </div>
  );
}

function AreaUnggah({ inputRef, berkas, label, onPilih, onHapus }) {
  const [seret, setSeret] = useState(false);

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => onPilih(e.target.files)}
      />

      {berkas ? (
        <div className="rounded-2xl border border-brand/40 bg-brand/5 px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-navy truncate">{berkas.nama}</p>
              <p className="text-[11px] text-slate-500 tabular-nums">{ukuranBerkas(berkas.ukuran)} • siap diunggah</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onHapus}
            aria-label="Batalkan pilihan berkas"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => setSeret(false)}
          onDrop={(e) => {
            e.preventDefault();
            setSeret(false);
            onPilih(e.dataTransfer.files);
          }}
          className={`w-full rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors cursor-pointer ${
            seret ? "border-brand bg-brand/5" : "border-mist bg-paper/50 hover:border-brand/50 hover:bg-paper"
          }`}
        >
          <Upload className="w-6 h-6 mx-auto text-brand mb-2" />
          <span className="block text-xs font-bold text-navy">{label}</span>
          <span className="block text-[11px] text-slate-400 mt-1">Maksimal 10 MB • ekspor langsung dari SAKTI</span>
        </button>
      )}
    </div>
  );
}

export default function TabPokFa({ tahun, operator, daftarAkun, riwayat, setRiwayat, tampilKabar }) {
  const [subTab, setSubTab] = useState("rincian");
  const [cari, setCari] = useState("");
  const [filterSumber, setFilterSumber] = useState("semua");
  const [filterStatus, setFilterStatus] = useState("semua");

  const [berkasPok, setBerkasPok] = useState(null);
  const [modePok, setModePok] = useState("perbarui");
  const [berkasFa, setBerkasFa] = useState(null);
  const [tanggalFa, setTanggalFa] = useState(() => hariIni());

  const refInputPok = useRef(null);
  const refInputFa = useRef(null);

  const ringkas = useMemo(() => {
    const pagu = daftarAkun.reduce((a, x) => a + x.pagu, 0);
    const danaTerikat = daftarAkun.reduce((a, x) => a + (x.danaTerikat || 0), 0);
    const realisasi = daftarAkun.reduce((a, x) => a + x.realisasi, 0);
    const sisa = Math.max(0, pagu - (danaTerikat + realisasi));
    return { pagu, danaTerikat, realisasi, sisa };
  }, [daftarAkun]);

  const akunTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftarAkun.filter((item) => {
      if (filterSumber !== "semua" && item.sumber !== filterSumber) return false;
      const p = persen((item.danaTerikat || 0) + item.realisasi, item.pagu);
      if (filterStatus === "kritis" && p < 85) return false;
      if (filterStatus === "aman" && p >= 85) return false;
      if (!q) return true;
      return `${item.mak} ${item.kodeAkun} ${item.uraian} ${item.rincian || ""} ${item.sumber}`
        .toLowerCase()
        .includes(q);
    });
  }, [daftarAkun, cari, filterSumber, filterStatus]);

  const pokAktif = riwayat.find((r) => r.jenis === "POK" && r.status === "Aktif");
  const faAktif = riwayat.find((r) => r.jenis === "FA" && r.status === "Aktif");

  const pilihBerkas = (jenis, fileList) => {
    const f = fileList?.[0];
    if (!f) return;
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) {
      tampilKabar("Format berkas harus Excel (.xlsx / .xls) atau CSV (.csv).", "galat");
      return;
    }
    const info = { nama: f.name, ukuran: f.size };
    if (jenis === "POK") setBerkasPok(info);
    else setBerkasFa(info);
  };

  const unggahSimulasi = (jenis) => {
    const berkas = jenis === "POK" ? berkasPok : berkasFa;
    if (!berkas) return;

    const entriBaru = {
      id: Date.now(),
      jenis,
      berkas: berkas.nama,
      tanggalData: jenis === "FA" ? tanggalFa : hariIni(),
      waktuUnggah: waktuSekarangLabel(),
      oleh: operator?.nama || "Admin Biro",
      baris: daftarAkun.length,
      total: jenis === "POK" ? ringkas.pagu : ringkas.realisasi,
      status: "Aktif",
    };

    setRiwayat((lama) => [
      entriBaru,
      ...lama.map((r) => (r.jenis === jenis && r.status === "Aktif" ? { ...r, status: "Arsip" } : r)),
    ]);

    if (jenis === "POK") {
      setBerkasPok(null);
      if (refInputPok.current) refInputPok.current.value = "";
      tampilKabar(`Pratinjau: berkas POK "${berkas.nama}" dicatat ke riwayat TA ${tahun}.`);
    } else {
      setBerkasFa(null);
      if (refInputFa.current) refInputFa.current.value = "";
      tampilKabar(`Pratinjau: berkas FA Detail "${berkas.nama}" dicatat ke riwayat TA ${tahun}.`);
    }
  };

  const hapusRiwayat = async (item) => {
    const ok = await konfirmasi({
      judul: "Hapus Riwayat Unggahan?",
      pesan: `Hapus riwayat unggahan "${item.berkas}"?`,
      labelYa: "Hapus",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    setRiwayat((lama) => lama.filter((r) => r.id !== item.id));
    tampilKabar(`Riwayat "${item.berkas}" dihapus.`);
  };

  const pTerikat = persen(ringkas.danaTerikat, ringkas.pagu);
  const pReal = persen(ringkas.realisasi, ringkas.pagu);
  const pSisa = persen(ringkas.sisa, ringkas.pagu);

  return (
    <div className="space-y-6">
      {/* Ringkasan Pagu & Ketersediaan Dana */}
      <section aria-label="Ringkasan anggaran">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold">Ringkasan Anggaran TA {tahun}</h2>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
              <Info className="w-3 h-3" /> Data contoh (tampilan)
            </span>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Sisa pagu = Pagu POK − (Dana terikat uang muka + Realisasi bersih SPTB)
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            ["Total Pagu (POK)", ringkas.pagu, `${daftarAkun.length} item POK terdaftar`],
            ["Dana Terikat (UM)", ringkas.danaTerikat, `${fmtPersen(pTerikat)} terkunci di uang muka`],
            ["Realisasi Bersih (SPTB)", ringkas.realisasi, `${fmtPersen(pReal)} terserap (termasuk saldo awal)`],
            ["Sisa Pagu", ringkas.sisa, `${fmtPersen(pSisa)} tersedia untuk pengajuan`],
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
        </div>
      </section>

      {/* Dua Kartu Unggah */}
      <section className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-4 sm:gap-5">
        <div className={`${kelasKartu} flex flex-col justify-between gap-4 min-w-0`}>
          <div className="space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-brand shrink-0" />
                  <h2 className="text-sm font-extrabold truncate">Unggah POK</h2>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Berisi program, kegiatan, KRO, RO, komponen, akun, dan rincian belanja setahun dari SAKTI.
                </p>
              </div>
              <span
                className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
                  pokAktif
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {pokAktif ? "Terunggah" : "Belum ada"}
              </span>
            </div>

            {pokAktif && (
              <div className="rounded-2xl bg-paper border border-mist px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-navy truncate">{pokAktif.berkas}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Diunggah {pokAktif.waktuUnggah} • {pokAktif.baris} akun
                  </p>
                </div>
                <span className="text-[11px] font-extrabold text-navy tabular-nums shrink-0">
                  Rp {singkat(pokAktif.total)}
                </span>
              </div>
            )}

            <AreaUnggah
              inputRef={refInputPok}
              berkas={berkasPok}
              label="Pilih atau letakkan berkas POK (.xlsx / .xls / .csv)"
              onPilih={(files) => pilihBerkas("POK", files)}
              onHapus={() => {
                setBerkasPok(null);
                if (refInputPok.current) refInputPok.current.value = "";
              }}
            />

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="mode-pok">
                Mode unggah POK
              </label>
              <select
                id="mode-pok"
                value={modePok}
                onChange={(e) => setModePok(e.target.value)}
                className={kelasInput}
              >
                <option value="perbarui">Perbarui pagu aktif TA {tahun} (arsipkan sebelumnya)</option>
                <option value="revisi">Simpan sebagai revisi DIPA/POK baru</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={!berkasPok}
            onClick={() => unggahSimulasi("POK")}
            className="w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Unggah POK TA {tahun}
          </button>
        </div>

        <div className={`${kelasKartu} flex flex-col justify-between gap-4 min-w-0`}>
          <div className="space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileUp className="w-4 h-4 text-brand shrink-0" />
                  <h2 className="text-sm font-extrabold truncate">Unggah FA Detail</h2>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Fund Available Detail dari SAKTI (saldo awal realisasi dan dana tersedia per item anggaran).
                </p>
              </div>
              <span
                className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
                  faAktif
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {faAktif ? "Terunggah" : "Belum ada"}
              </span>
            </div>

            {faAktif && (
              <div className="rounded-2xl bg-paper border border-mist px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-navy truncate">{faAktif.berkas}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Posisi {faAktif.tanggalData} • diunggah {faAktif.waktuUnggah}
                  </p>
                </div>
                <span className="text-[11px] font-extrabold text-brand tabular-nums shrink-0">
                  Rp {singkat(faAktif.total)}
                </span>
              </div>
            )}

            <AreaUnggah
              inputRef={refInputFa}
              berkas={berkasFa}
              label="Pilih atau letakkan berkas FA Detail (.xlsx / .xls / .csv)"
              onPilih={(files) => pilihBerkas("FA", files)}
              onHapus={() => {
                setBerkasFa(null);
                if (refInputFa.current) refInputFa.current.value = "";
              }}
            />

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="tgl-fa">
                Tanggal posisi data SAKTI
              </label>
              <input
                id="tgl-fa"
                type="date"
                value={tanggalFa}
                onChange={(e) => setTanggalFa(e.target.value)}
                className={kelasInput}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!berkasFa}
            onClick={() => unggahSimulasi("FA")}
            className="w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Unggah FA Detail
          </button>
        </div>
      </section>

      {/* Tabel Rincian Akun & Riwayat */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-mist space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-2xl bg-paper p-1 border border-mist" role="tablist">
              {[
                ["rincian", "Rincian Akun (POK & FA)", Landmark],
                ["riwayat", `Riwayat Unggahan (${riwayat.length})`, History],
              ].map(([kode, label, Ikon]) => {
                const aktif = subTab === kode;
                return (
                  <button
                    key={kode}
                    type="button"
                    role="tab"
                    aria-selected={aktif}
                    onClick={() => setSubTab(kode)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      aktif ? "bg-navy text-white shadow-2xs" : "text-slate-600 hover:text-navy"
                    }`}
                  >
                    <Ikon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-semibold text-slate-400">
              {subTab === "rincian"
                ? `Menampilkan ${akunTersaring.length} dari ${daftarAkun.length} akun`
                : `Total ${riwayat.length} berkas tercatat`}
            </span>
          </div>

          {subTab === "rincian" && (
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2.5">
              <div className="relative min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari kode MAK, akun, atau uraian…"
                  className={`${kelasInput} pl-10`}
                />
              </div>
              <select
                aria-label="Saring sumber dana"
                value={filterSumber}
                onChange={(e) => setFilterSumber(e.target.value)}
                className="rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand"
              >
                <option value="semua">Semua sumber dana</option>
                <option value="RM">RM</option>
                <option value="PNBP">PNBP</option>
              </select>
              <select
                aria-label="Saring status serapan"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand"
              >
                <option value="semua">Semua kondisi</option>
                <option value="kritis">Hampir habis (≥ 85%)</option>
                <option value="aman">Aman (&lt; 85%)</option>
              </select>
            </div>
          )}
        </div>

        {subTab === "rincian" ? (
          akunTersaring.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400 font-semibold">
              Tidak ada akun yang cocok dengan saringan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[780px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                    <th className="py-3 px-4 font-bold">KODE MAK</th>
                    <th className="py-3 px-4 font-bold col-nama">URAIAN &amp; RINCIAN BELANJA</th>
                    <th className="py-3 px-4 font-bold">SUMBER</th>
                    <th className="py-3 px-4 font-bold">PAGU (POK)</th>
                    <th className="py-3 px-4 font-bold">DANA TERIKAT (UM)</th>
                    <th className="py-3 px-4 font-bold">REALISASI BERSIH</th>
                    <th className="py-3 px-4 font-bold">SISA PAGU</th>
                    <th className="py-3 px-4 font-bold">SERAPAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/70">
                  {akunTersaring.map((item) => {
                    const terikat = item.danaTerikat || 0;
                    const sisa = Math.max(0, item.pagu - (terikat + item.realisasi));
                    const p = persen(terikat + item.realisasi, item.pagu);
                    return (
                      <tr key={item.id} className="hover:bg-paper/50 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-bold text-navy whitespace-nowrap tabular-nums">
                          {item.mak}
                        </td>
                        <td className="py-3 px-4 col-nama">
                          <span className="font-bold text-navy block">{item.uraian}</span>
                          <span className="text-[11px] text-slate-500 block">{item.rincian}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            KRO {item.kro} • RO {item.ro} • Komp. {item.komponen} • Saldo awal {rupiah(item.saldoAwalRealisasi || 0)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                              item.sumber === "RM"
                                ? "bg-brand/10 text-brand"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {item.sumber}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-navy tabular-nums whitespace-nowrap">
                          {rupiah(item.pagu)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {terikat > 0 ? rupiah(terikat) : "-"}
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {rupiah(item.realisasi)}
                        </td>
                        <td
                          className={`py-3 px-4 font-extrabold tabular-nums whitespace-nowrap ${
                            p >= 90 ? "text-rose-600" : p >= 75 ? "text-amber-700" : "text-emerald-700"
                          }`}
                        >
                          {rupiah(sisa)}
                        </td>
                        <td className="py-3 px-4">
                          <BatangSerapan nilai={p} />
                          <span
                            className={`block text-[11px] font-bold tabular-nums mt-1 ${
                              p >= 90 ? "text-rose-600" : "text-slate-500"
                            }`}
                          >
                            {fmtPersen(p)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : riwayat.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400 font-semibold">
            Belum ada berkas POK atau FA Detail yang diunggah.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                  <th className="py-3 px-4 font-bold">JENIS</th>
                  <th className="py-3 px-4 font-bold col-nama">BERKAS</th>
                  <th className="py-3 px-4 font-bold">POSISI DATA</th>
                  <th className="py-3 px-4 font-bold">DIUNGGAH</th>
                  <th className="py-3 px-4 font-bold">BARIS</th>
                  <th className="py-3 px-4 font-bold">TOTAL NOMINAL</th>
                  <th className="py-3 px-4 font-bold">STATUS</th>
                  <th className="py-3 px-4 font-bold">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist/70">
                {riwayat.map((r) => (
                  <tr key={r.id} className="hover:bg-paper/50 transition-colors">
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                          r.jenis === "POK" ? "bg-navy text-white" : "bg-brand/10 text-brand"
                        }`}
                      >
                        {r.jenis === "POK" ? "POK" : "FA Detail"}
                      </span>
                    </td>
                    <td className="py-3 px-4 col-nama">
                      <span className="font-bold text-navy block truncate max-w-xs">{r.berkas}</span>
                      <span className="text-[11px] text-slate-400">Oleh {r.oleh}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                      {r.tanggalData}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {r.waktuUnggah}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold tabular-nums">{r.baris}</td>
                    <td className="py-3 px-4 font-bold text-navy tabular-nums whitespace-nowrap">
                      {rupiah(r.total)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                          r.status === "Aktif"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-paper text-slate-500 border-mist"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => hapusRiwayat(r)}
                        title="Hapus riwayat"
                        aria-label={`Hapus riwayat ${r.berkas}`}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
