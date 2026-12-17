import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileUp,
  History,
  Info,
  Landmark,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

// =========================================================
// UNGGAH POK & FA DETAIL (KHUSUS ADMIN)
// =========================================================
//
// Desain tampilan halaman Admin untuk mengunggah:
//   1. POK (Petunjuk Operasional Kegiatan) — sumber pagu anggaran asli per MAK.
//   2. FA Detail (Fund Available Detail)   — posisi realisasi, blokir, dan sisa
//                                            dana aktual dari SAKTI.
//
// Masih berupa purwarupa tampilan memakai data contoh (belum terhubung ke
// API/database). Semua angka di bawah adalah contoh, bukan data DIPA asli.

const TAHUN_PILIHAN = ["2027", "2026", "2025"];

const DATA_AKUN_AWAL = [
  {
    id: 1,
    mak: "2158.EBA.994.002.A.521119",
    kodeAkun: "521119",
    uraian: "Belanja Barang Operasional Lainnya",
    sumber: "RM",
    pagu: 180_000_000,
    realisasi: 158_400_000,
    blokir: 5_000_000,
  },
  {
    id: 2,
    mak: "2158.EBA.994.002.A.521811",
    kodeAkun: "521811",
    uraian: "Belanja Barang Persediaan Barang Konsumsi",
    sumber: "RM",
    pagu: 120_000_000,
    realisasi: 74_200_000,
    blokir: 0,
  },
  {
    id: 3,
    mak: "2158.EBA.994.002.A.522119",
    kodeAkun: "522119",
    uraian: "Belanja Langganan Daya dan Jasa Lainnya",
    sumber: "RM",
    pagu: 60_000_000,
    realisasi: 41_400_000,
    blokir: 0,
  },
  {
    id: 4,
    mak: "2158.EBA.994.002.A.522141",
    kodeAkun: "522141",
    uraian: "Belanja Sewa",
    sumber: "PNBP",
    pagu: 45_000_000,
    realisasi: 39_600_000,
    blokir: 0,
  },
  {
    id: 5,
    mak: "2158.EBA.994.002.A.523121",
    kodeAkun: "523121",
    uraian: "Belanja Pemeliharaan Peralatan dan Mesin",
    sumber: "RM",
    pagu: 123_000_000,
    realisasi: 82_460_000,
    blokir: 10_000_000,
  },
  {
    id: 6,
    mak: "2158.EBA.994.002.A.524111",
    kodeAkun: "524111",
    uraian: "Belanja Perjalanan Dinas Biasa",
    sumber: "RM",
    pagu: 640_000_000,
    realisasi: 412_500_000,
    blokir: 30_000_000,
  },
  {
    id: 7,
    mak: "2158.EBA.994.002.A.524113",
    kodeAkun: "524113",
    uraian: "Belanja Perjalanan Dinas Dalam Kota",
    sumber: "PNBP",
    pagu: 182_000_000,
    realisasi: 114_300_000,
    blokir: 0,
  },
];

const RIWAYAT_AWAL = [
  {
    id: 102,
    jenis: "FA",
    berkas: "FA_Detail_BiroKeu_2026-12-14.xlsx",
    tanggalData: "2026-12-14",
    waktuUnggah: "14 Des 2026, 09.15",
    oleh: "Admin Biro",
    baris: 7,
    total: 922_860_000,
    status: "Aktif",
  },
  {
    id: 101,
    jenis: "POK",
    berkas: "POK_Revisi2_TA2026_SAKTI.xlsx",
    tanggalData: "2026-12-01",
    waktuUnggah: "1 Des 2026, 14.30",
    oleh: "Admin Biro",
    baris: 7,
    total: 1_350_000_000,
    status: "Aktif",
  },
  {
    id: 100,
    jenis: "POK",
    berkas: "POK_Awal_TA2026_SAKTI.xlsx",
    tanggalData: "2026-01-12",
    waktuUnggah: "12 Jan 2026, 10.05",
    oleh: "Admin Biro",
    baris: 7,
    total: 1_290_000_000,
    status: "Arsip",
  },
];

const kelasKartu = "bg-white rounded-3xl border border-mist shadow-2xs p-5";
const kelasInput =
  "w-full rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/10 transition-all";

const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const persen = (a, b) => (b > 0 ? (a / b) * 100 : 0);
const fmtPersen = (p) => `${p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function singkat(n) {
  const v = Number(n) || 0;
  const f = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  if (v >= 1e9) return `${f(v / 1e9)} M`;
  if (v >= 1e6) return `${f(v / 1e6)} jt`;
  if (v >= 1e3) return `${f(v / 1e3)} rb`;
  return String(v);
}

function ukuranBerkas(byte) {
  const b = Number(byte) || 0;
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

function waktuSekarangLabel() {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

const warnaBatang = (p) => (p >= 90 ? "bg-rose-500" : p >= 75 ? "bg-amber-600" : "bg-brand");

function BatangSerapan({ nilai }) {
  const p = Math.min(100, Math.max(0, nilai));
  return (
    <div className="h-2 w-20 rounded-full bg-mist overflow-hidden mx-auto" role="presentation">
      <div className={`h-full rounded-full ${warnaBatang(p)}`} style={{ width: `${p}%` }} />
    </div>
  );
}

export default function UnggahPok({ operator }) {
  const [tahun, setTahun] = useState("2026");
  const [tab, setTab] = useState("rincian"); // "rincian" | "riwayat"
  const [cari, setCari] = useState("");
  const [filterSumber, setFilterSumber] = useState("semua");
  const [filterStatus, setFilterStatus] = useState("semua");

  const [berkasPok, setBerkasPok] = useState(null);
  const [modePok, setModePok] = useState("perbarui");
  const [berkasFa, setBerkasFa] = useState(null);
  const [tanggalFa, setTanggalFa] = useState(() => hariIni());

  const [daftarAkun] = useState(DATA_AKUN_AWAL);
  const [riwayat, setRiwayat] = useState(RIWAYAT_AWAL);
  const [kabar, setKabar] = useState(null); // { teks, jenis }

  const refInputPok = useRef(null);
  const refInputFa = useRef(null);

  const tampilKabar = (teks, jenis = "sukses") => {
    setKabar({ teks, jenis });
  };

  const ringkas = useMemo(() => {
    const pagu = daftarAkun.reduce((a, x) => a + x.pagu, 0);
    const realisasi = daftarAkun.reduce((a, x) => a + x.realisasi, 0);
    const blokir = daftarAkun.reduce((a, x) => a + x.blokir, 0);
    const sisa = Math.max(0, pagu - realisasi - blokir);
    return { pagu, realisasi, blokir, sisa };
  }, [daftarAkun]);

  const akunTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftarAkun.filter((item) => {
      if (filterSumber !== "semua" && item.sumber !== filterSumber) return false;
      const p = persen(item.realisasi + item.blokir, item.pagu);
      if (filterStatus === "kritis" && p < 85) return false;
      if (filterStatus === "aman" && p >= 85) return false;
      if (!q) return true;
      return `${item.mak} ${item.kodeAkun} ${item.uraian} ${item.sumber}`.toLowerCase().includes(q);
    });
  }, [daftarAkun, cari, filterSumber, filterStatus]);

  const pokAktif = riwayat.find((r) => r.jenis === "POK" && r.status === "Aktif");
  const faAktif = riwayat.find((r) => r.jenis === "FA" && r.status === "Aktif");
  const modePratinjauBukanAdmin = operator?.peran !== "admin";

  const pilihBerkas = (jenis, fileList) => {
    const f = fileList?.[0];
    if (!f) return;
    const sah = /\.(xlsx|xls|csv)$/i.test(f.name);
    if (!sah) {
      tampilKabar("Format berkas harus Excel (.xlsx / .xls) atau CSV (.csv).", "galat");
      return;
    }
    const info = { nama: f.name, ukuran: f.size };
    if (jenis === "POK") setBerkasPok(info);
    else setBerkasFa(info);
    setKabar(null);
  };

  const unggahSimulasi = (jenis) => {
    const berkas = jenis === "POK" ? berkasPok : berkasFa;
    if (!berkas) return;

    const entriBaru = {
      id: Date.now(),
      jenis,
      berkas: berkas.nama,
      tanggalData: jenis === "FA" ? tanggalFa : hariIni(),
      waktuUnggah: waktuSekarangLabel(),
      oleh: operator?.nama || "Admin Biro",
      baris: daftarAkun.length,
      total: jenis === "POK" ? ringkas.pagu : ringkas.realisasi,
      status: "Aktif",
    };

    setRiwayat((lama) => [
      entriBaru,
      ...lama.map((r) => (r.jenis === jenis && r.status === "Aktif" ? { ...r, status: "Arsip" } : r)),
    ]);

    if (jenis === "POK") {
      setBerkasPok(null);
      if (refInputPok.current) refInputPok.current.value = "";
      tampilKabar(`Pratinjau: berkas POK "${berkas.nama}" dicatat ke riwayat TA ${tahun}.`);
    } else {
      setBerkasFa(null);
      if (refInputFa.current) refInputFa.current.value = "";
      tampilKabar(`Pratinjau: berkas FA Detail "${berkas.nama}" dicatat ke riwayat TA ${tahun}.`);
    }
  };

  const hapusRiwayat = (item) => {
    if (!window.confirm(`Hapus riwayat unggahan "${item.berkas}"?`)) return;
    setRiwayat((lama) => lama.filter((r) => r.id !== item.id));
    tampilKabar(`Riwayat "${item.berkas}" dihapus.`);
  };

  const pReal = persen(ringkas.realisasi, ringkas.pagu);
  const pBlokir = persen(ringkas.blokir, ringkas.pagu);
  const pSisa = persen(ringkas.sisa, ringkas.pagu);

  return (
    <Halaman tahun={tahun} onGantiTahun={setTahun}>
      {modePratinjauBukanAdmin && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Mode pratinjau desain Admin (memakai data contoh). Nanti saat sudah terhubung ke server, halaman ini
            hanya bisa dibuka oleh akun dengan peran Admin.
          </span>
        </div>
      )}

      {/* Pemberitahuan pratinjau / hasil aksi */}
      {kabar && (
        <div
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            kabar.jenis === "galat"
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-700"
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {kabar.jenis === "galat" ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{kabar.teks}</span>
          </div>
          <button
            type="button"
            onClick={() => setKabar(null)}
            aria-label="Tutup pemberitahuan"
            className="p-1 rounded-lg hover:bg-white/60 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Ringkasan Pagu & Ketersediaan Dana */}
      <section aria-label="Ringkasan anggaran">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className="text-sm font-extrabold">Ringkasan Anggaran TA {tahun}</h2>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
            <Info className="w-3 h-3" /> Data contoh (tampilan)
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            ["Total Pagu (POK)", ringkas.pagu, `${daftarAkun.length} akun terdaftar`, "text-navy"],
            ["Realisasi (FA Detail)", ringkas.realisasi, `${fmtPersen(pReal)} terserap`, "text-brand"],
            ["Blokir / Komitmen", ringkas.blokir, `${fmtPersen(pBlokir)} dari pagu`, "text-amber-700"],
            ["Sisa Pagu (FA)", ringkas.sisa, `${fmtPersen(pSisa)} tersedia`, "text-emerald-700"],
          ].map(([label, nilai, ket, warna]) => (
            <div key={label} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">{label}</p>
              <p className={`text-base sm:text-xl font-black tabular-nums mt-1 truncate ${warna}`} title={rupiah(nilai)}>
                Rp {singkat(nilai)}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">{rupiah(nilai)}</p>
              <p className="text-[11px] text-slate-400 truncate">{ket}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dua Kartu Unggah: POK & FA Detail */}
      <section className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Kartu 1: Unggah POK */}
        <div className={`${kelasKartu} flex flex-col justify-between gap-4 min-w-0`}>
          <div className="space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-brand shrink-0" />
                  <h2 className="text-sm font-extrabold truncate">Unggah POK</h2>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Petunjuk Operasional Kegiatan dari SAKTI (struktur MAK &amp; pagu revisi).
                </p>
              </div>
              <span
                className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
                  pokAktif
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {pokAktif ? "Terunggah" : "Belum ada"}
              </span>
            </div>

            {pokAktif && (
              <div className="rounded-2xl bg-paper border border-mist px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-navy truncate">{pokAktif.berkas}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Diunggah {pokAktif.waktuUnggah} • {pokAktif.baris} akun
                  </p>
                </div>
                <span className="text-[11px] font-extrabold text-navy tabular-nums shrink-0">
                  Rp {singkat(pokAktif.total)}
                </span>
              </div>
            )}

            <AreaUnggah
              inputRef={refInputPok}
              berkas={berkasPok}
              label="Pilih atau letakkan berkas POK (.xlsx / .xls / .csv)"
              onPilih={(files) => pilihBerkas("POK", files)}
              onHapus={() => {
                setBerkasPok(null);
                if (refInputPok.current) refInputPok.current.value = "";
              }}
            />

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="mode-pok">
                Mode unggah POK
              </label>
              <select
                id="mode-pok"
                value={modePok}
                onChange={(e) => setModePok(e.target.value)}
                className={kelasInput}
              >
                <option value="perbarui">Perbarui pagu aktif TA {tahun} (arsipkan sebelumnya)</option>
                <option value="revisi">Simpan sebagai revisi DIPA/POK baru</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={!berkasPok}
            onClick={() => unggahSimulasi("POK")}
            className="w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Unggah POK TA {tahun}
          </button>
        </div>

        {/* Kartu 2: Unggah FA Detail */}
        <div className={`${kelasKartu} flex flex-col justify-between gap-4 min-w-0`}>
          <div className="space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileUp className="w-4 h-4 text-brand shrink-0" />
                  <h2 className="text-sm font-extrabold truncate">Unggah FA Detail</h2>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Fund Available Detail dari SAKTI (realisasi, blokir, dan sisa dana aktual).
                </p>
              </div>
              <span
                className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
                  faAktif
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {faAktif ? "Terunggah" : "Belum ada"}
              </span>
            </div>

            {faAktif && (
              <div className="rounded-2xl bg-paper border border-mist px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-navy truncate">{faAktif.berkas}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Posisi {faAktif.tanggalData} • diunggah {faAktif.waktuUnggah}
                  </p>
                </div>
                <span className="text-[11px] font-extrabold text-brand tabular-nums shrink-0">
                  Rp {singkat(faAktif.total)}
                </span>
              </div>
            )}

            <AreaUnggah
              inputRef={refInputFa}
              berkas={berkasFa}
              label="Pilih atau letakkan berkas FA Detail (.xlsx / .xls / .csv)"
              onPilih={(files) => pilihBerkas("FA", files)}
              onHapus={() => {
                setBerkasFa(null);
                if (refInputFa.current) refInputFa.current.value = "";
              }}
            />

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5" htmlFor="tgl-fa">
                Tanggal posisi data SAKTI
              </label>
              <input
                id="tgl-fa"
                type="date"
                value={tanggalFa}
                onChange={(e) => setTanggalFa(e.target.value)}
                className={kelasInput}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!berkasFa}
            onClick={() => unggahSimulasi("FA")}
            className="w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Unggah FA Detail
          </button>
        </div>
      </section>

      {/* Pratinjau Tabel Data & Riwayat Unggahan */}
      <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-mist space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-2xl bg-paper p-1 border border-mist" role="tablist">
              {[
                ["rincian", "Rincian Akun (POK & FA)", Landmark],
                ["riwayat", `Riwayat Unggahan (${riwayat.length})`, History],
              ].map(([kode, label, Ikon]) => {
                const aktif = tab === kode;
                return (
                  <button
                    key={kode}
                    type="button"
                    role="tab"
                    aria-selected={aktif}
                    onClick={() => setTab(kode)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      aktif ? "bg-navy text-white shadow-2xs" : "text-slate-600 hover:text-navy"
                    }`}
                  >
                    <Ikon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-semibold text-slate-400">
              {tab === "rincian"
                ? `Menampilkan ${akunTersaring.length} dari ${daftarAkun.length} akun`
                : `Total ${riwayat.length} berkas tercatat`}
            </span>
          </div>

          {tab === "rincian" && (
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2.5">
              <div className="relative min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari kode MAK, akun, atau uraian…"
                  className={`${kelasInput} pl-10`}
                />
              </div>
              <select
                aria-label="Saring sumber dana"
                value={filterSumber}
                onChange={(e) => setFilterSumber(e.target.value)}
                className="rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand"
              >
                <option value="semua">Semua sumber dana</option>
                <option value="RM">RM</option>
                <option value="PNBP">PNBP</option>
              </select>
              <select
                aria-label="Saring status serapan"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-white focus:border-brand"
              >
                <option value="semua">Semua kondisi</option>
                <option value="kritis">Hampir habis (≥ 85%)</option>
                <option value="aman">Aman (&lt; 85%)</option>
              </select>
            </div>
          )}
        </div>

        {tab === "rincian" ? (
          akunTersaring.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400 font-semibold">
              Tidak ada akun yang cocok dengan saringan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[780px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                    <th className="py-3 px-4 font-bold">KODE MAK</th>
                    <th className="py-3 px-4 font-bold col-nama">URAIAN AKUN</th>
                    <th className="py-3 px-4 font-bold">SUMBER</th>
                    <th className="py-3 px-4 font-bold">PAGU (POK)</th>
                    <th className="py-3 px-4 font-bold">REALISASI</th>
                    <th className="py-3 px-4 font-bold">BLOKIR</th>
                    <th className="py-3 px-4 font-bold">SISA PAGU</th>
                    <th className="py-3 px-4 font-bold">SERAPAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/70">
                  {akunTersaring.map((item) => {
                    const sisa = Math.max(0, item.pagu - item.realisasi - item.blokir);
                    const p = persen(item.realisasi + item.blokir, item.pagu);
                    return (
                      <tr key={item.id} className="hover:bg-paper/50 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-bold text-navy whitespace-nowrap tabular-nums">
                          {item.mak}
                        </td>
                        <td className="py-3 px-4 col-nama">
                          <span className="font-bold text-navy block">{item.uraian}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums">Akun {item.kodeAkun}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                              item.sumber === "RM"
                                ? "bg-brand/10 text-brand"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {item.sumber}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-navy tabular-nums whitespace-nowrap">
                          {rupiah(item.pagu)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {rupiah(item.realisasi)}
                        </td>
                        <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                          {item.blokir > 0 ? rupiah(item.blokir) : "-"}
                        </td>
                        <td
                          className={`py-3 px-4 font-extrabold tabular-nums whitespace-nowrap ${
                            p >= 90 ? "text-rose-600" : p >= 75 ? "text-amber-700" : "text-emerald-700"
                          }`}
                        >
                          {rupiah(sisa)}
                        </td>
                        <td className="py-3 px-4">
                          <BatangSerapan nilai={p} />
                          <span
                            className={`block text-[11px] font-bold tabular-nums mt-1 ${
                              p >= 90 ? "text-rose-600" : "text-slate-500"
                            }`}
                          >
                            {fmtPersen(p)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : riwayat.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400 font-semibold">
            Belum ada berkas POK atau FA Detail yang diunggah.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                  <th className="py-3 px-4 font-bold">JENIS</th>
                  <th className="py-3 px-4 font-bold col-nama">BERKAS</th>
                  <th className="py-3 px-4 font-bold">POSISI DATA</th>
                  <th className="py-3 px-4 font-bold">DIUNGGAH</th>
                  <th className="py-3 px-4 font-bold">BARIS</th>
                  <th className="py-3 px-4 font-bold">TOTAL NOMINAL</th>
                  <th className="py-3 px-4 font-bold">STATUS</th>
                  <th className="py-3 px-4 font-bold">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist/70">
                {riwayat.map((r) => (
                  <tr key={r.id} className="hover:bg-paper/50 transition-colors">
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                          r.jenis === "POK" ? "bg-navy text-white" : "bg-brand/10 text-brand"
                        }`}
                      >
                        {r.jenis === "POK" ? "POK" : "FA Detail"}
                      </span>
                    </td>
                    <td className="py-3 px-4 col-nama">
                      <span className="font-bold text-navy block truncate max-w-xs">{r.berkas}</span>
                      <span className="text-[11px] text-slate-400">Oleh {r.oleh}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                      {r.tanggalData}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {r.waktuUnggah}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold tabular-nums">{r.baris}</td>
                    <td className="py-3 px-4 font-bold text-navy tabular-nums whitespace-nowrap">
                      {rupiah(r.total)}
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
                      <button
                        type="button"
                        onClick={() => hapusRiwayat(r)}
                        title="Hapus riwayat"
                        aria-label={`Hapus riwayat ${r.berkas}`}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Catatan alur integrasi */}
      <div className="rounded-2xl border border-mist bg-white px-4 py-3 text-xs text-slate-500 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Data POK dan FA Detail yang diunggah di halaman ini nantinya menjadi sumber resmi untuk pembagian akun
          anggaran per bagian serta perhitungan sisa pagu asli di halaman Operator dan PPK.
        </p>
      </div>
    </Halaman>
  );
}

function AreaUnggah({ inputRef, berkas, label, onPilih, onHapus }) {
  const [seret, setSeret] = useState(false);

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => onPilih(e.target.files)}
      />

      {berkas ? (
        <div className="rounded-2xl border border-brand/40 bg-brand/5 px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-navy truncate">{berkas.nama}</p>
              <p className="text-[11px] text-slate-500 tabular-nums">{ukuranBerkas(berkas.ukuran)} • siap diunggah</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onHapus}
            aria-label="Batalkan pilihan berkas"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => setSeret(false)}
          onDrop={(e) => {
            e.preventDefault();
            setSeret(false);
            onPilih(e.dataTransfer.files);
          }}
          className={`w-full rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors cursor-pointer ${
            seret
              ? "border-brand bg-brand/5"
              : "border-mist bg-paper/50 hover:border-brand/50 hover:bg-paper"
          }`}
        >
          <Upload className="w-6 h-6 mx-auto text-brand mb-2" />
          <span className="block text-xs font-bold text-navy">{label}</span>
          <span className="block text-[11px] text-slate-400 mt-1">Maksimal 10 MB • ekspor langsung dari SAKTI</span>
        </button>
      )}
    </div>
  );
}

function Halaman({ tahun, onGantiTahun, children }) {
  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:h-20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="w-6 h-6 text-brand shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">Unggah POK &amp; FA Detail</h1>
              <p className="text-xs text-slate-500 font-medium truncate">
                Unggah data pagu anggaran (POK) dan ketersediaan dana aktual (FA Detail) dari SAKTI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="pilih-tahun-pok" className="text-xs font-bold text-slate-500">
              TA
            </label>
            <select
              id="pilih-tahun-pok"
              value={tahun}
              onChange={(e) => onGantiTahun(e.target.value)}
              className="rounded-xl border border-mist bg-paper px-3 py-2 text-sm font-bold text-navy outline-none focus:border-brand tabular-nums"
            >
              {TAHUN_PILIHAN.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">{children}</main>
    </div>
  );
}
