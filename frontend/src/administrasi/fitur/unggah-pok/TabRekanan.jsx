import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Pencil, Plus, Search, Store, Trash2, X } from "lucide-react";
import { apiKwitansi } from "../../../services/sesiKwitansi";
import { PesanGalat } from "../../bersama/Komponen";
import { konfirmasi } from "../../bersama/Dialog";
import { KATEGORI_REKANAN, kelasInput, kelasKartu } from "./dataContoh";

// =========================================================
// DATA REKANAN / PENYEDIA (TERSIMPAN DI DATABASE)
// =========================================================
//
// Membaca & menulis ke /api/kwitansi/pagu-anggaran/rekanan:
//   - GET    /api/kwitansi/pagu-anggaran/rekanan
//   - POST   /api/kwitansi/pagu-anggaran/rekanan
//   - PUT    /api/kwitansi/pagu-anggaran/rekanan/:id
//   - DELETE /api/kwitansi/pagu-anggaran/rekanan/:id

const ALAMAT = "api/kwitansi/pagu-anggaran/rekanan";

const FORM_REKANAN_KOSONG = {
  id: null,
  nama: "",
  kategori: KATEGORI_REKANAN[0],
  npwp: "",
  bank: "",
  rekening: "",
  atas_nama: "",
  alamat: "",
  status: "Aktif",
};

export default function TabRekanan({ tampilKabar }) {
  const refForm = useRef(null);
  const [rekanan, setRekanan] = useState(null);
  const [putaran, setPutaran] = useState(0);
  const [galatMuat, setGalatMuat] = useState("");
  const [galatForm, setGalatForm] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [cari, setCari] = useState("");
  const [filterKategori, setFilterKategori] = useState("semua");
  const [form, setForm] = useState(null);

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: ALAMAT })
      .then((res) => {
        if (usang) return;
        setRekanan(Array.isArray(res) ? res : []);
        setGalatMuat("");
      })
      .catch((err) => {
        if (usang) return;
        setRekanan([]);
        setGalatMuat(err.message || "Gagal memuat data rekanan.");
      });
    return () => {
      usang = true;
    };
  }, [putaran]);

  const daftar = useMemo(() => rekanan || [], [rekanan]);

  const ringkas = useMemo(() => {
    const aktif = daftar.filter((r) => r.status === "Aktif").length;
    const punyaNpwp = daftar.filter((r) => String(r.npwp || "").trim()).length;
    return { total: daftar.length, aktif, nonaktif: daftar.length - aktif, punyaNpwp };
  }, [daftar]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftar.filter((r) => {
      if (filterKategori !== "semua" && r.kategori !== filterKategori) return false;
      if (!q) return true;
      return `${r.nama} ${r.kategori} ${r.npwp} ${r.bank} ${r.rekening} ${r.atas_nama} ${r.alamat}`
        .toLowerCase()
        .includes(q);
    });
  }, [daftar, cari, filterKategori]);

  const bukaTambah = () => {
    setGalatForm("");
    setForm({ ...FORM_REKANAN_KOSONG });
    setTimeout(() => refForm.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const bukaUbah = (item) => {
    setGalatForm("");
    setForm({
      id: item.id,
      nama: item.nama || "",
      kategori: item.kategori || KATEGORI_REKANAN[0],
      npwp: item.npwp || "",
      bank: item.bank || "",
      rekening: item.rekening || "",
      atas_nama: item.atas_nama || "",
      alamat: item.alamat || "",
      status: item.status === "Nonaktif" ? "Nonaktif" : "Aktif",
    });
    setTimeout(() => refForm.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const simpan = async (e) => {
    e.preventDefault();
    if (!form?.nama.trim()) {
      setGalatForm("Nama rekanan / penyedia wajib diisi.");
      return;
    }
    setSibuk(true);
    setGalatForm("");
    const isi = {
      nama: form.nama.trim(),
      kategori: form.kategori,
      npwp: form.npwp.trim(),
      bank: form.bank.trim(),
      rekening: form.rekening.trim(),
      atas_nama: form.atas_nama.trim(),
      alamat: form.alamat.trim(),
      status: form.status,
    };
    try {
      await apiKwitansi({
        url: form.id ? `${ALAMAT}/${form.id}` : ALAMAT,
        method: form.id ? "PUT" : "POST",
        body: isi,
      });
      tampilKabar(
        form.id
          ? `Data rekanan "${isi.nama}" diperbarui di database.`
          : `Rekanan baru "${isi.nama}" disimpan ke database.`,
      );
      setForm(null);
      setPutaran((n) => n + 1);
    } catch (err) {
      setGalatForm(err.message || "Gagal menyimpan data rekanan.");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (item) => {
    const ok = await konfirmasi({
      judul: "Hapus Rekanan?",
      pesan: `Hapus rekanan "${item.nama}" dari database?`,
      labelYa: "Hapus",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    try {
      await apiKwitansi({ url: `${ALAMAT}/${item.id}`, method: "DELETE" });
      if (form?.id === item.id) setForm(null);
      tampilKabar(`Rekanan "${item.nama}" dihapus dari database.`);
      setPutaran((n) => n + 1);
    } catch (err) {
      tampilKabar(err.message || "Gagal menghapus data rekanan.", "galat");
    }
  };

  return (
    <div className="space-y-6">
      <PesanGalat>{galatMuat}</PesanGalat>

      {/* Ringkasan rekanan */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          ["Total Rekanan", ringkas.total, "Terdaftar di database"],
          ["Aktif", ringkas.aktif, "Bisa dipilih di SPBY"],
          ["Nonaktif", ringkas.nonaktif, "Disembunyikan di form"],
          ["Memiliki NPWP", ringkas.punyaNpwp, "Siap potong pajak"],
        ].map(([label, nilai, ket]) => (
          <div key={label} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">{label}</p>
            <p className="text-base sm:text-xl font-black text-navy tabular-nums mt-1">{nilai}</p>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">{ket}</p>
          </div>
        ))}
      </section>

      {/* Form tambah / ubah rekanan */}
      {form && (
        <section ref={refForm} className={`${kelasKartu} border-brand/40 scroll-mt-24`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <Store className="w-4 h-4 text-brand shrink-0" />
              <h3 className="text-sm font-extrabold truncate">
                {form.id ? "Ubah Data Rekanan / Penyedia" : "Tambah Rekanan / Penyedia"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setForm(null)}
              aria-label="Tutup form rekanan"
              className="p-1.5 rounded-lg border border-mist hover:bg-paper cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <PesanGalat className="mb-4">{galatForm}</PesanGalat>

          <form onSubmit={simpan} className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-nama">
                  Nama rekanan / penyedia <span className="text-rose-500">*</span>
                </label>
                <input
                  id="rek-nama"
                  required
                  maxLength={200}
                  disabled={sibuk}
                  value={form.nama}
                  onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="Contoh: CV Karya Mandiri"
                  className={kelasInput}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-kat">
                  Kategori
                </label>
                <select
                  id="rek-kat"
                  disabled={sibuk}
                  value={form.kategori}
                  onChange={(e) => setForm((f) => ({ ...f, kategori: e.target.value }))}
                  className={kelasInput}
                >
                  {!KATEGORI_REKANAN.includes(form.kategori) && (
                    <option value={form.kategori}>{form.kategori}</option>
                  )}
                  {KATEGORI_REKANAN.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-npwp">
                  NPWP
                </label>
                <input
                  id="rek-npwp"
                  maxLength={40}
                  disabled={sibuk}
                  value={form.npwp}
                  onChange={(e) => setForm((f) => ({ ...f, npwp: e.target.value }))}
                  placeholder="00.000.000.0-000.000"
                  className={`${kelasInput} tabular-nums`}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-status">
                  Status
                </label>
                <select
                  id="rek-status"
                  disabled={sibuk}
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className={kelasInput}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-bank">
                  Bank
                </label>
                <input
                  id="rek-bank"
                  maxLength={80}
                  disabled={sibuk}
                  value={form.bank}
                  onChange={(e) => setForm((f) => ({ ...f, bank: e.target.value }))}
                  placeholder="Contoh: BRI / Mandiri / BNI"
                  className={kelasInput}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-norek">
                  Nomor rekening
                </label>
                <input
                  id="rek-norek"
                  maxLength={60}
                  disabled={sibuk}
                  value={form.rekening}
                  onChange={(e) => setForm((f) => ({ ...f, rekening: e.target.value }))}
                  placeholder="Nomor rekening penerima"
                  className={`${kelasInput} tabular-nums`}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-an">
                  Nama pemilik rekening
                </label>
                <input
                  id="rek-an"
                  maxLength={200}
                  disabled={sibuk}
                  value={form.atas_nama}
                  onChange={(e) => setForm((f) => ({ ...f, atas_nama: e.target.value }))}
                  placeholder="Sesuai buku tabungan / rekening koran"
                  className={kelasInput}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-alamat">
                  Alamat
                </label>
                <input
                  id="rek-alamat"
                  maxLength={400}
                  disabled={sibuk}
                  value={form.alamat}
                  onChange={(e) => setForm((f) => ({ ...f, alamat: e.target.value }))}
                  placeholder="Alamat usaha / kota"
                  className={kelasInput}
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-mist">
              <button
                type="button"
                disabled={sibuk}
                onClick={() => setForm(null)}
                className="px-4 py-2 rounded-xl border border-mist hover:bg-paper text-xs font-bold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={sibuk}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand hover:bg-navy disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {sibuk ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Simpan Rekanan
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Daftar Rekanan */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-mist flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama rekanan, NPWP, bank, atau alamat…"
              className={`${kelasInput} pl-10`}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Saring kategori rekanan"
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand"
            >
              <option value="semua">Semua kategori</option>
              {KATEGORI_REKANAN.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={bukaTambah}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-navy text-white text-sm font-bold shadow-2xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" /> Tambah Rekanan
            </button>
          </div>
        </div>

        {!rekanan ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="w-6 h-6 text-brand animate-spin" />
          </div>
        ) : tersaring.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-400 font-semibold">
            {daftar.length ? "Tidak ada data rekanan yang cocok." : "Belum ada data rekanan tersimpan. Klik Tambah Rekanan untuk mengisi."}
          </p>
        ) : (
          <>
            {/* Kartu HP (375px tanpa geser samping) */}
            <ul className="md:hidden divide-y divide-mist/70">
              {tersaring.map((r) => (
                <li key={r.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-navy break-words">{r.nama}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-paper border border-mist text-[10px] font-bold text-slate-600">
                          {r.kategori}
                        </span>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            r.status === "Aktif"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-paper text-slate-500 border-mist"
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => bukaUbah(r)}
                        aria-label={`Ubah ${r.nama}`}
                        className="p-2 rounded-lg border border-mist hover:bg-paper cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => hapus(r)}
                        aria-label={`Hapus ${r.nama}`}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-400">NPWP</p>
                      <p className="font-mono text-slate-600 tabular-nums break-all">{r.npwp || "Belum ada"}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-400">Rekening</p>
                      <p className="font-bold text-navy truncate">{r.bank || "-"}</p>
                      <p className="text-slate-500 tabular-nums break-all">{r.rekening || "-"}</p>
                      {r.atas_nama && <p className="text-[11px] text-slate-400 truncate">a.n. {r.atas_nama}</p>}
                    </div>
                  </div>
                  {r.alamat && <p className="text-[11px] text-slate-500 break-words">{r.alamat}</p>}
                </li>
              ))}
            </ul>

            {/* Tabel laptop/tablet (table-fixed, tanpa scroll samping) */}
            <div className="hidden md:block">
              <table className="w-full text-sm table-fixed">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                    <th className="py-3 px-4 font-bold col-nama">REKANAN / PENYEDIA</th>
                    <th className="py-3 px-3 font-bold w-36">KATEGORI</th>
                    <th className="py-3 px-3 font-bold w-40">NPWP</th>
                    <th className="py-3 px-3 font-bold w-44">REKENING</th>
                    <th className="py-3 px-3 font-bold w-24">STATUS</th>
                    <th className="py-3 px-3 font-bold w-24">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/70">
                  {tersaring.map((r) => (
                    <tr key={r.id} className="hover:bg-paper/50 transition-colors">
                      <td className="py-3 px-4 col-nama">
                        <span className="font-bold text-navy block break-words">{r.nama}</span>
                        <span className="text-[11px] text-slate-400 block truncate" title={r.alamat || ""}>
                          {r.alamat || "-"}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex px-2 py-0.5 rounded-lg bg-paper border border-mist text-[11px] font-bold text-slate-600 max-w-full truncate">
                          {r.kategori}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 tabular-nums break-all">
                        {r.npwp || <span className="text-slate-400">Belum ada</span>}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <span className="font-bold text-navy block truncate">{r.bank || "-"}</span>
                        <span className="text-slate-500 tabular-nums block break-all">{r.rekening || "-"}</span>
                        {r.atas_nama && (
                          <span className="text-[11px] text-slate-400 block truncate" title={r.atas_nama}>
                            a.n. {r.atas_nama}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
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
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => bukaUbah(r)}
                            title="Ubah rekanan"
                            aria-label={`Ubah ${r.nama}`}
                            className="p-2 rounded-lg border border-mist hover:bg-paper cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => hapus(r)}
                            title="Hapus rekanan"
                            aria-label={`Hapus ${r.nama}`}
                            className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
