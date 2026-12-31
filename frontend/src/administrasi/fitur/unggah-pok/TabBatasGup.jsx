import { useEffect, useState } from "react";
import { Clock, Info, Loader2, RotateCcw, Save, SlidersHorizontal, Wallet } from "lucide-react";
import { apiKwitansi } from "../../../services/sesiKwitansi";
import { PesanGalat } from "../../bersama/Komponen";
import {
  fmtPersen,
  kelasInput,
  kelasKartu,
  persen,
  rupiah,
  singkat,
} from "./dataContoh";

// =========================================================
// ATUR BATAS GUP RM DAN PNBP (TERSIMPAN DI DATABASE)
// =========================================================
//
// Membaca & menulis ke /api/kwitansi/pagu-anggaran/batas-gup:
//   - GET /api/kwitansi/pagu-anggaran/batas-gup?tahun=YYYY
//   - PUT /api/kwitansi/pagu-anggaran/batas-gup/:sumber (RM | PNBP)

const ALAMAT = "api/kwitansi/pagu-anggaran/batas-gup";

const BAWAAN = {
  rm: {
    sumber: "RM",
    judul: "GUP Rupiah Murni (RM)",
    batas_pengajuan: 200_000_000,
    dasar_hitung: "bruto",
    catatan: "Batas nilai per pengajuan batch GUP sumber dana RM ke SAKTI.",
    tersimpan: false,
    diubah_oleh: "",
    diubah_pada: null,
  },
  pnbp: {
    sumber: "PNBP",
    judul: "GUP PNBP",
    batas_pengajuan: 100_000_000,
    dasar_hitung: "bruto",
    catatan: "Batas nilai per pengajuan batch GUP sumber dana PNBP ke SAKTI.",
    tersimpan: false,
    diubah_oleh: "",
    diubah_pada: null,
  },
};

function formatWaktu(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function InputRupiah({ id, value, onChange, disabled = false }) {
  const tampil = value === "" || value === undefined ? "" : Number(value).toLocaleString("id-ID");
  return (
    <input
      id={id}
      inputMode="numeric"
      disabled={disabled}
      value={tampil}
      onChange={(e) => onChange(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
      className={`${kelasInput} tabular-nums`}
    />
  );
}

function KartuBatasGup({ kunci, data, simulasi, onUbahSimulasi, onUbah, onSimpan, onReset, sibuk }) {
  const judul = kunci === "rm" ? "GUP Rupiah Murni (RM)" : "GUP PNBP";
  const batas = Number(data.batas_pengajuan) || 0;
  const uji = Number(simulasi) || 0;
  const sisaPlafon = Math.max(0, batas - uji);
  const melebihi = uji > batas && batas > 0;
  const pPakai = persen(uji, batas);
  const warnaBar = melebihi ? "bg-rose-500" : pPakai >= 85 ? "bg-amber-600" : "bg-brand";

  return (
    <div className={`${kelasKartu} flex flex-col justify-between gap-4 min-w-0`}>
      <div className="space-y-4 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Wallet className="w-4 h-4 text-brand shrink-0" />
              <h3 className="text-sm font-extrabold truncate">{judul}</h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 break-words">{data.catatan || "-"}</p>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg border ${
                data.sumber === "RM"
                  ? "bg-brand/10 text-brand border-brand/20"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}
            >
              {data.sumber}
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                data.tersimpan
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {data.tersimpan ? "Tersimpan" : "Nilai bawaan"}
            </span>
          </div>
        </div>

        {/* Form pengaturan batas per pengajuan */}
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`batas-${kunci}`}>
              Batas nilai per pengajuan batch GUP {data.sumber} (Rp) <span className="text-rose-500">*</span>
            </label>
            <InputRupiah
              id={`batas-${kunci}`}
              disabled={sibuk}
              value={data.batas_pengajuan}
              onChange={(v) => onUbah(kunci, "batas_pengajuan", v)}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`dasar-${kunci}`}>
              Dasar perhitungan batas GUP
            </label>
            <select
              id={`dasar-${kunci}`}
              disabled={sibuk}
              value={data.dasar_hitung}
              onChange={(e) => onUbah(kunci, "dasar_hitung", e.target.value)}
              className={kelasInput}
            >
              <option value="bruto">Nilai bruto (sebelum potongan pajak)</option>
              <option value="netto">Nilai netto (setelah potongan pajak)</option>
            </select>
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1" htmlFor={`catatan-${kunci}`}>
              Catatan aturan batch
            </label>
            <input
              id={`catatan-${kunci}`}
              disabled={sibuk}
              maxLength={300}
              value={data.catatan}
              onChange={(e) => onUbah(kunci, "catatan", e.target.value)}
              placeholder="Keterangan singkat aturan batas pengajuan"
              className={kelasInput}
            />
          </div>
        </div>

        {/* Simulasi uji kapasitas plafon (opsional untuk cek cepat admin) */}
        <div className="rounded-2xl bg-paper border border-mist p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label htmlFor={`sim-${kunci}`} className="font-bold text-slate-600">
              Coba simulasi nilai batch (opsional)
            </label>
            <span
              className={`font-extrabold tabular-nums ${
                melebihi ? "text-rose-600" : pPakai >= 85 ? "text-amber-700" : "text-navy"
              }`}
            >
              {fmtPersen(pPakai)} plafon
            </span>
          </div>
          <InputRupiah
            id={`sim-${kunci}`}
            value={uji}
            onChange={(v) => onUbahSimulasi(kunci, v)}
          />
          <div className="h-2 rounded-full bg-mist overflow-hidden" role="presentation">
            <div className={`h-full rounded-full ${warnaBar}`} style={{ width: `${Math.min(100, pPakai)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
            <span>Nilai uji {rupiah(uji)}</span>
            <span>Sisa plafon {rupiah(sisaPlafon)}</span>
          </div>
          {uji > 0 && (
            <p className="text-[11px] font-semibold">
              {melebihi ? (
                <span className="text-rose-600">
                  Melebihi batas per pengajuan: SPTB berlebih dinonaktifkan dan menunggu siklus GUP berikutnya.
                </span>
              ) : (
                <span className="text-emerald-700">
                  Plafon cukup — batch GUP {data.sumber} sebesar ini dapat difinalisasi ke SAKTI.
                </span>
              )}
            </p>
          )}
        </div>

        {data.tersimpan && data.diubah_pada && (
          <p className="text-[11px] text-slate-500">
            Terakhir disimpan oleh <strong className="text-navy">{data.diubah_oleh || "Admin"}</strong> •{" "}
            {formatWaktu(data.diubah_pada)}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-2 border-t border-mist">
        <button
          type="button"
          disabled={sibuk}
          onClick={() => onReset(kunci)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-mist hover:bg-paper disabled:opacity-60 text-xs font-bold text-slate-600 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Bawaan
        </button>
        <button
          type="button"
          disabled={sibuk}
          onClick={() => onSimpan(kunci)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-navy disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
        >
          {sibuk ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Simpan Batas {data.sumber}
        </button>
      </div>
    </div>
  );
}

export default function TabBatasGup({ tahun, tampilKabar }) {
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState("");
  const [draf, setDraf] = useState(BAWAAN);
  const [riwayat, setRiwayat] = useState([]);
  const [simulasi, setSimulasi] = useState({ rm: 0, pnbp: 0 });
  const [sibuk, setSibuk] = useState("");

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `${ALAMAT}?tahun=${tahun}` })
      .then((res) => {
        if (usang) return;
        setDraf({
          rm: { ...BAWAAN.rm, ...(res?.batas?.rm || {}) },
          pnbp: { ...BAWAAN.pnbp, ...(res?.batas?.pnbp || {}) },
        });
        setRiwayat(Array.isArray(res?.riwayat) ? res.riwayat : []);
        setGalatMuat("");
      })
      .catch((err) => {
        if (usang) return;
        setGalatMuat(err.message || "Gagal memuat pengaturan batas GUP.");
      })
      .finally(() => {
        if (!usang) setMemuat(false);
      });
    return () => {
      usang = true;
    };
  }, [tahun]);

  const ubah = (kunci, field, nilai) => {
    setDraf((prev) => ({
      ...prev,
      [kunci]: { ...prev[kunci], [field]: nilai },
    }));
  };

  const ubahSimulasi = (kunci, nilai) => {
    setSimulasi((prev) => ({ ...prev, [kunci]: nilai }));
  };

  const simpan = async (kunci) => {
    const item = draf[kunci];
    if (!item || Number(item.batas_pengajuan) <= 0) {
      tampilKabar(`Batas per pengajuan batch GUP ${item?.sumber || kunci.toUpperCase()} harus lebih dari Rp 0.`, "galat");
      return;
    }
    setSibuk(kunci);
    try {
      const res = await apiKwitansi({
        url: `${ALAMAT}/${item.sumber}`,
        method: "PUT",
        body: {
          tahun: Number(tahun),
          batas_pengajuan: Number(item.batas_pengajuan),
          dasar_hitung: item.dasar_hitung,
          catatan: item.catatan,
        },
      });
      // Hanya kartu yang disimpan: isian kartu lain mungkin belum disimpan.
      setDraf((prev) => ({ ...prev, [kunci]: { ...BAWAAN[kunci], ...(res?.batas?.[kunci] || {}) } }));
      setRiwayat(Array.isArray(res?.riwayat) ? res.riwayat : []);
      tampilKabar(`Batas per pengajuan batch GUP ${item.sumber} TA ${tahun} disimpan ke database.`);
    } catch (err) {
      tampilKabar(err.message || `Gagal menyimpan batas GUP ${item.sumber}.`, "galat");
    } finally {
      setSibuk("");
    }
  };

  const reset = (kunci) => {
    setDraf((prev) => ({
      ...prev,
      [kunci]: {
        ...prev[kunci],
        batas_pengajuan: BAWAAN[kunci].batas_pengajuan,
        dasar_hitung: BAWAAN[kunci].dasar_hitung,
        catatan: BAWAAN[kunci].catatan,
      },
    }));
    tampilKabar(`Isian batas GUP ${BAWAAN[kunci].sumber} dikembalikan ke nilai bawaan. Klik Simpan untuk menyimpan ke database.`);
  };

  const totalPlafon = (Number(draf.rm.batas_pengajuan) || 0) + (Number(draf.pnbp.batas_pengajuan) || 0);
  const jumlahTersimpan = [draf.rm, draf.pnbp].filter((x) => x.tersimpan).length;

  return (
    <div className="space-y-6">
      <PesanGalat>{galatMuat}</PesanGalat>

      {memuat ? (
        <div className="bg-white rounded-3xl border border-mist shadow-2xs p-12 flex justify-center">
          <Loader2 className="w-6 h-6 text-brand animate-spin" />
        </div>
      ) : (
        <>
          {/* Ringkasan Batas Pengajuan GUP RM + PNBP */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              ["Total Plafon GUP", rupiah(totalPlafon), `Rp ${singkat(totalPlafon)} • RM + PNBP TA ${tahun}`],
              ["Batas GUP RM", rupiah(draf.rm.batas_pengajuan), `Dasar nilai ${draf.rm.dasar_hitung}`],
              ["Batas GUP PNBP", rupiah(draf.pnbp.batas_pengajuan), `Dasar nilai ${draf.pnbp.dasar_hitung}`],
              ["Status Pengaturan", `${jumlahTersimpan} / 2`, jumlahTersimpan === 2 ? "RM & PNBP tersimpan" : "Klik Simpan untuk menetapkan"],
            ].map(([label, nilai, ket]) => (
              <div key={label} className="bg-white rounded-2xl border border-mist shadow-2xs p-4 min-w-0">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">{label}</p>
                <p className="text-base sm:text-xl font-black text-navy tabular-nums mt-1 truncate" title={nilai}>
                  {nilai}
                </p>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">{ket}</p>
              </div>
            ))}
          </section>

          {/* Aturan Kendali Batch GUP */}
          <section className="bg-white rounded-3xl border border-mist shadow-2xs px-5 py-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-extrabold text-navy">Aturan penyusunan batch GUP ke SAKTI (dikerjakan Bendahara):</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Hanya SPTB berstatus <strong>Settled</strong> (selisih uang muka sudah selesai) yang bisa masuk batch GUP.</li>
                <li>Bila total SPTB yang dicentang melebihi batas pengajuan RM atau PNBP, SPTB dinonaktifkan dan menunggu siklus berikutnya.</li>
                <li>SPTB yang sudah difinalisasi ke batch GUP dikunci otomatis agar tidak diajukan dua kali.</li>
              </ul>
            </div>
          </section>

          {/* Dua Kartu Pengaturan: GUP RM & GUP PNBP */}
          <section className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-4 sm:gap-5">
            <KartuBatasGup
              kunci="rm"
              data={draf.rm}
              simulasi={simulasi.rm}
              onUbahSimulasi={ubahSimulasi}
              onUbah={ubah}
              onSimpan={simpan}
              onReset={reset}
              sibuk={sibuk === "rm"}
            />
            <KartuBatasGup
              kunci="pnbp"
              data={draf.pnbp}
              simulasi={simulasi.pnbp}
              onUbahSimulasi={ubahSimulasi}
              onUbah={ubah}
              onSimpan={simpan}
              onReset={reset}
              sibuk={sibuk === "pnbp"}
            />
          </section>

          {/* Riwayat Perubahan Batas GUP */}
          <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
            <div className="px-5 pt-5 pb-3 border-b border-mist flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-brand shrink-0" />
                <h3 className="text-sm font-extrabold truncate">Riwayat Perubahan Batas GUP TA {tahun}</h3>
              </div>
              <span className="text-xs font-bold text-slate-400 tabular-nums shrink-0">{riwayat.length} catatan</span>
            </div>

            {!riwayat.length ? (
              <p className="p-8 text-center text-sm text-slate-400 font-semibold">
                Belum ada riwayat perubahan batas GUP untuk TA {tahun}.
              </p>
            ) : (
              <>
                <ul className="md:hidden divide-y divide-mist/70">
                  {riwayat.map((r) => (
                    <li key={r.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                            r.sumber === "RM"
                              ? "bg-brand/10 text-brand"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {r.sumber}
                        </span>
                        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {formatWaktu(r.dibuat_pada)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-navy break-words">{r.ringkasan}</p>
                      <p className="text-[11px] text-slate-500">Oleh {r.diubah_oleh || "Admin"}</p>
                    </li>
                  ))}
                </ul>

                <div className="hidden md:block">
                  <table className="w-full text-sm table-fixed">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-mist bg-paper/60">
                        <th className="py-3 px-4 font-bold w-24">SUMBER</th>
                        <th className="py-3 px-4 font-bold col-nama">PERUBAHAN</th>
                        <th className="py-3 px-4 font-bold w-40">DIUBAH OLEH</th>
                        <th className="py-3 px-4 font-bold w-44">WAKTU</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-mist/70">
                      {riwayat.map((r) => (
                        <tr key={r.id} className="hover:bg-paper/50 transition-colors">
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                                r.sumber === "RM"
                                  ? "bg-brand/10 text-brand"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}
                            >
                              {r.sumber}
                            </span>
                          </td>
                          <td className="py-3 px-4 col-nama font-semibold text-navy break-words">{r.ringkasan}</td>
                          <td className="py-3 px-4 text-xs text-slate-600 truncate">{r.diubah_oleh || "Admin"}</td>
                          <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {formatWaktu(r.dibuat_pada)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
