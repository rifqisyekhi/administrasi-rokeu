import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Search, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import { tglWaktu } from "./bersama/alat";
import { konfirmasi } from "./bersama/Dialog";

// =========================================================
// KELOLA AKSES (KHUSUS ADMIN)  /administrasi/kelola-akses
// =========================================================
//
// Admin memberi, mengubah, dan mencabut peran pegawai: admin (semua bidang,
// bisa mengubah), PPK (menyetujui pengajuan), bendahara (semua bidang,
// hanya memantau), atau operator per bidang. Satu pegawai boleh punya
// beberapa peran dan berpindah lewat "Ganti peran" di sidebar. Data di Postgres (tabel akses_administrasi) lewat
// /api/kwitansi/akses; server yang memutuskan, halaman ini hanya form.

const PERAN = [
  { kode: "operator", label: "Operator", ket: "Membuat dan mengubah SPBY bidangnya sendiri" },
  { kode: "ppk", label: "PPK", ket: "Menyetujui atau mengembalikan SPBY semua bidang; Nomor BKU terbit saat disetujui" },
  { kode: "bendahara", label: "Bendahara", ket: "Memantau semua bidang, tidak bisa mengubah" },
  { kode: "admin", label: "Admin", ket: "Semua bidang, bisa mengubah, dan mengelola akses" },
];
const labelPeran = (a) => (a.peran === "operator" ? `Operator ${a.bidang}` : PERAN.find((p) => p.kode === a.peran)?.label || a.peran);
const warnaPeran = {
  admin: "bg-navy text-white",
  ppk: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  bendahara: "bg-amber-50 text-amber-700 border border-amber-200",
  operator: "bg-brand/10 text-brand",
};
// Isi form → [{ peran, bidang }] untuk server.
const daftarPeran = (f) =>
  f.peran.flatMap((kode) => (kode === "operator" ? f.bidang.map((b) => ({ peran: kode, bidang: b })) : [{ peran: kode, bidang: null }]));
const ubahPilihan = (daftar, x) => (daftar.includes(x) ? daftar.filter((v) => v !== x) : [...daftar, x]);
// Peran yang namanya dicetak di PDF; hanya satu orang per peran.
const PENANDA = { ppk: "PPK", bendahara: "Bendahara" };

export default function KelolaAkses({ operator, segarkanSesi }) {
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState("");
  const [form, setForm] = useState(null); // { pegawai, peran: [kode], bidang: [kode], awal: [kode], wajibAdmin, ubah }
  const [cari, setCari] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");

  // Hanya setState di dalam .then/.catch (aman dipanggil dari effect).
  const muat = useCallback(() => {
    return apiKwitansi({ url: "api/kwitansi/akses" })
      .then(setData)
      .catch((e) => setGalat(e.message || "Gagal memuat daftar akses"));
  }, []);

  useEffect(() => {
    if (operator.peran === "admin") muat();
  }, [muat, operator.peran]);

  const punyaAkses = useMemo(() => new Set((data?.akses || []).map((a) => Number(a.pegawai_id))), [data]);

  // Pegawai yang bisa dipilih: yang belum tercantum di daftar akses.
  const calon = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data?.pegawai || [])
      .filter((p) => !punyaAkses.has(Number(p.id)))
      .filter((p) => !q || `${p.nama} ${p.nip} ${p.jabatan} ${p.sub_unit}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [data, cari, punyaAkses]);

  if (operator.peran !== "admin") {
    return (
      <Halaman>
        <p className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
          Halaman ini khusus admin.
        </p>
      </Halaman>
    );
  }

  const bukaBaru = (p) => {
    // Akun sendiri dan admin awal dari .env selalu tetap admin.
    const wajibAdmin = p.adminAwal || Number(p.id) === Number(data.saya);
    setForm({
      pegawai: p,
      peran: wajibAdmin ? ["admin"] : ["operator"],
      bidang: data.bidang.includes(p.sub_unit) ? [p.sub_unit] : [],
      awal: [],
      wajibAdmin,
      ubah: false,
    });
    setCari("");
    setPesan("");
  };
  const bukaUbah = (a) => {
    const wajibAdmin = a.adminAwal || Number(a.pegawai_id) === Number(data.saya);
    const awal = [...new Set(a.peran.map((p) => p.peran))];
    const bidang = a.peran.filter((p) => p.bidang).map((p) => p.bidang);
    setForm({
      pegawai: { id: a.pegawai_id, nama: a.nama || `Pegawai #${a.pegawai_id}`, nip: a.nip, jabatan: a.jabatan, sub_unit: a.sub_unit },
      peran: wajibAdmin && !awal.includes("admin") ? ["admin", ...awal] : awal,
      // Operator yang belum dicentang: usulkan bidang dari Master Data.
      bidang: bidang.length ? bidang : data.bidang.includes(a.sub_unit) ? [a.sub_unit] : [],
      awal,
      wajibAdmin,
      ubah: true,
    });
    setPesan("");
  };

  const simpan = async () => {
    setSibuk(true);
    setGalat("");
    try {
      await apiKwitansi({
        url: `api/kwitansi/akses/${form.pegawai.id}`,
        method: "PUT",
        body: { peran: daftarPeran(form) },
      });
      setPesan(`Akses ${form.pegawai.nama} disimpan: ${daftarPeran(form).map(labelPeran).join(", ")}.`);
      setForm(null);
      await muat();
      // Peran sendiri berubah: pilihan "Ganti peran" di sidebar ikut diperbarui.
      if (Number(form.pegawai.id) === Number(data.saya)) await segarkanSesi();
    } catch (e) {
      setGalat(e.message || "Gagal menyimpan akses");
    } finally {
      setSibuk(false);
    }
  };

  const cabut = async (a) => {
    const nama = a.nama || `pegawai #${a.pegawai_id}`;
    const ok = await konfirmasi({
      judul: a.adminAwal ? "Cabut Peran Tambahan?" : "Cabut Semua Akses?",
      pesan: a.adminAwal
        ? `Cabut peran tambahan ${nama} (${a.peran.map(labelPeran).join(", ")})? Peran adminnya dari .env tetap ada.`
        : `Cabut semua akses ${nama} (${a.peran.map(labelPeran).join(", ")})? Pegawai ini tidak bisa masuk lagi sampai diberi akses ulang.`,
      labelYa: "Ya, Cabut Akses",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    setSibuk(true);
    setGalat("");
    try {
      await apiKwitansi({ url: `api/kwitansi/akses/${a.pegawai_id}`, method: "DELETE" });
      setPesan(`Akses ${nama} dicabut.`);
      if (form?.pegawai.id === a.pegawai_id) setForm(null);
      await muat();
    } catch (e) {
      setGalat(e.message || "Gagal mencabut akses");
    } finally {
      setSibuk(false);
    }
  };

  const jadikanPenanda = async (a, peran) => {
    setSibuk(true);
    setGalat("");
    try {
      await apiKwitansi({ url: `api/kwitansi/akses/${a.pegawai_id}/penanda`, method: "PUT", body: { peran } });
      setPesan(`${a.nama} sekarang menjadi penanda tangan ${PENANDA[peran]} di PDF.`);
      await muat();
    } catch (e) {
      setGalat(e.message || "Gagal mengubah penanda tangan");
    } finally {
      setSibuk(false);
    }
  };

  // Peran penanda tangan yang BARU ditambahkan di form ini menggantikan yang lama.
  const penandaBaru = (form?.peran || [])
    .filter((kode) => PENANDA[kode] && !form.awal.includes(kode))
    .map((kode) => ({ kode, lama: data?.akses.find((a) => a.peran.some((p) => p.peran === kode && p.penanda_tangan)) }));

  const bisaSimpan = form && form.peran.length > 0 && (!form.peran.includes("operator") || form.bidang.length > 0) && !sibuk;

  return (
    <Halaman>
      {galat && <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">{galat}</p>}
      {pesan && <p className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold">{pesan}</p>}

      {/* Beri / ubah akses */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5">
        <div className="flex items-center gap-2 mb-1">
          <UserPlus className="w-4 h-4 text-brand" />
          <h2 className="text-sm font-extrabold">{form?.ubah ? "Ubah akses" : "Beri akses"}</h2>
        </div>
        <p className="text-[11px] text-slate-500 mb-4">
          Pegawai diambil dari Master Data. Login tetap dengan nomor WA masing-masing; perubahan berlaku paling lambat 30 detik.
        </p>

        {!form ? (
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder={data ? "Cari nama, NIP, jabatan, atau bidang…" : "Memuat pegawai…"}
              disabled={!data}
              className="w-full rounded-xl border border-mist bg-paper pl-9 pr-3 py-2.5 text-sm outline-none focus:border-brand"
            />
            {cari.trim() && (
              <ul className="mt-2 rounded-2xl border border-mist divide-y divide-mist overflow-hidden">
                {calon.length ? (
                  calon.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => bukaBaru(p)} className="w-full text-left px-4 py-2.5 hover:bg-paper">
                        <span className="block text-sm font-bold truncate">{p.nama}</span>
                        <span className="block text-[11px] text-slate-500 truncate">
                          {[p.sub_unit, p.jabatan, p.nip].filter(Boolean).join(" • ")}
                        </span>
                      </button>
                    </li>
                  ))
                ) : (
                  <li className="px-4 py-3 text-sm text-slate-400 font-semibold">Tidak ada pegawai yang cocok atau semuanya sudah punya akses.</li>
                )}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-start justify-between gap-3 rounded-2xl bg-paper border border-mist px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-black truncate">{form.pegawai.nama}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {[form.pegawai.sub_unit, form.pegawai.jabatan, form.pegawai.nip].filter(Boolean).join(" • ") || "-"}
                </p>
              </div>
              <button type="button" onClick={() => setForm(null)} aria-label="Batal" className="p-1 rounded-lg hover:bg-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <fieldset>
              <legend className="text-xs font-bold text-slate-700 mb-2">Peran (boleh lebih dari satu)</legend>
              <div className="grid sm:grid-cols-2 gap-2">
                {PERAN.map((p) => {
                  const dipilih = form.peran.includes(p.kode);
                  const terkunci = p.kode === "admin" && form.wajibAdmin;
                  return (
                    <label
                      key={p.kode}
                      className={`flex items-start gap-2.5 rounded-2xl border px-3 py-2.5 ${terkunci ? "cursor-not-allowed" : "cursor-pointer"} ${
                        dipilih ? "border-brand bg-brand/5" : "border-mist hover:border-brand/40"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={dipilih}
                        disabled={terkunci}
                        onChange={() => setForm((f) => ({ ...f, peran: ubahPilihan(f.peran, p.kode) }))}
                        className="mt-0.5 size-4 shrink-0 accent-navy"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-extrabold">{p.label}</span>
                        <span className="block text-[11px] text-slate-500">
                          {p.ket}{terkunci && ". Tidak bisa dilepas dari sini"}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {form.peran.includes("operator") && (
              <fieldset>
                <legend className="text-xs font-bold text-slate-700 mb-2">Operator bidang (boleh lebih dari satu)</legend>
                <div className="flex flex-wrap gap-2">
                  {data.bidang.map((b) => (
                    <label
                      key={b}
                      className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-bold cursor-pointer ${
                        form.bidang.includes(b) ? "border-brand bg-brand/5" : "border-mist hover:border-brand/40"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.bidang.includes(b)}
                        onChange={() => setForm((f) => ({ ...f, bidang: ubahPilihan(f.bidang, b) }))}
                        className="size-4 accent-navy"
                      />
                      {b}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {penandaBaru.length > 0 && (
              <div className="rounded-2xl bg-paper border border-mist px-4 py-3 text-xs text-slate-600">
                {penandaBaru.map(({ kode, lama }) => (
                  <p key={kode}>
                    Nama dan NIP pegawai ini otomatis dicetak sebagai {PENANDA[kode]} di semua PDF
                    {lama ? `, menggantikan ${lama.nama}` : ""}.
                  </p>
                ))}
                {!form.pegawai.nip && (
                  <p className="mt-1 font-semibold text-amber-700">NIP belum ada di Master Data, jadi NIP di PDF akan kosong.</p>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={simpan}
                disabled={!bisaSimpan}
                className="inline-flex items-center gap-2 bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm disabled:opacity-50"
              >
                {sibuk && <Loader2 className="w-4 h-4 animate-spin" />} Simpan akses
              </button>
              <button type="button" onClick={() => setForm(null)} className="px-4 py-2.5 rounded-xl font-bold text-sm border border-mist hover:bg-paper">
                Batal
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Daftar akses */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-sm font-extrabold">Pegawai yang punya akses</h2>
          <p className="text-[11px] text-slate-500">
            Admin awal dari .env server (KWITANSI_ADMIN) dan akun Developer baru tercantum setelah diberi peran di sini.
          </p>
        </div>
        {!data ? (
          <div className="p-6 flex justify-center">
            <Loader2 className="w-5 h-5 text-brand animate-spin" />
          </div>
        ) : !data.akses.length ? (
          <p className="px-5 pb-5 text-sm text-slate-400 font-semibold">Belum ada pegawai yang diberi akses lewat halaman ini.</p>
        ) : (
          <ul className="divide-y divide-mist border-t border-mist">
            {data.akses.map((a) => {
              const saya = Number(a.pegawai_id) === Number(data.saya);
              return (
                <li key={a.pegawai_id} className="px-5 py-3 flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="text-sm font-bold truncate">
                      {a.nama || `Pegawai #${a.pegawai_id}`}
                      {saya && <span className="text-slate-400 font-semibold"> (Anda)</span>}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {a.terhapus
                        ? "Sudah tidak ada di Master Data"
                        : [a.sub_unit, a.jabatan, a.nip].filter(Boolean).join(" • ")}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      Diubah {tglWaktu(a.diubah_pada)}{a.diubah_oleh ? ` oleh ${a.diubah_oleh}` : ""}
                    </p>
                    {a.peran.filter((p) => PENANDA[p.peran]).map((p) =>
                      p.penanda_tangan ? (
                        <p key={p.peran} className="text-xs font-semibold text-emerald-700 mt-0.5">
                          Penanda tangan {PENANDA[p.peran]} di PDF{!a.nip && " (NIP belum ada di Master Data)"}
                        </p>
                      ) : (
                        !a.terhapus && (
                          <button
                            key={p.peran}
                            type="button"
                            onClick={() => jadikanPenanda(a, p.peran)}
                            disabled={sibuk}
                            className="block text-left text-brand hover:underline mt-0.5 cursor-pointer"
                          >
                            <span className="block text-xs font-bold">Jadikan penanda tangan {PENANDA[p.peran]} di PDF</span>
                          </button>
                        )
                      ),
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:justify-end sm:max-w-xs">
                    {(a.adminAwal ? [{ peran: "admin" }, ...a.peran.filter((p) => p.peran !== "admin")] : a.peran).map((p) => (
                      <span key={labelPeran(p)} className={`text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap ${warnaPeran[p.peran] || ""}`}>
                        {labelPeran(p)}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    {!a.terhapus && (
                      <button
                        type="button"
                        onClick={() => bukaUbah(a)}
                        disabled={sibuk}
                        title="Ubah akses"
                        aria-label={`Ubah akses ${a.nama}`}
                        className="p-2 rounded-lg border border-mist hover:bg-paper"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {!saya && (
                      <button
                        type="button"
                        onClick={() => cabut(a)}
                        disabled={sibuk}
                        title="Cabut akses"
                        aria-label={`Cabut akses ${a.nama || a.pegawai_id}`}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Halaman>
  );
}

function Halaman({ children }) {
  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-brand shrink-0" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">Kelola Akses</h1>
            <p className="text-xs text-slate-500 font-medium truncate">Atur siapa yang bisa masuk dan perannya: admin, PPK, bendahara, atau operator bidang</p>
          </div>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">{children}</main>
    </div>
  );
}
