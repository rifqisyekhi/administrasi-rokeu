// Fitur Rekap SPTB: rekap seluruh realisasi SPJ bidang & cetak PDF SPTB.

import { useEffect, useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { hariIni, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { Halaman, KartuRingkas, PesanGalat } from "../../bersama/Komponen";

const ALAMAT = "api/kwitansi/rekap-sptb";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export default function RekapSptb({ operator }) {
  const semuaBidang = operator.peran !== "operator";
  const [tahun, setTahun] = useState(hariIni().slice(0, 4));
  const [bulan, setBulan] = useState("");
  const [bidang, setBidang] = useState("");
  const [kodeAkun, setKodeAkun] = useState("");
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams({ tahun });
    if (bulan) q.set("bulan", bulan);
    if (semuaBidang && bidang) q.set("bidang", bidang);
    if (kodeAkun) q.set("kode_akun", kodeAkun);
    apiKwitansi({ url: `${ALAMAT}?${q}` })
      .then((r) => !usang && (setData(r), setGalat("")))
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat rekap SPTB"));
    return () => {
      usang = true;
    };
  }, [tahun, bulan, bidang, kodeAkun, semuaBidang]);

  const cetakPdf = () => {
    const q = new URLSearchParams({ tahun });
    if (bulan) q.set("bulan", bulan);
    if (semuaBidang && bidang) q.set("bidang", bidang);
    if (kodeAkun) q.set("kode_akun", kodeAkun);
    bukaPdf({ url: `${ALAMAT}/pdf?${q}` }).catch((e) => setGalat(e.message || "Gagal membuka PDF SPTB"));
  };

  const baris = data?.baris || [];

  return (
    <Halaman judul="Rekap SPTB" keterangan="Surat Pernyataan Tanggung Jawab Belanja (SPTB) per bidang">
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Jumlah transaksi", baris.length],
            ["Total Bruto", rupiah(data?.totalBruto || 0)],
            ["Total Pajak", rupiah(data?.totalPajak || 0)],
            ["Total Netto", rupiah(data?.totalNetto || 0)],
          ]}
        />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {semuaBidang && (
                <select className={kelasSaring} value={bidang} onChange={(e) => setBidang(e.target.value)}>
                  <option value="">Semua bidang</option>
                  {["TU", "AKLAP", "PTUK", "BMN", "PA"].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              )}
              <select className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)}>
                {[2027, 2026, 2025].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select className={kelasSaring} value={bulan} onChange={(e) => setBulan(e.target.value)}>
                <option value="">Semua bulan</option>
                {BULAN.map((nama, idx) => (
                  <option key={nama} value={String(idx + 1)}>{nama}</option>
                ))}
              </select>
              <input
                className={kelasSaring + " w-36"}
                placeholder="Filter akun (6 digit)"
                maxLength={6}
                value={kodeAkun}
                onChange={(e) => setKodeAkun(e.target.value.replace(/[^\d]/g, ""))}
              />
            </div>

            <button
              type="button"
              onClick={cetakPdf}
              className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md cursor-pointer"
            >
              <FileText className="w-4 h-4" /> Cetak PDF SPTB
            </button>
          </div>

          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!data ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 text-brand animate-spin" /></div>
          ) : !baris.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">Belum ada transaksi belanja pada periode ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="text-slate-500 border-b border-mist bg-paper/40">
                    <th className="py-3 px-4 font-bold">Tanggal</th>
                    <th className="py-3 px-4 font-bold">Jenis</th>
                    <th className="py-3 px-4 font-bold col-nama">Uraian</th>
                    <th className="py-3 px-4 font-bold">Akun</th>
                    <th className="py-3 px-4 font-bold text-right">Bruto</th>
                    <th className="py-3 px-4 font-bold text-right">Pajak</th>
                    <th className="py-3 px-4 font-bold text-right">Netto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {baris.map((r, i) => (
                    <tr key={`${r.jenis}-${r.id}-${i}`} className="hover:bg-paper/40">
                      <td className="py-3 px-4 whitespace-nowrap">{tgl(r.tanggal)}</td>
                      <td className="py-3 px-4 font-semibold">{r.label_jenis}</td>
                      <td className="py-3 px-4 min-w-48 col-nama">{r.uraian}</td>
                      <td className="py-3 px-4 font-mono text-xs">{r.kode_akun}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-bold tabular-nums">{rupiah(r.bruto)}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-right tabular-nums text-rose-600">{rupiah(r.pajak)}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-emerald-700 tabular-nums">{rupiah(r.netto)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </Halaman>
  );
}
