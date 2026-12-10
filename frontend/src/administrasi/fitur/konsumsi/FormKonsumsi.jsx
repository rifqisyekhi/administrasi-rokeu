import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  RotateCcw,
  FileText,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ReceiptText,
  ChevronDown,
} from "lucide-react";
import { apiTU } from "../../../services/ApiTU";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";

// =========================================================
// FORM KONSUMSI
// =========================================================
//
// Simpan & ubah hanya lewat API (Postgres); angka dihitung ulang server.
// Penandatangan (PPK & bendahara) dari GET api/kwitansi/referensi → pejabat
// (.env server), tidak diketik di form. Form baru selalu mulai kosong
// dengan status pajak bawaan bebas pajak (0%).

const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");
const hariIni = () => new Date().toISOString().slice(0, 10);

// Batas tertinggi konsumsi RAPAT BIASA per orang per kali, PMK 32 Tahun 2025
// (SBM TA 2026) lampiran I nomor 38.2, 38 provinsi — disalin otomatis dari PDF
// dan dicocokkan ulang 26 Nov 2026. Rapat koordinasi tingkat Menteri/Eselon I
// (38.1: makan Rp118.000, kudapan Rp53.000) tidak dipakai di sini.
const SBM_KONSUMSI = {
  Aceh: { makanan: 51000, kudapan: 21000 },
  "Sumatra Utara": { makanan: 47000, kudapan: 17000 },
  Riau: { makanan: 52000, kudapan: 18000 },
  "Kepulauan Riau": { makanan: 44000, kudapan: 25000 },
  Jambi: { makanan: 54000, kudapan: 19000 },
  "Sumatra Barat": { makanan: 45000, kudapan: 19000 },
  "Sumatra Selatan": { makanan: 61000, kudapan: 19000 },
  Lampung: { makanan: 43000, kudapan: 21000 },
  Bengkulu: { makanan: 48000, kudapan: 16000 },
  "Bangka Belitung": { makanan: 48000, kudapan: 19000 },
  Banten: { makanan: 54000, kudapan: 21000 },
  "Jawa Barat": { makanan: 54000, kudapan: 22000 },
  "D.K.I. Jakarta": { makanan: 57000, kudapan: 24000 },
  "Jawa Tengah": { makanan: 57000, kudapan: 17000 },
  "D.I. Yogyakarta": { makanan: 57000, kudapan: 17000 },
  "Jawa Timur": { makanan: 49000, kudapan: 23000 },
  Bali: { makanan: 52000, kudapan: 22000 },
  "Nusa Tenggara Barat": { makanan: 51000, kudapan: 19000 },
  "Nusa Tenggara Timur": { makanan: 52000, kudapan: 22000 },
  "Kalimantan Barat": { makanan: 51000, kudapan: 17000 },
  "Kalimantan Tengah": { makanan: 42000, kudapan: 16000 },
  "Kalimantan Selatan": { makanan: 51000, kudapan: 18000 },
  "Kalimantan Timur": { makanan: 48000, kudapan: 27000 },
  "Kalimantan Utara": { makanan: 53000, kudapan: 22000 },
  "Sulawesi Utara": { makanan: 59000, kudapan: 27000 },
  Gorontalo: { makanan: 45000, kudapan: 16000 },
  "Sulawesi Barat": { makanan: 54000, kudapan: 22000 },
  "Sulawesi Selatan": { makanan: 59000, kudapan: 26000 },
  "Sulawesi Tengah": { makanan: 48000, kudapan: 19000 },
  "Sulawesi Tenggara": { makanan: 49000, kudapan: 22000 },
  Maluku: { makanan: 64000, kudapan: 25000 },
  "Maluku Utara": { makanan: 63000, kudapan: 26000 },
  Papua: { makanan: 62000, kudapan: 33000 },
  "Papua Barat": { makanan: 62000, kudapan: 28000 },
  "Papua Barat Daya": { makanan: 62000, kudapan: 28000 },
  "Papua Tengah": { makanan: 62000, kudapan: 33000 },
  "Papua Selatan": { makanan: 92000, kudapan: 42000 },
  "Papua Pegunungan": { makanan: 93000, kudapan: 42000 },
};

const DAFTAR_BIDANG = ["TU", "AKLAP", "PTUK", "BMN", "PA"];

// Awalan dan 5 segmen kode anggaran (sesuai DIPA/POK Biro Keuangan & BMN).
const AWALAN_AKUN = "026.01.WA.2158";
const SEGMEN_AKUN = [
  { kunci: "kro", pilihan: ["EBA", "EBC", "EBD"], bawaan: "EBA", petunjuk: "EBA / EBC / EBD" },
  { kunci: "komponen", pilihan: ["994", "954", "955", "944"], bawaan: "994", petunjuk: "994 / 954 / 955 / 944" },
  { kunci: "subkomponen", pilihan: ["002", "051", "022"], bawaan: "002", petunjuk: "002 / 051 / 022" },
  { kunci: "sumber", pilihan: ["A", "ZA", "ZB"], bawaan: "A", petunjuk: "A / ZA / ZB" },
  {
    kunci: "akun",
    pilihan: ["521119", "521211", "521219", "524111"],
    bawaan: "521119",
    petunjuk: "521119 / 521211 / 521219",
  },
];
const AKUN_BAWAAN = `${AWALAN_AKUN}.${SEGMEN_AKUN.map((s) => s.bawaan).join(".")}`;

function pecahKodeAkun(raw) {
  const kode = String(raw || AKUN_BAWAAN).split(" — ")[0].trim();
  const bagian = kode.split(".");
  return SEGMEN_AKUN.map((s, idx) => bagian[4 + idx] || s.bawaan);
}

const DAFTAR_PROVINSI = Object.keys(SBM_KONSUMSI);

// Pilihan terbatas; server memakai daftar yang sama (features/fitur/konsumsi/hitung.js).
const STATUS_PAJAK_OPTIONS = [
  { label: "Ber-NPWP — Jasa Katering (PPh Pasal 23: 2%)", persen: 2 },
  { label: "Non-NPWP — Jasa Katering (PPh Pasal 23: 4%)", persen: 4 },
  { label: "Bebas Pajak / Tidak Dipungut (0%)", persen: 0 },
];

const FORM_KOSONG = (bidangAwal = "") => ({
  bidang: bidangAwal,
  akun: AKUN_BAWAAN,
  dalam_rangka: "",
  tempat_kegiatan: "",
  lokasi_provinsi: "D.K.I. Jakarta",
  dua_restoran: false,
  // Restoran 1 (Vendor Pertama)
  penyedia: "",
  nominal: "",
  status_pajak: STATUS_PAJAK_OPTIONS[2].label,
  persen_pph23: 0,
  nomor_spby: "",
  ttd_penerima_nama: "",
  ttd_penerima_nip: "",
  ttd_penerima_bawah_tanggal: "",
  // Restoran 2 (Vendor Kedua)
  penyedia_2: "",
  nominal_2: "",
  status_pajak_2: STATUS_PAJAK_OPTIONS[2].label,
  persen_pph23_2: 0,
  nomor_spby_2: "",
  ttd_penerima_nama_2: "",
  ttd_penerima_nip_2: "",
  ttd_penerima_bawah_tanggal_2: "",

  tanggal_kegiatan: hariIni(),
  tanggal_spby: hariIni(),
  no_bku: "",
  no_bku_2: "",
});

// Isian tersimpan (atau draf) → bentuk form. Data lama yang masih menyimpan
// rincian `items` otomatis dijumlahkan menjadi nominal langsung.
const isianKeForm = (isian = {}, bidang = "") => {
  const dasar = FORM_KOSONG(bidang);
  const hasil = { ...dasar };
  for (const k of Object.keys(dasar)) {
    if (isian[k] !== undefined && isian[k] !== null) hasil[k] = isian[k];
  }
  hasil.bidang = bidang;
  hasil.dalam_rangka = isian.dalam_rangka || isian.nama_kegiatan || "";
  hasil.dua_restoran = Boolean(isian.dua_restoran);

  const itemsLama = Array.isArray(isian.items) ? isian.items : [];
  if ((hasil.nominal === "" || hasil.nominal === undefined) && itemsLama.length) {
    const sub1 = itemsLama
      .filter((it) => !hasil.dua_restoran || Number(it.resto) !== 2)
      .reduce(
        (acc, it) =>
          acc + (Number(it.volume ?? it.porsi) || 0) * (Number(it.hargaSatuan ?? it.harga_satuan) || 0),
        0,
      );
    hasil.nominal = sub1 > 0 ? String(Math.round(sub1)) : "";
  } else if (hasil.nominal !== "" && hasil.nominal !== undefined) {
    const n1 = Math.max(0, Math.round(Number(hasil.nominal) || 0));
    hasil.nominal = n1 > 0 ? String(n1) : "";
  }

  if ((hasil.nominal_2 === "" || hasil.nominal_2 === undefined) && hasil.dua_restoran && itemsLama.length) {
    const sub2 = itemsLama
      .filter((it) => Number(it.resto) === 2)
      .reduce(
        (acc, it) =>
          acc + (Number(it.volume ?? it.porsi) || 0) * (Number(it.hargaSatuan ?? it.harga_satuan) || 0),
        0,
      );
    hasil.nominal_2 = sub2 > 0 ? String(Math.round(sub2)) : "";
  } else if (hasil.nominal_2 !== "" && hasil.nominal_2 !== undefined) {
    const n2 = Math.max(0, Math.round(Number(hasil.nominal_2) || 0));
    hasil.nominal_2 = n2 > 0 ? String(n2) : "";
  }

  return hasil;
};

const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all disabled:bg-slate-50 disabled:text-slate-500";

function InputSegmenAkun({ value, onChange, pilihan = [], petunjuk }) {
  const [terbuka, setTerbuka] = useState(false);
  const wadahRef = useRef(null);

  useEffect(() => {
    const tutupLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) setTerbuka(false);
    };
    document.addEventListener("mousedown", tutupLuar);
    return () => document.removeEventListener("mousedown", tutupLuar);
  }, []);

  return (
    <div ref={wadahRef} className="min-w-0">
      <div className="relative">
        <input
          className={kelasInput + " pr-7 font-mono text-sm font-semibold"}
          value={value}
          onFocus={() => setTerbuka(true)}
          onChange={(e) => onChange(e.target.value.trim().toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Escape") setTerbuka(false);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setTerbuka((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-navy cursor-pointer"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${terbuka ? "rotate-180" : ""}`} />
        </button>

        {terbuka && pilihan.length > 0 && (
          <ul className="absolute left-0 right-0 z-40 mt-1 max-h-48 overflow-y-auto rounded-xl bg-white border border-mist shadow-lg py-1 divide-y divide-mist/40">
            {pilihan.map((opsi) => (
              <li key={opsi}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opsi);
                    setTerbuka(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs font-mono font-bold transition-colors cursor-pointer ${
                    value === opsi ? "bg-brand/10 text-brand" : "bg-white hover:bg-paper text-navy"
                  }`}
                >
                  {opsi}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-[11px] text-slate-400 mt-1 text-center truncate">{petunjuk}</p>
    </div>
  );
}

function InputAkunAnggaran({ value, onChange }) {
  const segmen = useMemo(() => pecahKodeAkun(value), [value]);
  const kodeLengkap = `${AWALAN_AKUN}.${segmen.join(".")}`;

  const ubahSegmen = (idx, nilaiBaru) => {
    const salinan = [...segmen];
    salinan[idx] = nilaiBaru || SEGMEN_AKUN[idx].bawaan;
    onChange(`${AWALAN_AKUN}.${salinan.join(".")}`);
  };

  return (
    <div className="rounded-2xl border border-mist bg-white p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <label className="block text-xs font-bold text-slate-700">Akun</label>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Pilih dari daftar atau ketik langsung sesuai kode anggaran
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-xl bg-slate-50 border border-mist text-xs font-mono font-bold text-slate-600 shrink-0 self-start sm:self-auto">
          Awalan: {AWALAN_AKUN}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {SEGMEN_AKUN.map((s, idx) => (
          <InputSegmenAkun
            key={s.kunci}
            value={segmen[idx]}
            pilihan={s.pilihan}
            petunjuk={s.petunjuk}
            onChange={(v) => ubahSegmen(idx, v)}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-xs font-medium text-slate-500">Kode lengkap:</span>
        <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-mist font-mono text-xs font-bold text-navy">
          {kodeLengkap}
        </span>
      </div>
    </div>
  );
}

export default function FormKonsumsi({ operator }) {
  const { id } = useParams();
  const baru = !id || id === "baru";
  const navigate = useNavigate();

  const bendahara = operator?.peran === "bendahara";
  const bidangTetap = operator?.peran === "operator" ? operator?.bidang || "" : "";

  const [form, setForm] = useState(() => FORM_KOSONG(bidangTetap));
  const [pejabat, setPejabat] = useState(null);
  const [statusTersimpan, setStatusTersimpan] = useState("");
  const [memuat, setMemuat] = useState(!baru);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState("");
  const [toast, setToast] = useState(null);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Penandatangan dari server (.env)
  useEffect(() => {
    apiTU({ url: "api/kwitansi/referensi" })
      .then((r) => setPejabat(r?.pejabat || null))
      .catch(() => setPejabat(null));
  }, []);

  // Muat data tersimpan untuk diubah
  useEffect(() => {
    if (baru) return;
    let usang = false;
    apiKwitansi({ url: `api/kwitansi/konsumsi/${id}` })
      .then((data) => {
        if (usang || !data) return;
        setForm(isianKeForm(data.isian || {}, data.bidang || ""));
        setStatusTersimpan(data.status || "");
        setGalat("");
      })
      .catch((err) => {
        if (!usang) setGalat(err?.message || "Gagal memuat data konsumsi");
      })
      .finally(() => {
        if (!usang) setMemuat(false);
      });
    return () => {
      usang = true;
    };
  }, [id, baru]);

  // Pratinjau angka di layar. Angka resmi dihitung ulang server saat simpan/PDF.
  const hitungan = useMemo(() => {
    const bulat = (v) => Math.max(0, Math.round(Number(v) || 0));
    const duaResto = Boolean(form.dua_restoran);

    const susun = (nominalMentah, persen) => {
      const subtotal = bulat(nominalMentah);
      const pph = Math.round((subtotal * persen) / 100);
      return { subtotal, pph, netto: subtotal - pph, persenPph: persen };
    };
    const resto1 = susun(form.nominal, Number(form.persen_pph23) || 0);
    const resto2 = duaResto ? susun(form.nominal_2, Number(form.persen_pph23_2) || 0) : { subtotal: 0, pph: 0, netto: 0, persenPph: 0 };

    return {
      subtotalBruto: resto1.subtotal + resto2.subtotal,
      potonganPajak: resto1.pph + resto2.pph,
      bersihDibayarkan: resto1.netto + resto2.netto,
      duaResto,
      resto1,
      resto2,
    };
  }, [form.nominal, form.nominal_2, form.persen_pph23, form.persen_pph23_2, form.dua_restoran]);

  // Handler ubah field form
  const setField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Kembalikan form ke isian default
  const kosongkanForm = () => {
    setForm(FORM_KOSONG(bidangTetap || (baru ? "" : form.bidang)));
    kabari("Form dikosongkan ke isian default");
  };

  // Isian yang dikirim ke server (tanpa angka hasil hitung — server menghitung sendiri)
  const siapkanIsian = () => {
    const isian = { ...form };
    delete isian.bidang;
    return {
      ...isian,
      nominal: Number(form.nominal) || 0,
      nominal_2: form.dua_restoran ? Number(form.nominal_2) || 0 : 0,
      items: [],
    };
  };

  // Simpan ke daftar: hanya lewat API. Gagal → pesan galat, form tetap terbuka.
  const simpanKeDaftar = async (e) => {
    if (e) e.preventDefault();
    if (bendahara) return;
    if (!form.bidang) {
      kabari("Pilih bidang pelaksana kegiatan", "error");
      return;
    }
    if (!form.dalam_rangka.trim()) {
      kabari("Uraian 'Dalam rangka' wajib diisi", "error");
      return;
    }
    if (!form.penyedia.trim()) {
      kabari(form.dua_restoran ? "Nama Restoran 1 wajib diisi" : "Nama penyedia/rekanan katering wajib diisi", "error");
      return;
    }
    if (form.dua_restoran && !form.penyedia_2.trim()) {
      kabari("Nama Restoran 2 wajib diisi saat opsi 2 Restoran aktif", "error");
      return;
    }
    if ((Number(form.nominal) || 0) <= 0) {
      kabari(
        form.dua_restoran ? "Nominal konsumsi Restoran 1 wajib diisi" : "Nominal konsumsi wajib diisi",
        "error",
      );
      return;
    }
    if (form.dua_restoran && (Number(form.nominal_2) || 0) <= 0) {
      kabari("Nominal konsumsi Restoran 2 wajib diisi", "error");
      return;
    }

    setMenyimpan(true);
    try {
      const isian = siapkanIsian();
      if (baru) {
        await apiKwitansi({ url: "api/kwitansi/konsumsi", method: "POST", body: { isian, bidang: form.bidang } });
      } else {
        await apiKwitansi({ url: `api/kwitansi/konsumsi/${id}`, method: "PUT", body: { isian } });
      }
      navigate(jalur("konsumsi"));
    } catch (err) {
      kabari(err?.message || "Gagal menyimpan konsumsi", "error");
      setMenyimpan(false);
    }
  };

  // PDF: bendahara membuka data tersimpan; pengubah melihat pratinjau isian form.
  const lihatPdf = async () => {
    try {
      if (bendahara) {
        if (!baru) await bukaPdf({ url: `api/kwitansi/konsumsi/${id}/pdf` });
        return;
      }
      await bukaPdf({
        url: "api/kwitansi/konsumsi/pdf-preview",
        method: "POST",
        body: { isian: siapkanIsian() },
      });
    } catch (err) {
      kabari(err?.message || "Gagal membuka PDF", "error");
    }
  };

  const terkunciBatal = statusTersimpan === "dibatalkan";

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      {/* Toast Notifikasi */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-lg border text-sm font-semibold flex items-center gap-2.5 animate-naik ${
            toast.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {toast.type === "error" ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />}
          {toast.text}
        </div>
      )}

      {/* HEADER TOP BAR */}
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <Link
                to={jalur("konsumsi")}
                className="w-10 h-10 rounded-full border border-mist flex items-center justify-center text-slate-500 hover:text-navy hover:bg-slate-50 transition-colors shrink-0"
                title="Kembali ke Daftar Konsumsi"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-black text-navy tracking-tight truncate">
                  {baru ? "Konsumsi Baru" : "Ubah Konsumsi"}
                </h1>
                <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                  SPBY & Kwitansi Konsumsi Rapat
                </p>
              </div>
            </div>

            {!bendahara && !terkunciBatal && (
            <button
              type="button"
              onClick={kosongkanForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-mist bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Kosongkan</span>
            </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER: TWO COLUMNS */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {galat && (
          <p className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {galat}
          </p>
        )}

        {memuat ? (
          <div className="py-24 flex justify-center">
            <Loader2 className="w-8 h-8 text-brand animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT / MAIN COLUMN (8 COLS) */}
            <fieldset disabled={bendahara || terkunciBatal} className="lg:col-span-8 space-y-6 min-w-0">
              {/* CARD 1: DATA KEGIATAN & KONSUMSI */}
              <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-mist pb-3">
                  <h2 className="text-sm font-bold text-navy">Data Kegiatan & Konsumsi</h2>
                  <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-lg">
                    Lampiran I Butir 38 PMK 32/2025
                  </span>
                </div>

                <div className="space-y-4 pt-1">
                  {/* Bidang */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Bidang <span className="text-rose-500">*</span>
                    </label>
                    <select
                      className={kelasInput}
                      value={form.bidang}
                      disabled={Boolean(bidangTetap) || !baru}
                      onChange={(e) => setField("bidang", e.target.value)}
                    >
                      <option value="">— Pilih bidang —</option>
                      {DAFTAR_BIDANG.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Akun */}
                  <InputAkunAnggaran
                    value={form.akun}
                    onChange={(v) => setField("akun", v)}
                  />

                  {/* Dalam rangka */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Dalam rangka <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      className={kelasInput + " resize-y"}
                      placeholder="Contoh: Rapat Koordinasi Penyusunan Laporan Keuangan Triwulan IV TA 2026 Biro Keuangan"
                      value={form.dalam_rangka}
                      onChange={(e) => setField("dalam_rangka", e.target.value)}
                      required
                    />
                  </div>

                  {/* Tempat kegiatan & Lokasi Provinsi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Tempat kegiatan</label>
                      <input
                        className={kelasInput}
                        placeholder="Ruang Rapat Rokeu, Gedung Kemnaker"
                        value={form.tempat_kegiatan}
                        onChange={(e) => setField("tempat_kegiatan", e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Lokasi Provinsi</label>
                      <select
                        className={kelasInput}
                        value={form.lokasi_provinsi}
                        onChange={(e) => setField("lokasi_provinsi", e.target.value)}
                      >
                        {/* Data lama bisa menyimpan nama di luar PMK (mis. "Luar Jawa / Lainnya"). */}
                        {form.lokasi_provinsi && !SBM_KONSUMSI[form.lokasi_provinsi] && (
                          <option value={form.lokasi_provinsi}>{form.lokasi_provinsi} (tidak ada di PMK, pilih ulang)</option>
                        )}
                        {DAFTAR_PROVINSI.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* TOGGLE 1 RAPAT 2 RESTORAN */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-mist flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-navy flex items-center gap-2">
                        <span>1 Rapat 2 Restoran / Vendor</span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${form.dua_restoran ? "bg-brand text-white shadow-2xs" : "bg-slate-200 text-slate-600"}`}>
                          {form.dua_restoran ? "Aktif — Split 2 SPBY & 2 Kwitansi" : "Non-aktif (1 Restoran)"}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Aktifkan jika pengadaan konsumsi memesan dari 2 vendor berbeda (misal: Makan Siang dan Snack Box dari resto/toko terpisah). File PDF otomatis diekspor menjadi 2 SPBY dan 2 Kwitansi (4 halaman).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setField("dua_restoran", !form.dua_restoran)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${form.dua_restoran ? "bg-brand" : "bg-slate-300"}`}
                      title="Klik untuk mengaktifkan / menonaktifkan 2 restoran"
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${form.dua_restoran ? "translate-x-5" : "translate-x-0"}`} />
                    </button>
                  </div>

                  {/* KONDISI 1: 1 RESTORAN (TAMPILAN TUNGGAL) */}
                  {!form.dua_restoran && (
                    <>
                      {/* Penyedia */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Penyedia / Rekanan Katering <span className="text-rose-500">*</span>
                        </label>
                        <input
                          className={kelasInput}
                          placeholder="Contoh: RM. Sederhana / Dapur Nusantara"
                          value={form.penyedia}
                          onChange={(e) => setField("penyedia", e.target.value)}
                          required
                        />
                      </div>

                      {/* Nomor SPBY & No. BKU */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">Nomor SPBY</label>
                          <input
                            className={kelasInput}
                            placeholder="Contoh: 042/SPBY-ROKEU/XI/2026"
                            value={form.nomor_spby}
                            onChange={(e) => setField("nomor_spby", e.target.value)}
                          />
                          <p className="text-[11px] text-slate-400 mt-1">Boleh dikosongkan</p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">No. BKU</label>
                          <input
                            className={kelasInput}
                            placeholder="Contoh: BKU-1124"
                            value={form.no_bku}
                            onChange={(e) => setField("no_bku", e.target.value)}
                          />
                          <p className="text-[11px] text-slate-400 mt-1">Boleh dikosongkan</p>
                        </div>
                      </div>

                      {/* Kolom Tanda Tangan Ketiga Kwitansi */}
                      <div className="border-t border-slate-100 pt-3.5 space-y-2">
                        <label className="block text-xs font-bold text-slate-700">
                          Kolom Tanda Tangan Ke-3 Kwitansi
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama</label>
                            <input
                              className={kelasInput}
                              placeholder="Nama"
                              value={form.ttd_penerima_nama}
                              onChange={(e) => setField("ttd_penerima_nama", e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">NIP</label>
                            <input
                              className={kelasInput}
                              placeholder="NIP"
                              value={form.ttd_penerima_nip}
                              onChange={(e) => setField("ttd_penerima_nip", e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* KONDISI 2: 2 RESTORAN (TAMPILAN TERPISAH RESTO 1 & RESTO 2) */}
                  {form.dua_restoran && (
                    <div className="space-y-4 pt-1">
                      {/* BLOK RESTORAN 1 */}
                      <div className="rounded-2xl border border-brand/20 p-4 bg-brand/5 space-y-3.5">
                        <div className="flex items-center justify-between border-b border-brand/10 pb-2">
                          <span className="text-xs font-black text-brand tracking-wider uppercase flex items-center gap-1.5">
                            <span>🏢</span> RESTORAN 1 (VENDOR PERTAMA)
                          </span>
                          <span className="text-[11px] font-bold text-brand bg-white px-2.5 py-0.5 rounded-lg border border-brand/20">
                            SPBY 1 & Kwitansi 1
                          </span>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            Nama Restoran 1 <span className="text-rose-500">*</span>
                          </label>
                          <input
                            className={kelasInput}
                            placeholder="Contoh: RM. Sederhana Masakan Padang"
                            value={form.penyedia}
                            onChange={(e) => setField("penyedia", e.target.value)}
                            required
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Nomor SPBY Resto 1</label>
                            <input
                              className={kelasInput}
                              placeholder="Contoh: 038/SPBY-ROKEU/XI/2026"
                              value={form.nomor_spby}
                              onChange={(e) => setField("nomor_spby", e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">No. BKU Resto 1</label>
                            <input
                              className={kelasInput}
                              placeholder="Contoh: BKU-1124"
                              value={form.no_bku}
                              onChange={(e) => setField("no_bku", e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="border-t border-brand/10 pt-2.5 space-y-2">
                          <label className="block text-xs font-bold text-slate-700">
                            Kolom Tanda Tangan Kwitansi Restoran 1
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <input
                                className={kelasInput}
                                placeholder="Nama"
                                value={form.ttd_penerima_nama}
                                onChange={(e) => setField("ttd_penerima_nama", e.target.value)}
                              />
                            </div>
                            <div>
                              <input
                                className={kelasInput}
                                placeholder="NIP"
                                value={form.ttd_penerima_nip}
                                onChange={(e) => setField("ttd_penerima_nip", e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* BLOK RESTORAN 2 */}
                      <div className="rounded-2xl border border-purple-200 p-4 bg-purple-50/40 space-y-3.5">
                        <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                          <span className="text-xs font-black text-purple-700 tracking-wider uppercase flex items-center gap-1.5">
                            <span>🏪</span> RESTORAN 2 (VENDOR KEDUA)
                          </span>
                          <span className="text-[11px] font-bold text-purple-700 bg-white px-2.5 py-0.5 rounded-lg border border-purple-200">
                            SPBY 2 & Kwitansi 2
                          </span>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            Nama Restoran 2 <span className="text-rose-500">*</span>
                          </label>
                          <input
                            className={kelasInput}
                            placeholder="Contoh: Toko Bakery & Snack Prima"
                            value={form.penyedia_2}
                            onChange={(e) => setField("penyedia_2", e.target.value)}
                            required
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Nomor SPBY Resto 2</label>
                            <input
                              className={kelasInput}
                              placeholder="Contoh: 039/SPBY-ROKEU/XI/2026"
                              value={form.nomor_spby_2}
                              onChange={(e) => setField("nomor_spby_2", e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">No. BKU Resto 2</label>
                            <input
                              className={kelasInput}
                              placeholder="Contoh: BKU-1125"
                              value={form.no_bku_2}
                              onChange={(e) => setField("no_bku_2", e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="border-t border-purple-100 pt-2.5 space-y-2">
                          <label className="block text-xs font-bold text-slate-700">
                            Kolom Tanda Tangan Kwitansi Restoran 2
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <input
                                className={kelasInput}
                                placeholder="Nama"
                                value={form.ttd_penerima_nama_2}
                                onChange={(e) => setField("ttd_penerima_nama_2", e.target.value)}
                              />
                            </div>
                            <div>
                              <input
                                className={kelasInput}
                                placeholder="NIP"
                                value={form.ttd_penerima_nip_2}
                                onChange={(e) => setField("ttd_penerima_nip_2", e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tanggal kegiatan & Tanggal SPBY/Kwitansi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal kegiatan</label>
                      <input
                        type="date"
                        className={kelasInput}
                        value={form.tanggal_kegiatan}
                        onChange={(e) => setField("tanggal_kegiatan", e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal SPBY / Kwitansi</label>
                      <input
                        type="date"
                        className={kelasInput}
                        value={form.tanggal_spby}
                        onChange={(e) => setField("tanggal_spby", e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Penandatangan dari server (.env), tidak diketik di form */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-3 rounded-xl bg-slate-50 border border-mist">
                      <p className="text-xs font-bold text-slate-700">Pejabat Pembuat Komitmen (PPK)</p>
                      <p className="text-sm font-semibold text-navy mt-1">{pejabat?.ppk?.nama || "—"}</p>
                      <p className="text-[11px] text-slate-500">NIP. {pejabat?.ppk?.nip || "—"}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-mist">
                      <p className="text-xs font-bold text-slate-700">Bendahara Pengeluaran</p>
                      <p className="text-sm font-semibold text-navy mt-1">{pejabat?.bendahara?.nama || "—"}</p>
                      <p className="text-[11px] text-slate-500">NIP. {pejabat?.bendahara?.nip || "—"}</p>
                    </div>
                    <p className="sm:col-span-2 text-[11px] text-slate-400">
                      Penandatangan diatur di server dan dipakai otomatis di SPBY & kwitansi.
                    </p>
                  </div>
                </div>
              </div>

              {/* CARD 2: NOMINAL KONSUMSI */}
              <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-mist pb-3">
                  <h2 className="text-sm font-bold text-navy">Nominal Konsumsi</h2>
                </div>

                {form.dua_restoran ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Nominal Restoran 1 ({form.penyedia || "Vendor 1"}) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                          Rp
                        </span>
                        <input
                          inputMode="numeric"
                          className={kelasInput + " pl-10 tabular-nums"}
                          placeholder="0"
                          value={form.nominal === "" ? "" : Number(form.nominal).toLocaleString("id-ID")}
                          onChange={(e) => setField("nominal", e.target.value.replace(/[^\d]/g, ""))}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Nominal Restoran 2 ({form.penyedia_2 || "Vendor 2"}) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                          Rp
                        </span>
                        <input
                          inputMode="numeric"
                          className={kelasInput + " pl-10 tabular-nums"}
                          placeholder="0"
                          value={form.nominal_2 === "" ? "" : Number(form.nominal_2).toLocaleString("id-ID")}
                          onChange={(e) => setField("nominal_2", e.target.value.replace(/[^\d]/g, ""))}
                          required
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-1">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nominal Tagihan Konsumsi (Rp) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                        Rp
                      </span>
                      <input
                        inputMode="numeric"
                        className={kelasInput + " pl-10 text-base font-bold tabular-nums"}
                        placeholder="Contoh: 480.000"
                        value={form.nominal === "" ? "" : Number(form.nominal).toLocaleString("id-ID")}
                        onChange={(e) => setField("nominal", e.target.value.replace(/[^\d]/g, ""))}
                        required
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      Masukkan langsung total nominal sesuai kuitansi/faktur penyedia.
                    </p>
                  </div>
                )}
              </div>
            </fieldset>

            {/* RIGHT COLUMN (4 COLS): SIDEBAR RINCIAN */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-4">
                <div className="flex items-center gap-2 text-navy font-black text-sm">
                  <ReceiptText className="w-4 h-4 text-brand" />
                  <span>Rincian</span>
                </div>

                {/* Banner Peringatan Bidang */}
                {!form.bidang ? (
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs font-medium leading-relaxed">
                    Bidang pelaksana kegiatan belum dipilih.
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200/70 text-sky-900 text-xs font-semibold">
                    Bidang: <span className="font-bold">{form.bidang}</span>
                  </div>
                )}

                {/* Ringkasan Lokasi & Nominal */}
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Lokasi Provinsi</span>
                    <span className="font-bold text-navy">{form.lokasi_provinsi}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-bold text-navy text-sm tabular-nums">
                      {rupiah(hitungan.subtotalBruto)}
                    </span>
                  </div>
                </div>

                {/* KONDISI 2 RESTORAN: BREAKDOWN PER RESTORAN */}
                {form.dua_restoran && (
                  <>
                    <hr className="border-mist" />
                    <div className="space-y-3">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Breakdown Realisasi 2 Restoran
                      </p>

                      {/* Resto 1 */}
                      <div className="p-3 rounded-xl bg-brand/5 border border-brand/20 text-xs">
                        <div className="flex justify-between items-center font-bold text-brand">
                          <span className="truncate">1. {form.penyedia || "Restoran 1"}</span>
                          <span className="tabular-nums">{rupiah(hitungan.resto1.subtotal)}</span>
                        </div>
                      </div>

                      {/* Resto 2 */}
                      <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-200 text-xs">
                        <div className="flex justify-between items-center font-bold text-purple-700">
                          <span className="truncate">2. {form.penyedia_2 || "Restoran 2"}</span>
                          <span className="tabular-nums">{rupiah(hitungan.resto2.subtotal)}</span>
                        </div>
                      </div>

                      <div className="text-[11px] text-blue-700 font-semibold bg-blue-50 p-2.5 rounded-xl border border-blue-200 leading-relaxed">
                        📄 Dokumen akan otomatis diekspor menjadi <b>2 SPBY & 2 Kwitansi</b> (Total 4 halaman).
                      </div>
                    </div>
                  </>
                )}

                <hr className="border-mist" />

                {/* Total Tagihan & Bersih Dibayarkan */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Total Tagihan</span>
                    <span className="text-base font-black text-navy tabular-nums">
                      {rupiah(hitungan.subtotalBruto)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800">Bersih Dibayarkan</span>
                    <span className="text-base font-black text-emerald-700 tabular-nums">
                      {rupiah(hitungan.bersihDibayarkan)}
                    </span>
                  </div>
                </div>

                {/* Tombol Aksi */}
                <div className="space-y-2.5 pt-2">
                  {!(bendahara && baru) && (
                  <button
                    type="button"
                    onClick={lihatPdf}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-slate-600" />
                    <span>Lihat PDF</span>
                  </button>
                  )}

                  {terkunciBatal && (
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      Kegiatan ini dibatalkan. Pulihkan dari daftar sebelum mengubah.
                    </p>
                  )}

                  {!bendahara && !terkunciBatal && (
                  <button
                    type="button"
                    onClick={simpanKeDaftar}
                    disabled={menyimpan}
                    className="w-full py-2.5 px-4 rounded-xl border-2 border-slate-200 hover:border-brand bg-white text-navy text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {menyimpan ? <Loader2 className="w-4 h-4 animate-spin text-brand" /> : <Save className="w-4 h-4 text-brand" />}
                    <span>{baru ? "Simpan ke daftar" : "Simpan perubahan"}</span>
                  </button>
                  )}
                </div>

                {/* Catatan SBM di Bawah */}
                <p className="text-[11px] text-slate-400 text-center leading-relaxed pt-1">
                  SPBY, kwitansi, rincian konsumsi sesuai PMK No. 32 Tahun 2025 (SBM TA 2026).
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
