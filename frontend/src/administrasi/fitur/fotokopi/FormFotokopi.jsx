import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  RotateCcw,
  Plus,
  Trash2,
  FileText,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
} from "lucide-react";
import { apiTU } from "../../../services/ApiTU";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";

// =========================================================
// FORM JASA SEWA MESIN FOTOKOPI
// =========================================================
//
// Simpan & ubah hanya lewat API (Postgres); angka dihitung ulang server.
// Penandatangan (PPK & bendahara) dari GET api/kwitansi/referensi → pejabat
// (.env server), tidak diketik di form. Form baru selalu mulai dari default
// kosong tanpa menyimpan draf di localStorage.

const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");
const hariIni = () => new Date().toISOString().slice(0, 10);

const DAFTAR_BIDANG = [
  { kode: "TU", label: "TU — Bidang Tata Usaha" },
  { kode: "AKLAP", label: "AKLAP — Bidang Akuntansi & Pelaporan" },
  { kode: "PTUK", label: "PTUK — Bidang Perbendaharaan & TUK" },
  { kode: "BMN", label: "BMN — Bidang Pengelolaan BMN" },
  { kode: "PA", label: "PA — Bidang Perencanaan & Anggaran" },
];

// Awalan dan 5 segmen kode anggaran (sesuai DIPA/POK Biro Keuangan & BMN).
const AWALAN_AKUN = "026.01.WA.2158";
const SEGMEN_AKUN = [
  { kunci: "kro", pilihan: ["EBD", "EBA", "EBC"], bawaan: "EBD", petunjuk: "EBD / EBA / EBC" },
  { kunci: "komponen", pilihan: ["955", "954", "994", "944"], bawaan: "955", petunjuk: "955 / 954 / 994 / 944" },
  { kunci: "subkomponen", pilihan: ["051", "022", "002"], bawaan: "051", petunjuk: "051 / 022 / 002" },
  { kunci: "sumber", pilihan: ["E", "A", "ZA", "ZB"], bawaan: "E", petunjuk: "E / A / ZA / ZB" },
  {
    kunci: "akun",
    pilihan: ["522141", "521119", "521211", "521219"],
    bawaan: "522141",
    petunjuk: "522141 / 521119 / 521219",
  },
];
const AKUN_BAWAAN = `${AWALAN_AKUN}.${SEGMEN_AKUN.map((s) => s.bawaan).join(".")}`;

function pecahKodeAkun(raw) {
  const kode = String(raw || AKUN_BAWAAN).split(" — ")[0].trim();
  const bagian = kode.split(".");
  return SEGMEN_AKUN.map((s, idx) => bagian[4 + idx] || s.bawaan);
}

const DAFTAR_PROVINSI = [
  "D.K.I. Jakarta",
  "Jawa Barat",
  "Banten",
  "Jawa Tengah",
  "D.I. Yogyakarta",
  "Jawa Timur",
  "Luar Jawa / Lainnya",
];

// Pilihan terbatas; server mencocokkan label yang sama persis.
const STATUS_PAJAK_OPTIONS = [
  {
    label: "Tanpa Potongan Pajak (0%)",
    persen: 0,
    labelRingkas: "Tanpa Potongan Pajak (0%)",
  },
  {
    label: "Ber-NPWP — Jasa Sewa (PPh Pasal 23: 2%)",
    persen: 2,
    labelRingkas: "PPh Pasal 23 (2%) — Rekanan NPWP",
  },
  {
    label: "Non-NPWP — Jasa Sewa (PPh Pasal 23: 4%)",
    persen: 4,
    labelRingkas: "PPh Pasal 23 (4%) — Rekanan Non-NPWP",
  },
  {
    label: "PPh Pasal 22 Belanja Barang Pemerintah (1.5%)",
    persen: 1.5,
    labelRingkas: "PPh Pasal 22 (1.5%) — Belanja Barang",
  },
];

const DAFTAR_SATUAN = ["Bulan", "Unit", "Paket", "Hari", "Lembar"];

const FORM_KOSONG = (bidangAwal = "") => ({
  bidang: bidangAwal,
  akun: AKUN_BAWAAN,
  dalam_rangka: "",
  tempat_kegiatan: "",
  lokasi_provinsi: "D.K.I. Jakarta",
  penyedia: "",
  status_pajak: STATUS_PAJAK_OPTIONS[0].label,
  persen_pph: STATUS_PAJAK_OPTIONS[0].persen,
  nomor_spby: "",
  no_bku: "",
  ttd_penerima_nama: "",
  ttd_penerima_nip: "",
  tanggal_kegiatan: hariIni(),
  tanggal_selesai: hariIni(),
  tanggal_spby: hariIni(),
  items: [
    {
      jenis: "",
      uraianMenu: "",
      volume: 1,
      satuan: "Bulan",
      hargaSatuan: "",
    },
  ],
});

// Status pajak hanya dari pilihan tetap; label tak dikenal → cocokkan persen → pilihan pertama.
const cariStatusPajak = (label, persen) =>
  STATUS_PAJAK_OPTIONS.find((o) => o.label === label) ||
  STATUS_PAJAK_OPTIONS.find((o) => o.persen === Number(persen)) ||
  STATUS_PAJAK_OPTIONS[0];

// Isian tersimpan (atau draf) → bentuk form. Baris lama memakai namaItem/porsi.
const isianKeForm = (isian = {}, bidang = "") => {
  const dasar = FORM_KOSONG(bidang);
  const hasil = { ...dasar };
  for (const k of Object.keys(dasar)) {
    if (k !== "items" && isian[k] !== undefined && isian[k] !== null) hasil[k] = isian[k];
  }
  hasil.bidang = bidang;
  hasil.dalam_rangka = isian.dalam_rangka || isian.nama_kegiatan || "";
  hasil.tempat_kegiatan = isian.tempat_kegiatan || isian.lokasi_detail || "";
  hasil.tanggal_selesai = isian.tanggal_selesai || isian.tanggal_kegiatan || dasar.tanggal_selesai;
  const opsi = cariStatusPajak(isian.status_pajak, isian.persen_pph);
  hasil.status_pajak = opsi.label;
  hasil.persen_pph = opsi.persen;
  if (Array.isArray(isian.items) && isian.items.length) {
    hasil.items = isian.items.map((it) => ({
      jenis: it.jenis || "",
      uraianMenu: it.uraianMenu || it.namaItem || "",
      volume: Number(it.volume ?? it.porsi) || 0,
      satuan: it.satuan || "Bulan",
      hargaSatuan: Number(it.hargaSatuan ?? it.harga_satuan) || 0,
    }));
  }
  return hasil;
};

const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all disabled:bg-slate-50 disabled:text-slate-500";

function InputSegmenAkun({ value, onChange, pilihan = [], petunjuk, disabled = false }) {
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
          disabled={disabled}
          onFocus={() => setTerbuka(true)}
          onChange={(e) => onChange(e.target.value.trim().toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Escape") setTerbuka(false);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => setTerbuka((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-navy cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${terbuka ? "rotate-180" : ""}`} />
        </button>

        {terbuka && !disabled && pilihan.length > 0 && (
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

function InputAkunAnggaran({ value, onChange, disabled = false }) {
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
            disabled={disabled}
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

function InputSaranPegawai({ value, onChange, onSelect, daftar = [], disabled = false }) {
  const [terbuka, setTerbuka] = useState(false);
  const [modeSemua, setModeSemua] = useState(false);
  const wadahRef = useRef(null);

  useEffect(() => {
    const tutupLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) setTerbuka(false);
    };
    document.addEventListener("mousedown", tutupLuar);
    return () => document.removeEventListener("mousedown", tutupLuar);
  }, []);

  const tersaring = useMemo(() => {
    const k = String(value || "").trim().toLowerCase();
    if (!k || modeSemua) return daftar;
    const cocok = daftar.filter((item) => item.nama.toLowerCase().includes(k));
    return cocok.length ? cocok : daftar;
  }, [value, daftar, modeSemua]);

  return (
    <div ref={wadahRef} className="relative">
      <div className="relative">
        <input
          className={kelasInput + " pr-9"}
          placeholder="Pilih atau ketik nama pegawai"
          value={value}
          disabled={disabled}
          onFocus={() => {
            setModeSemua(true);
            setTerbuka(true);
          }}
          onChange={(e) => {
            setModeSemua(false);
            setTerbuka(true);
            onChange(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setTerbuka(false);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => {
            setModeSemua(true);
            setTerbuka((v) => !v);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-navy cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${terbuka ? "rotate-180" : ""}`} />
        </button>
      </div>

      {terbuka && !disabled && tersaring.length > 0 && (
        <ul className="absolute left-0 right-0 z-40 mt-1.5 max-h-56 overflow-y-auto rounded-2xl bg-white border border-mist shadow-xl py-1.5 divide-y divide-mist/50">
          {tersaring.map((item, idx) => {
            const aktif = String(value || "").toLowerCase() === item.nama.toLowerCase();
            return (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    setTerbuka(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 transition-colors cursor-pointer ${
                    aktif ? "bg-brand/10 text-brand" : "bg-white hover:bg-paper text-navy"
                  }`}
                >
                  <span className="block text-sm font-bold leading-snug">{item.nama}</span>
                  {item.nip && <span className="block text-[11px] text-slate-400">NIP. {item.nip}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function FormFotokopi({ operator }) {
  const { id } = useParams();
  const baru = !id || id === "baru";
  const navigate = useNavigate();

  const bendahara = ["bendahara", "ppk"].includes(operator?.peran);
  const bidangTetap = operator?.peran === "operator" ? operator?.bidang || "" : "";

  const [form, setForm] = useState(() => FORM_KOSONG(bidangTetap));
  const [pejabat, setPejabat] = useState(null);
  const [pegawai, setPegawai] = useState([]);
  const [statusTersimpan, setStatusTersimpan] = useState("");
  const [memuat, setMemuat] = useState(!baru);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState("");
  const [toast, setToast] = useState(null);

  // Data yang dibatalkan tidak bisa disimpan sebelum dipulihkan dari daftar.
  const terkunciBatal = statusTersimpan === "dibatalkan";
  const terkunci = bendahara || terkunciBatal;

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Penandatangan dari server (.env) & daftar pegawai untuk kolom ke-3 kwitansi
  useEffect(() => {
    apiTU({ url: "api/kwitansi/referensi" })
      .then((r) => setPejabat(r?.pejabat || null))
      .catch(() => setPejabat(null));

    apiKwitansi({ url: "api/kwitansi/pegawai" })
      .then((p) => setPegawai(Array.isArray(p) ? p : []))
      .catch(() => setPegawai([]));
  }, []);

  // Muat data tersimpan untuk diubah
  useEffect(() => {
    if (baru) return;
    let usang = false;
    apiKwitansi({ url: `api/kwitansi/fotokopi/${id}` })
      .then((data) => {
        if (usang || !data) return;
        setForm(isianKeForm(data.isian || {}, data.bidang || ""));
        setStatusTersimpan(data.status || "");
        setGalat("");
      })
      .catch((err) => {
        if (!usang) setGalat(err?.message || "Gagal memuat data fotokopi");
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
    const items = form.items || [];
    const bulat = (v) => Math.max(0, Math.round(Number(v) || 0));
    const totalVolume = items.reduce((acc, it) => acc + bulat(it.volume), 0);
    const subtotalBruto = items.reduce((acc, it) => acc + bulat(it.volume) * bulat(it.hargaSatuan), 0);
    const persen = Number(form.persen_pph) || 0;
    const potonganPajak = Math.round((subtotalBruto * persen) / 100);
    return {
      totalVolume,
      subtotalBruto,
      potonganPajak,
      bersihDibayarkan: subtotalBruto - potonganPajak,
      persen,
    };
  }, [form.items, form.persen_pph]);

  const setField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateItem = (index, field, value) => {
    setForm((prev) => {
      const itemsBaru = [...prev.items];
      itemsBaru[index] = { ...itemsBaru[index], [field]: value };
      return { ...prev, items: itemsBaru };
    });
  };

  const tambahItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          jenis: "",
          uraianMenu: "",
          volume: 1,
          satuan: "Bulan",
          hargaSatuan: "",
        },
      ],
    }));
  };

  const hapusItem = (index) => {
    if (form.items.length <= 1) {
      kabari("Minimal harus ada satu rincian sewa", "error");
      return;
    }
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  // Tombol "Kosongkan"
  const kosongkanForm = () => {
    setForm(FORM_KOSONG(bidangTetap || (baru ? "" : form.bidang)));
    kabari("Form dikosongkan");
  };

  // Isian yang dikirim ke server (tanpa angka hasil hitung — server menghitung sendiri)
  const siapkanIsian = () => ({
    akun: form.akun,
    dalam_rangka: form.dalam_rangka,
    tempat_kegiatan: form.tempat_kegiatan,
    lokasi_provinsi: form.lokasi_provinsi,
    tanggal_kegiatan: form.tanggal_kegiatan,
    tanggal_selesai: form.tanggal_selesai || form.tanggal_kegiatan,
    tanggal_spby: form.tanggal_spby,
    penyedia: form.penyedia,
    status_pajak: form.status_pajak,
    persen_pph: Number(form.persen_pph) || 0,
    nomor_spby: form.nomor_spby,
    no_bku: form.no_bku,
    ttd_penerima_nama: form.ttd_penerima_nama,
    ttd_penerima_nip: form.ttd_penerima_nip,
    items: form.items.map((it) => ({
      jenis: it.jenis,
      uraianMenu: it.uraianMenu,
      volume: Number(it.volume) || 0,
      satuan: it.satuan || "Unit",
      hargaSatuan: Number(it.hargaSatuan) || 0,
    })),
  });

  // Simpan ke daftar: hanya lewat API. Gagal → pesan galat, form tetap terbuka.
  const simpanKeDaftar = async () => {
    if (terkunci) return;
    if (!form.bidang) {
      kabari("Pilih bidang pelaksana kegiatan terlebih dahulu", "error");
      return;
    }
    if (!form.dalam_rangka.trim()) {
      kabari("Isi nama kegiatan / keperluan sewa terlebih dahulu", "error");
      return;
    }
    if (!form.penyedia.trim()) {
      kabari("Isi nama rekanan / penyedia jasa sewa terlebih dahulu", "error");
      return;
    }

    setMenyimpan(true);
    try {
      const isian = siapkanIsian();
      if (baru) {
        await apiKwitansi({ url: "api/kwitansi/fotokopi", method: "POST", body: { isian, bidang: form.bidang } });
      } else {
        await apiKwitansi({ url: `api/kwitansi/fotokopi/${id}`, method: "PUT", body: { isian } });
      }
      navigate(jalur("fotokopi"));
    } catch (err) {
      kabari(err?.message || "Gagal menyimpan fotokopi", "error");
      setMenyimpan(false);
    }
  };

  // PDF: bendahara membuka data tersimpan; pengubah melihat pratinjau isian form.
  const lihatPdf = async () => {
    try {
      if (bendahara) {
        if (!baru) await bukaPdf({ url: `api/kwitansi/fotokopi/${id}/pdf` });
        return;
      }
      await bukaPdf({
        url: "api/kwitansi/fotokopi/pdf-preview",
        method: "POST",
        body: { isian: siapkanIsian() },
      });
    } catch (err) {
      kabari(err?.message || "Gagal membuka PDF", "error");
    }
  };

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
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          )}
          {toast.text}
        </div>
      )}

      {/* HEADER TOP BAR */}
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <Link
                to={jalur("fotokopi")}
                className="w-10 h-10 rounded-full border border-mist flex items-center justify-center text-slate-500 hover:text-navy hover:bg-slate-50 transition-colors shrink-0"
                title="Kembali ke Daftar Fotokopi"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-black text-navy tracking-tight truncate">
                  {baru ? "Sewa Mesin Fotokopi Baru" : "Ubah Sewa Mesin Fotokopi"}
                </h1>
                <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                  Belanja Jasa Sewa Mesin Fotokopi (TA 2026)
                </p>
              </div>
            </div>

            {!terkunci && (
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
            <fieldset disabled={terkunci} className="lg:col-span-8 space-y-6 min-w-0">
              {/* CARD 1: DATA KEGIATAN & FOTOKOPI */}
              <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-mist pb-3">
                  <h2 className="text-sm font-bold text-navy">Data Sewa Mesin Fotokopi</h2>
                  <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                    SPBY & Kwitansi Jasa Sewa
                  </span>
                </div>

                <div className="space-y-4">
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
                      required
                    >
                      <option value="">— Pilih bidang —</option>
                      {DAFTAR_BIDANG.map((b) => (
                        <option key={b.kode} value={b.kode}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Akun */}
                  <InputAkunAnggaran
                    value={form.akun}
                    disabled={terkunci}
                    onChange={(v) => setField("akun", v)}
                  />

                  {/* Dalam rangka */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Dalam rangka <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      className={kelasInput}
                      placeholder="Contoh: Sewa Mesin Fotokopi Biro Keuangan dan BMN bulan Desember 2026"
                      value={form.dalam_rangka}
                      onChange={(e) => setField("dalam_rangka", e.target.value)}
                      required
                    />
                  </div>

                  {/* Tempat kegiatan & Lokasi Provinsi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tempat kegiatan / Unit pengguna
                      </label>
                      <input
                        className={kelasInput}
                        placeholder="Contoh: Biro Keuangan dan BMN, Gedung Kemnaker"
                        value={form.tempat_kegiatan}
                        onChange={(e) => setField("tempat_kegiatan", e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Lokasi Provinsi
                      </label>
                      <select
                        className={kelasInput}
                        value={form.lokasi_provinsi}
                        onChange={(e) => setField("lokasi_provinsi", e.target.value)}
                      >
                        {DAFTAR_PROVINSI.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Penyedia */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Penyedia / Rekanan Jasa Sewa <span className="text-rose-500">*</span>
                    </label>
                    <input
                      className={kelasInput}
                      placeholder="Contoh: PT. Astra Graphia / CV. Mitra Usaha"
                      value={form.penyedia}
                      onChange={(e) => setField("penyedia", e.target.value)}
                      required
                    />
                  </div>

                  {/* Nomor SPBY & No. BKU */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Nomor SPBY
                      </label>
                      <input
                        className={kelasInput}
                        placeholder="Contoh: 029/SPBY-ROKEU/XI/2026"
                        value={form.nomor_spby}
                        onChange={(e) => setField("nomor_spby", e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">No. BKU</label>
                      <input
                        className={kelasInput}
                        placeholder="Contoh: BKU-1052"
                        value={form.no_bku}
                        onChange={(e) => setField("no_bku", e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Kolom ke-3 kwitansi: pegawai yang membayarkan */}
                  <div className="border-t border-mist/80 pt-3 space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Pegawai yang membayarkan (tanda tangan kolom ke-3 kwitansi)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <InputSaranPegawai
                          value={form.ttd_penerima_nama}
                          disabled={terkunci}
                          daftar={pegawai}
                          onChange={(v) => setField("ttd_penerima_nama", v)}
                          onSelect={(peg) =>
                            setForm((prev) => ({
                              ...prev,
                              ttd_penerima_nama: peg.nama,
                              ttd_penerima_nip: String(peg.nip || "").replace(/\s+/g, ""),
                            }))
                          }
                        />
                      </div>
                      <div>
                        <input
                          className={kelasInput}
                          placeholder="NIP (otomatis terisi saat pilih pegawai)"
                          value={form.ttd_penerima_nip}
                          onChange={(e) => setField("ttd_penerima_nip", e.target.value.replace(/\s+/g, ""))}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Tanggal mulai sewa, selesai sewa & Tanggal SPBY / Kwitansi */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tanggal mulai sewa
                      </label>
                      <input
                        type="date"
                        className={kelasInput}
                        value={form.tanggal_kegiatan}
                        onChange={(e) => {
                          const v = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            tanggal_kegiatan: v,
                            tanggal_selesai: prev.tanggal_selesai < v ? v : prev.tanggal_selesai,
                          }));
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tanggal selesai sewa
                      </label>
                      <input
                        type="date"
                        className={kelasInput}
                        value={form.tanggal_selesai}
                        onChange={(e) => setField("tanggal_selesai", e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tanggal SPBY / Kwitansi
                      </label>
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

              {/* CARD 2: RINCIAN SEWA MESIN FOTOKOPI */}
              <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-mist pb-3">
                  <h2 className="text-sm font-bold text-navy">
                    Rincian Sewa Mesin Fotokopi ({form.items.length})
                  </h2>
                  <button
                    type="button"
                    onClick={tambahItem}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand hover:bg-navy text-white text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah item</span>
                  </button>
                </div>

                <div className="space-y-4 pt-1">
                  {form.items.map((it, idx) => {
                    const subtotalItem =
                      (Number(it.volume) || 0) * (Number(it.hargaSatuan) || 0);

                    return (
                      <div
                        key={idx}
                        className="rounded-2xl border border-mist p-4 sm:p-5 bg-white space-y-3.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                            Rincian Pekerjaan #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => hapusItem(idx)}
                            disabled={form.items.length <= 1}
                            className={`p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors ${
                              form.items.length <= 1 ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
                            }`}
                            title="Hapus item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Jenis Pekerjaan & Uraian */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Jenis Pekerjaan
                            </label>
                            <input
                              className={kelasInput}
                              placeholder="Contoh: Sewa Mesin Fotokopi Multifungsi"
                              value={it.jenis}
                              onChange={(e) => updateItem(idx, "jenis", e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Uraian Menu / Spesifikasi
                            </label>
                            <input
                              className={kelasInput}
                              placeholder="Contoh: Mesin Fotokopi Multifungsi Warna A3/A4"
                              value={it.uraianMenu}
                              onChange={(e) => updateItem(idx, "uraianMenu", e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Volume, Satuan, Harga Satuan, Subtotal */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 items-end">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Jumlah / Volume
                            </label>
                            <input
                              type="number"
                              min="1"
                              className={kelasInput}
                              value={it.volume}
                              onChange={(e) =>
                                updateItem(idx, "volume", Math.max(1, Number(e.target.value) || 0))
                              }
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Satuan
                            </label>
                            <select
                              className={kelasInput}
                              value={it.satuan}
                              onChange={(e) => updateItem(idx, "satuan", e.target.value)}
                            >
                              {DAFTAR_SATUAN.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Harga Satuan
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="500"
                              placeholder="0"
                              className={kelasInput}
                              value={it.hargaSatuan}
                              onChange={(e) =>
                                updateItem(
                                  idx,
                                  "hargaSatuan",
                                  e.target.value === "" ? "" : Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Subtotal
                            </label>
                            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-mist text-sm font-bold text-navy truncate">
                              {rupiah(subtotalItem)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </fieldset>

            {/* RIGHT COLUMN: RINCIAN & AKSI (4 COLS) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-4 sticky top-28">
                <div className="flex items-center gap-2 text-sm font-bold text-navy border-b border-mist pb-3">
                  <FileText className="w-4 h-4 text-brand" />
                  <span>Rincian</span>
                </div>

                {/* Warning jika belum pilih bidang */}
                {!form.bidang && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold leading-relaxed">
                    Bidang pelaksana kegiatan belum dipilih.
                  </div>
                )}

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-mist/50">
                    <span className="text-slate-500">Lokasi Provinsi</span>
                    <span className="font-bold text-navy">{form.lokasi_provinsi}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-mist/50">
                    <span className="text-slate-500">Total Volume</span>
                    <span className="font-bold text-navy">
                      {hitungan.totalVolume.toLocaleString("id-ID")} unit/satuan
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-mist/50">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-bold text-navy">{rupiah(hitungan.subtotalBruto)}</span>
                  </div>

                  <div className="flex justify-between items-center pt-2 text-sm font-bold text-navy">
                    <span>Total Tagihan</span>
                    <span>{rupiah(hitungan.subtotalBruto)}</span>
                  </div>

                  {/* Box Bersih Dibayarkan (Kotak Hijau Sesuai Screenshot) */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800">Bersih Dibayarkan</span>
                    <span className="text-sm font-black text-emerald-700">
                      {rupiah(hitungan.bersihDibayarkan)}
                    </span>
                  </div>
                </div>

                {/* Tombol Aksi */}
                <div className="space-y-2.5 pt-2">
                  {/* Bendahara: PDF data tersimpan; tidak ada pratinjau untuk form baru */}
                  {!(bendahara && baru) && (
                    <button
                      type="button"
                      onClick={lihatPdf}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-mist bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      <FileText className="w-4 h-4 text-slate-500" />
                      <span>Lihat PDF</span>
                    </button>
                  )}

                  {terkunciBatal && (
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      Pengajuan ini dibatalkan. Pulihkan dari daftar sebelum mengubah.
                    </p>
                  )}

                  {!terkunci && (
                    <button
                      type="button"
                      onClick={simpanKeDaftar}
                      disabled={menyimpan}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-brand hover:bg-navy text-white text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-98 disabled:opacity-50"
                    >
                      {menyimpan ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>{baru ? "Simpan ke daftar" : "Simpan perubahan"}</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                  Angka di atas hanya pratinjau; jumlah resmi dihitung ulang server saat simpan & PDF.
                </p>

                <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                  SPBY, kwitansi, dan rincian fotokopi & penjilidan sesuai format Biro Keuangan Kemnaker.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
