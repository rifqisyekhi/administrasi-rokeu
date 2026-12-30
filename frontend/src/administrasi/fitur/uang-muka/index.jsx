// Fitur Uang Muka Multi-Kegiatan (ala SAKTI): satu pengajuan bisa berisi
// beberapa kegiatan, tiap kegiatan beberapa rincian DP ke akun MAK berbeda,
// cek sisa pagu per akun, alur PPK & Bendahara, serta tautan SPJ
// pertanggungjawaban. Kegiatan = subkomponen dari pagu yang diisi admin; selama
// pagu bidang belum diisi, operator memilih akun dari daftar umum.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle2,
  Link2,
  Loader2,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Unlink,
  XCircle,
} from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { angka, hariIni, kelasInput, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { Halaman, InputRupiah, KartuRingkas, Medan, PesanGalat, Toast } from "../../bersama/Komponen";
import { konfirmasi, mintaIsian } from "../../bersama/Dialog";
import InputTanggal from "../../bersama/InputTanggal";
import { akunDalamUm, labelAkun, usePagu } from "../../bersama/pagu";

const ALAMAT = "api/kwitansi/uang-muka";
// Angka uji: satu pengajuan per akun maksimal 50% dari total pagu akun (bukan
// sisa pagu). Sama dengan BATAS_UANG_MUKA di features/fitur/uang-muka/rute.js.
const BATAS_UANG_MUKA = 0.5;
const persenBatas = `${BATAS_UANG_MUKA * 100}%`;

const JENIS_BELANJA = [
  "Konsumsi",
  "Fotokopi",
  "Peralatan Kantor",
  "Langganan Aplikasi",
  "Honor Tim / Narasumber",
  "Pemeliharaan Komputer",
  "Servis Kendaraan",
  "BBM Kepala Biro",
  "Perjalanan Dinas",
  "SPBY Manual",
];

const STATUS_PPK = {
  belum: ["Belum diajukan", "bg-slate-100 text-slate-600 border border-slate-200"],
  diajukan: ["Menunggu PPK", "bg-amber-50 text-amber-700 border border-amber-200"],
  disetujui: ["Disetujui PPK", "bg-emerald-50 text-emerald-700 border border-emerald-200"],
  dikembalikan: ["Dikembalikan PPK", "bg-rose-50 text-rose-700 border border-rose-200"],
};

const LABEL_STATUS = {
  draft: ["Draf", "bg-slate-100 text-slate-700 border border-slate-200"],
  diajukan: ["Menunggu PPK", "bg-amber-50 text-amber-700 border border-amber-200"],
  disetujui: ["Disetujui PPK", "bg-emerald-50 text-emerald-700 border border-emerald-200"],
  cair: ["Cair", "bg-brand/10 text-brand border border-brand/25"],
  dikembalikan: ["Dikembalikan", "bg-rose-50 text-rose-700 border border-rose-200"],
  selesai: ["Selesai", "bg-emerald-50 text-emerald-700 border border-emerald-200"],
};

const kelasLabel = "inline-flex items-center text-[11px] font-bold px-2.5 py-0.5 rounded-lg whitespace-nowrap";

function rincianDari(d) {
  if (Array.isArray(d?.rincian) && d.rincian.length) {
    return d.rincian.map((r) => ({
      kegiatan: String(r.subkomponen || ""),
      kode_akun: String(r.kode_akun || d.kode_akun || ""),
      jenis: String(r.jenis || ""),
      uraian: String(r.uraian || ""),
      nominal: String(Number(r.nominal) || 0),
    }));
  }
  return [
    {
      kegiatan: String(d?.subkomponen || ""),
      kode_akun: String(d?.kode_akun || ""),
      jenis: "",
      uraian: "",
      nominal: String(Number(d?.nominal) || 0),
    },
  ];
}

function sumberDari(d) {
  if (d?.sumber_dana === "PNBP") return "PNBP";
  if (Array.isArray(d?.rincian) && d.rincian[0]?.sumber_dana === "PNBP") return "PNBP";
  return "RM";
}

function totalRincian(rincian) {
  return (rincian || []).reduce((a, r) => a + (Number(angka(r.nominal)) || 0), 0);
}

const barisKosong = (kodeAkun = "") => ({ kode_akun: kodeAkun, jenis: JENIS_BELANJA[0], uraian: "", nominal: "" });
const labelBaris = (r) => labelAkun({ subkomponen: r.kegiatan, kode_akun: r.kode_akun });

// Rincian datar (tiap baris membawa kode kegiatan) menjadi blok per kegiatan,
// urutan kemunculan dipertahankan. Data lama tanpa kode = satu blok kosong.
function kelompokKegiatan(rincian) {
  const blok = [];
  for (const { kegiatan = "", ...r } of rincian) {
    const ada = blok.find((b) => b.kode === kegiatan);
    if (ada) ada.rincian.push(r);
    else blok.push({ kode: kegiatan, rincian: [r] });
  }
  return blok.length ? blok : [{ kode: "", rincian: [barisKosong()] }];
}

function NamaKegiatan({ kode, nama }) {
  if (!kode) return <span className="text-slate-400 font-medium">-</span>;
  return (
    <>
      <span className="block font-mono text-[11px] font-bold text-navy break-all">{kode}</span>
      {nama && <span className="block text-[11px] font-semibold text-slate-500 mt-0.5 break-words">{nama}</span>}
    </>
  );
}

function LabelSumber({ sumber }) {
  const s = sumber === "PNBP" ? "PNBP" : "RM";
  return (
    <span
      className={`${kelasLabel} border ${
        s === "RM" ? "bg-brand/10 text-brand border-brand/25" : "bg-emerald-50 text-emerald-700 border-emerald-200"
      }`}
    >
      {s}
    </span>
  );
}

function JudulBagian({ nomor, judul, sub, kanan }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-mist/70">
      <div className="flex items-start gap-3 min-w-0">
        <span className="w-7 h-7 rounded-lg bg-navy text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
          {nomor}
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-navy leading-snug">{judul}</h2>
          {sub && <p className="text-xs text-slate-500 font-medium mt-0.5">{sub}</p>}
        </div>
      </div>
      {kanan}
    </div>
  );
}

function infoMenunggu(d) {
  if (!d) return "";
  if (d.status === "draft") return "Menunggu Operator mengajukan ke PPK";
  if (d.status === "dikembalikan") return "Menunggu Operator merevisi dan mengajukan ulang";
  if (d.status === "diajukan") return "Sedang menunggu pemeriksaan PPK";
  if (d.status === "disetujui") return "Sedang menunggu pencairan oleh Bendahara";
  if (d.status === "cair") {
    if (!d.jumlah_spj) return "Siap dipakai — menunggu Operator menghubungkan SPJ";
    const belumSetuju = d.spj?.some((s) => s.status_ppk !== "disetujui");
    return belumSetuju
      ? "Sedang menunggu PPK menyetujui seluruh SPJ terhubung"
      : "Sedang menunggu Bendahara menyelesaikan pertanggungjawaban";
  }
  if (d.status === "selesai") return "Selesai — seluruh pertanggungjawaban beres";
  return "";
}

// Alasan langkah berikutnya belum bisa dikerjakan; kosong = sudah gilirannya.
function belumBisa(d) {
  const { status } = d;
  const awal = {
    draft: "Operator belum mengajukan uang muka ini ke PPK.",
    dikembalikan: "Dikembalikan PPK, tunggu Operator memperbaiki dan mengajukan ulang.",
  }[status];
  const cair = awal || (status === "diajukan" ? "Tunggu PPK menyetujui uang muka ini dulu." : "");
  const spj = d.spj || [];
  return {
    setujui: awal || (d.ajuan_sendiri ? "Anda yang mengajukan, jadi harus disetujui PPK lain." : ""),
    cair,
    hubungkan: cair || (status === "disetujui" ? "Tunggu Bendahara mencairkan uang muka ini dulu." : ""),
    selesai: !spj.length
      ? "Operator belum membuat SPJ untuk uang muka ini."
      : spj.some((s) => s.status_ppk === "dikembalikan")
        ? "Ada SPJ yang dikembalikan PPK, tunggu Operator memperbaikinya."
        : spj.some((s) => s.status_ppk === "diajukan")
          ? "Tunggu PPK menyetujui SPJ-nya dulu."
          : spj.some((s) => s.status_ppk !== "disetujui")
            ? "Operator belum mengajukan SPJ-nya ke PPK."
            : "",
  };
}

function CatatanTunggu({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="flex items-start gap-1.5 text-xs font-semibold text-amber-700">
      <Lock className="w-3.5 h-3.5 mt-px shrink-0" /> {children}
    </p>
  );
}

const TERKUNCI = "disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:cursor-not-allowed";

export default function UangMuka(sesi) {
  return (
    <Routes>
      <Route index element={<Daftar {...sesi} />} />
      <Route path=":id" element={<FormDetail {...sesi} />} />
    </Routes>
  );
}

function Daftar({ operator }) {
  const [daftar, setDaftar] = useState(null);
  const [tahun, setTahun] = useState(hariIni().slice(0, 4));
  const [cari, setCari] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [galat, setGalat] = useState("");

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `${ALAMAT}?tahun=${tahun}` })
      .then((r) => !usang && (setDaftar(Array.isArray(r) ? r : []), setGalat("")))
      .catch((e) => !usang && (setDaftar([]), setGalat(e.message || "Gagal memuat uang muka")));
    return () => {
      usang = true;
    };
  }, [tahun]);

  const semua = useMemo(() => daftar || [], [daftar]);

  const q = cari.trim().toLowerCase();
  const tersaring = useMemo(
    () =>
      semua.filter((d) => {
        if (statusFilter && d.status !== statusFilter) return false;
        if (!q) return true;
        const baris = rincianDari(d);
        return [
          d.keperluan,
          d.bidang,
          sumberDari(d),
          d.kode_akun,
          ...baris.map((r) => `${r.kegiatan} ${r.kode_akun} ${r.jenis} ${r.uraian}`),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      }),
    [semua, statusFilter, q],
  );

  const totalNominal = semua.reduce((a, d) => a + Number(d.nominal || 0), 0);
  const totalSpj = semua.reduce((a, d) => a + Number(d.total_spj || 0), 0);
  const menungguPpk = semua.filter((d) => d.status === "diajukan").length;
  const tampilBidang = operator.peran !== "operator";

  return (
    <Halaman
      judul="Uang Muka"
      keterangan="Ajukan uang muka ke PPK dan hubungkan SPJ pertanggungjawabannya"
    >
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Jumlah pengajuan", semua.length],
            ["Menunggu PPK", menungguPpk],
            ["Total uang muka", rupiah(totalNominal)],
            ["Total SPJ terhubung", rupiah(totalSpj)],
          ]}
        />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-2.5 items-center">
            <label className="relative min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className={`${kelasSaring} w-full pl-10`}
                placeholder="Cari kegiatan, akun, bidang, atau uraian…"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
            </label>
            <select className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)}>
              {[2027, 2026, 2025].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select className={kelasSaring} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Semua status</option>
              {Object.entries(LABEL_STATUS).map(([k, [lbl]]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            {operator.peran === "operator" && (
              <Link
                to={jalur("uang-muka", "baru")}
                className="inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-2xs transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" /> Ajukan Uang Muka
              </Link>
            )}
          </div>

          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!daftar ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 text-brand animate-spin" />
            </div>
          ) : !tersaring.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">
              {semua.length ? "Tidak ada uang muka yang cocok dengan pencarian." : "Belum ada pengajuan uang muka."}
            </p>
          ) : (
            <>
              {/* Tampilan kartu di HP (375px tanpa geser samping) */}
              <div className="md:hidden divide-y divide-mist/70">
                {tersaring.map((d, idx) => {
                  const [lbl, cls] = LABEL_STATUS[d.status] || LABEL_STATUS.draft;
                  const siapDipakai = d.status === "cair" && Number(d.jumlah_spj || 0) === 0;
                  const selisih = Number(d.total_spj || 0) - Number(d.nominal || 0);
                  const baris = rincianDari(d);
                  return (
                    <div key={d.id} className={`p-4 space-y-3 ${siapDipakai ? "bg-emerald-50/35" : ""}`}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold text-slate-400 tabular-nums">#{idx + 1}</span>
                          {tampilBidang && (
                            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-paper border border-mist text-navy">
                              {d.bidang}
                            </span>
                          )}
                          <LabelSumber sumber={sumberDari(d)} />
                          <span className={`${kelasLabel} ${cls}`}>{lbl}</span>
                        </div>
                        <p className="text-sm font-extrabold text-navy mt-1.5 break-words">{d.keperluan}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {tgl(d.tanggal)} • {baris.length} rincian akun
                        </p>
                      </div>

                      <div className="rounded-xl border border-mist bg-paper/50 divide-y divide-mist/60">
                        {baris.map((r, j) => (
                          <div key={j} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0 truncate">
                              <span className="font-mono font-bold text-navy">{labelBaris(r)}</span>
                              {r.jenis && <span className="text-slate-600"> · {r.jenis}</span>}
                            </div>
                            <span className="font-bold text-navy tabular-nums shrink-0">{rupiah(r.nominal)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-end justify-between gap-3 pt-1">
                        <div className="min-w-0">
                          <span className="text-[11px] text-slate-500 block">Total Uang Muka</span>
                          <span className="text-sm font-black text-navy tabular-nums">{rupiah(d.nominal)}</span>
                          {siapDipakai ? (
                            <span className="block text-[11px] font-bold text-emerald-700 mt-0.5">Siap dipakai</span>
                          ) : Number(d.jumlah_spj || 0) > 0 ? (
                            <span className="block text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {d.jumlah_spj} SPJ ({rupiah(d.total_spj)}) •{" "}
                              <strong className={selisih > 0 ? "text-amber-700" : selisih < 0 ? "text-emerald-700" : "text-slate-600"}>
                                {selisih > 0 ? `Kurang ${rupiah(selisih)}` : selisih < 0 ? `Sisa ${rupiah(-selisih)}` : "Nihil"}
                              </strong>
                            </span>
                          ) : null}
                        </div>
                        <Link
                          to={jalur("uang-muka", d.id)}
                          className="py-2 px-3.5 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold text-navy shrink-0"
                        >
                          Buka
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tampilan tabel di laptop/tablet (table-fixed, tanpa scroll samping) */}
              <div className="hidden md:block">
                <table className="w-full text-sm table-fixed">
                  <thead>
                    <tr className="text-slate-500 border-b border-mist bg-paper/50">
                      <th className="py-3 px-2 font-bold w-10">No</th>
                      <th className="py-3 px-3 font-bold col-nama">Kegiatan &amp; rincian akun</th>
                      <th className="py-3 px-2 font-bold w-20">Sumber</th>
                      <th className="py-3 px-2 font-bold w-24">Tanggal</th>
                      <th className="py-3 px-3 font-bold text-right w-36">Uang Muka &amp; SPJ</th>
                      <th className="py-3 px-2 font-bold w-28">Status</th>
                      <th className="py-3 px-2 font-bold w-20">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-mist/70">
                    {tersaring.map((d, idx) => {
                      const [lbl, cls] = LABEL_STATUS[d.status] || LABEL_STATUS.draft;
                      const siapDipakai = d.status === "cair" && Number(d.jumlah_spj || 0) === 0;
                      const selisih = Number(d.total_spj || 0) - Number(d.nominal || 0);
                      const baris = rincianDari(d);
                      return (
                        <tr key={d.id} className={siapDipakai ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "hover:bg-paper/40"}>
                          <td className="py-3.5 px-2 text-slate-500 font-bold tabular-nums">{idx + 1}</td>
                          <td className="py-3.5 px-3 col-nama">
                            <div className="flex flex-wrap items-center gap-2">
                              {tampilBidang && (
                                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-paper border border-mist text-navy shrink-0">
                                  {d.bidang}
                                </span>
                              )}
                              <p className="font-extrabold text-navy leading-snug break-words">{d.keperluan}</p>
                            </div>
                            <div className="mt-2 space-y-1">
                              {baris.map((r, j) => (
                                <div
                                  key={j}
                                  className="flex items-center justify-between gap-2 rounded-lg bg-paper/70 border border-mist/80 px-2.5 py-1 text-xs"
                                >
                                  <div className="min-w-0 truncate">
                                    <span className="font-mono font-bold text-navy">{labelBaris(r)}</span>
                                    {r.jenis && <span className="text-slate-600 font-semibold"> · {r.jenis}</span>}
                                    {r.uraian && <span className="text-slate-400"> — {r.uraian}</span>}
                                  </div>
                                  <span className="font-bold text-navy tabular-nums shrink-0">{rupiah(r.nominal)}</span>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-2">
                            <LabelSumber sumber={sumberDari(d)} />
                          </td>
                          <td className="py-3.5 px-2 whitespace-nowrap text-xs text-slate-600">{tgl(d.tanggal)}</td>
                          <td className="py-3.5 px-3 text-right tabular-nums">
                            <span className="block font-extrabold text-navy whitespace-nowrap">{rupiah(d.nominal)}</span>
                            {siapDipakai ? (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Siap dipakai
                              </span>
                            ) : Number(d.jumlah_spj || 0) > 0 ? (
                              <div className="mt-0.5 text-[11px] leading-tight">
                                <span className="block text-slate-500">
                                  {d.jumlah_spj} SPJ • {rupiah(d.total_spj)}
                                </span>
                                <span
                                  className={`block font-bold ${
                                    selisih > 0 ? "text-amber-700" : selisih < 0 ? "text-emerald-700" : "text-slate-500"
                                  }`}
                                >
                                  {selisih > 0
                                    ? `Kurang ${rupiah(selisih)}`
                                    : selisih < 0
                                      ? `Sisa ${rupiah(-selisih)}`
                                      : "Nihil (pas)"}
                                </span>
                              </div>
                            ) : (
                              <span className="block text-[11px] text-slate-400 mt-0.5">0 SPJ</span>
                            )}
                          </td>
                          <td className="py-3.5 px-2">
                            <span className={`${kelasLabel} ${cls}`}>{lbl}</span>
                          </td>
                          <td className="py-3.5 px-2">
                            <Link
                              to={jalur("uang-muka", d.id)}
                              className="inline-block py-1.5 px-3 rounded-lg border border-mist bg-white hover:border-brand hover:text-brand text-xs font-bold transition-colors"
                            >
                              Buka
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </Halaman>
  );
}

function FormDetail({ operator }) {
  const { id } = useParams();
  const baru = id === "baru";
  const navigate = useNavigate();
  const [form, setForm] = useState({
    tanggal: hariIni(),
    sumber_dana: "RM",
    keperluan: "",
    kegiatan: [{ kode: "", rincian: [barisKosong()] }],
  });
  const [detail, setDetail] = useState(null);
  const [spjTersedia, setSpjTersedia] = useState([]);
  const [pilihanSpj, setPilihanSpj] = useState("");
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState("");
  const [toast, setToast] = useState(null);
  const [modalBuka, setModalBuka] = useState(false);
  const [alasanBuka, setAlasanBuka] = useState("");

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  const [putaran, setPutaran] = useState(0);
  const muat = useCallback(() => setPutaran((p) => p + 1), []);

  useEffect(() => {
    if (baru) return;
    let usang = false;
    Promise.all([apiKwitansi({ url: `${ALAMAT}/${id}` }), apiKwitansi({ url: `${ALAMAT}/${id}/spj-tersedia` })])
      .then(([d, sedia]) => {
        if (usang) return;
        setDetail(d);
        setForm({
          tanggal: d.tanggal,
          sumber_dana: sumberDari(d),
          keperluan: d.keperluan,
          kegiatan: kelompokKegiatan(rincianDari(d)),
        });
        setSpjTersedia(Array.isArray(sedia) ? sedia : []);
      })
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat data"));
    return () => {
      usang = true;
    };
  }, [id, baru, putaran]);

  // Sisa pagu mengikuti tahun dan bidang uang muka ini. Dipisah dari data
  // di atas supaya mengganti tanggal tidak menghapus isian form.
  const bidangPagu = (baru ? operator.bidang : detail?.bidang) || "";
  const { akun: akunUmum, pagu, gagal: paguGagal } = usePagu({ tanggal: form.tanggal, bidang: bidangPagu, putaran });
  const pakaiPagu = pagu.length > 0;
  const daftarKegiatan = useMemo(
    () => [...new Map(pagu.map((p) => [p.subkomponen, { kode: p.subkomponen, uraian: p.nama }])).values()],
    [pagu],
  );
  const infoKegiatan = (kode) => daftarKegiatan.find((k) => k.kode === kode);
  const akunKegiatan = (kode) =>
    pakaiPagu ? pagu.filter((p) => p.subkomponen === kode).map((p) => ({ kode: p.kode_akun, uraian: p.uraian })) : akunUmum;

  const bisaEdit = operator.peran === "operator" && (baru || ["draft", "dikembalikan"].includes(detail?.status));
  // Semua baris DP dari seluruh kegiatan; tiap baris membawa kode kegiatannya.
  const semuaRincian = useMemo(
    () => form.kegiatan.flatMap((k) => k.rincian.map((r) => ({ ...r, kegiatan: k.kode }))),
    [form.kegiatan],
  );
  const total = useMemo(() => totalRincian(semuaRincian), [semuaRincian]);

  const rekapAkun = useMemo(() => {
    const per = new Map();
    for (const r of semuaRincian) {
      if (!r.kode_akun) continue;
      const kunci = labelBaris(r);
      const ada = per.get(kunci) || { ...r, jumlah: 0 };
      per.set(kunci, { ...ada, jumlah: ada.jumlah + (Number(angka(r.nominal)) || 0) });
    }
    return [...per].map(([kode, { kegiatan, kode_akun, jumlah }]) => {
      const info = pagu.find((a) => a.subkomponen === kegiatan && a.kode_akun === kode_akun);
      const sisa = Number(info?.sisa || 0);
      const batas = Math.floor(Number(info?.pagu || 0) * BATAS_UANG_MUKA);
      const cekPagu = Boolean(info);
      const lewatBatas = cekPagu && bisaEdit && jumlah > batas;
      return {
        kode,
        uraian: info?.uraian || akunUmum.find((a) => a.kode === kode_akun)?.uraian || "",
        sisa,
        batas,
        jumlah,
        cekPagu,
        lewatBatas,
        // Yang sudah diajukan sudah terpotong dari sisanya.
        lebih: cekPagu && (bisaEdit ? jumlah > sisa || lewatBatas : sisa < 0),
      };
    });
  }, [semuaRincian, pagu, akunUmum, bisaEdit]);

  const akunLebih = useMemo(() => rekapAkun.filter((r) => r.lebih), [rekapAkun]);
  const isianKurang =
    !form.keperluan.trim() ||
    (pakaiPagu && rekapAkun.some((r) => !r.cekPagu)) ||
    semuaRincian.some((r) => !r.kode_akun || !(Number(angka(r.nominal)) > 0));

  const spjCocok = useMemo(
    () => spjTersedia.filter((s) => !detail || !s.kode_akun || akunDalamUm(detail, s)),
    [spjTersedia, detail],
  );

  const ubahBlok = (ki, ubah) =>
    setForm((f) => ({ ...f, kegiatan: f.kegiatan.map((k, j) => (j === ki ? ubah(k) : k)) }));

  // Akun yang tidak ada di kegiatan baru dikosongkan supaya dipilih ulang.
  const pilihKegiatan = (ki, kode) =>
    ubahBlok(ki, (k) => {
      const akun = akunKegiatan(kode).map((a) => a.kode);
      return { kode, rincian: k.rincian.map((r) => (akun.includes(r.kode_akun) ? r : { ...r, kode_akun: "" })) };
    });

  const tambahKegiatan = () =>
    setForm((f) => ({ ...f, kegiatan: [...f.kegiatan, { kode: "", rincian: [barisKosong()] }] }));

  const hapusKegiatan = (ki) => setForm((f) => ({ ...f, kegiatan: f.kegiatan.filter((_, j) => j !== ki) }));

  const ubahBaris = (ki, idx, kunci, nilai) =>
    ubahBlok(ki, (k) => ({ ...k, rincian: k.rincian.map((r, j) => (j === idx ? { ...r, [kunci]: nilai } : r)) }));

  const tambahBaris = (ki) =>
    ubahBlok(ki, (k) => ({ ...k, rincian: [...k.rincian, barisKosong()] }));

  const hapusBaris = (ki, idx) => ubahBlok(ki, (k) => ({ ...k, rincian: k.rincian.filter((_, j) => j !== idx) }));

  const jalankan = async (nama, fn) => {
    setProses(nama);
    setGalat("");
    try {
      await fn();
    } catch (e) {
      setGalat(e.message || "Gagal memproses");
    } finally {
      setProses("");
    }
  };

  const simpan = (langsung_ajukan) =>
    jalankan("simpan", async () => {
      const rincianBersih = semuaRincian.map((r) => ({
        subkomponen: r.kegiatan,
        kode_akun: r.kode_akun,
        jenis: r.jenis || "",
        uraian: r.uraian || "",
        nominal: Number(angka(r.nominal)) || 0,
      }));
      const isi = {
        tanggal: form.tanggal,
        sumber_dana: form.sumber_dana,
        keperluan: form.keperluan.trim(),
        rincian: rincianBersih,
      };
      if (baru) {
        const res = await apiKwitansi({
          url: ALAMAT,
          method: "POST",
          body: { ...isi, langsung_ajukan },
        });
        navigate(jalur("uang-muka", res.id));
      } else {
        await apiKwitansi({ url: `${ALAMAT}/${id}`, method: "PUT", body: isi });
        if (langsung_ajukan) await apiKwitansi({ url: `${ALAMAT}/${id}/ajukan`, method: "POST", body: {} });
        kabari(langsung_ajukan ? "Uang muka diajukan ke PPK" : "Perubahan disimpan");
        muat();
      }
    });

  const hubungkanSpj = () =>
    jalankan("spj", async () => {
      if (!pilihanSpj) return;
      const [jenis, ref_id] = pilihanSpj.split(":");
      await apiKwitansi({ url: `${ALAMAT}/${id}/spj`, method: "POST", body: { jenis, ref_id: Number(ref_id) } });
      setPilihanSpj("");
      kabari("SPJ dihubungkan ke uang muka");
      muat();
    });

  const lepasSpj = (spjId) =>
    jalankan("lepas", async () => {
      await apiKwitansi({ url: `${ALAMAT}/${id}/spj/${spjId}`, method: "DELETE" });
      kabari("Tautan SPJ dilepas");
      muat();
    });

  const selisihSpj = detail ? Number(detail.total_spj || 0) - Number(detail.nominal || 0) : 0;
  const labelSelisih =
    selisihSpj > 0
      ? `Kurang bayar ${rupiah(selisihSpj)} (Bendahara membayar)`
      : selisihSpj < 0
        ? `Lebih bayar ${rupiah(-selisihSpj)} (Operator menyetor)`
        : "Nihil";

  const [statusLabel, statusKelas] = detail ? LABEL_STATUS[detail.status] || LABEL_STATUS.draft : ["", ""];
  const teksMenunggu = infoMenunggu(detail);
  const tunggu = detail ? belumBisa(detail) : {};
  const bendahara = operator.peran === "bendahara" && !operator.pemantau;

  return (
    <Halaman
      judul={baru ? "Ajukan Uang Muka" : detail?.keperluan || `Uang Muka #${id}`}
      keterangan={
        baru
          ? "Isi kegiatan, akun, dan nominal yang dibutuhkan"
          : teksMenunggu || "Cek sisa pagu per akun dan pertanggungjawaban SPJ"
      }
      kembali={jalur("uang-muka")}
    >
      {!baru && detail && (
        <div className="mb-5 bg-white rounded-2xl border border-mist shadow-2xs px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className={`${kelasLabel} ${statusKelas}`}>{statusLabel}</span>
            <LabelSumber sumber={form.sumber_dana} />
            <span className="text-xs sm:text-sm font-semibold text-navy">{teksMenunggu}</span>
          </div>
          <span className="text-xs font-bold text-slate-500">Bidang {detail.bidang}</span>
        </div>
      )}

      <PesanGalat className="mb-6">{galat}</PesanGalat>

      {detail?.status === "dikembalikan" && detail.catatan_ppk && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700">
          Catatan PPK: {detail.catatan_ppk}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_356px] gap-6 items-start">
        <div className="space-y-6 min-w-0 @container">
          {/* Bagian 1: Informasi Pengajuan */}
          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-5">
            <JudulBagian
              nomor="1"
              judul="Informasi pengajuan"
            />

            <div className="grid grid-cols-[minmax(0,1fr)] @lg:grid-cols-12 gap-4">
              <div className="@lg:col-span-4 min-w-0">
                <Medan wajib label="Tanggal pengajuan">
                  <InputTanggal
                    disabled={!bisaEdit}
                    className={kelasInput}
                    value={form.tanggal}
                    onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
                  />
                </Medan>
              </div>
              <div className="@lg:col-span-5 min-w-0">
                <Medan wajib label="Sumber dana">
                  <select
                    disabled={!bisaEdit}
                    className={kelasInput}
                    value={form.sumber_dana}
                    onChange={(e) => setForm((f) => ({ ...f, sumber_dana: e.target.value }))}
                  >
                    <option value="RM">RM (Rupiah Murni)</option>
                    <option value="PNBP">PNBP</option>
                  </select>
                </Medan>
              </div>
              <div className="@lg:col-span-3 min-w-0">
                <Medan label="Bidang">
                  <input
                    disabled
                    readOnly
                    className={`${kelasInput} bg-paper/70 text-slate-500`}
                    value={bidangPagu || "-"}
                  />
                </Medan>
              </div>
              <div className="@lg:col-span-12 min-w-0">
                <Medan wajib label="Judul pengajuan / keperluan">
                  <input
                    disabled={!bisaEdit}
                    className={kelasInput}
                    placeholder="Contoh: Uang muka kegiatan bidang minggu keempat Desember"
                    value={form.keperluan}
                    onChange={(e) => setForm((f) => ({ ...f, keperluan: e.target.value }))}
                  />
                </Medan>
              </div>
            </div>
          </section>

          {/* Bagian 2: Rincian per Kegiatan & Akun */}
          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
            <JudulBagian
              nomor="2"
              judul="Rincian per kegiatan dan akun"
              sub={
                !bisaEdit
                  ? undefined
                  : pakaiPagu
                    ? "Pilih kegiatan, lalu akun MAK dan nominal DP di bawahnya."
                    : "Pilih akun MAK dan isi nominal DP-nya."
              }
              kanan={
                bisaEdit && pakaiPagu && (
                  <div className="text-xs font-bold shrink-0">
                    <button
                      type="button"
                      onClick={tambahKegiatan}
                      disabled={form.kegiatan.length >= daftarKegiatan.length}
                      className="py-2 px-3.5 rounded-xl bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah kegiatan
                    </button>
                  </div>
                )
              }
            />

            <div className="space-y-5">
              {form.kegiatan.map((k, ki) => {
                const info = infoKegiatan(k.kode);
                const dipakaiLain = form.kegiatan.filter((_, j) => j !== ki).map((x) => x.kode);
                const daftarAkun = akunKegiatan(k.kode);
                const pilihDulu = pakaiPagu && !k.kode;

                return (
                  <div key={ki} className="rounded-2xl border border-mist bg-paper/40 p-3.5 sm:p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-brand text-white tabular-nums">
                        Kegiatan {ki + 1}
                      </span>
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className="font-black text-navy tabular-nums">{rupiah(totalRincian(k.rincian))}</span>
                        {bisaEdit && form.kegiatan.length > 1 && (
                          <button
                            type="button"
                            onClick={() => hapusKegiatan(ki)}
                            className="py-1 px-2 rounded-lg text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus kegiatan
                          </button>
                        )}
                      </div>
                    </div>

                    {(pakaiPagu || k.kode) && <Medan wajib label="Kegiatan">
                      <select
                        disabled={!bisaEdit}
                        className={kelasInput}
                        value={k.kode}
                        onChange={(e) => pilihKegiatan(ki, e.target.value)}
                      >
                        <option value="">{bisaEdit ? "— Pilih kegiatan —" : "— Kegiatan belum dipilih —"}</option>
                        {k.kode && !info && <option value={k.kode}>{k.kode}</option>}
                        {daftarKegiatan.map((p) => (
                          <option key={p.kode} value={p.kode} disabled={dipakaiLain.includes(p.kode)}>
                            {p.uraian ? `${p.kode} — ${p.uraian}` : p.kode}
                          </option>
                        ))}
                      </select>
                    </Medan>}

                    {k.rincian.map((r, idx) => {
                      const infoAkun = pagu.find((a) => a.subkomponen === k.kode && a.kode_akun === r.kode_akun);
                      const lewat = akunLebih.some((x) => x.kode === labelBaris({ ...r, kegiatan: k.kode }));
                      const pilihanAkun =
                        !r.kode_akun || daftarAkun.some((a) => a.kode === r.kode_akun)
                          ? daftarAkun
                          : [{ kode: r.kode_akun, uraian: akunUmum.find((a) => a.kode === r.kode_akun)?.uraian || "" }, ...daftarAkun];
                      const jenisAda = !r.jenis || JENIS_BELANJA.includes(r.jenis);

                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl border overflow-hidden transition-colors ${
                            lewat ? "border-rose-300 bg-rose-50/30" : "border-mist bg-white"
                          }`}
                        >
                          <div
                            className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                              lewat ? "bg-rose-50/70 border-rose-200" : "bg-paper/60 border-mist/80"
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-navy text-white tabular-nums">
                                DP #{idx + 1}
                              </span>
                              {infoAkun && infoAkun.pagu > 0 ? (
                                <span className={`text-[11px] font-bold tabular-nums ${lewat ? "text-rose-700" : "text-slate-500"}`}>
                                  Sisa pagu {r.kode_akun}:{" "}
                                  <strong className={lewat ? "text-rose-700" : "text-navy"}>{rupiah(infoAkun.sisa)}</strong>
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-slate-400">
                                  {r.kode_akun ? `Pagu akun ${r.kode_akun} belum diisi` : "Akun belum dipilih"}
                                </span>
                              )}
                            </div>

                            {bisaEdit && k.rincian.length > 1 && (
                              <div className="text-xs font-bold shrink-0">
                                <button
                                  type="button"
                                  onClick={() => hapusBaris(ki, idx)}
                                  className="py-1 px-2 rounded-lg text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Hapus
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="p-4 grid grid-cols-[minmax(0,1fr)] @lg:grid-cols-12 gap-3.5">
                            <div className="@lg:col-span-8 min-w-0">
                              <Medan wajib label="Akun MAK">
                                <select
                                  disabled={!bisaEdit || pilihDulu}
                                  className={kelasInput}
                                  value={r.kode_akun}
                                  onChange={(e) => ubahBaris(ki, idx, "kode_akun", e.target.value)}
                                >
                                  <option value="">{pilihDulu ? "— Pilih kegiatan dulu —" : "— Pilih akun —"}</option>
                                  {pilihanAkun.map((a) => (
                                    <option key={a.kode} value={a.kode}>
                                      {a.uraian ? `${a.kode} — ${a.uraian}` : a.kode}
                                    </option>
                                  ))}
                                </select>
                              </Medan>
                            </div>
                            <div className="@lg:col-span-4 min-w-0">
                              <Medan wajib label="Nominal DP (Rp)">
                                {bisaEdit ? (
                                  <InputRupiah value={r.nominal} onChange={(v) => ubahBaris(ki, idx, "nominal", angka(v))} />
                                ) : (
                                  <input
                                    disabled
                                    readOnly
                                    className={`${kelasInput} tabular-nums`}
                                    value={rupiah(r.nominal)}
                                  />
                                )}
                              </Medan>
                            </div>

                            <div className="@lg:col-span-8 min-w-0">
                              <Medan label="Uraian rincian">
                                <input
                                  disabled={!bisaEdit}
                                  className={kelasInput}
                                  placeholder="Contoh: Konsumsi rapat 40 peserta"
                                  value={r.uraian}
                                  onChange={(e) => ubahBaris(ki, idx, "uraian", e.target.value)}
                                />
                              </Medan>
                            </div>
                            <div className="@lg:col-span-4 min-w-0">
                              <Medan label="Jenis belanja">
                                <select
                                  disabled={!bisaEdit}
                                  className={kelasInput}
                                  value={r.jenis}
                                  onChange={(e) => ubahBaris(ki, idx, "jenis", e.target.value)}
                                >
                                  <option value="">— Pilih jenis —</option>
                                  {!jenisAda && <option value={r.jenis}>{r.jenis}</option>}
                                  {JENIS_BELANJA.map((j) => (
                                    <option key={j} value={j}>
                                      {j}
                                    </option>
                                  ))}
                                </select>
                              </Medan>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {bisaEdit && (
                      <div className="text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => tambahBaris(ki)}
                          disabled={pilihDulu}
                          className="w-full py-2 px-3.5 rounded-xl border border-dashed border-brand/40 text-brand hover:bg-brand/5 disabled:border-mist disabled:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" /> {pakaiPagu ? "Tambah akun di kegiatan ini" : "Tambah akun"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-500">
                Total dari {form.kegiatan.length} kegiatan, {semuaRincian.length} baris rincian ({rekapAkun.length} akun)
              </span>
              <span className="text-sm font-black text-navy tabular-nums">{rupiah(total)}</span>
            </div>
          </section>

          {/* Bagian 3: Gambaran Detail SPTB (tanpa PPh & tanpa scroll samping) */}
          <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
            <div className="p-5 sm:p-6 pb-4">
              <JudulBagian
                nomor="3"
                judul="Gambaran di Detail SPTB"
              />
            </div>

            {/* Kartu HP */}
            <div className="sm:hidden border-t border-mist p-4 space-y-3">
              {form.kegiatan.map((k, ki) => (
                <div key={ki} className="space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="w-6 h-6 rounded-lg bg-navy text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {ki + 1}
                    </span>
                    <div className="min-w-0 text-sm">
                      <NamaKegiatan kode={k.kode} nama={infoKegiatan(k.kode)?.uraian} />
                    </div>
                  </div>
                  <div className="rounded-2xl border border-mist overflow-hidden divide-y divide-mist/70">
                    {k.rincian.map((r, i) => (
                      <div key={i} className="p-3 bg-white flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-navy">{r.kode_akun || "-"}</span>
                          {r.jenis && <span className="font-semibold text-navy"> · {r.jenis}</span>}
                          {r.uraian && <p className="text-[11px] text-slate-500 mt-0.5 break-words">{r.uraian}</p>}
                        </div>
                        <span className="font-extrabold text-navy tabular-nums whitespace-nowrap shrink-0">
                          {rupiah(r.nominal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="rounded-2xl border border-mist px-3 py-2.5 bg-paper/70 flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold uppercase tracking-wide text-slate-600">Total</span>
                <span className="font-black text-navy tabular-nums">{rupiah(total)}</span>
              </div>
            </div>

            {/* Tabel tetap pas tanpa scroll kiri-kanan */}
            <div className="hidden sm:block">
              <table className="w-full text-xs border-collapse table-fixed">
                <thead>
                  <tr className="text-slate-500 border-y border-mist bg-paper/60">
                    <th className="py-2.5 px-2 font-bold w-10 border-r border-mist/70">No</th>
                    <th className="py-2.5 px-3 font-bold col-nama w-[28%] border-r border-mist/70">Kegiatan</th>
                    <th className="py-2.5 px-2 font-bold w-20 border-r border-mist/70">Akun</th>
                    <th className="py-2.5 px-3 font-bold col-nama border-r border-mist/70">Jenis</th>
                    <th className="py-2.5 px-3 font-bold text-right w-32">Bruto</th>
                  </tr>
                </thead>
                <tbody>
                  {form.kegiatan.map((k, ki) =>
                    k.rincian.map((r, i) => (
                      <tr key={`${ki}-${i}`} className="border-b border-mist/60">
                        {i === 0 && (
                          <>
                            <td
                              rowSpan={k.rincian.length}
                              className="py-3 px-2 font-extrabold text-navy border-r border-b border-mist bg-white tabular-nums"
                              style={{ verticalAlign: "top" }}
                            >
                              {ki + 1}
                            </td>
                            <td
                              rowSpan={k.rincian.length}
                              className="py-3 px-3 col-nama border-r border-b border-mist bg-white"
                              style={{ verticalAlign: "top" }}
                            >
                              <NamaKegiatan kode={k.kode} nama={infoKegiatan(k.kode)?.uraian} />
                            </td>
                          </>
                        )}
                        <td className="py-2.5 px-2 font-mono text-[11px] font-bold text-navy border-r border-mist/60 tabular-nums">
                          {r.kode_akun || "-"}
                        </td>
                        <td className="py-2.5 px-3 col-nama border-r border-mist/60 break-words">
                          <span className="font-semibold text-navy block">{r.jenis || "—"}</span>
                          {r.uraian && <span className="block text-[11px] text-slate-500 mt-0.5 break-words">{r.uraian}</span>}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-navy tabular-nums whitespace-nowrap">
                          {rupiah(r.nominal)}
                        </td>
                      </tr>
                    )),
                  )}
                  <tr className="bg-paper/70 border-b border-mist">
                    <td
                      colSpan={4}
                      className="py-2.5 px-3 text-right text-[11px] font-extrabold uppercase tracking-wide text-slate-600 border-r border-mist/60"
                    >
                      Total
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs font-black text-navy tabular-nums whitespace-nowrap">
                      {rupiah(total)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Bagian 4: SPJ Terhubung */}
          {!baru && detail && (operator.peran === "operator" ? ["diajukan", "disetujui", "cair", "selesai"] : ["disetujui", "cair", "selesai"]).includes(detail.status) && (
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-brand" /> SPJ Terhubung ({detail.spj?.length || 0})
                </h2>
                <span className="text-xs font-bold text-slate-500">
                  Total SPJ: {rupiah(detail.total_spj)} • {labelSelisih}
                </span>
              </div>

              {operator.peran === "operator" && <CatatanTunggu id="tunggu-hubungkan">{tunggu.hubungkan}</CatatanTunggu>}
              {operator.peran === "operator" && detail.status !== "selesai" && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    aria-label="SPJ yang ingin dihubungkan"
                    className={kelasInput + " flex-1 min-w-0"}
                    disabled={!!tunggu.hubungkan}
                    value={pilihanSpj}
                    onChange={(e) => setPilihanSpj(e.target.value)}
                  >
                    <option value="">— Pilih SPJ yang ingin dihubungkan —</option>
                    {spjCocok.map((s) => (
                      <option key={`${s.jenis}:${s.ref_id}`} value={`${s.jenis}:${s.ref_id}`}>
                        [{labelAkun(s) || "-"} · {s.label_jenis}] {s.uraian} ({rupiah(s.nilai)})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!!tunggu.hubungkan || !pilihanSpj || !!proses}
                    aria-describedby={tunggu.hubungkan ? "tunggu-hubungkan" : undefined}
                    onClick={hubungkanSpj}
                    className="px-4 py-2.5 rounded-xl bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Hubungkan SPJ
                  </button>
                </div>
              )}

              {detail.spj?.length ? (
                <ul className="divide-y divide-mist/60 border border-mist rounded-2xl overflow-hidden">
                  {detail.spj.map((s) => {
                    const [ppkLabel, ppkKelas] = STATUS_PPK[s.status_ppk || "belum"] || STATUS_PPK.belum;
                    return (
                      <li key={s.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {s.kode_akun && (
                              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-paper border border-mist text-navy">
                                {labelAkun(s)}
                              </span>
                            )}
                            <p className="font-bold text-navy truncate">{s.uraian}</p>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg whitespace-nowrap ${ppkKelas}`}>
                              {ppkLabel}
                              {s.nomor_bku ? ` • BKU ${s.nomor_bku}` : ""}
                            </span>
                          </div>
                          <p className="text-slate-400 font-semibold mt-0.5">
                            {s.label_jenis} • {tgl(s.tanggal)}
                          </p>
                          {s.status_ppk === "dikembalikan" && s.catatan_ppk && (
                            <p className="text-rose-600 font-semibold mt-1">Catatan PPK: {s.catatan_ppk}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-black tabular-nums">{rupiah(s.nilai)}</span>
                          {operator.peran === "operator" && ["disetujui", "cair"].includes(detail.status) && (
                            <button
                              type="button"
                              onClick={() => lepasSpj(s.id)}
                              title="Lepas tautan"
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                            >
                              <Unlink className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">Belum ada SPJ yang dihubungkan ke uang muka ini.</p>
              )}
            </section>
          )}

          {/* Riwayat */}
          {!baru && detail?.riwayat?.length > 0 && (
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-3">
              <h2 className="text-sm font-extrabold">Riwayat</h2>
              <ul className="divide-y divide-mist/60 border border-mist rounded-2xl overflow-hidden text-xs">
                {[...detail.riwayat].reverse().map((r, idx) => (
                  <li key={`${r.waktu}-${idx}`} className="p-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-navy capitalize">{r.aksi}</p>
                      {r.catatan && <p className="text-slate-600 mt-0.5">{r.catatan}</p>}
                    </div>
                    <div className="text-right text-[11px] text-slate-400 shrink-0">
                      <p className="font-semibold text-slate-600">{r.oleh}</p>
                      {r.waktu && <p>{tgl(r.waktu.slice(0, 10))}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Panel Kanan: Total, Cek Sisa Pagu per Akun & Tombol Aksi */}
        <aside className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-5 xl:sticky xl:top-6 min-w-0">
          <div className="rounded-2xl bg-paper border border-mist p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total uang muka</p>
              <LabelSumber sumber={form.sumber_dana} />
            </div>
            <p className="text-2xl font-black text-navy tabular-nums mt-1.5 truncate" title={rupiah(total)}>
              {rupiah(total)}
            </p>
            <p className="text-xs text-slate-500 font-medium mt-1">
              {form.kegiatan.length} kegiatan • {semuaRincian.length} baris DP • {rekapAkun.length} kode akun
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Cek sisa pagu per akun</p>
              {akunLebih.length === 0 && total > 0 && rekapAkun.some((r) => r.cekPagu) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Pagu cukup
                </span>
              )}
            </div>

            {paguGagal && <p className="text-xs font-semibold text-rose-600">Sisa pagu gagal dimuat. Muat ulang halaman.</p>}

            {rekapAkun.map((r) => {
              // Yang terkecil dari sisa pagu dan batas pengajuan.
              const plafon = Math.min(r.sisa, r.batas);
              const lewatSisa = r.jumlah > r.sisa;
              const p = bisaEdit && r.cekPagu && plafon > 0 ? Math.min(100, (r.jumlah / plafon) * 100) : r.lebih ? 100 : 0;
              return (
                <div
                  key={r.kode}
                  className={`rounded-2xl border p-3.5 space-y-2 ${
                    r.lebih ? "border-rose-200 bg-rose-50/70" : "border-mist bg-paper/40"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-extrabold text-navy min-w-0 break-all">{r.kode}</span>
                    <span className={`text-xs font-black tabular-nums ${r.lebih ? "text-rose-700" : "text-navy"}`}>
                      {rupiah(r.jumlah)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate" title={r.uraian}>
                    {r.uraian}
                  </p>
                  {r.cekPagu && !bisaEdit ? (
                    <p className={`text-[11px] font-bold tabular-nums ${r.lebih ? "text-rose-700" : "text-emerald-700"}`}>
                      {r.lebih ? `Melebihi pagu ${rupiah(-r.sisa)}` : `Sisa pagu ${rupiah(r.sisa)}`}
                    </p>
                  ) : r.cekPagu ? (
                    <>
                      <div className="h-1.5 rounded-full bg-mist overflow-hidden">
                        <div
                          className={`h-full rounded-full ${r.lebih ? "bg-rose-600" : p >= 85 ? "bg-amber-600" : "bg-brand"}`}
                          style={{ width: `${p}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span className="text-slate-500">Sisa awal {rupiah(r.sisa)}</span>
                        <span className={`font-bold ${r.lebih ? "text-rose-700" : "text-emerald-700"}`}>
                          {lewatSisa
                            ? `Lewat ${rupiah(r.jumlah - r.sisa)}`
                            : r.lewatBatas
                              ? `Lewat batas ${rupiah(r.jumlah - r.batas)}`
                              : `Sisa ${rupiah(r.sisa - r.jumlah)}`}
                        </span>
                      </div>
                      <p className={`text-[11px] tabular-nums ${r.lewatBatas ? "font-bold text-rose-700" : "text-slate-500"}`}>
                        Maks. uang muka ({persenBatas} pagu): {rupiah(r.batas)}
                      </p>
                    </>
                  ) : (
                    <p className="text-[11px] text-slate-400">Pagu akun ini belum diisi.</p>
                  )}
                </div>
              );
            })}
          </div>

          {bisaEdit && akunLebih.length > 0 && (
            <PesanGalat>
              Belum bisa diajukan:{" "}
              {akunLebih.map((x) => `akun ${x.kode} melebihi ${x.jumlah > x.sisa ? "sisa pagu" : `batas ${persenBatas} pagu`}`).join("; ")}.
            </PesanGalat>
          )}

          {bisaEdit && (
            <div className="space-y-2 pt-2 border-t border-mist/70">
              <button
                type="button"
                disabled={!!proses || isianKurang || akunLebih.length > 0}
                onClick={() => simpan(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" /> Ajukan ke PPK
              </button>
              <button
                type="button"
                disabled={!!proses || isianKurang || akunLebih.length > 0}
                onClick={() => simpan(false)}
                className="w-full py-2.5 px-4 rounded-xl border border-mist bg-white hover:bg-paper disabled:text-slate-400 disabled:cursor-not-allowed text-xs sm:text-sm font-bold text-navy flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Save className="w-4 h-4" /> Simpan sebagai Draf
              </button>
              {isianKurang && (
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                  Lengkapi judul pengajuan serta {pakaiPagu ? "kegiatan, akun," : "akun"} dan nominal pada setiap baris DP.
                </p>
              )}
            </div>
          )}

          {!baru && ["draft", "dikembalikan", "diajukan"].includes(detail?.status) && operator.peran === "ppk" && (
            <div className="space-y-2 pt-2 border-t border-mist/70">
              <CatatanTunggu id="tunggu-setujui">{tunggu.setujui}</CatatanTunggu>
              <button
                type="button"
                disabled={!!tunggu.setujui || !!proses}
                aria-describedby={tunggu.setujui ? "tunggu-setujui" : undefined}
                onClick={() =>
                  jalankan("putus", async () => {
                    await apiKwitansi({ url: `${ALAMAT}/${id}/putus`, method: "POST", body: { status: "disetujui" } });
                    kabari("Uang muka disetujui");
                    muat();
                  })
                }
                className={`w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${TERKUNCI}`}
              >
                <CheckCircle2 className="w-4 h-4" /> Setujui Uang Muka
              </button>
              {detail.status === "diajukan" && <button
                type="button"
                disabled={!!proses}
                onClick={async () => {
                  const catatan = await mintaIsian({
                    judul: "Kembalikan Uang Muka",
                    pesan: "Tulis alasan pengembalian uang muka kepada operator.",
                    labelInput: "Alasan pengembalian",
                    placeholder: "Tulis alasan pengembalian...",
                    labelYa: "Kembalikan",
                    pesanWajib: "Alasan pengembalian wajib diisi.",
                    nada: "bahaya",
                  });
                  if (!catatan) return;
                  jalankan("putus", async () => {
                    await apiKwitansi({
                      url: `${ALAMAT}/${id}/putus`,
                      method: "POST",
                      body: { status: "dikembalikan", catatan },
                    });
                    kabari("Uang muka dikembalikan");
                    muat();
                  });
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <XCircle className="w-4 h-4" /> Kembalikan
              </button>}
            </div>
          )}

          {!baru && ["draft", "dikembalikan", "diajukan", "disetujui"].includes(detail?.status) && bendahara && (
            <div className="space-y-2 pt-2 border-t border-mist/70">
              <CatatanTunggu id="tunggu-cair">{tunggu.cair}</CatatanTunggu>
              <button
                type="button"
                disabled={!!tunggu.cair || !!proses}
                aria-describedby={tunggu.cair ? "tunggu-cair" : undefined}
                onClick={async () => {
                  const ok = await konfirmasi({
                    judul: "Cairkan Uang Muka?",
                    pesan: `Cairkan uang muka sebesar ${rupiah(detail.nominal)}?`,
                    labelYa: "Ya, Cairkan",
                    nada: "utama",
                  });
                  if (!ok) return;
                  jalankan("cair", async () => {
                    await apiKwitansi({ url: `${ALAMAT}/${id}/cair`, method: "POST", body: {} });
                    kabari("Uang muka dicairkan");
                    muat();
                    // Tanda terima langsung dibuka untuk ditandatangani penerima.
                    await bukaPdf({ url: `${ALAMAT}/${id}/tanda-terima` }).catch((e) =>
                      setGalat(`Uang muka sudah dicairkan, tetapi tanda terima gagal dibuka: ${e.message}`),
                    );
                  });
                }}
                className={`w-full py-2.5 px-4 rounded-xl bg-brand hover:bg-navy text-white text-xs font-bold cursor-pointer ${TERKUNCI}`}
              >
                Cairkan Uang Muka
              </button>
            </div>
          )}

          {!baru && detail?.status === "cair" && bendahara && (
              <div className="space-y-2 pt-2 border-t border-mist/70">
                <CatatanTunggu id="tunggu-selesai">{tunggu.selesai}</CatatanTunggu>
                <button
                  type="button"
                  disabled={!!tunggu.selesai || !!proses}
                  aria-describedby={tunggu.selesai ? "tunggu-selesai" : undefined}
                  onClick={async () => {
                    const ok = await konfirmasi({
                      judul: "Selesaikan Uang Muka?",
                      pesan: `Selesaikan pertanggungjawaban uang muka ini? (${labelSelisih})`,
                      labelYa: "Ya, Selesaikan",
                      nada: "sukses",
                    });
                    if (!ok) return;
                    jalankan("selesai", async () => {
                      await apiKwitansi({ url: `${ALAMAT}/${id}/selesai`, method: "POST", body: {} });
                      kabari("Pertanggungjawaban uang muka selesai");
                      muat();
                      // Kurang/lebih bayar: tanda terima langsung dibuka. Nihil tidak punya.
                      if (selisihSpj !== 0) {
                        await bukaPdf({ url: `${ALAMAT}/${id}/tanda-terima?jenis=selisih` }).catch((e) =>
                          setGalat(`Pertanggungjawaban sudah selesai, tetapi tanda terima gagal dibuka: ${e.message}`),
                        );
                      }
                    });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
                >
                  Selesaikan Pertanggungjawaban
                </button>
              </div>
          )}

          {!baru && ["cair", "selesai"].includes(detail?.status) && (
            <button
              type="button"
              onClick={() => bukaPdf({ url: `${ALAMAT}/${id}/tanda-terima` }).catch((e) => setGalat(e.message || "Gagal membuka tanda terima"))}
              className="w-full py-2.5 px-4 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Tanda Terima Pencairan
            </button>
          )}

          {!baru && detail?.status === "selesai" && selisihSpj !== 0 && (
            <button
              type="button"
              onClick={() =>
                bukaPdf({ url: `${ALAMAT}/${id}/tanda-terima?jenis=selisih` }).catch((e) => setGalat(e.message || "Gagal membuka tanda terima"))
              }
              className="w-full py-2.5 px-4 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Tanda Terima {selisihSpj > 0 ? "Kurang Bayar" : "Lebih Bayar"}
            </button>
          )}

          {!baru && detail?.status === "selesai" && bendahara && (
            <div className="pt-2 border-t border-mist/70">
              <button
                type="button"
                disabled={!!proses}
                onClick={() => {
                  setAlasanBuka("");
                  setModalBuka(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Buka Kembali
              </button>
            </div>
          )}

          {!baru && ["draft", "dikembalikan"].includes(detail?.status) && operator.peran === "operator" && (
            <button
              type="button"
              disabled={!!proses}
              onClick={async () => {
                const ok = await konfirmasi({
                  judul: "Hapus Uang Muka?",
                  pesan: "Hapus pengajuan uang muka ini? Data tidak bisa dikembalikan.",
                  labelYa: "Hapus",
                  nada: "bahaya",
                  ikon: "hapus",
                });
                if (!ok) return;
                jalankan("hapus", async () => {
                  await apiKwitansi({ url: `${ALAMAT}/${id}`, method: "DELETE" });
                  navigate(jalur("uang-muka"));
                });
              }}
              className="w-full py-2 px-4 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Hapus
            </button>
          )}
        </aside>
      </div>

      {modalBuka && (
        <div className="fixed inset-0 z-50 bg-navy/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-mist shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-extrabold text-navy">Buka Kembali Uang Muka</h3>
            <p className="text-xs text-slate-600">
              Status uang muka akan kembali ke <strong>Cair</strong> agar dapat dilakukan perbaikan atau penyesuaian SPJ.
            </p>
            <div>
              <label htmlFor="alasan-buka-kembali" className="block text-xs font-bold text-slate-600 mb-1.5">
                Alasan membuka kembali <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="alasan-buka-kembali"
                rows={3}
                className={kelasInput}
                placeholder="Contoh: Ada koreksi nilai SPJ atau pembatalan persetujuan PPK"
                value={alasanBuka}
                onChange={(e) => setAlasanBuka(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={proses === "buka-kembali"}
                onClick={() => setModalBuka(false)}
                className="px-4 py-2 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!alasanBuka.trim() || proses === "buka-kembali"}
                onClick={() =>
                  jalankan("buka-kembali", async () => {
                    await apiKwitansi({
                      url: `${ALAMAT}/${id}/buka-kembali`,
                      method: "POST",
                      body: { alasan: alasanBuka.trim() },
                    });
                    setModalBuka(false);
                    kabari("Uang muka dibuka kembali ke status Cair");
                    muat();
                  })
                }
                className="px-4 py-2 rounded-xl bg-brand hover:bg-navy disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
              >
                {proses === "buka-kembali" ? "Memproses..." : "Buka Kembali"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} />
    </Halaman>
  );
}
