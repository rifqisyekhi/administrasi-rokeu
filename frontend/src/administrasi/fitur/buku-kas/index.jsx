// Buku Kas Bendahara: uang keluar dan masuk dari pencairan uang muka,
// penyelesaian selisih (dicatat otomatis oleh fitur Uang Muka), serta UP dan
// GUP yang diketik Bendahara. Saldo = masuk − keluar berjalan dari awal tahun;
// baris batal tetap terlihat tetapi tidak dihitung. Pemantau hanya membaca.

import { useEffect, useMemo, useState } from "react";
import { Ban, Loader2, Plus, Save } from "lucide-react";
import { apiKwitansi } from "../../../services/sesiKwitansi";
import { hariIni, kelasInput, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { Halaman, InputRupiah, KartuRingkas, Medan, PesanGalat, Toast } from "../../bersama/Komponen";
import { mintaIsian } from "../../bersama/Dialog";
import InputTanggal from "../../bersama/InputTanggal";

const ALAMAT = "api/kwitansi/buku-kas";
const BIDANG = ["TU", "AKLAP", "PTUK", "BMN", "PA"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const JENIS = {
  pencairan: { label: "Pencairan uang muka", masuk: false, warna: "text-navy" },
  kurang_bayar: { label: "Bayar kekurangan", masuk: false, warna: "text-amber-700" },
  lebih_bayar: { label: "Terima setoran kelebihan", masuk: true, warna: "text-emerald-700" },
  terima_up: { label: "Terima UP", masuk: true, warna: "text-emerald-700" },
  terima_gup: { label: "Terima GUP", masuk: true, warna: "text-emerald-700" },
};

const isianAwal = () => ({ jenis: "terima_up", sumber_dana: "RM", tanggal: hariIni(), nominal: "", uraian: "" });
const uang = (n) => (n ? rupiah(n) : "—");

// Baris kedua uraian: asal uang muka, atau siapa yang mengetik.
const asal = (b) =>
  b.uang_muka_id
    ? `Uang Muka #${b.uang_muka_id}${b.akun ? ` · Akun ${b.akun}` : ""} · ${b.sumber_dana}`
    : `${b.sumber_dana} · dicatat ${b.dicatat_oleh || "Bendahara"}`;

export default function BukuKas({ operator }) {
  const bisaCatat = operator.peran === "bendahara" && !operator.pemantau;
  const [tahun, setTahun] = useState(hariIni().slice(0, 4));
  const [bulan, setBulan] = useState("");
  const [bidang, setBidang] = useState("");
  const [cari, setCari] = useState("");
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState("");
  const [putaran, setPutaran] = useState(0);
  const [isian, setIsian] = useState(null); // null = form tertutup
  const [proses, setProses] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `${ALAMAT}?tahun=${tahun}` })
      .then((r) => !usang && (setData(Array.isArray(r) ? r : []), setGalat("")))
      .catch((e) => !usang && (setData([]), setGalat(e.message || "Gagal memuat buku kas")));
    return () => {
      usang = true;
    };
  }, [tahun, putaran]);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Saldo dihitung di seluruh buku setahun, sebelum disaring.
  const buku = useMemo(() => {
    const hasil = [];
    let saldo = 0;
    for (const b of data || []) {
      const masuk = JENIS[b.jenis]?.masuk ? b.nominal : 0;
      const keluar = masuk ? 0 : b.nominal;
      if (!b.batal) saldo += masuk - keluar;
      hasil.push({ ...b, masuk, keluar, saldo: b.batal ? null : saldo });
    }
    return hasil;
  }, [data]);

  const tersaring = useMemo(() => {
    const kata = cari.trim().toLowerCase().replace(/^#/, "");
    return buku.filter(
      (b) =>
        (!bulan || Number(b.tanggal.slice(5, 7)) === Number(bulan)) &&
        (!bidang || b.bidang === bidang) &&
        (!kata || b.uraian.toLowerCase().includes(kata) || String(b.uang_muka_id || "") === kata),
    );
  }, [buku, bulan, bidang, cari]);

  const terbaruDulu = [...tersaring].reverse();
  const berlaku = tersaring.filter((b) => !b.batal);
  const jumlah = (kolom) => berlaku.reduce((a, b) => a + b[kolom], 0);
  // Saldo pada akhir periode yang dipilih (bulan atau setahun).
  const saldoAkhir =
    buku.filter((b) => !b.batal && (!bulan || Number(b.tanggal.slice(5, 7)) <= Number(bulan))).at(-1)?.saldo || 0;
  const adaUp = buku.some((b) => b.jenis === "terima_up" && !b.batal);

  const simpan = async () => {
    setProses(true);
    try {
      await apiKwitansi({ url: ALAMAT, method: "POST", body: isian });
      kabari(`${JENIS[isian.jenis].label} ${rupiah(isian.nominal)} dicatat`);
      if (isian.tanggal.slice(0, 4) !== tahun) setTahun(isian.tanggal.slice(0, 4));
      setIsian(null);
      setPutaran((p) => p + 1);
    } catch (e) {
      kabari(e.message || "Gagal mencatat uang masuk", "error");
    } finally {
      setProses(false);
    }
  };

  const batalkan = async (b) => {
    const alasan = await mintaIsian({
      judul: "Batalkan baris kas",
      pesan: `${JENIS[b.jenis].label} ${rupiah(b.nominal)} (${tgl(b.tanggal)}) tidak dihitung lagi, tetapi tetap terlihat di buku kas.`,
      labelInput: "Alasan pembatalan",
      placeholder: "Contoh: salah ketik nominal",
      labelYa: "Batalkan baris",
    });
    if (!alasan) return;
    try {
      await apiKwitansi({ url: `${ALAMAT}/${b.id}/batal`, method: "POST", body: { alasan } });
      kabari("Baris kas dibatalkan");
      setPutaran((p) => p + 1);
    } catch (e) {
      kabari(e.message || "Gagal membatalkan baris kas", "error");
    }
  };

  const tahunPilihan = [...new Set([Number(hariIni().slice(0, 4)) + 1, ...[0, 1, 2].map((i) => Number(hariIni().slice(0, 4)) - i), Number(tahun)])].sort((a, b) => b - a);
  const lengkap = isian && Number(isian.nominal) > 0 && isian.tanggal;

  return (
    <Halaman judul="Buku Kas" keterangan="Uang keluar dan masuk Bendahara dari pencairan uang muka, penyelesaian selisih, dan UP/GUP">
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Transaksi", berlaku.length],
            ["Uang keluar", rupiah(jumlah("keluar"))],
            ["Uang masuk", rupiah(jumlah("masuk"))],
            [bulan ? `Saldo akhir ${BULAN[bulan - 1]}` : `Saldo akhir ${tahun}`, rupiah(saldoAkhir)],
          ]}
        />

        {data && !adaUp && (
          <p className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-semibold">
            Belum ada penerimaan UP tahun {tahun}, jadi saldo dihitung dari Rp 0.
            {bisaCatat ? " Catat UP yang diterima lewat tombol Catat uang masuk." : ""}
          </p>
        )}

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 min-w-0">
              <select className={kelasSaring} value={bidang} onChange={(e) => setBidang(e.target.value)} aria-label="Bidang">
                <option value="">Semua bidang</option>
                {BIDANG.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              <select className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)} aria-label="Tahun">
                {tahunPilihan.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select className={kelasSaring} value={bulan} onChange={(e) => setBulan(e.target.value)} aria-label="Bulan">
                <option value="">Semua bulan</option>
                {BULAN.map((nama, i) => (
                  <option key={nama} value={String(i + 1)}>{nama}</option>
                ))}
              </select>
              <input
                className={`${kelasSaring} w-full sm:w-80`}
                placeholder="Cari uraian atau nomor uang muka"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
            </div>
            {bisaCatat && !isian && (
              <button
                type="button"
                onClick={() => setIsian(isianAwal())}
                className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Catat uang masuk
              </button>
            )}
          </div>

          {isian && (
            <div className="p-4 sm:p-5 border-b border-mist/70 bg-paper/40 space-y-4">
              <p className="text-sm font-extrabold text-navy">Catat uang masuk (UP / GUP)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Medan wajib label="Jenis">
                  <select className={kelasInput} value={isian.jenis} onChange={(e) => setIsian({ ...isian, jenis: e.target.value })}>
                    <option value="terima_up">Terima UP</option>
                    <option value="terima_gup">Terima GUP</option>
                  </select>
                </Medan>
                <Medan wajib label="Sumber dana">
                  <select className={kelasInput} value={isian.sumber_dana} onChange={(e) => setIsian({ ...isian, sumber_dana: e.target.value })}>
                    <option value="RM">RM</option>
                    <option value="PNBP">PNBP</option>
                  </select>
                </Medan>
                <Medan wajib label="Tanggal diterima">
                  <InputTanggal className={kelasInput} value={isian.tanggal} onChange={(e) => setIsian({ ...isian, tanggal: e.target.value })} />
                </Medan>
                <Medan wajib label="Nominal (Rp)">
                  <InputRupiah value={isian.nominal} onChange={(v) => setIsian({ ...isian, nominal: v.replace(/[^\d]/g, "").slice(0, 15) })} />
                </Medan>
                <Medan label="Keterangan" className="sm:col-span-2 lg:col-span-4">
                  <input
                    className={kelasInput}
                    maxLength={300}
                    placeholder="Contoh: UP RM tahun anggaran 2026"
                    value={isian.uraian}
                    onChange={(e) => setIsian({ ...isian, uraian: e.target.value })}
                  />
                </Medan>
              </div>
              <div className="flex flex-wrap gap-2 text-sm font-bold">
                <button
                  type="button"
                  disabled={!lengkap || proses}
                  onClick={simpan}
                  className="inline-flex items-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  {proses ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan
                </button>
                <button
                  type="button"
                  onClick={() => setIsian(null)}
                  className="px-4 py-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-navy cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!data ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 text-brand animate-spin" /></div>
          ) : !tersaring.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">Belum ada transaksi kas pada periode ini.</p>
          ) : (
            <>
              {/* HP dan layar sedang: kartu, tanpa geser ke samping. */}
              <div className="xl:hidden divide-y divide-mist/70">
                {terbaruDulu.map((b) => (
                  <div key={b.id} className={`p-4 space-y-2 ${b.batal ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`text-xs font-bold ${JENIS[b.jenis]?.warna}`}>
                          {JENIS[b.jenis]?.label}
                          {b.bidang && <span className="text-slate-500"> · {b.bidang}</span>}
                        </p>
                        <p className="text-sm font-extrabold text-navy break-words mt-0.5">{b.uraian || JENIS[b.jenis]?.label}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{tgl(b.tanggal)} · {asal(b)}</p>
                      </div>
                      <p className={`text-sm font-black tabular-nums whitespace-nowrap shrink-0 ${b.batal ? "line-through" : ""} ${b.masuk ? "text-emerald-700" : "text-navy"}`}>
                        {b.masuk ? "+" : "−"}{rupiah(b.nominal)}
                      </p>
                    </div>
                    <BarisBawah b={b} bisaCatat={bisaCatat} batalkan={batalkan} />
                  </div>
                ))}
              </div>

              {/* Layar lebar: tabel seperti desain 07, ditambah saldo. */}
              <table className="hidden xl:table w-full text-sm">
                <thead>
                  <tr className="text-navy border-b border-mist bg-mist/60">
                    <th className="py-3 px-4 font-bold text-left">Tanggal</th>
                    <th className="py-3 px-3 font-bold text-left">Bidang</th>
                    <th className="py-3 px-3 font-bold text-left">Kegiatan</th>
                    <th className="py-3 px-3 font-bold col-nama">Uraian · Uang muka</th>
                    <th className="py-3 px-3 font-bold text-right">Keluar</th>
                    <th className="py-3 px-3 font-bold text-right">Masuk</th>
                    <th className="py-3 px-4 font-bold text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {terbaruDulu.map((b) => (
                    <tr key={b.id} className={`hover:bg-paper/40 ${b.batal ? "opacity-60" : ""}`}>
                      <td className="py-3 px-4 text-left whitespace-nowrap tabular-nums">{tgl(b.tanggal)}</td>
                      <td className="py-3 px-3 text-left font-bold text-navy">{b.bidang || "—"}</td>
                      <td className={`py-3 px-3 text-left whitespace-nowrap font-semibold ${JENIS[b.jenis]?.warna}`}>{JENIS[b.jenis]?.label}</td>
                      <td className="py-3 px-3 col-nama min-w-56">
                        <p className="font-semibold text-navy break-words">{b.uraian || JENIS[b.jenis]?.label}</p>
                        <p className="text-[11px] text-slate-500">{asal(b)}</p>
                        <BarisBawah b={b} bisaCatat={bisaCatat} batalkan={batalkan} />
                      </td>
                      <td className={`py-3 px-3 text-right whitespace-nowrap tabular-nums font-bold text-navy ${b.batal ? "line-through" : ""}`}>{uang(b.keluar)}</td>
                      <td className={`py-3 px-3 text-right whitespace-nowrap tabular-nums font-bold text-emerald-700 ${b.batal ? "line-through" : ""}`}>{uang(b.masuk)}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums font-black text-navy">{b.batal ? "—" : rupiah(b.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      </div>
      <Toast toast={toast} />
    </Halaman>
  );
}

// Saldo (di kartu HP), keterangan batal, dan tombol batal untuk ketikan Bendahara.
function BarisBawah({ b, bisaCatat, batalkan }) {
  return (
    <>
      {!b.batal && (
        <p className="xl:hidden text-[11px] text-slate-500 tabular-nums">
          Saldo <span className="font-bold text-navy">{rupiah(b.saldo)}</span>
        </p>
      )}
      {b.batal && (
        <p className="text-[11px] font-semibold text-rose-700 break-words">
          Batal{b.dibatalkan_oleh ? ` oleh ${b.dibatalkan_oleh}` : ""}: {b.alasan_batal}
        </p>
      )}
      {/* Ukuran huruf di pembungkus: tombol mewarisi font (index.css). */}
      {bisaCatat && !b.batal && !b.uang_muka_id && (
        <div className="mt-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => batalkan(b)}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-700 cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" /> Batalkan
          </button>
        </div>
      )}
    </>
  );
}
