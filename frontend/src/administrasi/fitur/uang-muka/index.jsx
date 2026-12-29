// Fitur Uang Muka: pengajuan uang muka ke PPK (cek sisa pagu) & tautan SPJ.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Link2, Loader2, Lock, Plus, Printer, RotateCcw, Send, Trash2, Unlink, Wallet, XCircle } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { angka, hariIni, kelasInput, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { Halaman, InputRupiah, KartuRingkas, Medan, PesanGalat, Toast } from "../../bersama/Komponen";
import { konfirmasi, mintaIsian } from "../../bersama/Dialog";
import InputTanggal from "../../bersama/InputTanggal";

const ALAMAT = "api/kwitansi/uang-muka";
const STATUS_PPK = {
  belum: ["Belum diajukan", "bg-slate-100 text-slate-600"],
  diajukan: ["Menunggu PPK", "bg-amber-50 text-amber-700 border border-amber-200"],
  disetujui: ["Disetujui PPK", "bg-emerald-50 text-emerald-700 border border-emerald-200"],
  dikembalikan: ["Dikembalikan PPK", "bg-rose-50 text-rose-700 border border-rose-200"],
};
const LABEL_STATUS = {
  draft: ["Draf", "bg-slate-100 text-slate-700"],
  diajukan: ["Menunggu PPK", "bg-amber-50 text-amber-700 border border-amber-200"],
  disetujui: ["Disetujui PPK", "bg-emerald-50 text-emerald-700 border border-emerald-200"],
  cair: ["Cair", "bg-brand/10 text-brand border border-brand/20"],
  dikembalikan: ["Dikembalikan", "bg-rose-50 text-rose-700 border border-rose-200"],
  selesai: ["Selesai", "bg-slate-100 text-slate-600 border border-mist"],
};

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

  const semua = daftar || [];
  const totalNominal = semua.reduce((a, d) => a + Number(d.nominal || 0), 0);
  const totalSpj = semua.reduce((a, d) => a + Number(d.total_spj || 0), 0);

  return (
    <Halaman judul="Uang Muka" keterangan="Ajukan uang muka ke PPK (cek sisa pagu) dan hubungkan SPJ pertanggungjawabannya">
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Jumlah pengajuan", semua.length],
            ["Total uang muka", rupiah(totalNominal)],
            ["Total SPJ terhubung", rupiah(totalSpj)],
          ]}
        />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)}>
                {[2027, 2026, 2025].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            {operator.peran === "operator" && (
              <Link
                to={jalur("uang-muka", "baru")}
                className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all"
              >
                <Plus className="w-4 h-4" /> Ajukan uang muka
              </Link>
            )}
          </div>

          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!daftar ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 text-brand animate-spin" />
            </div>
          ) : !semua.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">Belum ada pengajuan uang muka.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="text-slate-500 border-b border-mist bg-paper/40">
                    <th className="py-3 px-4 font-bold">Tanggal</th>
                    <th className="py-3 px-4 font-bold">Bidang</th>
                    <th className="py-3 px-4 font-bold col-nama">Keperluan</th>
                    <th className="py-3 px-4 font-bold">Akun</th>
                    <th className="py-3 px-4 font-bold text-right">Uang Muka</th>
                    <th className="py-3 px-4 font-bold text-right">SPJ Terhubung</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {semua.map((d) => {
                    const [lbl, cls] = LABEL_STATUS[d.status] || LABEL_STATUS.draft;
                    const siapDipakai = d.status === "cair" && Number(d.jumlah_spj || 0) === 0;
                    const selisih = Number(d.total_spj || 0) - Number(d.nominal || 0);
                    return (
                      <tr key={d.id} className={siapDipakai ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "hover:bg-paper/40"}>
                        <td className="py-3 px-4 whitespace-nowrap">{tgl(d.tanggal)}</td>
                        <td className="py-3 px-4 font-bold">{d.bidang}</td>
                        <td className="py-3 px-4 min-w-48 col-nama font-semibold">{d.keperluan}</td>
                        <td className="py-3 px-4 font-mono text-xs">{d.kode_akun}</td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-bold tabular-nums">{rupiah(d.nominal)}</td>
                        <td className="py-3 px-4 whitespace-nowrap text-right tabular-nums">
                          {siapDipakai ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Siap dipakai
                            </span>
                          ) : (
                            <>
                              <span className="font-bold">{rupiah(d.total_spj)}</span>
                              <span className="block text-[11px] text-slate-400">{d.jumlah_spj} SPJ</span>
                              {Number(d.jumlah_spj || 0) > 0 && (
                                <span
                                  className={`block text-[11px] font-bold ${
                                    selisih > 0 ? "text-amber-700" : selisih < 0 ? "text-emerald-700" : "text-slate-500"
                                  }`}
                                >
                                  {selisih > 0
                                    ? `Kurang bayar ${rupiah(selisih)}`
                                    : selisih < 0
                                      ? `Sisa ${rupiah(-selisih)}`
                                      : "Nihil (pas)"}
                                </span>
                              )}
                            </>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold ${cls}`}>{lbl}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <Link
                              to={jalur("uang-muka", d.id)}
                              className="px-3 py-1.5 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold"
                            >
                              Buka
                            </Link>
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
    kode_akun: "521119",
    keperluan: "",
    nominal: "",
  });
  const [detail, setDetail] = useState(null);
  const [akunList, setAkunList] = useState([]);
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
        setForm({ tanggal: d.tanggal, kode_akun: d.kode_akun, keperluan: d.keperluan, nominal: String(d.nominal) });
        setSpjTersedia(sedia);
      })
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat data"));
    return () => {
      usang = true;
    };
  }, [id, baru, putaran]);

  // Sisa pagu mengikuti tahun dan bidang uang muka ini. Dipisah dari data
  // di atas supaya mengganti tanggal tidak menghapus isian form.
  const tahunPagu = form.tanggal.slice(0, 4);
  const bidangPagu = baru ? operator.bidang : detail?.bidang;
  useEffect(() => {
    if (!tahunPagu || !bidangPagu) return;
    let usang = false;
    apiKwitansi({ url: `${ALAMAT}/referensi?${new URLSearchParams({ tahun: tahunPagu, bidang: bidangPagu })}` })
      .then((r) => !usang && setAkunList(r.akun))
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat sisa pagu"));
    return () => {
      usang = true;
    };
  }, [tahunPagu, bidangPagu, putaran]);

  const infoAkun = useMemo(() => akunList.find((a) => a.kode === form.kode_akun), [akunList, form.kode_akun]);
  const bisaEdit = operator.peran === "operator" && (baru || ["draft", "dikembalikan"].includes(detail?.status));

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
      if (baru) {
        const res = await apiKwitansi({
          url: ALAMAT,
          method: "POST",
          body: { ...form, langsung_ajukan },
        });
        navigate(jalur("uang-muka", res.id));
      } else {
        await apiKwitansi({ url: `${ALAMAT}/${id}`, method: "PUT", body: form });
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
      judul={baru ? "Ajukan Uang Muka" : `Uang Muka #${id}`}
      keterangan={baru ? "Cek sisa pagu dan pertanggungjawaban SPJ" : teksMenunggu || "Cek sisa pagu dan pertanggungjawaban SPJ"}
      kembali={jalur("uang-muka")}
    >
      {!baru && detail && (
        <div className="mb-5 bg-white rounded-2xl border border-mist shadow-2xs px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${statusKelas}`}>
              {statusLabel}
            </span>
            <span className="text-xs sm:text-sm font-semibold text-navy">{teksMenunggu}</span>
          </div>
          <span className="text-xs font-bold text-slate-500">Bidang {detail.bidang}</span>
        </div>
      )}
      <PesanGalat className="mb-6">{galat}</PesanGalat>
      {detail?.status === "dikembalikan" && detail.catatan_ppk && (
        <p className="mb-6 text-sm font-semibold text-rose-700">Catatan PPK: {detail.catatan_ppk}</p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Medan wajib label="Kode akun" className="sm:col-span-2">
                <select
                  disabled={!bisaEdit}
                  className={kelasInput}
                  value={form.kode_akun}
                  onChange={(e) => setForm((f) => ({ ...f, kode_akun: e.target.value }))}
                >
                  {akunList.length ? (
                    akunList.map((a) => (
                      <option key={a.kode} value={a.kode}>
                        {a.kode} — {a.uraian}
                      </option>
                    ))
                  ) : (
                    <option value={form.kode_akun}>{form.kode_akun}</option>
                  )}
                </select>
              </Medan>
              <Medan wajib label="Keperluan" className="sm:col-span-2">
                <textarea
                  rows={2}
                  disabled={!bisaEdit}
                  className={kelasInput}
                  placeholder="Contoh: Uang muka kegiatan rapat koordinasi triwulan"
                  value={form.keperluan}
                  onChange={(e) => setForm((f) => ({ ...f, keperluan: e.target.value }))}
                />
              </Medan>
              <Medan wajib label="Nominal Uang Muka (Rp)">
                <InputRupiah disabled={!bisaEdit} value={form.nominal} onChange={(v) => setForm((f) => ({ ...f, nominal: angka(v) }))} />
              </Medan>
              <Medan wajib label="Tanggal">
                <InputTanggal
                  disabled={!bisaEdit}
                  className={kelasInput}
                  value={form.tanggal}
                  onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
                />
              </Medan>
            </div>
          </section>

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
                    className={kelasInput + " flex-1"}
                    disabled={!!tunggu.hubungkan}
                    value={pilihanSpj}
                    onChange={(e) => setPilihanSpj(e.target.value)}
                  >
                    <option value="">— Pilih SPJ yang ingin dihubungkan —</option>
                    {spjTersedia.map((s) => (
                      <option key={`${s.jenis}:${s.ref_id}`} value={`${s.jenis}:${s.ref_id}`}>
                        [{s.label_jenis}] {s.uraian} ({rupiah(s.nilai)})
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

        <aside className="bg-white rounded-3xl border border-mist shadow-2xs p-5 space-y-4 sticky top-24">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Wallet className="w-4 h-4 text-brand" /> Cek Sisa Pagu & Aksi
          </h3>
          {infoAkun && (
            <div className="p-3 rounded-2xl bg-paper/60 border border-mist text-xs space-y-1">
              <p className="font-bold text-navy">Akun {infoAkun.kode}</p>
              {infoAkun.pagu > 0 ? (
                <>
                  <p className="text-slate-500">Pagu: {rupiah(infoAkun.pagu)}</p>
                  <p className="text-slate-500">Realisasi + uang muka: {rupiah(infoAkun.realisasi + infoAkun.uangMuka)}</p>
                  <p className={`font-black ${bisaEdit && infoAkun.sisa < Number(form.nominal || 0) ? "text-rose-600" : "text-emerald-700"}`}>
                    Sisa pagu: {rupiah(infoAkun.sisa)}
                  </p>
                </>
              ) : (
                <p className="text-slate-500">Pagu akun ini belum diisi, jadi sisanya belum bisa dicek.</p>
              )}
            </div>
          )}

          {bisaEdit && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={!!proses}
                onClick={() => simpan(false)}
                className="w-full py-2.5 px-4 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold cursor-pointer"
              >
                Simpan sebagai Draf
              </button>
              <button
                type="button"
                disabled={!!proses}
                onClick={() => simpan(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-brand hover:bg-navy text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Ajukan ke PPK
              </button>
            </div>
          )}

          {!baru && ["draft", "dikembalikan", "diajukan"].includes(detail?.status) && operator.peran === "ppk" && (
            <div className="space-y-2">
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
                    await apiKwitansi({ url: `${ALAMAT}/${id}/putus`, method: "POST", body: { status: "dikembalikan", catatan } });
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
            <div className="space-y-2">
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
              <div className="space-y-2">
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

          {!baru && ["cair", "selesai"].includes(detail?.status) && bendahara && (
            <button
              type="button"
              onClick={() => bukaPdf({ url: `${ALAMAT}/${id}/tanda-terima` }).catch((e) => setGalat(e.message || "Gagal membuka tanda terima"))}
              className="w-full py-2.5 px-4 rounded-xl border border-mist bg-white hover:bg-paper text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Tanda Terima Pencairan
            </button>
          )}

          {!baru && detail?.status === "selesai" && selisihSpj !== 0 && bendahara && (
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
          )}

          {!baru && ["draft", "dikembalikan"].includes(detail?.status) && operator.peran === "operator" && (
            <button
              type="button"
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
