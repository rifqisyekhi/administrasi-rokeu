import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, FileText, Loader2, Pencil, Plane, Plus, ScrollText, Search, Trash2 } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";

// =========================================================
// DAFTAR SURAT TUGAS (TAHAP 1 PERJALANAN DINAS)
// =========================================================
//
// Surat tugas bidang operator (admin/bendahara: semua bidang). Dari tiap
// surat tugas dibuat SATU perjalanan dinas (tahap 2: SPBY, kwitansi,
// rincian, SPD, nominatif). Data kegiatan dan pegawai di perjalanan dinas
// selalu mengikuti surat tugasnya.

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : iso || "-";
};
const rentang = (a, b) => (a === b ? tgl(a) : `${tgl(a)} – ${tgl(b)}`);
const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const kelasInput =
  "px-3.5 py-2.5 rounded-xl bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all";

// Keadaan perjalanan dinas dari surat tugas ini.
function labelPerjalanan(d) {
  if (!d.perjalanan_id) return { teks: "Belum dibuat", kelas: "bg-paper text-slate-500 border border-mist" };
  if (d.perjalanan_status === "dibatalkan") return { teks: "Dibatalkan", kelas: "bg-rose-50 text-rose-600" };
  if (d.perjalanan_tahap === "uang_muka") return { teks: "Uang muka", kelas: "bg-amber-50 text-amber-700" };
  return { teks: "SPBY dibuat", kelas: "bg-emerald-50 text-emerald-700" };
}

export default function DaftarSuratTugas({ operator }) {
  const navigate = useNavigate();
  const bendahara = ["bendahara", "ppk"].includes(operator.peran);
  const semuaBidang = operator.peran === "admin" || bendahara;
  const tahunIni = Number(hariIni().slice(0, 4));
  const [daftar, setDaftar] = useState(null);
  const [galat, setGalat] = useState("");
  const [tahun, setTahun] = useState(String(tahunIni));
  const [bidang, setBidang] = useState("");
  const [daftarBidang, setDaftarBidang] = useState([]);
  const [cari, setCari] = useState("");
  const [putaran, setPutaran] = useState(0);
  const [toast, setToast] = useState(null);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams();
    if (tahun) q.set("tahun", tahun);
    if (semuaBidang && bidang) q.set("bidang", bidang);
    apiKwitansi({ url: `api/kwitansi/surat-tugas?${q}` })
      .then((r) => {
        if (usang) return;
        setDaftar(r);
        setGalat("");
      })
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat daftar surat tugas"));
    return () => {
      usang = true;
    };
  }, [tahun, bidang, semuaBidang, putaran]);

  useEffect(() => {
    if (semuaBidang) apiKwitansi({ url: "api/kwitansi/saya" }).then((r) => setDaftarBidang(r.bidang || [])).catch(() => {});
  }, [semuaBidang]);

  const tersaring = useMemo(() => {
    const c = cari.trim().toLowerCase();
    return (daftar || []).filter(
      (d) => !c || [d.nomor, d.maksud, d.tempat, d.kota_tujuan, d.nama_peserta].join(" ").toLowerCase().includes(c),
    );
  }, [daftar, cari]);

  const pdf = async (d) => {
    try {
      await bukaPdf({ url: `api/kwitansi/surat-tugas/${d.id}/pdf` });
    } catch (e) {
      kabari(e.message || "Gagal membuka PDF", "error");
    }
  };

  const hapus = async (d) => {
    if (!window.confirm(`Hapus permanen surat tugas "${d.nomor || d.maksud}"? Data tidak bisa dikembalikan.`)) return;
    try {
      await apiKwitansi({ url: `api/kwitansi/surat-tugas/${d.id}`, method: "DELETE" });
      kabari("Surat tugas dihapus");
      setPutaran((n) => n + 1);
    } catch (e) {
      kabari(e.message, "error");
    }
  };

  // Tahap 2: buka perjalanan dinasnya, atau buat dari surat tugas ini.
  const keSpby = (d) =>
    navigate(d.perjalanan_id ? jalur("perjalanan-dinas", d.perjalanan_id) : `${jalur("perjalanan-dinas", "baru")}?st=${d.id}`);

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
              Surat Tugas {semuaBidang ? "— Semua Bidang" : `— Bidang ${operator.bidang}`}
            </h1>
            <p className="text-xs text-slate-500 font-medium truncate">
              Tahap 1 perjalanan dinas • lalu lengkapi biaya dan cetak SPBY di Perjalanan Dinas
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <section className="bg-white rounded-3xl border border-mist shadow-2xs p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className={kelasInput + " w-full pl-10"}
                placeholder="Cari nomor, kegiatan, tujuan, pegawai…"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {semuaBidang && (
                <select className={kelasInput} value={bidang} onChange={(e) => setBidang(e.target.value)}>
                  <option value="">Semua bidang</option>
                  {daftarBidang.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              )}
              <select className={kelasInput} value={tahun} onChange={(e) => setTahun(e.target.value)}>
                {[tahunIni + 1, tahunIni, tahunIni - 1].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
                <option value="">Semua tahun</option>
              </select>
              {operator.peran === "operator" && (
                <Link
                  to={jalur("surat-tugas", "baru")}
                  className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all active:scale-95"
                >
                  <Plus className="w-4 h-4" /> Surat tugas baru
                </Link>
              )}
            </div>
          </div>

          {galat && (
            <p className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {galat}
            </p>
          )}

          {!daftar ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 text-brand animate-spin" />
            </div>
          ) : !tersaring.length ? (
            <div className="py-16 text-center text-slate-400">
              <ScrollText className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-semibold">
                {daftar.length ? "Tidak ada yang cocok dengan pencarian." : bendahara ? "Belum ada surat tugas." : "Belum ada surat tugas. Klik \"Surat tugas baru\"."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-sm min-w-[880px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 border-b border-mist">
                    {semuaBidang && <th className="py-2.5 px-3 font-bold">Bidang</th>}
                    <th className="py-2.5 px-3 font-bold">Nomor</th>
                    <th className="py-2.5 px-3 font-bold">Kegiatan</th>
                    <th className="py-2.5 px-3 font-bold">Tujuan</th>
                    <th className="py-2.5 px-3 font-bold">Tanggal tugas</th>
                    <th className="py-2.5 px-3 font-bold">Pegawai</th>
                    <th className="py-2.5 px-3 font-bold">Perjalanan dinas</th>
                    <th className="py-2.5 px-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {tersaring.map((d) => {
                    const lab = labelPerjalanan(d);
                    return (
                      <tr key={d.id} className="border-b border-mist/70 align-top">
                        {semuaBidang && <td className="py-3 px-3 font-bold">{d.bidang}</td>}
                        <td className="py-3 px-3">
                          <p className="font-semibold whitespace-nowrap">{d.nomor || <span className="text-slate-400">(belum bernomor)</span>}</p>
                          <p className="text-[11px] text-slate-500">{tgl(d.tanggal)}</p>
                        </td>
                        <td className="py-3 px-3 max-w-[280px]">
                          <p className="font-semibold line-clamp-2">{d.maksud}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold">{d.kota_tujuan}</p>
                          <p className="text-[11px] text-slate-500">{d.jenis === "luar" ? "Luar kota" : "Dalam kota"}</p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">{rentang(d.tanggal_mulai, d.tanggal_selesai)}</td>
                        <td className="py-3 px-3">
                          <p className="font-semibold whitespace-nowrap">{d.jumlah_peserta} orang</p>
                          <p className="text-[11px] text-slate-500 max-w-[180px] truncate" title={d.nama_peserta}>{d.nama_peserta}</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold ${lab.kelas}`}>{lab.teks}</span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex justify-end gap-1">
                            <Aksi judul="PDF surat tugas" onClick={() => pdf(d)} ikon={FileText} />
                            {(d.perjalanan_id || operator.peran === "operator") && (
                              <Aksi
                                judul={d.perjalanan_id ? "Buka perjalanan dinas (SPBY)" : "Lanjut: buat perjalanan dinas (SPBY)"}
                                onClick={() => keSpby(d)}
                                ikon={Plane}
                                warna={d.perjalanan_id ? "text-slate-600 hover:bg-paper" : "text-emerald-600 hover:bg-emerald-50"}
                              />
                            )}
                            {!bendahara && (
                              <>
                                <Link to={jalur("surat-tugas", d.id)} title="Buka / ubah" className="p-2 rounded-lg text-slate-600 hover:bg-paper">
                                  <Pencil className="w-4 h-4" />
                                </Link>
                                {!d.perjalanan_id && (
                                  <Aksi judul="Hapus" onClick={() => hapus(d)} ikon={Trash2} warna="text-rose-500 hover:bg-rose-50" />
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border bg-white border-mist text-navy">
          {toast.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-rose-600" />}
          <span className="text-xs font-bold">{toast.text}</span>
        </div>
      )}
    </div>
  );
}

function Aksi({ judul, onClick, ikon: Ikon, warna = "text-slate-600 hover:bg-paper" }) {
  return (
    <button type="button" title={judul} aria-label={judul} onClick={onClick} className={`p-2 rounded-lg cursor-pointer ${warna}`}>
      <Ikon className="w-4 h-4" />
    </button>
  );
}
