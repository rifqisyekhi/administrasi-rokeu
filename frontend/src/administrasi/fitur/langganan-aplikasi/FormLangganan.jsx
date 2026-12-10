import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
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
  ChevronDown,
} from "lucide-react";

// =========================================================
// FORM LANGGANAN APLIKASI (BARU / UBAH)
// =========================================================
//
// Operator mengisi data langganan aplikasi, penerima (Kepada),
// dan rincian biaya. Server menyusun PDF Surat Perintah Bayar (SPBY)
// beserta kwitansinya.
// Simpan/ubah hanya lewat API; angka pratinjau dihitung server
// (POST .../hitung). localStorage hanya untuk draf form baru yang belum
// disimpan.

const KUNCI_DRAF = "kwitansi-langganan-draf";

const BIDANG_BAWAAN = ["BMN", "PTUK", "TU", "AKLAP", "PA"];

const AWALAN_AKUN_BAWAAN = "026.01.WA.2158";

const SEGMEN_AKUN_BAWAAN = {
  kro: ["EBA", "EBC", "EBD"],
  ro: ["994", "954", "955", "944"],
  komponen: ["002", "051", "022"],
  sub: ["A", "ZA", "ZB"],
  kode: [
    { kode: "522119", uraian: "Belanja Langganan Daya dan Jasa Lainnya" },
    { kode: "521219", uraian: "Belanja Barang Non Operasional Lainnya" },
    { kode: "521111", uraian: "Belanja Keperluan Perkantoran" },
  ],
};

const NILAI_SEGMEN_AWAL = {
  kro: "EBA",
  ro: "994",
  komponen: "002",
  sub: "A",
  kode: "522119",
};

function susunKodeAkun(segmen, awalan = AWALAN_AKUN_BAWAAN) {
  const kro = String(segmen.kro || "").trim().toUpperCase();
  const ro = String(segmen.ro || "").trim().toUpperCase();
  const komponen = String(segmen.komponen || "").trim().toUpperCase();
  const sub = String(segmen.sub || "").trim().toUpperCase();
  const kode = String(segmen.kode || "").trim().replace(/\s+/g, "");
  return {
    akun: [awalan, kro, ro, komponen, sub, kode].join("."),
    kegiatan_mak: `2158.${kro}.${ro}`,
    kode_akun: kode,
  };
}

function lengkapiSegmenIsian(isian = {}, awalan = AWALAN_AKUN_BAWAAN) {
  const adaSegmen = ["akun_kro", "akun_ro", "akun_komponen", "akun_sub", "akun_kode"].some(
    (k) => isian[k] !== undefined,
  );
  let kro = NILAI_SEGMEN_AWAL.kro;
  let ro = NILAI_SEGMEN_AWAL.ro;
  let komponen = NILAI_SEGMEN_AWAL.komponen;
  let sub = NILAI_SEGMEN_AWAL.sub;
  let kode = NILAI_SEGMEN_AWAL.kode;

  if (adaSegmen) {
    kro = String(isian.akun_kro ?? "").toUpperCase();
    ro = String(isian.akun_ro ?? "").toUpperCase();
    komponen = String(isian.akun_komponen ?? "").toUpperCase();
    sub = String(isian.akun_sub ?? "").toUpperCase();
    kode = String(isian.akun_kode ?? "").replace(/\s+/g, "");
  } else if (isian.akun) {
    const bagian = String(isian.akun).trim().split(".");
    if (bagian.length >= 9) {
      kro = bagian[4].toUpperCase();
      ro = bagian[5].toUpperCase();
      komponen = bagian[6].toUpperCase();
      sub = bagian[7].toUpperCase();
      kode = bagian[8];
    }
  }

  return {
    akun_kro: kro,
    akun_ro: ro,
    akun_komponen: komponen,
    akun_sub: sub,
    akun_kode: kode,
    ...susunKodeAkun({ kro, ro, komponen, sub, kode }, awalan),
  };
}

const AKUN_BAWAAN = [
  {
    kode: "026.01.WA.2158.EBA.994.002.A.522119",
    uraian: "522119 — Belanja Langganan Daya dan Jasa Lainnya",
  },
];

const APLIKASI_POPULER_BAWAAN = [
  { nama: "Adobe", penyedia: "ADOBE" },
  { nama: "Zoom", penyedia: "Zoom" },
  { nama: "Google", penyedia: "Google" },
  { nama: "Google One", penyedia: "Google One" },
  { nama: "Google Workspace", penyedia: "Google Workspace" },
  { nama: "Open AI", penyedia: "OpenAI OpCo,LLC" },
  { nama: "Canva", penyedia: "CANVA" },
  { nama: "Plaude", penyedia: "Plaude" },
  { nama: "Gemini", penyedia: "Gemini" },
  { nama: "Getcontact", penyedia: "Getcontact" },
];


const PENERIMA_TETAP_BAWAAN = {
  nama: "Siti Nurhabibah. S.Pd.",
  nip: "199509072025212016",
  jabatan: "Penata Layanan Operasional",
};

const REF_BAWAAN = {
  bidang: BIDANG_BAWAAN,
  akun: AKUN_BAWAAN,
  awalanAkun: AWALAN_AKUN_BAWAAN,
  segmenAkun: SEGMEN_AKUN_BAWAAN,
  segmenAkunBawaan: NILAI_SEGMEN_AWAL,
  aplikasiPopuler: APLIKASI_POPULER_BAWAAN,
  periode: ["Bulanan", "Triwulanan", "Semesteran", "Tahunan", "Sekali Bayar"],
  satuan: ["Lisensi", "Akun", "Bulan", "Tahun", "Paket", "Unit"],
  penerimaTetap: PENERIMA_TETAP_BAWAAN,
};

const RINCIAN_KOSONG = {
  uraian: "",
  volume: "1",
  satuan: "Lisensi",
  harga_satuan: "",
  pajak: "",
  keterangan: "",
};

const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const FORM_AWAL = () => {
  const t = hariIni();
  return {
    ...lengkapiSegmenIsian({
      akun_kro: NILAI_SEGMEN_AWAL.kro,
      akun_ro: NILAI_SEGMEN_AWAL.ro,
      akun_komponen: NILAI_SEGMEN_AWAL.komponen,
      akun_sub: NILAI_SEGMEN_AWAL.sub,
      akun_kode: NILAI_SEGMEN_AWAL.kode,
    }),
    nama_aplikasi: "",
    penyedia: "",
    paket: "",
    periode: "Bulanan",
    keperluan: "",
    tanggal_mulai: t,
    tanggal_selesai: t,
    tanggal_bayar: t,
    nomor_spby: "",
    no_bku: "",
    cetak_tanggal_lengkap: false,
    penerima_nama: PENERIMA_TETAP_BAWAAN.nama,
    penerima_nip: PENERIMA_TETAP_BAWAAN.nip,
    penerima_jabatan: PENERIMA_TETAP_BAWAAN.jabatan,
    rincian: [{ ...RINCIAN_KOSONG }],
    lampiran: [],
  };
};

function bacaDraf() {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI_DRAF) || "null");
    if (d && Array.isArray(d.rincian)) {
      const awal = FORM_AWAL();
      const tanggalMulai = d.tanggal_mulai || awal.tanggal_mulai;
      return {
        ...awal,
        ...d,
        ...lengkapiSegmenIsian(d),
        rincian: d.rincian.map((item) => ({ ...RINCIAN_KOSONG, ...item, pajak: "" })),
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: tanggalMulai,
        penerima_nama: PENERIMA_TETAP_BAWAAN.nama,
        penerima_nip: PENERIMA_TETAP_BAWAAN.nip,
        penerima_jabatan: PENERIMA_TETAP_BAWAAN.jabatan,
        lampiran: [],
      };
    }
  } catch {
    // abaikan jika draf rusak
  }
  return FORM_AWAL();
}

const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");

const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl bg-paper/60 hover:bg-paper focus:bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all";

const kelasInputTerkunci =
  "w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-mist text-slate-700 text-sm font-medium cursor-not-allowed outline-none";

function Medan({ label, children, petunjuk, className = "" }) {
  return (
    <div className={`block ${className}`}>
      <span className="block text-xs font-bold text-slate-600 mb-1.5">{label}</span>
      {children}
      {petunjuk && <span className="block text-[11px] text-slate-400 mt-1">{petunjuk}</span>}
    </div>
  );
}

function InputRupiah({ value, onChange }) {
  const tampil = value === "" || value === undefined ? "" : Number(value).toLocaleString("id-ID");
  return (
    <input
      inputMode="numeric"
      className={kelasInput + " tabular-nums"}
      value={tampil}
      onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
    />
  );
}

// Dropdown saran berwarna putih bersih (menggantikan <datalist> bawaan browser yang gelap).
function InputSaranPutih({
  value,
  onChange,
  onSelect,
  daftar = [],
  placeholder = "",
  inputClassName = "",
  dropdownClassName = "left-0 right-0",
  padat = false,
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [modeSemua, setModeSemua] = useState(false);
  const wadahRef = useRef(null);

  useEffect(() => {
    const tutupLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) {
        setTerbuka(false);
      }
    };
    document.addEventListener("mousedown", tutupLuar);
    return () => document.removeEventListener("mousedown", tutupLuar);
  }, []);

  const tersaring = useMemo(() => {
    const k = String(value || "").trim().toLowerCase();
    if (!k || modeSemua) return daftar;
    const cocok = daftar.filter(
      (item) =>
        item.utama.toLowerCase().includes(k) ||
        (item.sub && item.sub.toLowerCase().includes(k)),
    );
    return cocok.length ? cocok : daftar;
  }, [value, daftar, modeSemua]);

  return (
    <div ref={wadahRef} className="relative">
      <div className="relative">
        <input
          className={
            padat
              ? `w-full pl-2.5 pr-6 py-2.5 rounded-xl bg-white hover:bg-paper/40 focus:bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all ${inputClassName}`
              : `${kelasInput} pr-9 ${inputClassName}`
          }
          value={value}
          placeholder={placeholder}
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
          onClick={() => {
            setModeSemua(true);
            setTerbuka((v) => !v);
          }}
          className={`absolute ${padat ? "right-1" : "right-2.5"} top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-navy cursor-pointer`}
        >
          <ChevronDown
            className={`${padat ? "w-3.5 h-3.5" : "w-4 h-4"} transition-transform ${terbuka ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {terbuka && tersaring.length > 0 && (
        <ul
          className={`absolute ${dropdownClassName} z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl bg-white border border-mist shadow-xl py-1.5 divide-y divide-mist/50`}
        >
          {tersaring.map((item, idx) => {
            const aktif = String(value || "").toLowerCase() === item.utama.toLowerCase();
            return (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(item.utama);
                    setTerbuka(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                    aktif ? "bg-brand/10 text-brand" : "bg-white hover:bg-paper text-navy"
                  }`}
                >
                  <span className="block text-sm font-bold leading-snug">{item.utama}</span>
                  {item.sub && (
                    <span className="block text-[11px] font-medium text-slate-500 mt-0.5 leading-snug">
                      {item.sub}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function FormLangganan({ operator }) {
  const { id } = useParams();
  const baru = !id || id === "baru";
  const navigate = useNavigate();
  const admin = operator?.peran === "admin";
  const bendahara = operator?.peran === "bendahara";
  const [ref, setRef] = useState(REF_BAWAAN);
  const [galatMuat, setGalatMuat] = useState("");
  const [form, setForm] = useState(() => (baru ? bacaDraf() : FORM_AWAL()));
  const [tersimpan, setTersimpan] = useState(null);
  const [bidang, setBidang] = useState(operator?.bidang || "");
  const [menyimpan, setMenyimpan] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [galatHitung, setGalatHitung] = useState("");
  const [menghitung, setMenghitung] = useState(false);
  const [membuatPdf, setMembuatPdf] = useState(false);
  const [toast, setToast] = useState(null);
  const urutanHitung = useRef(0);
  const penerimaTetapRef = useRef(PENERIMA_TETAP_BAWAAN);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    apiKwitansi({ url: "api/kwitansi/langganan-aplikasi/referensi" })
      .then((r) => {
        if (r && typeof r === "object") {
          const daftarAplikasi = Array.isArray(r.aplikasiPopuler)
            ? r.aplikasiPopuler
            : APLIKASI_POPULER_BAWAAN;
          const penerimaTetap = r.penerimaTetap?.nama ? r.penerimaTetap : PENERIMA_TETAP_BAWAAN;
          penerimaTetapRef.current = penerimaTetap;
          setRef((lama) => ({
            ...lama,
            ...r,
            aplikasiPopuler: daftarAplikasi.length ? daftarAplikasi : APLIKASI_POPULER_BAWAAN,
            bidang: Array.isArray(r.bidang) && r.bidang.length ? r.bidang : lama.bidang,
            penerimaTetap,
          }));
          setForm((f) => ({
            ...f,
            ...lengkapiSegmenIsian(f, r.awalanAkun || AWALAN_AKUN_BAWAAN),
            penerima_nama: penerimaTetap.nama,
            penerima_nip: penerimaTetap.nip,
            penerima_jabatan: penerimaTetap.jabatan,
          }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (baru) return;
    apiKwitansi({ url: `api/kwitansi/langganan-aplikasi/${id}` })
      .then((b) => {
        const pt = penerimaTetapRef.current || PENERIMA_TETAP_BAWAAN;
        const awal = FORM_AWAL();
        const tanggalMulai = b.isian?.tanggal_mulai || b.isian?.tanggal_bayar || awal.tanggal_mulai;
        setTersimpan(b);
        setBidang(b.bidang);
        setForm({
          ...awal,
          ...b.isian,
          ...lengkapiSegmenIsian(b.isian),
          tanggal_mulai: tanggalMulai,
          tanggal_selesai: tanggalMulai,
          penerima_nama: pt.nama,
          penerima_nip: pt.nip,
          penerima_jabatan: pt.jabatan,
        });
      })
      .catch((e) => setGalatMuat(e.message || "Gagal memuat data langganan aplikasi"));
  }, [id, baru]);

  // Simpan draf tanpa gambar lampiran agar tidak melebihi batas localStorage.
  useEffect(() => {
    if (!baru) return;
    try {
      localStorage.setItem(KUNCI_DRAF, JSON.stringify({ ...form, lampiran: undefined }));
    } catch {
      // abaikan
    }
  }, [form, baru]);

  useEffect(() => {
    const nomor = ++urutanHitung.current;
    const t = setTimeout(async () => {
      setMenghitung(true);
      try {
        const h = await apiKwitansi({
          url: "api/kwitansi/langganan-aplikasi/hitung",
          method: "POST",
          body: { isian: { ...form, lampiran: undefined } },
        });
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
    }, 250);
    return () => clearTimeout(t);
  }, [form]);

  const ubah = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const awalanAkun = ref?.awalanAkun || AWALAN_AKUN_BAWAAN;
  const segmenRef = ref?.segmenAkun || SEGMEN_AKUN_BAWAAN;

  const ubahSegmenAkun = (kolom, nilaiMentah) => {
    const bersih =
      kolom === "kode"
        ? String(nilaiMentah || "").replace(/[^\d]/g, "").slice(0, 6)
        : String(nilaiMentah || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 5);
    setForm((f) => {
      const berikutnya = { ...f, [`akun_${kolom}`]: bersih };
      return {
        ...berikutnya,
        ...susunKodeAkun(
          {
            kro: berikutnya.akun_kro,
            ro: berikutnya.akun_ro,
            komponen: berikutnya.akun_komponen,
            sub: berikutnya.akun_sub,
            kode: berikutnya.akun_kode,
          },
          awalanAkun,
        ),
      };
    });
  };

  const opsiSegmen = useMemo(
    () => ({
      kro: (segmenRef.kro || SEGMEN_AKUN_BAWAAN.kro).map((v) => ({ utama: v })),
      ro: (segmenRef.ro || SEGMEN_AKUN_BAWAAN.ro).map((v) => ({ utama: v })),
      komponen: (segmenRef.komponen || SEGMEN_AKUN_BAWAAN.komponen).map((v) => ({ utama: v })),
      sub: (segmenRef.sub || SEGMEN_AKUN_BAWAAN.sub).map((v) => ({ utama: v })),
      kode: (segmenRef.kode || SEGMEN_AKUN_BAWAAN.kode).map((item) =>
        typeof item === "string" ? { utama: item } : { utama: item.kode, sub: item.uraian },
      ),
    }),
    [segmenRef],
  );

  const uraianKodeTerpilih = useMemo(() => {
    const cocok = opsiSegmen.kode.find((item) => item.utama === form.akun_kode);
    return cocok?.sub || "";
  }, [opsiSegmen.kode, form.akun_kode]);

  const daftarSaranAplikasi = useMemo(
    () =>
      (ref?.aplikasiPopuler || APLIKASI_POPULER_BAWAAN)
        .map((a) => ({
          utama: a.nama,
          sub: [a.penyedia, a.paket].filter(Boolean).join(" • "),
        })),
    [ref],
  );

  const pilihAplikasi = (nama) => {
    const cocok = (ref?.aplikasiPopuler || []).find((a) => a.nama.toLowerCase() === nama.toLowerCase());
    setForm((f) => ({
      ...f,
      nama_aplikasi: nama,
      ...(cocok
        ? {
            penyedia: cocok.penyedia || f.penyedia,
            paket: cocok.paket || f.paket,
          }
        : {}),
    }));
  };

  const ubahRincian = (i, k, v) =>
    setForm((f) => ({
      ...f,
      rincian: f.rincian.map((r, j) => (j === i ? { ...r, [k]: v } : r)),
    }));

  const buatPdf = async () => {
    setMembuatPdf(true);
    try {
      // Bendahara hanya membuka PDF data tersimpan; selain itu pratinjau
      // dari isian form disusun server (angka dihitung ulang di sana).
      if (bendahara && !baru) {
        await bukaPdf({ url: `api/kwitansi/langganan-aplikasi/${id}/pdf` });
      } else {
        await bukaPdf({
          url: "api/kwitansi/langganan-aplikasi/pdf",
          method: "POST",
          body: { isian: form },
        });
      }
      kabari("PDF SPBY & Kwitansi dibuka");
    } catch (e) {
      kabari(e.message || "Gagal membuat PDF", "error");
    } finally {
      setMembuatPdf(false);
    }
  };

  const simpan = async () => {
    setMenyimpan(true);
    try {
      if (baru) {
        await apiKwitansi({
          url: "api/kwitansi/langganan-aplikasi",
          method: "POST",
          body: { isian: form, bidang },
        });
        try {
          localStorage.removeItem(KUNCI_DRAF);
        } catch {
          // abaikan
        }
      } else {
        await apiKwitansi({
          url: `api/kwitansi/langganan-aplikasi/${id}`,
          method: "PUT",
          body: { isian: form },
        });
      }
      navigate(jalur("langganan-aplikasi"));
    } catch (e) {
      kabari(e.message || "Gagal menyimpan", "error");
      setMenyimpan(false);
    }
  };

  const ulangi = () => {
    const pt = ref?.penerimaTetap || PENERIMA_TETAP_BAWAAN;
    const def = ref?.segmenAkunBawaan || NILAI_SEGMEN_AWAL;
    setForm({
      ...FORM_AWAL(),
      ...lengkapiSegmenIsian(
        {
          akun_kro: def.kro,
          akun_ro: def.ro,
          akun_komponen: def.komponen,
          akun_sub: def.sub,
          akun_kode: def.kode,
        },
        awalanAkun,
      ),
      penerima_nama: pt.nama,
      penerima_nip: pt.nip,
      penerima_jabatan: pt.jabatan,
    });
  };

  const daftarBidang = Array.isArray(ref?.bidang) && ref.bidang.length ? ref.bidang : BIDANG_BAWAAN;
  const daftarSatuan = ref?.satuan || REF_BAWAAN.satuan;

  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                to={jalur("langganan-aplikasi")}
                className="p-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-slate-600 transition-all active:scale-95 shadow-2xs"
                title="Kembali ke daftar langganan aplikasi"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-navy tracking-tight truncate">
                  {baru ? "Langganan Aplikasi Baru" : "Ubah Langganan Aplikasi"}
                </h1>
                <p className="text-xs text-slate-500 font-medium truncate">
                  {bidang ? `Bidang ${bidang} • ` : ""}Surat Perintah Bayar (SPBY) Langganan Aplikasi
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
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {galatMuat && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {galatMuat}
          </div>
        )}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            {/* ---------- Data Langganan & Pembebanan ---------- */}
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <div className="grid sm:grid-cols-2 gap-4">
                {admin && (
                  <Medan
                    label="Bidang"
                    className="sm:col-span-2"
                    petunjuk={baru ? undefined : "Bidang tidak bisa diubah setelah disimpan"}
                  >
                    <select
                      className={kelasInput}
                      value={bidang}
                      disabled={!baru}
                      onChange={(e) => setBidang(e.target.value)}
                    >
                      <option value="">— Pilih bidang —</option>
                      {daftarBidang.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </Medan>
                )}

                <div className="sm:col-span-2 rounded-2xl border border-mist bg-paper/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <span className="block text-xs font-bold text-slate-700">Akun</span>
                      <span className="block text-[11px] text-slate-400">
                        Pilih dari daftar atau ketik langsung sesuai kode anggaran
                      </span>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-mist text-[11px] font-bold text-slate-500 tabular-nums">
                      Awalan: {awalanAkun}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-[0.95fr_0.95fr_1.3fr_0.8fr_1.45fr] gap-2 items-start">
                    <div>
                      <InputSaranPutih
                        padat
                        value={form.akun_kro}
                        placeholder="EBA"
                        inputClassName="font-bold uppercase tabular-nums"
                        onChange={(v) => ubahSegmenAkun("kro", v)}
                        onSelect={(v) => ubahSegmenAkun("kro", v)}
                        daftar={opsiSegmen.kro}
                      />
                      <span className="block text-[10px] text-slate-400 mt-1 text-center whitespace-nowrap">
                        EBA / EBC / EBD
                      </span>
                    </div>

                    <div>
                      <InputSaranPutih
                        padat
                        value={form.akun_ro}
                        placeholder="994"
                        inputClassName="font-bold uppercase tabular-nums"
                        onChange={(v) => ubahSegmenAkun("ro", v)}
                        onSelect={(v) => ubahSegmenAkun("ro", v)}
                        daftar={opsiSegmen.ro}
                      />
                      <span className="block text-[10px] text-slate-400 mt-1 text-center whitespace-nowrap">
                        994 / 954 / 955
                      </span>
                    </div>

                    <div>
                      <InputSaranPutih
                        padat
                        value={form.akun_komponen}
                        placeholder="002"
                        inputClassName="font-bold uppercase tabular-nums"
                        onChange={(v) => ubahSegmenAkun("komponen", v)}
                        onSelect={(v) => ubahSegmenAkun("komponen", v)}
                        daftar={opsiSegmen.komponen}
                      />
                      <span className="block text-[10px] text-slate-400 mt-1 text-center whitespace-nowrap">
                        002 / 051 / 022
                      </span>
                    </div>

                    <div>
                      <InputSaranPutih
                        padat
                        value={form.akun_sub}
                        placeholder="A"
                        inputClassName="font-bold uppercase tabular-nums"
                        onChange={(v) => ubahSegmenAkun("sub", v)}
                        onSelect={(v) => ubahSegmenAkun("sub", v)}
                        daftar={opsiSegmen.sub}
                      />
                      <span className="block text-[10px] text-slate-400 mt-1 text-center whitespace-nowrap">
                        A / ZA / ZB
                      </span>
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <InputSaranPutih
                        padat
                        value={form.akun_kode}
                        placeholder="522119"
                        inputClassName="font-bold tabular-nums"
                        dropdownClassName="left-0 right-0 sm:left-auto sm:right-0 sm:w-72"
                        onChange={(v) => ubahSegmenAkun("kode", v)}
                        onSelect={(v) => ubahSegmenAkun("kode", v)}
                        daftar={opsiSegmen.kode}
                      />
                      <span className="block text-[10px] text-slate-400 mt-1 text-center whitespace-nowrap">
                        522119 / 521219
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-mist/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-slate-500 font-semibold shrink-0">Kode lengkap:</span>
                      <code className="px-2 py-0.5 rounded-md bg-white border border-mist text-navy font-bold tabular-nums truncate">
                        {form.akun}
                      </code>
                    </div>
                    {uraianKodeTerpilih && (
                      <span className="text-[11px] font-semibold text-brand truncate">
                        {uraianKodeTerpilih}
                      </span>
                    )}
                  </div>
                </div>

                <Medan
                  label="Nama aplikasi / layanan daring"
                  petunjuk="Ketik bebas atau pilih dari daftar aplikasi"
                >
                  <InputSaranPutih
                    value={form.nama_aplikasi}
                    onChange={(v) => ubah("nama_aplikasi", v)}
                    onSelect={(v) => pilihAplikasi(v)}
                    daftar={daftarSaranAplikasi}
                  />
                </Medan>

                <Medan label="Paket / jenis lisensi">
                  <input
                    className={kelasInput}
                    value={form.paket}
                    onChange={(e) => ubah("paket", e.target.value)}
                  />
                </Medan>

                <Medan label="Penyedia (Kepada di SPBY)" className="sm:col-span-2" petunjuk='Mis. "ADOBE", "OpenAI OpCo,LLC". Kosong = nama aplikasi'>
                  <input
                    className={kelasInput}
                    value={form.penyedia}
                    onChange={(e) => ubah("penyedia", e.target.value)}
                  />
                </Medan>

                <Medan
                  label="Dalam rangka / untuk pembayaran"
                  className="sm:col-span-2"
                  petunjuk='Kosong = otomatis "Biaya Langganan … untuk kebutuhan operasional perkantoran Biro Keuangan dan BMN bulan …, sesuai bukti/faktur terlampir"'
                >
                  <textarea
                    rows={2}
                    className={kelasInput}
                    value={form.keperluan}
                    onChange={(e) => ubah("keperluan", e.target.value)}
                  />
                </Medan>

                <Medan label="Tanggal pembelian">
                  <input
                    type="date"
                    className={kelasInput}
                    value={form.tanggal_mulai}
                    onChange={(e) => {
                      const v = e.target.value;
                      setForm((f) => ({
                        ...f,
                        tanggal_mulai: v,
                        tanggal_selesai: v,
                      }));
                    }}
                  />
                </Medan>

                <Medan label="Tanggal SPBY">
                  <input
                    type="date"
                    className={kelasInput}
                    value={form.tanggal_bayar}
                    onChange={(e) => ubah("tanggal_bayar", e.target.value)}
                  />
                </Medan>

                <Medan label="Nomor SPBY" className="sm:col-span-2" petunjuk="Boleh dikosongkan">
                  <input
                    className={kelasInput}
                    value={form.nomor_spby}
                    onChange={(e) => ubah("nomor_spby", e.target.value)}
                  />
                </Medan>
              </div>
            </section>

            {/* ---------- Kepada / Penerima ---------- */}
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <h2 className="text-base font-extrabold mb-4">Penerima Uang</h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <Medan label="Nama pegawai" petunjuk="Pegawai yang membayarkan langganan; menandatangani kwitansi">
                  <input
                    className={kelasInputTerkunci}
                    value={form.penerima_nama}
                    readOnly
                    disabled
                  />
                </Medan>
                <Medan label="NIP">
                  <input
                    className={kelasInputTerkunci + " tabular-nums"}
                    value={form.penerima_nip}
                    readOnly
                    disabled
                  />
                </Medan>
                <Medan label="Jabatan" className="sm:col-span-2">
                  <input
                    className={kelasInputTerkunci}
                    value={form.penerima_jabatan}
                    readOnly
                    disabled
                  />
                </Medan>
              </div>
            </section>

            {/* ---------- Rincian Biaya ---------- */}
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4 gap-3">
                <h2 className="text-base font-extrabold">Rincian Biaya ({form.rincian.length})</h2>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, rincian: [...f.rincian, { ...RINCIAN_KOSONG }] }))}
                  className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Tambah rincian
                </button>
              </div>

              <div className="space-y-4">
                {form.rincian.map((r, i) => (
                  <div key={i} className="rounded-2xl border border-mist p-4 bg-paper/30">
                    {form.rincian.length > 1 && (
                      <div className="flex items-center justify-end mb-2">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({ ...f, rincian: f.rincian.filter((_, j) => j !== i) }))
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="Hapus item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Medan label="Jumlah / volume">
                          <input
                            inputMode="numeric"
                            className={kelasInput + " tabular-nums"}
                            value={r.volume}
                            onChange={(e) => ubahRincian(i, "volume", e.target.value.replace(/[^\d]/g, ""))}
                          />
                        </Medan>
                        <Medan label="Satuan">
                          <select
                            className={kelasInput}
                            value={r.satuan}
                            onChange={(e) => ubahRincian(i, "satuan", e.target.value)}
                          >
                            {daftarSatuan.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </Medan>
                      </div>

                      <Medan label="Harga satuan (Rp)">
                        <InputRupiah
                          value={r.harga_satuan}
                          onChange={(v) => ubahRincian(i, "harga_satuan", v)}
                        />
                      </Medan>

                      <Medan label="Keterangan" className="sm:col-span-2" petunjuk="Opsional">
                        <input
                          className={kelasInput}
                          value={r.keterangan}
                          onChange={(e) => ubahRincian(i, "keterangan", e.target.value)}
                        />
                      </Medan>
                    </div>
                  </div>
                ))}
              </div>
            </section>

          </div>

          {/* ---------- Pratinjau ---------- */}
          <aside className="lg:sticky lg:top-28 space-y-4">
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <ReceiptText className="w-4 h-4 text-brand" /> Rincian SPBY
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
                  <div className="border-b border-mist pb-3">
                    <p className="text-sm font-bold truncate">
                      {hasil.namaAplikasi}
                      {hasil.paket ? ` (${hasil.paket})` : ""}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      Kepada: {hasil.penyedia || hasil.namaAplikasi} • Penerima uang: {hasil.penerima.nama}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      MAK: {hasil.kegiatanMak} • Kode: {hasil.kodeAkun}
                    </p>
                    <table className="w-full text-xs mt-2">
                      <tbody>
                        {hasil.rincian.map((r, j) => (
                          <tr key={j}>
                            <td className="py-1 text-slate-500">
                              <span className="font-semibold text-navy block">{r.uraian}</span>
                              {r.volume} {r.satuan} × {r.hargaSatuan.toLocaleString("id-ID")}
                              {r.pajak > 0 && ` + pajak ${r.pajak.toLocaleString("id-ID")}`}
                            </td>
                            <td className="py-1 text-right tabular-nums font-semibold whitespace-nowrap align-top">
                              {r.jumlah.toLocaleString("id-ID")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center justify-between bg-paper rounded-2xl px-4 py-3">
                    <span className="text-sm font-bold">Total SPBY</span>
                    <span className="text-lg font-black tabular-nums">{rupiah(hasil.total)}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={buatPdf}
                disabled={membuatPdf || (!(bendahara && !baru) && (!hasil || !!galatHitung))}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
              >
                {membuatPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                Lihat PDF
              </button>
              {!bendahara && (
              <button
                type="button"
                onClick={simpan}
                disabled={
                  !hasil ||
                  !!galatHitung ||
                  menyimpan ||
                  (admin && !bidang) ||
                  tersimpan?.status === "dibatalkan"
                }
                className="mt-2 w-full inline-flex items-center justify-center gap-2 border-2 border-brand text-brand hover:bg-brand hover:text-white disabled:border-slate-300 disabled:text-slate-400 disabled:bg-transparent disabled:cursor-not-allowed px-5 py-2.5 rounded-2xl font-bold text-sm transition-all active:scale-95 cursor-pointer"
              >
                {menyimpan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {baru ? "Simpan ke daftar" : "Simpan perubahan"}
              </button>
              )}
              <p className="text-[11px] text-slate-400 mt-2 text-center">
                Surat Perintah Bayar (SPBY) + Kwitansi
              </p>
            </section>
          </aside>
        </div>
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
