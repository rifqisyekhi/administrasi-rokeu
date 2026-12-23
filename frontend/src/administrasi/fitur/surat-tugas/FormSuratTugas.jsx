import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, FileText, Loader2, Plus, RotateCcw, Save, Trash2, Users } from "lucide-react";
import { apiTU } from "../../../services/ApiTU";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import InputTanggal from "../../bersama/InputTanggal";

// =========================================================
// FORM SURAT TUGAS (BARU / UBAH)
// =========================================================
//
// Tahap 1 perjalanan dinas. Isian di sini (kegiatan, tanggal, tujuan,
// akun, pegawai) dipakai apa adanya oleh perjalanan dinasnya; mengubah
// surat tugas ikut mengubah perjalanan dinas. PDF dan aturan isi di server
// (features/suratTugas.js, suratTugasPdf.js). Draf form baru diingat di
// browser sampai disimpan.

const KUNCI_DRAF = "surat-tugas-draf";
const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const PEGAWAI_KOSONG = { nama: "", nip: "", golongan: "", jabatan: "", keterangan: "", luar_biro: false, unit: "" };

const FORM_AWAL = () => ({
  nomor: "",
  tanggal: hariIni(),
  jenis: "luar",
  maksud: "",
  tempat: "",
  provinsi: "",
  kota_tujuan: "",
  tanggal_mulai: hariIni(),
  tanggal_selesai: hariIni(),
  akun: "",
  undangan: "",
  peserta: [{ ...PEGAWAI_KOSONG }],
});

function bacaDraf() {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI_DRAF) || "null");
    if (d && Array.isArray(d.peserta)) return { ...FORM_AWAL(), ...d };
  } catch {
    // draf rusak atau storage diblokir — mulai dari form kosong
  }
  return FORM_AWAL();
}

// "1.2/    /KU.02/VII/2026" — bantuan nomor; nomor urut diketik dari agenda.
const polaNomor = (tanggal) => {
  const m = /^(\d{4})-(\d{2})/.exec(tanggal || "");
  return m ? `1.2/    /KU.02/${ROMAWI[Number(m[2]) - 1]}/${m[1]}` : "";
};

const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl bg-paper/60 hover:bg-paper focus:bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all";
const kelasKartu = "bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6";

function Medan({ label, children, petunjuk, className = "" }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block text-xs font-bold text-slate-600 mb-1.5">{label}</span>
      {children}
      {petunjuk && <span className="block text-[11px] text-slate-400 mt-1">{petunjuk}</span>}
    </label>
  );
}

export default function FormSuratTugas({ operator }) {
  const { id } = useParams();
  const baru = !id || id === "baru";
  const navigate = useNavigate();
  // Surat tugas baru hanya dari operator bidang; bidangnya dari login.
  const bolehBuat = operator?.peran === "operator";
  const bendahara = ["bendahara", "ppk"].includes(operator?.peran);
  const [ref, setRef] = useState(null);
  const [pegawai, setPegawai] = useState([]);
  const [form, setForm] = useState(() => (baru ? bacaDraf() : FORM_AWAL()));
  const [tersimpan, setTersimpan] = useState(null);
  const [bidang, setBidang] = useState(operator?.bidang || "");
  const [galatMuat, setGalatMuat] = useState("");
  const [sibuk, setSibuk] = useState("");
  const [toast, setToast] = useState(null);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4500);
  };

  // Referensi: provinsi, kota PMK, akun, bidang. Butir Dasar 1–4 dan
  // nomor DIPA tidak diisi di form (diisi server, sama di semua surat).
  useEffect(() => {
    Promise.all([apiTU({ url: "api/kwitansi/referensi" }), apiKwitansi({ url: "api/kwitansi/pegawai" }).catch(() => [])])
      .then(([r, p]) => {
        setRef(r);
        setPegawai(Array.isArray(p) ? p : []);
        setForm((f) => ({ ...f, akun: f.akun || r.akun.find((a) => a.jenis === f.jenis)?.kode || "" }));
      })
      .catch((e) => setGalatMuat(e.message || "Gagal memuat data referensi"));
  }, []);

  useEffect(() => {
    if (baru) return;
    apiKwitansi({ url: `api/kwitansi/surat-tugas/${id}` })
      .then((b) => {
        setTersimpan(b);
        setBidang(b.bidang);
        setForm({ ...FORM_AWAL(), ...b.isian });
      })
      .catch((e) => setGalatMuat(e.message || "Gagal memuat surat tugas"));
  }, [id, baru]);

  useEffect(() => {
    if (!baru) return;
    try {
      localStorage.setItem(KUNCI_DRAF, JSON.stringify(form));
    } catch {
      // storage tidak tersedia — draf tidak diingat
    }
  }, [form, baru]);

  const ubah = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const ubahPegawai = (i, k, v) => setForm((f) => ({ ...f, peserta: f.peserta.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const pilihNama = (i, nama) => {
    const peg = pegawai.find((p) => p.nama === nama);
    setForm((f) => ({
      ...f,
      peserta: f.peserta.map((p, j) =>
        j === i ? { ...p, nama, ...(peg ? { nip: String(peg.nip || "").replace(/\s+/g, ""), jabatan: peg.jabatan || "" } : {}) } : p,
      ),
    }));
  };
  const gantiJenis = (jenis) =>
    setForm((f) => {
      const akunCocok = ref?.akun.find((a) => a.kode === f.akun)?.jenis === jenis;
      return { ...f, jenis, akun: akunCocok ? f.akun : ref?.akun.find((a) => a.jenis === jenis)?.kode || "" };
    });

  const luar = form.jenis === "luar";
  const akunTersedia = useMemo(() => (ref?.akun || []).filter((a) => a.jenis === form.jenis), [ref, form.jenis]);
  const kotaPmk = ref?.kotaTujuan?.[form.provinsi] || [];
  const banyak = form.peserta.length > 2;
  const terkunci = bendahara;

  const pdf = async () => {
    setSibuk("pdf");
    try {
      await bukaPdf({ url: "api/kwitansi/surat-tugas/pdf", method: "POST", body: form });
    } catch (e) {
      kabari(e.message || "Gagal membuat PDF", "error");
    } finally {
      setSibuk("");
    }
  };

  // Simpan. Setelah disimpan, surat tugas otomatis tampil di daftar
  // Perjalanan Dinas sebagai "Perlu dilengkapi".
  const simpan = async () => {
    setSibuk("simpan");
    try {
      let hasil;
      if (baru) {
        hasil = await apiKwitansi({ url: "api/kwitansi/surat-tugas", method: "POST", body: { isian: form } });
        try {
          localStorage.removeItem(KUNCI_DRAF);
        } catch {
          // abaikan
        }
      } else {
        hasil = await apiKwitansi({ url: `api/kwitansi/surat-tugas/${id}`, method: "PUT", body: { isian: form } });
        if (hasil.perjalanan?.galat) kabari(`Surat tugas disimpan, tetapi perjalanan dinas belum bisa disesuaikan: ${hasil.perjalanan.galat}`, "error");
      }
      if (baru) {
        navigate(jalur("surat-tugas", hasil.id), { replace: true });
        kabari("Surat tugas disimpan. Lengkapi biayanya di menu Perjalanan Dinas.");
      } else {
        setTersimpan(hasil);
        if (!hasil.perjalanan?.galat) kabari(hasil.perjalanan?.disesuaikan ? "Disimpan; perjalanan dinas ikut disesuaikan" : "Surat tugas disimpan");
      }
    } catch (e) {
      kabari(e.message || "Gagal menyimpan", "error");
    } finally {
      setSibuk("");
    }
  };

  const ulangi = () => {
    setForm({ ...FORM_AWAL(), akun: ref?.akun.find((a) => a.jenis === "luar")?.kode || "" });
  };

  const bisaSimpan = !sibuk && !terkunci && (!baru || bolehBuat);

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={jalur("surat-tugas")}
              className="p-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-slate-600 transition-all active:scale-95 shadow-2xs"
              title="Kembali ke daftar surat tugas"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">{baru ? "Surat Tugas Baru" : "Ubah Surat Tugas"}</h1>
              <p className="text-xs text-slate-500 font-medium truncate">
                {bidang ? `Bidang ${bidang} • ` : ""}Tahap 1 perjalanan dinas
              </p>
            </div>
          </div>
          {baru && (
            <button
              type="button"
              onClick={ulangi}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-slate-600 text-sm font-bold transition-all active:scale-95 shadow-2xs cursor-pointer shrink-0"
              title="Kosongkan form"
            >
              <RotateCcw className="w-4 h-4 text-brand" />
              <span className="hidden sm:inline">Kosongkan</span>
            </button>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {galatMuat && (
          <p className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {galatMuat}
          </p>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          <fieldset disabled={terkunci} className="space-y-6 min-w-0">
            {/* ---------- Surat ---------- */}
            <section className={kelasKartu}>
              <h2 className="text-base font-extrabold mb-4">Surat Tugas</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <Medan label="Nomor surat tugas" petunjuk={`Nomor urut dari agenda persuratan. Pola: ${polaNomor(form.tanggal)}`}>
                  <div className="flex gap-2">
                    <input
                      className={kelasInput}
                      value={form.nomor}
                      placeholder={polaNomor(form.tanggal)}
                      onChange={(e) => ubah("nomor", e.target.value)}
                    />
                    {!form.nomor && (
                      <button
                        type="button"
                        onClick={() => ubah("nomor", polaNomor(form.tanggal))}
                        className="shrink-0 px-3 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold cursor-pointer"
                        title="Isi pola nomor, lalu ketik nomor urutnya"
                      >
                        Pola
                      </button>
                    )}
                  </div>
                </Medan>
                <Medan label="Tanggal surat (ditetapkan)">
                  <InputTanggal className={kelasInput} value={form.tanggal} onChange={(e) => ubah("tanggal", e.target.value)} />
                </Medan>
              </div>
            </section>

            {/* ---------- Kegiatan ---------- */}
            <section className={kelasKartu}>
              <h2 className="text-base font-extrabold mb-4">Kegiatan</h2>
              <div className="inline-flex flex-wrap p-1.5 bg-paper border border-mist rounded-2xl mb-4">
                {[
                  ["luar", "Luar Kota"],
                  ["dalam", "Dalam Kota"],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => gantiJenis(k)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                      form.jenis === k ? "bg-brand text-white shadow" : "text-slate-600 hover:text-navy"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Medan label="Dalam rangka" className="sm:col-span-2" petunjuk='Nama kegiatan, tanpa awalan "dalam rangka". Dipakai di Menimbang dan Untuk.'>
                  <textarea rows={2} className={kelasInput} value={form.maksud} onChange={(e) => ubah("maksud", e.target.value)} />
                </Medan>
                <Medan
                  label="Undangan / nota dinas (Dasar)"
                  className="sm:col-span-2"
                  petunjuk="Butir terakhir Dasar. Butir lain (Permenaker, DIPA, POK) diisi otomatis."
                >
                  <input
                    className={kelasInput}
                    value={form.undangan}
                    placeholder="Undangan Direktur ... Nomor ... tanggal ..."
                    onChange={(e) => ubah("undangan", e.target.value)}
                  />
                </Medan>
                <Medan label="Tempat kegiatan" className="sm:col-span-2" petunjuk='Contoh: "Balai Pelatihan Vokasi dan Produktivitas (BPVP) Bandung Barat"'>
                  <input className={kelasInput} value={form.tempat} onChange={(e) => ubah("tempat", e.target.value)} />
                </Medan>
                {luar && (
                  <>
                    <Medan label="Provinsi tujuan" petunjuk="Menentukan tarif PMK di perjalanan dinas">
                      <select
                        className={kelasInput}
                        value={form.provinsi}
                        onChange={(e) => setForm((f) => ({ ...f, provinsi: e.target.value, kota_tujuan: e.target.value === f.provinsi ? f.kota_tujuan : "" }))}
                      >
                        <option value="">— Pilih provinsi —</option>
                        {(ref?.provinsi || []).map((p) => (
                          <option key={p.nama} value={p.nama}>{p.nama}</option>
                        ))}
                      </select>
                    </Medan>
                    <Medan label="Kota / kabupaten tujuan">
                      <input
                        list="st-kota-pmk"
                        className={kelasInput}
                        value={form.kota_tujuan}
                        disabled={!form.provinsi}
                        placeholder={form.provinsi ? "" : "Pilih provinsi dulu"}
                        onChange={(e) => ubah("kota_tujuan", e.target.value)}
                      />
                      <datalist id="st-kota-pmk">
                        {kotaPmk.map((k) => (
                          <option key={k.nama} value={k.nama}>{k.keterangan}</option>
                        ))}
                      </datalist>
                    </Medan>
                  </>
                )}
                <Medan label="Tanggal mulai">
                  <InputTanggal
                    className={kelasInput}
                    value={form.tanggal_mulai}
                    onChange={(e) => {
                      const v = e.target.value;
                      setForm((f) => ({ ...f, tanggal_mulai: v, tanggal_selesai: !f.tanggal_selesai || f.tanggal_selesai < v ? v : f.tanggal_selesai }));
                    }}
                  />
                </Medan>
                <Medan label="Tanggal selesai">
                  <InputTanggal
                    className={kelasInput}
                    value={form.tanggal_selesai}
                    min={form.tanggal_mulai}
                    onChange={(e) => ubah("tanggal_selesai", e.target.value)}
                  />
                </Medan>
                <Medan label="Kode akun" petunjuk={form.akun && `Dicetak di kwitansi: ${form.akun}`} className="sm:col-span-2">
                  <select className={kelasInput} value={form.akun} onChange={(e) => ubah("akun", e.target.value)}>
                    <option value="">— Pilih akun —</option>
                    {akunTersedia.map((a) => (
                      <option key={a.kode} value={a.kode}>{a.kode.split(".").pop()} — {a.uraian}</option>
                    ))}
                  </select>
                </Medan>
              </div>
            </section>

            {/* ---------- Pegawai ---------- */}
            <section className={kelasKartu}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
                <h2 className="text-base font-extrabold">Pegawai yang ditugaskan ({form.peserta.length})</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, peserta: [...f.peserta, { ...PEGAWAI_KOSONG, luar_biro: true }] }))}
                    className="inline-flex items-center gap-2 border-2 border-brand text-brand hover:bg-brand hover:text-white px-3.5 py-2 rounded-xl font-bold text-sm transition-all cursor-pointer"
                    title="Pegawai dari luar Biro Keuangan dan BMN — semua data diisi manual"
                  >
                    <Plus className="w-4 h-4" /> External
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, peserta: [...f.peserta, { ...PEGAWAI_KOSONG }] }))}
                    className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Pegawai
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mb-4">
                {banyak
                  ? "Lebih dari 2 orang: surat menulis \"Nama-nama terlampir\" dan nama-nama dicetak di lampiran."
                  : "1–2 orang: nama, NIP, pangkat, dan jabatan dicetak di badan surat."}
              </p>

              <datalist id="st-daftar-pegawai">
                {pegawai.map((p) => (
                  <option key={p.nip || p.nama} value={p.nama} />
                ))}
              </datalist>

              <div className="space-y-4">
                {form.peserta.map((p, i) => (
                  <div key={i} className="rounded-2xl border border-mist p-4 bg-paper/30">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-black text-brand">
                        PEGAWAI {i + 1}
                        {p.luar_biro && (
                          <span className="ml-2 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 text-[10px] font-bold align-middle">EXTERNAL</span>
                        )}
                      </span>
                      {form.peserta.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, peserta: f.peserta.filter((_, j) => j !== i) }))}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="Hapus pegawai"
                          aria-label={`Hapus pegawai ${i + 1}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {p.luar_biro ? (
                        <Medan label="Nama lengkap">
                          <input className={kelasInput} value={p.nama} onChange={(e) => ubahPegawai(i, "nama", e.target.value)} />
                        </Medan>
                      ) : (
                        <Medan label="Nama" petunjuk="Ketik untuk mencari dari data pegawai">
                          <input list="st-daftar-pegawai" className={kelasInput} value={p.nama} onChange={(e) => pilihNama(i, e.target.value)} />
                        </Medan>
                      )}
                      <Medan label="NIP">
                        <input className={kelasInput} value={p.nip} onChange={(e) => ubahPegawai(i, "nip", e.target.value.replace(/\s+/g, ""))} />
                      </Medan>
                      <Medan label="Pangkat / golongan" petunjuk='Contoh: "Penata Tingkat I (III/d)"'>
                        <input className={kelasInput} value={p.golongan} onChange={(e) => ubahPegawai(i, "golongan", e.target.value)} />
                      </Medan>
                      <Medan label="Jabatan">
                        <input className={kelasInput} value={p.jabatan} onChange={(e) => ubahPegawai(i, "jabatan", e.target.value)} />
                      </Medan>
                      {p.luar_biro && (
                        <Medan label="Unit kerja / instansi">
                          <input className={kelasInput} value={p.unit} onChange={(e) => ubahPegawai(i, "unit", e.target.value)} />
                        </Medan>
                      )}
                      {banyak && (
                        <Medan label="Keterangan (lampiran)" petunjuk='Contoh: "Ketua", "Anggota"'>
                          <input className={kelasInput} value={p.keterangan} onChange={(e) => ubahPegawai(i, "keterangan", e.target.value)} />
                        </Medan>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </fieldset>

          {/* ---------- Ringkasan & aksi ---------- */}
          <aside className="lg:sticky lg:top-28 space-y-4 min-w-0">
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5">
              <h2 className="text-base font-extrabold flex items-center gap-2 mb-3">
                <Users className="w-4 h-4 text-brand" /> Ringkasan
              </h2>
              <dl className="text-sm space-y-1.5">
                <Ringkas l="Jenis" v={luar ? "Luar kota" : "Dalam kota"} />
                <Ringkas l="Tujuan" v={luar ? form.kota_tujuan || form.provinsi || "-" : "Jakarta"} />
                <Ringkas l="Pegawai" v={`${form.peserta.length} orang${banyak ? " (lampiran)" : ""}`} />
                <Ringkas l="Perjalanan dinas" v={tersimpan?.perjalanan_id ? "Sudah dibuat" : "Belum dibuat"} />
              </dl>

              <button
                type="button"
                onClick={pdf}
                disabled={!!sibuk}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
              >
                {sibuk === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                Lihat PDF surat tugas
              </button>
              {!terkunci && (
                <>
                  <button
                    type="button"
                    onClick={simpan}
                    disabled={!bisaSimpan}
                    className="mt-2 w-full inline-flex items-center justify-center gap-2 border-2 border-brand text-brand hover:bg-brand hover:text-white disabled:border-slate-300 disabled:text-slate-400 disabled:bg-transparent disabled:cursor-not-allowed px-5 py-2.5 rounded-2xl font-bold text-sm transition-all active:scale-95 cursor-pointer"
                  >
                    {sibuk === "simpan" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {baru ? "Simpan surat tugas" : "Simpan perubahan"}
                  </button>
                </>
              )}
              {baru && !bolehBuat && (
                <p className="mt-3 text-[11px] font-semibold text-amber-700 text-center">
                  Data baru dibuat dari akun operator bidang (bidang otomatis dari login).
                </p>
              )}
              <p className="text-[11px] text-slate-400 mt-2 text-center">
                Setelah disimpan, lengkapi biaya dan cetak SPBY di menu Perjalanan Dinas
              </p>
            </section>
          </aside>
        </div>
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 left-6 sm:left-auto z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border bg-white border-mist text-navy max-w-md sm:ml-auto">
          {toast.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          <span className="text-xs font-bold">{toast.text}</span>
        </div>
      )}
    </div>
  );
}

function Ringkas({ l, v }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{l}</dt>
      <dd className="font-bold text-right min-w-0 truncate" title={v}>{v}</dd>
    </div>
  );
}
