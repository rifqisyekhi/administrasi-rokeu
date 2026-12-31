import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";
import { apiKwitansi } from "../../../services/sesiKwitansi";
import { konfirmasi } from "../../bersama/Dialog";
import { InputRupiah, Medan, PesanGalat } from "../../bersama/Komponen";
import { angka, kelasInput, kelasSaring, rupiah } from "../../bersama/alat";
import { usePagu } from "../../bersama/pagu";
import { DAFTAR_BAGIAN } from "./dataContoh";

// =========================================================
// PAGU PER BIDANG, SUBKOMPONEN & AKUN (DIISI ADMIN)
// =========================================================
//
// Membaca GET /api/kwitansi/pagu, menulis ke /api/kwitansi/pagu-anggaran.
// Setelah satu akun disimpan, bidang dan subkomponennya tetap terisi supaya
// akun berikutnya di subkomponen yang sama tinggal diketik.

const ALAMAT = "api/kwitansi/pagu-anggaran";
const KOSONG = { bidang: "", subkomponen: "", nama: "", kode_akun: "", uraian: "", sumber_dana: "", pagu: "" };
// Saringan status baris; "belum" = sudah ada SPJ/uang muka tetapi pagunya belum diisi.
const STATUS = {
  sudah: { label: "Sudah diisi", cocok: (r) => Boolean(r.id) },
  tanpaSd: { label: "SD/CP belum dipilih", cocok: (r) => Boolean(r.id) && !r.sumber_dana },
  belum: { label: "Pagu belum diisi", cocok: (r) => !r.id },
};
// Tulisan SD/CP mengikuti dokumen anggaran; yang tersimpan tetap "PNBP" seperti di Uang Muka.
const SDCP = { RM: "RM", PNBP: "PNP" };
const terpakai = (r) => r.realisasi + r.uangMuka;
const sisaRupiah = (n) => (n < 0 ? `-${rupiah(-n)}` : rupiah(n));

export default function TabPagu({ tahun, tampilKabar }) {
  const nomor = useId();
  const refForm = useRef(null);
  const [data, setData] = useState(null);
  const [putaran, setPutaran] = useState(0);
  const [form, setForm] = useState(KOSONG);
  const [idUbah, setIdUbah] = useState(null);
  const [galat, setGalat] = useState("");
  const [galatMuat, setGalatMuat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [bidang, setBidang] = useState("");
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState("");
  const [sub, setSub] = useState("");
  const { akun: daftarAkun } = usePagu({});

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `api/kwitansi/pagu?tahun=${tahun}` })
      .then((r) => {
        if (usang) return;
        setData(r);
        setGalatMuat("");
      })
      .catch((e) => !usang && setGalatMuat(e.message || "Gagal memuat pagu"));
    return () => {
      usang = true;
    };
  }, [tahun, putaran]);

  const rincian = useMemo(() => data?.rincian || [], [data]);
  const adaPagu = rincian.filter((r) => r.id);
  const total = (b) => adaPagu.filter((r) => !b || r.bidang === b).reduce((a, r) => a + r.pagu, 0);
  const subkomponen = [...new Map(adaPagu.map((r) => [r.subkomponen, r.nama])).entries()];

  const tampil = useMemo(() => {
    const c = cari.trim().toLowerCase();
    return rincian.filter(
      (r) => (!bidang || r.bidang === bidang) &&
        (!sub || r.subkomponen === sub) &&
        (!status || STATUS[status].cocok(r)) &&
        (!c || `${r.subkomponen}.${r.kode_akun} ${r.nama} ${r.uraian} ${SDCP[r.sumber_dana] || ""}`.toLowerCase().includes(c)),
    );
  }, [rincian, bidang, sub, status, cari]);

  const pilihanSub = [...new Map(rincian.filter((r) => !bidang || r.bidang === bidang || r.subkomponen === sub).map((r) => [r.subkomponen, r.nama])).entries()].sort(([a], [b]) => a.localeCompare(b));
  const disaring = Boolean(bidang || sub || status || cari.trim());
  const kosongkanSaringan = () => {
    setBidang("");
    setSub("");
    setStatus("");
    setCari("");
  };

  const ubah = (isi) => setForm((f) => ({ ...f, ...isi }));
  const ubahSubkomponen = (v) => {
    const kode = v.toUpperCase().replace(/\s+/g, "").replace(/^026\.01\.WA\./, "");
    const nama = subkomponen.find(([k]) => k === kode)?.[1];
    ubah({ subkomponen: kode, ...(nama ? { nama } : {}) });
  };
  const ubahAkun = (v) => {
    const kode = v.replace(/\D/g, "").slice(0, 6);
    const uraian = daftarAkun.find((a) => a.kode === kode)?.uraian;
    ubah({ kode_akun: kode, ...(uraian ? { uraian } : {}) });
  };

  const selesaiUbah = () => {
    setIdUbah(null);
    setForm(KOSONG);
    setGalat("");
  };

  const mulaiUbah = (r) => {
    setIdUbah(r.id);
    setGalat("");
    setForm({ bidang: r.bidang, subkomponen: r.subkomponen, nama: r.nama, kode_akun: r.kode_akun, uraian: r.uraian, sumber_dana: r.sumber_dana || "", pagu: r.id ? String(r.pagu) : "" });
    refForm.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const simpan = async (e) => {
    e.preventDefault();
    setSibuk(true);
    setGalat("");
    try {
      await apiKwitansi({ url: idUbah ? `${ALAMAT}/${idUbah}` : ALAMAT, method: idUbah ? "PUT" : "POST", body: { ...form, tahun } });
      tampilKabar(idUbah ? "Perubahan pagu disimpan." : `Pagu akun ${form.kode_akun} bidang ${form.bidang} disimpan.`);
      if (idUbah) selesaiUbah();
      else ubah({ kode_akun: "", uraian: "", pagu: "" });
      setPutaran((n) => n + 1);
    } catch (err) {
      setGalat(err.message || "Gagal menyimpan pagu");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (r) => {
    const ok = await konfirmasi({
      judul: "Hapus Pagu?",
      pesan: `Hapus pagu ${r.subkomponen}.${r.kode_akun} bidang ${r.bidang} tahun ${tahun}?`,
      labelYa: "Hapus",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    try {
      await apiKwitansi({ url: `${ALAMAT}/${r.id}`, method: "DELETE" });
      if (idUbah === r.id) selesaiUbah();
      tampilKabar("Pagu dihapus.");
      setPutaran((n) => n + 1);
    } catch (err) {
      tampilKabar(err.message || "Gagal menghapus pagu", "galat");
    }
  };

  const tombol = (r) => (
    <div className="flex items-center justify-center gap-1.5">
      {r.id ? (
        <>
          <button type="button" onClick={() => mulaiUbah(r)} aria-label={`Ubah pagu ${r.kode_akun}`} title="Ubah" className="p-2 rounded-xl text-brand hover:bg-paper cursor-pointer">
            <Pencil className="w-4 h-4" />
          </button>
          {!terpakai(r) && (
            <button type="button" onClick={() => hapus(r)} aria-label={`Hapus pagu ${r.kode_akun}`} title="Hapus" className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </>
      ) : (
        <button type="button" onClick={() => mulaiUbah(r)} className="px-3 py-1.5 rounded-xl border border-mist text-xs font-bold text-brand hover:bg-paper whitespace-nowrap cursor-pointer">
          Isi pagu
        </button>
      )}
    </div>
  );
  const isiPagu = (r) =>
    r.id ? rupiah(r.pagu) : <span className="inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">Belum ada</span>;

  return (
    <>
      <PesanGalat>{galatMuat}</PesanGalat>

      <section className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
        <div className="col-span-2 md:col-span-1 bg-navy text-white rounded-3xl shadow-2xs p-4 min-w-0">
          <p className="text-xs font-bold opacity-80">Total semua</p>
          <p className="text-sm font-extrabold tabular-nums mt-1 break-words">{rupiah(total())}</p>
        </div>
        {DAFTAR_BAGIAN.map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={bidang === b}
            onClick={() => setBidang(bidang === b ? "" : b)}
            className={`text-left bg-white rounded-3xl border shadow-2xs p-4 min-w-0 cursor-pointer ${bidang === b ? "border-brand" : "border-mist hover:border-brand/50"}`}
          >
            <p className="text-xs font-bold text-slate-500">{b}</p>
            <p className="text-sm font-extrabold tabular-nums mt-1 break-words">{rupiah(total(b))}</p>
          </button>
        ))}
      </section>

      <form ref={refForm} onSubmit={simpan} className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4 scroll-mt-24">
        <h2 className="text-sm font-extrabold">{idUbah ? "Ubah Pagu" : "Tambah Pagu"} {tahun}</h2>
        <PesanGalat>{galat}</PesanGalat>
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Medan wajib label="Bidang">
            <select required className={kelasInput} value={form.bidang} disabled={!!idUbah} onChange={(e) => ubah({ bidang: e.target.value })}>
              <option value="">— Pilih —</option>
              {DAFTAR_BAGIAN.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </Medan>
          <Medan wajib label="Kode sampai subkomponen">
            <input
              required
              maxLength={40}
              list={`${nomor}-sub`}
              autoComplete="off"
              placeholder="2158.EBA.956.051.A"
              className={kelasInput}
              value={form.subkomponen}
              disabled={!!idUbah}
              onChange={(e) => ubahSubkomponen(e.target.value)}
            />
            <datalist id={`${nomor}-sub`}>
              {subkomponen.map(([k, n]) => (
                <option key={k} value={k}>{n}</option>
              ))}
            </datalist>
          </Medan>
          <Medan wajib label="Nama subkomponen" className="sm:col-span-2">
            <input required maxLength={200} autoComplete="off" className={kelasInput} value={form.nama} onChange={(e) => ubah({ nama: e.target.value })} />
          </Medan>
          <Medan wajib label="Kode akun">
            <input
              required
              inputMode="numeric"
              list={`${nomor}-akun`}
              autoComplete="off"
              placeholder="521211"
              className={kelasInput}
              value={form.kode_akun}
              disabled={!!idUbah}
              onChange={(e) => ubahAkun(e.target.value)}
            />
            <datalist id={`${nomor}-akun`}>
              {daftarAkun.map((a) => (
                <option key={a.kode} value={a.kode}>{a.uraian}</option>
              ))}
            </datalist>
          </Medan>
          <Medan wajib label="Nama akun">
            <input required maxLength={200} autoComplete="off" className={kelasInput} value={form.uraian} onChange={(e) => ubah({ uraian: e.target.value })} />
          </Medan>
          <Medan wajib label="SD/CP">
            <select required className={kelasInput} value={form.sumber_dana} onChange={(e) => ubah({ sumber_dana: e.target.value })}>
              <option value="">— Pilih —</option>
              {Object.entries(SDCP).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Medan>
          <Medan wajib label="Pagu (Rp)">
            <InputRupiah value={form.pagu} onChange={(v) => ubah({ pagu: angka(v) })} />
          </Medan>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {(idUbah || form.bidang || form.subkomponen) && (
            <button type="button" onClick={selesaiUbah} className="px-4 py-2.5 rounded-xl border border-mist text-xs font-bold hover:bg-paper inline-flex items-center gap-2 cursor-pointer">
              <X className="w-4 h-4" /> {idUbah ? "Batal" : "Kosongkan"}
            </button>
          )}
          <button type="submit" disabled={sibuk} className="px-4 py-2.5 rounded-xl bg-brand hover:bg-navy text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer">
            {sibuk ? <Loader2 className="w-4 h-4 animate-spin" /> : idUbah ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {idUbah ? "Simpan Perubahan" : "Tambah"}
          </button>
        </div>
      </form>

      <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-wrap items-center gap-3 border-b border-mist">
          <div className="relative flex-1 min-w-52">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input aria-label="Cari pagu" className={`${kelasSaring} w-full pl-10`} placeholder="Cari kode atau nama…" value={cari} onChange={(e) => setCari(e.target.value)} />
          </div>
          <select aria-label="Saring bidang" className={kelasSaring} value={bidang} onChange={(e) => setBidang(e.target.value)}>
            <option value="">Semua bidang</option>
            {DAFTAR_BAGIAN.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select aria-label="Saring status" className={kelasSaring} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            {Object.entries(STATUS).map(([k, s]) => (
              <option key={k} value={k}>{s.label} ({rincian.filter((r) => (!bidang || r.bidang === bidang) && s.cocok(r)).length})</option>
            ))}
          </select>
          <select aria-label="Saring subkomponen" className={`${kelasSaring} w-full`} value={sub} onChange={(e) => setSub(e.target.value)}>
            <option value="">Semua subkomponen</option>
            {pilihanSub.map(([k, n]) => (
              <option key={k} value={k}>{n ? `${k} — ${n}` : k}</option>
            ))}
          </select>
          {data && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <p className="tabular-nums">
                <b className="text-navy">{tampil.length}</b> akun · total pagu <b className="text-navy">{rupiah(tampil.reduce((a, r) => a + r.pagu, 0))}</b>
              </p>
              {disaring && (
                <button type="button" onClick={kosongkanSaringan} className="font-bold text-brand hover:underline cursor-pointer">Hapus saringan</button>
              )}
            </div>
          )}
        </div>

        {!data && !galatMuat ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 text-brand animate-spin" /></div>
        ) : !tampil.length ? (
          <p className="p-10 text-center text-sm text-slate-500">{rincian.length ? "Tidak ada yang cocok." : `Pagu ${tahun} belum diisi.`}</p>
        ) : (
          <>
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-paper text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Bidang</th>
                    <th className="py-3 px-4 col-nama">Subkomponen</th>
                    <th className="py-3 px-4 col-nama">Akun</th>
                    <th className="py-3 px-4">SD/CP</th>
                    <th className="py-3 px-4">Pagu</th>
                    <th className="py-3 px-4">Terpakai</th>
                    <th className="py-3 px-4">Sisa</th>
                    <th className="py-3 px-4">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist">
                  {tampil.map((r) => (
                    <tr key={`${r.bidang}|${r.subkomponen}|${r.kode_akun}`} className="hover:bg-paper/40">
                      <td className="py-3 px-4 font-bold">{r.bidang}</td>
                      <td className="py-3 px-4 col-nama">
                        <p className="font-mono text-xs font-bold whitespace-nowrap">{r.subkomponen}</p>
                        <p className="text-xs text-slate-500">{r.nama}</p>
                      </td>
                      <td className="py-3 px-4 col-nama">
                        <p className="font-mono text-xs font-bold">{r.kode_akun}</p>
                        <p className="text-xs text-slate-500">{r.uraian}</p>
                      </td>
                      <td className="py-3 px-4 font-bold">{SDCP[r.sumber_dana] || "—"}</td>
                      <td className="py-3 px-4 whitespace-nowrap font-bold tabular-nums">{isiPagu(r)}</td>
                      <td className="py-3 px-4 whitespace-nowrap tabular-nums">{rupiah(terpakai(r))}</td>
                      <td className={`py-3 px-4 whitespace-nowrap font-bold tabular-nums ${r.sisa < 0 ? "text-rose-600" : "text-emerald-700"}`}>{sisaRupiah(r.sisa)}</td>
                      <td className="py-3 px-4">{tombol(r)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="xl:hidden divide-y divide-mist">
              {tampil.map((r) => (
                <li key={`${r.bidang}|${r.subkomponen}|${r.kode_akun}`} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold break-all">{r.subkomponen}.{r.kode_akun}</p>
                      <p className="text-sm font-bold break-words">{r.uraian}</p>
                      <p className="text-xs text-slate-500 break-words">{[r.bidang, SDCP[r.sumber_dana], r.nama].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="shrink-0">{tombol(r)}</div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div className="min-w-0"><p className="text-slate-500">Pagu</p><div className="font-bold break-words">{isiPagu(r)}</div></div>
                    <div className="min-w-0"><p className="text-slate-500">Terpakai</p><p className="break-words">{rupiah(terpakai(r))}</p></div>
                    <div className="min-w-0"><p className="text-slate-500">Sisa</p><p className={`font-bold break-words ${r.sisa < 0 ? "text-rose-600" : "text-emerald-700"}`}>{sisaRupiah(r.sisa)}</p></div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
