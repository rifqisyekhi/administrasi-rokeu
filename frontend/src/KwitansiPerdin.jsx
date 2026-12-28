import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiTU } from "./services/ApiTU";
import { apiKwitansi, bukaPdf } from "./services/sesiKwitansi";
import { jalur } from "./administrasi/jalur";
import {
  ArrowLeft,
  ReceiptText,
  Plus,
  Trash2,
  FileText,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Save,
  Banknote,
  Landmark,
  FlagTriangleRight,
  ScrollText,
} from "lucide-react";
import InputTanggal from "./administrasi/bersama/InputTanggal";
import PilihUangMuka from "./administrasi/fitur/uang-muka/PilihUangMuka";
import { usePakaiUangMuka } from "./administrasi/fitur/uang-muka/pakaiUangMuka";
import { konfirmasi } from "./administrasi/bersama/Dialog";

// =========================================================
// FORM PERJALANAN DINAS (BARU / UBAH)
// =========================================================
//
// Operator mengisi data kegiatan dan peserta; server menghitung uang
// harian, representasi, penginapan, dan transport menurut PMK 32/2025,
// lalu membuat PDF (SPBY, kwitansi, rincian, SPD, pengeluaran riil per
// peserta + nominatif). "Simpan" mencatatnya ke daftar bidang di
// dashboard. Form baru yang belum disimpan diingat di browser sebagai draf.
//
// Cara bayar (tunai/transfer) dipilih lebih dulu sebelum form tampil.
// Luar kota dua tahap: UANG MUKA (uang harian + representasi, PDF: SPD +
// nominatif uang muka) lalu, setelah pulang, "Perjalanan selesai" dan
// biaya riil dilengkapi (PDF lengkap dengan kurang/lebih bayar). Tahap dan
// uang muka yang dibayar diatur server, bukan oleh isian form ini.
//
// Perjalanan dinas dibuat DARI Surat Tugas (/perjalanan-dinas/baru?st=ID):
// kegiatan, tanggal, tujuan, akun, dan pegawai berasal dari surat tugas
// dan terkunci di sini (diubah di Surat Tugas, server ikut menyesuaikan).
// Form ini melengkapi cara bayar, tingkat, dan biaya per peserta.

const PESERTA_KOSONG = {
  nama: "", nip: "", jabatan: "", golongan: "", tingkat: "es4", menginap: false, luar_biro: false, unit: "",
  tiket: "", malam: "", tarif_hotel: "", taksi_asal: "", taksi_tujuan: "", transport: "", transport_darat: "",
};

const hariIni = () => new Date().toISOString().slice(0, 10);

const FORM_AWAL = () => ({
  cara_bayar: "",
  jenis: "dalam",
  sampai_8_jam: false,
  akun: "",
  maksud: "",
  tempat: "",
  provinsi: "",
  kota_tujuan: "",
  alat_angkut: "",
  tanggal_spd: hariIni(),
  tanggal_berangkat: hariIni(),
  tanggal_kembali: hariIni(),
  nomor_spd: "",
  no_bku: "",
  peserta: [{ ...PESERTA_KOSONG }],
});

// Form baru dari isian surat tugas (cara bayar yang sudah dipilih tetap).
function dariSuratTugas(st, f = FORM_AWAL()) {
  return {
    ...FORM_AWAL(),
    cara_bayar: f.cara_bayar,
    jenis: st.jenis,
    sampai_8_jam: false,
    akun: st.akun,
    maksud: st.maksud,
    tempat: st.tempat,
    provinsi: st.provinsi || "",
    kota_tujuan: st.kota_tujuan || "",
    tanggal_spd: st.tanggal,
    tanggal_berangkat: st.tanggal_mulai,
    tanggal_kembali: st.tanggal_selesai,
    peserta: st.peserta.map((p) => ({
      ...PESERTA_KOSONG,
      menginap: st.jenis === "luar",
      nama: p.nama,
      nip: p.nip,
      golongan: p.golongan,
      jabatan: p.jabatan,
      luar_biro: p.luar_biro,
      unit: p.unit,
    })),
  };
}

const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");

const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl bg-paper/60 hover:bg-paper focus:bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

function Medan({ label, wajib, children, petunjuk, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-bold text-slate-600 mb-1.5">{label}{wajib && <span className="text-rose-500"> *</span>}</span>
      {children}
      {petunjuk && <span className="block text-[11px] text-slate-400 mt-1">{petunjuk}</span>}
    </label>
  );
}

// Isian rupiah: hanya angka, ditampilkan berpemisah ribuan.
function InputRupiah({ value, onChange, placeholder }) {
  const tampil = value === "" || value === undefined ? "" : Number(value).toLocaleString("id-ID");
  return (
    <input
      inputMode="numeric"
      className={kelasInput + " tabular-nums"}
      value={tampil}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
    />
  );
}

export default function KwitansiPerdin({ operator }) {
  const { id } = useParams();
  const baru = !id || id === "baru";
  const navigate = useNavigate();
  const [cariParam] = useSearchParams();
  const stId = baru ? cariParam.get("st") : null;
  const [ref, setRef] = useState(null);
  const [pegawai, setPegawai] = useState([]);
  const [galatMuat, setGalatMuat] = useState("");
  const [form, setForm] = useState(FORM_AWAL);
  const [suratTugas, setSuratTugas] = useState(null); // surat tugas asal (form baru)
  const [tersimpan, setTersimpan] = useState(null); // baris DB yang sedang diubah
  const [bidang, setBidang] = useState(operator?.bidang || "");
  const um = usePakaiUangMuka("perjalanan-dinas");
  const [tautanUm, setTautanUm] = useState(null); // uang muka yang sudah terhubung
  const [menyimpan, setMenyimpan] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [galatHitung, setGalatHitung] = useState("");
  const [menghitung, setMenghitung] = useState(false);
  const [membuatPdf, setMembuatPdf] = useState(false);
  const [toast, setToast] = useState(null);
  const [muatUlang, setMuatUlang] = useState(0);
  const [melanjutkan, setMelanjutkan] = useState(false);
  const urutanHitung = useRef(0);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    Promise.all([apiTU({ url: "api/kwitansi/referensi" }), apiKwitansi({ url: "api/kwitansi/pegawai" }).catch(() => [])])
      .then(([r, p]) => {
        setRef(r);
        setPegawai(Array.isArray(p) ? p : []);
        // Form baru belum punya akun: pilih akun pertama yang sesuai jenis.
        setForm((f) => (f.akun ? f : { ...f, akun: r.akun.find((a) => a.jenis === f.jenis)?.kode || "" }));
      })
      .catch((e) => setGalatMuat(e.message || "Gagal memuat data referensi"));
  }, []);

  // Form baru dari surat tugas. Kalau surat tugas itu sudah punya
  // perjalanan dinas, langsung ke perjalanan dinas tersebut.
  useEffect(() => {
    if (!baru || !stId) return;
    apiKwitansi({ url: `api/kwitansi/surat-tugas/${stId}` })
      .then((st) => {
        if (st.perjalanan_id) {
          navigate(jalur("perjalanan-dinas", st.perjalanan_id), { replace: true });
          return;
        }
        setSuratTugas(st);
        setBidang(st.bidang);
        setForm((f) => dariSuratTugas(st.isian, f));
      })
      .catch((e) => setGalatMuat(e.message || "Gagal memuat surat tugas"));
  }, [baru, stId, navigate]);

  // Membuka perjalanan dinas tersimpan untuk diubah.
  useEffect(() => {
    if (baru) return;
    apiKwitansi({ url: `api/kwitansi/perjalanan/${id}` })
      .then((b) => {
        setTersimpan(b);
        setBidang(b.bidang);
        setForm({ ...FORM_AWAL(), ...b.isian });
      })
      .catch((e) => setGalatMuat(e.message || "Gagal memuat perjalanan dinas"));
  }, [id, baru, muatUlang]);

  useEffect(() => {
    if (baru) return;
    apiKwitansi({ url: `api/kwitansi/uang-muka/tautan?jenis=perjalanan-dinas&ref_id=${id}` })
      .then((r) => setTautanUm(r?.terhubung ? r.uang_muka_id : 0))
      .catch(() => {});
  }, [id, baru]);

  // Tahap yang berlaku: perjalanan tersimpan memakai tahap dari server;
  // form baru luar kota akan disimpan sebagai tahap uang muka. Pratinjau
  // dan PDF memakai tahap ini supaya sama dengan hasil setelah disimpan.
  const tahap = tersimpan
    ? (form.jenis === "luar" ? tersimpan.isian?.tahap || "selesai" : "selesai")
    : form.jenis === "luar" ? "uang_muka" : "selesai";
  const isianKirim = useMemo(
    () => ({ ...form, tahap, uang_muka: tersimpan?.isian?.uang_muka }),
    [form, tahap, tersimpan],
  );

  // Data kegiatan & pegawai dari surat tugas: terkunci di form ini.
  const asalST = tersimpan?.surat_tugas || (suratTugas ? { id: suratTugas.id, nomor: suratTugas.nomor } : null);
  const kunciST = !!asalST;

  // Uang muka baru bisa dihubungkan sesudah biaya riilnya dilaporkan.
  const bisaPilihUm =
    operator?.peran === "operator" && tahap === "selesai" && (baru || (tautanUm === 0 && tersimpan?.status === "aktif"));

  // Pratinjau dihitung server (satu sumber aturan PMK), ditunda sebentar
  // supaya tidak memanggil API setiap ketukan.
  useEffect(() => {
    if (!ref) return;
    const nomor = ++urutanHitung.current;
    const t = setTimeout(async () => {
      setMenghitung(true);
      try {
        const h = await apiKwitansi({ url: "api/kwitansi/hitung", method: "POST", body: isianKirim });
        if (nomor !== urutanHitung.current) return;
        setHasil(h);
        setGalatHitung("");
      } catch (e) {
        if (nomor !== urutanHitung.current) return;
        setHasil(null);
        setGalatHitung(e.message || "Gagal menghitung");
      } finally {
        if (nomor === urutanHitung.current) setMenghitung(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [isianKirim, ref]);

  const ubah = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const ubahPeserta = (i, k, v) =>
    setForm((f) => ({ ...f, peserta: f.peserta.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));

  // Memilih nama dari daftar pegawai mengisi NIP dan jabatan otomatis.
  const pilihNama = (i, nama) => {
    const peg = pegawai.find((p) => p.nama === nama);
    setForm((f) => ({
      ...f,
      peserta: f.peserta.map((p, j) =>
        j === i ? { ...p, nama, ...(peg ? { nip: String(peg.nip || "").replace(/\s+/g, ""), jabatan: peg.jabatan || "" } : {}) } : p,
      ),
    }));
  };

  // "dalam8" = dalam kota s.d. 8 jam: jenis tetap "dalam", tanpa uang harian.
  const gantiJenis = (pilihan) => {
    const jenis = pilihan === "luar" ? "luar" : "dalam";
    if (jenis !== form.jenis) um.pilih("");
    setForm((f) => {
      const akunCocok = ref?.akun.find((a) => a.kode === f.akun)?.jenis === jenis;
      return {
        ...f,
        jenis,
        sampai_8_jam: pilihan === "dalam8",
        akun: akunCocok ? f.akun : ref?.akun.find((a) => a.jenis === jenis)?.kode || "",
      };
    });
  };
  const pilihanJenis = form.jenis === "luar" ? "luar" : form.sampai_8_jam ? "dalam8" : "dalam";

  const akunTersedia = useMemo(() => (ref?.akun || []).filter((a) => a.jenis === form.jenis), [ref, form.jenis]);
  const provinsiDipilih = ref?.provinsi.find((p) => p.nama === form.provinsi);
  const kotaPmk = ref?.kotaTujuan?.[form.provinsi] || [];
  // Rute PMK hasil hitungan server untuk kota yang diketik (lihat kwitansiTransportDarat.js).
  const rute = hasil?.rute || null;
  // Kota sekitar Jakarta (lumpsum PMK). Sebelum server selesai menghitung
  // (mis. peserta belum diisi), ditebak dari daftar kota PMK provinsi itu.
  const intiKota = (s) => String(s || "").toLowerCase().replace(/^(kota|kab\.?|kabupaten)\s+/, "").trim();
  const sekitar = rute
    ? rute.jenis === "sekitar"
    : !!form.kota_tujuan &&
      kotaPmk.some((k) => /jakarta/i.test(k.keterangan) && intiKota(k.nama) === intiKota(form.kota_tujuan));
  // Alat angkut yang berlaku (hasil server, termasuk pilihan "otomatis")
  // dan nilai bawaan isian biaya per peserta.
  const alat = ref?.alatAngkut?.find((a) => a.kode === hasil?.alatAngkut?.kode);
  const bawaan = hasil?.bawaan || null;
  // PMK II.16: transport ke/dari bandara/stasiun/terminal, jenis
  // kendaraannya bebas (taksi, taksi/ojek online mobil, bus bandara).
  const simpul = (hasil?.alatAngkut?.simpul || "Bandara").toLowerCase();
  const petunjukKota = !form.kota_tujuan
    ? undefined
    : !rute
      ? "Belum ada di tabel PMK — transport darat diisi riil bila ada"
      : rute.jenis === "ibukota"
        ? "Ibu kota provinsi — tanpa transport darat"
        : `Transport darat PMK ${rute.asal} → ${rute.tujuan}: ${rupiah(rute.tarif)} sekali jalan${sekitar ? " (lumpsum, ganti tiket & transport bandara)" : ""}`;
  const luar = form.jenis === "luar";

  const buatPdf = async () => {
    setMembuatPdf(true);
    try {
      await bukaPdf({ url: "api/kwitansi/pdf", method: "POST", body: isianKirim });
      kabari("PDF kwitansi dibuat");
    } catch (e) {
      kabari(e.message || "Gagal membuat PDF", "error");
    } finally {
      setMembuatPdf(false);
    }
  };

  const simpan = async () => {
    setMenyimpan(true);
    try {
      await um.simpan({
        alamat: "api/kwitansi/perjalanan",
        id: baru ? null : id,
        body: { isian: form, surat_tugas_id: suratTugas?.id },
      });
      navigate(jalur("perjalanan-dinas"));
    } catch (e) {
      kabari(e.message || "Gagal menyimpan", "error");
      setMenyimpan(false);
    }
  };

  // Luar kota sudah pulang: catat uang muka yang dibayar, lanjut ke tahap
  // selesai (lengkapi biaya riil). Perubahan form yang belum disimpan ikut
  // disimpan dulu supaya tidak hilang.
  const lanjutkanSelesai = async () => {
    const ok = await konfirmasi({
      judul: "Perjalanan Sudah Selesai?",
      pesan: "Uang muka yang tercatat akan dikunci, lalu lengkapi biaya riil (hotel, tiket, taksi) dan cetak dokumen lengkap.",
      labelYa: "Ya, Lanjutkan",
      nada: "sukses",
    });
    if (!ok) return;
    setMelanjutkan(true);
    try {
      await apiKwitansi({ url: `api/kwitansi/perjalanan/${id}`, method: "PUT", body: { isian: form } });
      await apiKwitansi({ url: `api/kwitansi/perjalanan/${id}/selesaikan`, method: "POST", body: {} });
      kabari("Uang muka dicatat. Lengkapi biaya riil, lalu simpan.");
      setMuatUlang((n) => n + 1);
    } catch (e) {
      kabari(e.message || "Gagal melanjutkan", "error");
    } finally {
      setMelanjutkan(false);
    }
  };

  // Kembalikan isian biaya ke awal (data surat tugas tetap).
  const ulangi = () => {
    if (suratTugas) setForm(dariSuratTugas(suratTugas.isian));
  };

  const pilihCaraBayar = (v) => ubah("cara_bayar", v);
  const CARA_BAYAR = [
    { kode: "tunai", label: "Tunai", ket: "Tanda tangan di kolom Tanda Terima nominatif", Ikon: Banknote },
    { kode: "transfer", label: "Transfer", ket: "Kolom nominatif bertuliskan \"Transfer\"", Ikon: Landmark },
  ];

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                to={jalur("perjalanan-dinas")}
                className="p-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-slate-600 transition-all active:scale-95 shadow-2xs"
                title="Kembali ke daftar perjalanan dinas"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-navy tracking-tight truncate">
                  {baru ? "Perjalanan Dinas Baru" : "Ubah Perjalanan Dinas"}
                </h1>
                <p className="text-xs text-slate-500 font-medium truncate">
                  {bidang ? `Bidang ${bidang} • ` : ""}Tarif {ref?.sumber || "PMK 32/2025"}
                </p>
              </div>
            </div>
            {baru && suratTugas && <button
              onClick={ulangi}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-slate-600 text-sm font-bold transition-all active:scale-95 shadow-2xs cursor-pointer shrink-0"
              title="Kosongkan form"
            >
              <RotateCcw className="w-4 h-4 text-brand" />
              <span className="hidden sm:inline">Kosongkan</span>
            </button>}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {galatMuat && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {galatMuat}
          </div>
        )}

        <div className="mb-6 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
          Daftar akun masih contoh.
        </div>

        {baru && !stId ? (
          <section className="max-w-xl bg-white rounded-3xl border border-mist shadow-2xs p-6">
            <ScrollText className="w-6 h-6 text-brand mb-2" />
            <h2 className="text-base font-extrabold">Mulai dari Surat Tugas</h2>
            <p className="text-sm text-slate-500 mt-1">
              Perjalanan dinas sekarang dibuat dari Surat Tugas. Buat surat tugasnya dulu (kegiatan, tanggal, tujuan, pegawai);
              setelah disimpan, surat tugas muncul di daftar Perjalanan Dinas sebagai "Perlu dilengkapi".
            </p>
            <Link
              to={jalur("surat-tugas")}
              className="mt-4 inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all"
            >
              <ScrollText className="w-4 h-4" /> Ke Surat Tugas
            </Link>
          </section>
        ) : (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            {/* ---------- Kegiatan ---------- */}
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <h2 className="text-base font-extrabold mb-4">Data Kegiatan</h2>

              {kunciST && (
                <div className="mb-5 p-3 rounded-2xl border border-brand/20 bg-brand/5 text-xs font-semibold text-navy flex flex-wrap items-center gap-x-3 gap-y-1">
                  <ScrollText className="w-4 h-4 text-brand shrink-0" />
                  <span className="min-w-0 flex-1">
                    Dari Surat Tugas {asalST.nomor || "(belum bernomor)"} — kegiatan, tanggal, tujuan, akun, dan pegawai diubah di Surat Tugas.
                  </span>
                  <Link to={jalur("surat-tugas", asalST.id)} className="text-brand font-bold hover:underline whitespace-nowrap">
                    Buka Surat Tugas
                  </Link>
                </div>
              )}

              {/* Cara bayar: isian pertama, wajib dipilih sebelum simpan/PDF. */}
              <fieldset className="mb-5 @container">
                <legend className="block text-xs font-bold text-slate-600 mb-1.5">
                  Cara pembayaran <span className="text-rose-500">*</span>
                </legend>
                {/* Berdampingan hanya kalau kartunya cukup lebar (bukan layarnya). */}
                <div className="grid grid-cols-[minmax(0,1fr)] @md:grid-cols-2 gap-2">
                  {CARA_BAYAR.map((c) => {
                    const dipilih = form.cara_bayar === c.kode;
                    return (
                      <button
                        key={c.kode}
                        type="button"
                        onClick={() => pilihCaraBayar(c.kode)}
                        aria-pressed={dipilih}
                        className={`flex items-start gap-3 text-left rounded-2xl border px-3.5 py-3 transition-all cursor-pointer ${
                          dipilih
                            ? "border-brand bg-brand/5 ring-4 ring-brand/10"
                            : form.cara_bayar
                              ? "border-mist hover:border-brand/40"
                              : "border-rose-200 hover:border-brand/40"
                        }`}
                      >
                        <c.Ikon className={`w-5 h-5 mt-0.5 shrink-0 ${dipilih ? "text-brand" : "text-slate-400"}`} />
                        <span className="min-w-0">
                          <span className="block text-sm font-extrabold">{c.label}</span>
                          <span className="block text-[11px] text-slate-500">{c.ket}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {luar && (
                <div
                  className={`mb-4 p-3 rounded-2xl border text-xs font-semibold ${
                    tahap === "uang_muka" ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"
                  }`}
                >
                  {tahap === "uang_muka"
                    ? "Tahap 1 — Uang muka: yang dibayar sebelum berangkat hanya uang harian (dan representasi). PDF berisi SPD dan Daftar Nominatif Uang Muka. Setelah pulang, tekan \"Perjalanan selesai\" lalu lengkapi biaya riil."
                    : tersimpan?.isian?.uang_muka
                      ? "Tahap 2 — Selesai: lengkapi biaya riil (hotel, tiket, taksi). PDF lengkap menghitung kurang/lebih bayar dari uang muka."
                      : "Perjalanan ini dicatat tanpa tahap uang muka."}
                </div>
              )}

              <div className="inline-flex flex-wrap p-1.5 bg-paper border border-mist rounded-2xl mb-2">
                {[
                  ["dalam", "Dalam Kota (> 8 jam)"],
                  ["dalam8", "Dalam Kota (s.d. 8 jam)"],
                  ["luar", "Luar Kota"],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => gantiJenis(k)}
                    // Dari surat tugas: luar/dalam kota mengikuti surat tugas;
                    // dalam kota masih bisa memilih > 8 jam atau s.d. 8 jam.
                    disabled={kunciST && (k === "luar") !== (form.jenis === "luar")}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      pilihanJenis === k ? "bg-brand text-white shadow" : "text-slate-600 hover:text-navy"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 mb-5">
                {pilihanJenis === "dalam8"
                  ? "Tanpa uang harian, hanya transport. PDF menyertakan Form Bukti Kehadiran untuk ditandatangani pejabat di tempat tujuan."
                  : pilihanJenis === "dalam"
                    ? "Uang harian dalam kota + transport."
                    : "Uang harian, penginapan, tiket, dan transport menurut PMK."}
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                <Medan wajib={!kunciST} label="Kode akun" petunjuk={form.akun && `Kode lengkap: ${form.akun}`} className="sm:col-span-2">
                  <select className={kelasInput} value={form.akun} disabled={kunciST || !!um.id} onChange={(e) => ubah("akun", e.target.value)}>
                    <option value="">— Pilih akun —</option>
                    {akunTersedia.map((a) => (
                      <option key={a.kode} value={a.kode}>
                        {a.kode.split(".").pop()} — {a.uraian}
                      </option>
                    ))}
                  </select>
                </Medan>

                {bisaPilihUm && (
                  <PilihUangMuka
                    className="sm:col-span-2"
                    kodeAkun={form.akun.split(".").pop()}
                    value={um.id}
                    onChange={um.pilih}
                  />
                )}
                {tautanUm > 0 && (
                  <p className="sm:col-span-2 text-xs font-semibold text-emerald-700">Terhubung ke Uang Muka #{tautanUm}</p>
                )}

                <Medan label="Dalam rangka" className="sm:col-span-2">
                  <textarea
                    rows={2}
                    className={kelasInput}
                    value={form.maksud}
                    disabled={kunciST}
                    onChange={(e) => ubah("maksud", e.target.value)}
                  />
                </Medan>

                <Medan label="Tempat kegiatan">
                  <input className={kelasInput} value={form.tempat} disabled={kunciST} onChange={(e) => ubah("tempat", e.target.value)} />
                </Medan>

                {luar ? (
                  <>
                    <Medan wajib={!kunciST} label="Provinsi tujuan">
                      <select
                        className={kelasInput}
                        value={form.provinsi}
                        disabled={kunciST}
                        // Ganti provinsi = kota lama tidak berlaku lagi.
                        onChange={(e) => setForm((f) => ({ ...f, provinsi: e.target.value, kota_tujuan: e.target.value === f.provinsi ? f.kota_tujuan : "" }))}
                      >
                        <option value="">— Pilih provinsi —</option>
                        {(ref?.provinsi || []).map((p) => (
                          <option key={p.nama} value={p.nama}>{p.nama}</option>
                        ))}
                      </select>
                    </Medan>
                    <Medan label="Kota / kabupaten tujuan" petunjuk={petunjukKota}>
                      <input
                        list="daftar-kota-pmk"
                        className={`${kelasInput} disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed`}
                        value={form.kota_tujuan}
                        disabled={kunciST || !form.provinsi}
                        placeholder={form.provinsi ? "" : "Pilih provinsi dulu"}
                        onChange={(e) => ubah("kota_tujuan", e.target.value)}
                      />
                      <datalist id="daftar-kota-pmk">
                        {kotaPmk.map((k) => (
                          <option key={k.nama} value={k.nama}>
                            {k.tarif ? `${k.keterangan} • ${rupiah(k.tarif)}` : k.keterangan}
                          </option>
                        ))}
                      </datalist>
                    </Medan>
                    <Medan
                      label="Transportasi"
                      className="sm:col-span-2"
                      petunjuk={
                        alat?.kode === "dinas"
                          ? "Tanpa tiket dan transport bandara — BBM, tol, dan parkir diisi riil per peserta"
                          : undefined
                      }
                    >
                      <select
                        className={kelasInput}
                        // Bawaan pesawat; ke kota sekitar Jakarta server memakai kendaraan umum.
                        value={sekitar && (form.alat_angkut || "pesawat") === "pesawat" ? "umum" : form.alat_angkut || "pesawat"}
                        onChange={(e) => ubah("alat_angkut", e.target.value)}
                      >
                        {(ref?.alatAngkut || []).filter((a) => !(sekitar && a.kode === "pesawat")).map((a) => (
                          <option key={a.kode} value={a.kode}>{a.label}</option>
                        ))}
                      </select>
                    </Medan>
                  </>
                ) : (
                  <>
                    <Medan label="Tujuan">
                      <input className={kelasInput + " text-slate-400"} value="Jakarta (dalam kota)" disabled />
                    </Medan>
                    <Medan
                      label="Transportasi"
                      petunjuk={form.alat_angkut === "dinas" ? "Kendaraan dinas: transpor dalam kota tidak dibayar" : undefined}
                    >
                      <select
                        className={kelasInput}
                        value={form.alat_angkut === "dinas" ? "dinas" : "umum"}
                        onChange={(e) => ubah("alat_angkut", e.target.value)}
                      >
                        <option value="umum">Kendaraan Umum</option>
                        <option value="dinas">Kendaraan Dinas</option>
                      </select>
                    </Medan>
                  </>
                )}

                <Medan wajib={!kunciST} label="Tanggal berangkat">
                  <InputTanggal
                    className={kelasInput}
                    value={form.tanggal_berangkat}
                    disabled={kunciST}
                    onChange={(e) => {
                      const v = e.target.value;
                      setForm((f) => ({
                        ...f,
                        tanggal_berangkat: v,
                        tanggal_kembali: !f.tanggal_kembali || f.tanggal_kembali < v ? v : f.tanggal_kembali,
                      }));
                    }}
                  />
                </Medan>
                <Medan label="Tanggal kembali" petunjuk={hasil ? `Lama: ${hasil.hari} hari` : undefined}>
                  <InputTanggal
                    className={kelasInput}
                    value={form.tanggal_kembali}
                    disabled={kunciST}
                    min={form.tanggal_berangkat}
                    onChange={(e) => ubah("tanggal_kembali", e.target.value)}
                  />
                </Medan>
                <Medan label="Tanggal SPD">
                  <InputTanggal className={kelasInput} value={form.tanggal_spd} onChange={(e) => ubah("tanggal_spd", e.target.value)} />
                </Medan>
                <Medan label="Nomor SPD">
                  <input className={kelasInput} value={form.nomor_spd} onChange={(e) => ubah("nomor_spd", e.target.value)} />
                </Medan>
                <Medan label="No. BKU">
                  <input className={kelasInput} value={form.no_bku} onChange={(e) => ubah("no_bku", e.target.value)} />
                </Medan>
              </div>
            </section>

            {/* ---------- Peserta ---------- */}
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4 gap-3">
                <h2 className="text-base font-extrabold">Peserta ({form.peserta.length})</h2>
                {kunciST ? (
                  <span className="text-[11px] text-slate-500 text-right">Pegawai dari Surat Tugas; isi tingkat dan biaya di bawah.</span>
                ) : (
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, peserta: [...f.peserta, { ...PESERTA_KOSONG, luar_biro: true }] }))}
                    className="inline-flex items-center gap-2 border-2 border-brand text-brand hover:bg-brand hover:text-white px-3.5 py-2 rounded-xl font-bold text-sm transition-all active:scale-95 cursor-pointer"
                    title="Peserta dari luar Biro Keuangan dan BMN — semua data diisi manual"
                  >
                    <Plus className="w-4 h-4" /> Peserta External
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, peserta: [...f.peserta, { ...PESERTA_KOSONG }] }))}
                    className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Tambah peserta
                  </button>
                </div>
                )}
              </div>

              <datalist id="daftar-pegawai">
                {pegawai.map((p) => (
                  <option key={p._id || p.nip || p.nama} value={p.nama} />
                ))}
              </datalist>

              <div className="space-y-4">
                {form.peserta.map((p, i) => {
                  const tingkat = ref?.tingkat.find((t) => t.kode === p.tingkat);
                  const hotelPmk = provinsiDipilih?.hotel[p.tingkat];
                  const taksiJkt = ref?.provinsi.find((x) => x.nama === ref.provinsiAsal)?.taksi;
                  return (
                    <div key={i} className="rounded-2xl border border-mist p-4 bg-paper/30">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-black text-brand">
                          PESERTA {i + 1}
                          {p.luar_biro && (
                            <span className="ml-2 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 text-[10px] font-bold align-middle">
                              EXTERNAL • isi manual
                            </span>
                          )}
                        </span>
                        {form.peserta.length > 1 && !kunciST && (
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, peserta: f.peserta.filter((_, j) => j !== i) }))}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                            title="Hapus peserta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        {p.luar_biro ? (
                          <Medan wajib={!kunciST} label="Nama lengkap">
                            <input className={kelasInput} value={p.nama} disabled={kunciST} onChange={(e) => ubahPeserta(i, "nama", e.target.value)} />
                          </Medan>
                        ) : (
                          <Medan wajib={!kunciST} label="Nama" petunjuk="Ketik untuk mencari dari data pegawai">
                            <input
                              list="daftar-pegawai"
                              className={kelasInput}
                              value={p.nama}
                              disabled={kunciST}
                              onChange={(e) => pilihNama(i, e.target.value)}
                            />
                          </Medan>
                        )}
                        <Medan label="NIP">
                          <input className={kelasInput} value={p.nip} disabled={kunciST} onChange={(e) => ubahPeserta(i, "nip", e.target.value.replace(/\s+/g, ""))} />
                        </Medan>
                        <Medan label="Jabatan" className={p.luar_biro ? "" : "sm:col-span-2"}>
                          <input className={kelasInput} value={p.jabatan} disabled={kunciST} onChange={(e) => ubahPeserta(i, "jabatan", e.target.value)} />
                        </Medan>
                        {p.luar_biro && (
                          <Medan label="Unit kerja / instansi">
                            <input className={kelasInput} value={p.unit} disabled={kunciST} onChange={(e) => ubahPeserta(i, "unit", e.target.value)} />
                          </Medan>
                        )}
                        <Medan label="Pangkat / golongan" petunjuk='Contoh: "Penata (III/c)"'>
                          <input className={kelasInput} value={p.golongan} disabled={kunciST} onChange={(e) => ubahPeserta(i, "golongan", e.target.value)} />
                        </Medan>
                        <Medan
                          label="Tingkat (tarif hotel & representasi)"
                          petunjuk={tingkat?.representasi ? "Dapat uang representasi" : undefined}
                        >
                          <select className={kelasInput} value={p.tingkat} onChange={(e) => ubahPeserta(i, "tingkat", e.target.value)}>
                            {(ref?.tingkat || []).map((t) => (
                              <option key={t.kode} value={t.kode}>{t.label}</option>
                            ))}
                          </select>
                        </Medan>

                        {luar ? (
                          <>
                            <Medan
                              label={alat?.isianTiket || "Tiket PP (riil)"}
                              petunjuk={sekitar && alat?.kode !== "dinas" ? "Ke kota sekitar Jakarta biasanya cukup transport darat" : undefined}
                            >
                              <InputRupiah value={p.tiket} onChange={(v) => ubahPeserta(i, "tiket", v)} placeholder="0" />
                            </Medan>
                            <Medan
                              label="Transport darat PP"
                              petunjuk={
                                bawaan?.darat
                                  ? `PMK 2 × ${rupiah(rute.tarif)} — kosong = tarif PMK, 0 = tidak dipakai`
                                  : rute?.tarif
                                    ? `Tarif PMK ${rupiah(2 * rute.tarif)} PP — tidak otomatis untuk transportasi ini`
                                    : "Kosong = tidak ada; isi riil bila ada"
                              }
                            >
                              <InputRupiah
                                value={p.transport_darat}
                                onChange={(v) => ubahPeserta(i, "transport_darat", v)}
                                placeholder={(bawaan?.darat || 0).toLocaleString("id-ID")}
                              />
                            </Medan>
                            <label className="sm:col-span-2 flex items-center gap-2.5 px-3.5 py-3 rounded-xl border border-mist bg-white cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="w-4 h-4 accent-brand cursor-pointer"
                                checked={p.menginap !== false}
                                onChange={(e) => ubahPeserta(i, "menginap", e.target.checked)}
                              />
                              <span className="text-sm font-bold">Menginap (ada biaya penginapan)</span>
                              <span className="text-[11px] text-slate-400 ml-auto hidden sm:inline">
                                {p.menginap !== false ? "Isi jumlah malam dan tarif hotel" : "Centang bila menginap"}
                              </span>
                            </label>
                            {p.menginap !== false && (
                              <>
                                <Medan label="Jumlah malam menginap" petunjuk="Kosong = lama hari − 1">
                                  <input
                                    inputMode="numeric"
                                    className={kelasInput}
                                    value={p.malam}
                                    placeholder={hasil ? String(Math.max(0, hasil.hari - 1)) : ""}
                                    onChange={(e) => ubahPeserta(i, "malam", e.target.value.replace(/[^\d]/g, ""))}
                                  />
                                </Medan>
                                <Medan label="Tarif hotel per malam" petunjuk={hotelPmk ? `Batas PMK ${rupiah(hotelPmk)} — kosong = pakai batas` : "Pilih provinsi dulu"}>
                                  <InputRupiah
                                    value={p.tarif_hotel}
                                    onChange={(v) => ubahPeserta(i, "tarif_hotel", v)}
                                    placeholder={hotelPmk ? hotelPmk.toLocaleString("id-ID") : ""}
                                  />
                                </Medan>
                              </>
                            )}
                            <Medan
                              label={`Transport ${simpul} Jakarta PP`}
                              petunjuk={
                                bawaan && !bawaan.taksiAsal
                                  ? "Tidak otomatis untuk transportasi/tujuan ini"
                                  : taksiJkt
                                    ? `Lumpsum PMK 2 × ${rupiah(taksiJkt)} — taksi, online, atau bus ${simpul}`
                                    : undefined
                              }
                            >
                              <InputRupiah
                                value={p.taksi_asal}
                                onChange={(v) => ubahPeserta(i, "taksi_asal", v)}
                                placeholder={bawaan ? bawaan.taksiAsal.toLocaleString("id-ID") : taksiJkt ? (2 * taksiJkt).toLocaleString("id-ID") : ""}
                              />
                            </Medan>
                            <Medan
                              label={`Transport ${simpul} kota tujuan PP`}
                              petunjuk={
                                bawaan && !bawaan.taksiTujuan && provinsiDipilih?.taksi
                                  ? "Tidak otomatis untuk transportasi/tujuan ini"
                                  : provinsiDipilih
                                  ? provinsiDipilih.taksi
                                    ? `Lumpsum PMK 2 × ${rupiah(provinsiDipilih.taksi)}`
                                    : "Belum ada di tabel PMK — isi riil"
                                  : undefined
                              }
                            >
                              <InputRupiah
                                value={p.taksi_tujuan}
                                onChange={(v) => ubahPeserta(i, "taksi_tujuan", v)}
                                placeholder={bawaan ? bawaan.taksiTujuan.toLocaleString("id-ID") : "0"}
                              />
                            </Medan>
                          </>
                        ) : (
                          <Medan
                            label="Transport PP per hari"
                            petunjuk={form.alat_angkut === "dinas" ? "Kendaraan dinas: bawaan 0" : "Kosong = tarif PMK"}
                          >
                            <InputRupiah
                              value={p.transport}
                              onChange={(v) => ubahPeserta(i, "transport", v)}
                              placeholder={(form.alat_angkut === "dinas" ? 0 : ref?.transporDalamKota || 0).toLocaleString("id-ID")}
                            />
                          </Medan>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* ---------- Pratinjau ---------- */}
          <aside className="lg:sticky lg:top-28 space-y-4">
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <ReceiptText className="w-4 h-4 text-brand" /> Rincian
                </h2>
                {menghitung && <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />}
              </div>

              {galatHitung ? (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 font-semibold">
                  {galatHitung}
                </p>
              ) : !hasil ? (
                <p className="text-sm text-slate-400">Isi form untuk melihat rincian.</p>
              ) : (
                <div className="space-y-4">
                  {hasil.peserta.map((p, i) => (
                    <div key={i} className="border-b border-mist pb-3 last:border-0">
                      <p className="text-sm font-bold truncate">{i + 1}. {p.nama}</p>
                      <table className="w-full text-xs mt-1.5">
                        <tbody>
                          {p.rincian.map((r, j) => (
                            <tr key={j}>
                              <td className="py-0.5 text-slate-500">
                                {r.uraian}
                                {r.keterangan ? ` (${r.keterangan})` : ""}
                                {r.satuan !== "PP" && ` ${r.volume}×${r.tarif.toLocaleString("id-ID")}`}
                              </td>
                              <td className="py-0.5 text-right tabular-nums font-semibold whitespace-nowrap">
                                {r.jumlah.toLocaleString("id-ID")}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td className="pt-1 font-bold">Jumlah</td>
                            <td className="pt-1 text-right tabular-nums font-black">{rupiah(p.total)}</td>
                          </tr>
                          {hasil.tahap === "uang_muka" && (
                            <tr className="text-amber-700">
                              <td className="pt-0.5 font-bold">Uang muka (harian{p.rincian.some((r) => r.kunci === "representasi") ? " + representasi" : ""})</td>
                              <td className="pt-0.5 text-right tabular-nums font-black">{rupiah(p.uangMukaRencana)}</td>
                            </tr>
                          )}
                          {hasil.tahap === "selesai" && p.uangMuka !== null && (
                            <>
                              <tr className="text-slate-500">
                                <td className="pt-0.5">Uang muka sudah dibayar</td>
                                <td className="pt-0.5 text-right tabular-nums font-semibold">{rupiah(p.uangMuka)}</td>
                              </tr>
                              <tr>
                                <td className="pt-0.5 font-bold">{p.total - p.uangMuka < 0 ? "Lebih bayar" : "Kurang bayar"}</td>
                                <td className="pt-0.5 text-right tabular-nums font-black">{rupiah(Math.abs(p.total - p.uangMuka))}</td>
                              </tr>
                            </>
                          )}
                        </tbody>
                      </table>
                    </div>
                  ))}
                  <div className="flex items-center justify-between bg-paper rounded-2xl px-4 py-3">
                    <span className="text-sm font-bold">Total</span>
                    <span className="text-lg font-black tabular-nums">{rupiah(hasil.total)}</span>
                  </div>
                  {hasil.tahap === "uang_muka" && (
                    <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-amber-800">
                      <span className="text-sm font-bold">Uang muka dibayar sekarang</span>
                      <span className="text-lg font-black tabular-nums">{rupiah(hasil.uangMukaRencana)}</span>
                    </div>
                  )}
                </div>
              )}

              {!form.cara_bayar && (
                <p className="mt-4 text-[11px] font-semibold text-rose-600 text-center">
                  Pilih cara pembayaran (tunai/transfer) di Data Kegiatan dulu.
                </p>
              )}
              <button
                type="button"
                onClick={buatPdf}
                disabled={!hasil || !!galatHitung || membuatPdf || !form.cara_bayar}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
              >
                {membuatPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                Lihat PDF
              </button>
              <button
                type="button"
                onClick={simpan}
                disabled={!hasil || !!galatHitung || menyimpan || (baru && operator?.peran !== "operator") || tersimpan?.status === "dibatalkan" || !form.cara_bayar}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 border-2 border-brand text-brand hover:bg-brand hover:text-white disabled:border-slate-300 disabled:text-slate-400 disabled:bg-transparent disabled:cursor-not-allowed px-5 py-2.5 rounded-2xl font-bold text-sm transition-all active:scale-95 cursor-pointer"
              >
                {menyimpan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {baru ? "Simpan ke daftar" : "Simpan perubahan"}
              </button>
              {!baru && tahap === "uang_muka" && tersimpan?.status !== "dibatalkan" && (
                <button
                  type="button"
                  onClick={lanjutkanSelesai}
                  disabled={melanjutkan || !hasil || !!galatHitung || !form.cara_bayar}
                  className="mt-2 w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-2xl font-bold text-sm transition-all active:scale-95 cursor-pointer"
                >
                  {melanjutkan ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlagTriangleRight className="w-4 h-4" />}
                  Perjalanan selesai — lengkapi biaya
                </button>
              )}
            </section>
          </aside>
        </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border bg-white border-mist text-navy">
          {toast.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-green" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600" />
          )}
          <span className="text-xs font-bold">{toast.text}</span>
        </div>
      )}
    </div>
  );
}
