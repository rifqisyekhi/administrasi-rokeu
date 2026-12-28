import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Search, Store, Trash2, X } from "lucide-react";
import { KATEGORI_REKANAN, kelasInput, kelasKartu } from "./dataContoh";
import { konfirmasi } from "../../bersama/Dialog";

// =========================================================
// TAB 3: DATA REKANAN / PENYEDIA
// =========================================================

const FORM_REKANAN_KOSONG = {
  id: null,
  nama: "",
  kategori: KATEGORI_REKANAN[0],
  npwp: "",
  bank: "",
  rekening: "",
  atasNama: "",
  alamat: "",
  status: "Aktif",
};

export default function TabRekanan({ rekanan, setRekanan, tampilKabar }) {
  const [cari, setCari] = useState("");
  const [filterKategori, setFilterKategori] = useState("semua");
  const [form, setForm] = useState(null);

  const ringkas = useMemo(() => {
    const aktif = rekanan.filter((r) => r.status === "Aktif").length;
    const punyaNpwp = rekanan.filter((r) => String(r.npwp || "").trim()).length;
    return { total: rekanan.length, aktif, nonaktif: rekanan.length - aktif, punyaNpwp };
  }, [rekanan]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rekanan.filter((r) => {
      if (filterKategori !== "semua" && r.kategori !== filterKategori) return false;
      if (!q) return true;
      return `${r.nama} ${r.kategori} ${r.npwp} ${r.bank} ${r.rekening} ${r.alamat}`.toLowerCase().includes(q);
    });
  }, [rekanan, cari, filterKategori]);

  const bukaTambah = () => setForm({ ...FORM_REKANAN_KOSONG });
  const bukaUbah = (item) => setForm({ ...item });

  const simpan = (e) => {
    e.preventDefault();
    if (!form?.nama.trim()) {
      tampilKabar("Nama rekanan / penyedia wajib diisi.", "galat");
      return;
    }
    const bersih = {
      ...form,
      nama: form.nama.trim(),
      npwp: form.npwp.trim(),
      bank: form.bank.trim(),
      rekening: form.rekening.trim(),
      atasNama: form.atasNama.trim(),
      alamat: form.alamat.trim(),
    };
    if (bersih.id) {
      setRekanan((lama) => lama.map((r) => (r.id === bersih.id ? bersih : r)));
      tampilKabar(`Data rekanan "${bersih.nama}" diperbarui (data contoh).`);
    } else {
      setRekanan((lama) => [{ ...bersih, id: Date.now() }, ...lama]);
      tampilKabar(`Rekanan baru "${bersih.nama}" ditambahkan (data contoh).`);
    }
    setForm(null);
  };

  const hapus = async (item) => {
    const ok = await konfirmasi({
      judul: "Hapus Rekanan?",
      pesan: `Hapus rekanan "${item.nama}" dari daftar?`,
      labelYa: "Hapus",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    setRekanan((lama) => lama.filter((r) => r.id !== item.id));
    if (form?.id === item.id) setForm(null);
    tampilKabar(`Rekanan "${item.nama}" dihapus.`);
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan rekanan */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          ["Total Rekanan", ringkas.total, "Terdaftar di sistem"],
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
        <section className={`${kelasKartu} border-brand/40`}>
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

          <form onSubmit={simpan} className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-nama">
                  Nama rekanan / penyedia <span className="text-rose-500">*</span>
                </label>
                <input
                  id="rek-nama"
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
                  value={form.kategori}
                  onChange={(e) => setForm((f) => ({ ...f, kategori: e.target.value }))}
                  className={kelasInput}
                >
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
                  value={form.npwp}
                  onChange={(e) => setForm((f) => ({ ...f, npwp: e.target.value }))}
                  placeholder="00.000.000.0-000.000 (opsional)"
                  className={`${kelasInput} tabular-nums`}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="rek-status">
                  Status
                </label>
                <select
                  id="rek-status"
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
                  value={form.atasNama}
                  onChange={(e) => setForm((f) => ({ ...f, atasNama: e.target.value }))}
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
                onClick={() => setForm(null)}
                className="px-4 py-2 rounded-xl border border-mist hover:bg-paper text-xs font-bold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand hover:bg-navy text-white text-xs font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" /> Simpan Rekanan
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

        {tersaring.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400 font-semibold">
            Tidak ada data rekanan yang cocok.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[780px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                  <th className="py-3 px-4 font-bold col-nama">REKANAN / PENYEDIA</th>
                  <th className="py-3 px-4 font-bold">KATEGORI</th>
                  <th className="py-3 px-4 font-bold">NPWP</th>
                  <th className="py-3 px-4 font-bold">REKENING</th>
                  <th className="py-3 px-4 font-bold">STATUS</th>
                  <th className="py-3 px-4 font-bold">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist/70">
                {tersaring.map((r) => (
                  <tr key={r.id} className="hover:bg-paper/50 transition-colors">
                    <td className="py-3 px-4 col-nama">
                      <span className="font-bold text-navy block">{r.nama}</span>
                      <span className="text-[11px] text-slate-400 block truncate max-w-xs">{r.alamat || "-"}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-paper border border-mist text-[11px] font-bold text-slate-600 whitespace-nowrap">
                        {r.kategori}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {r.npwp || <span className="text-slate-400">Belum ada</span>}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className="font-bold text-navy block">{r.bank || "-"}</span>
                      <span className="text-slate-500 tabular-nums block">{r.rekening || "-"}</span>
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
        )}
      </section>
    </div>
  );
}
