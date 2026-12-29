// Fitur Rekap SPTB: rekap seluruh realisasi SPJ bidang & cetak PDF SPTB.
// - Peran Bendahara: Detail SPTB dikelompokkan per kegiatan (No, Kegiatan, Akun, Jenis, PPh, Bruto + Total).
// - Peran Operator & lainnya: tabel transaksi datar seperti semula.

import { Fragment, useEffect, useMemo, useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { hariIni, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { Halaman, KartuRingkas, PesanGalat } from "../../bersama/Komponen";

const ALAMAT = "api/kwitansi/rekap-sptb";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

// Cadangan pengelompokan di sisi tampilan jika server belum mengirim field `kelompok`.
function kelompokkanCadangan(baris = []) {
  const peta = new Map();
  for (const r of baris) {
    const namaKegiatan = String(r.kegiatan || r.uraian || "-").trim() || "-";
    const kunci = r.uang_muka_id
      ? `um:${r.uang_muka_id}`
      : `keg:${r.bidang || ""}:${namaKegiatan.toLowerCase()}`;
    if (!peta.has(kunci)) {
      peta.set(kunci, {
        kunci,
        kegiatan: namaKegiatan,
        bidang: r.bidang || "",
        uang_muka_id: r.uang_muka_id || null,
        tanggal: r.tanggal || "",
        rincian: [],
        totalPajak: 0,
        totalBruto: 0,
        totalNetto: 0,
      });
    }
    const g = peta.get(kunci);
    g.rincian.push(r);
    g.totalPajak += Number(r.pajak) || 0;
    g.totalBruto += Number(r.bruto) || 0;
    g.totalNetto += Number(r.netto) || 0;
  }
  return Array.from(peta.values()).map((g, i) => ({ no: i + 1, ...g }));
}

export default function RekapSptb({ operator }) {
  const modeBendahara = operator.peran === "bendahara";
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

  const baris = useMemo(() => data?.baris || [], [data]);
  const kelompok = useMemo(
    () => (Array.isArray(data?.kelompok) ? data.kelompok : kelompokkanCadangan(baris)),
    [data, baris],
  );

  return (
    <Halaman
      judul="Rekap SPTB"
      keterangan={
        modeBendahara
          ? "Detail Surat Pernyataan Tanggung Jawab Belanja (SPTB) per kegiatan"
          : "Surat Pernyataan Tanggung Jawab Belanja (SPTB) per bidang"
      }
    >
      <div className="space-y-6">
        <KartuRingkas
          isi={
            modeBendahara
              ? [
                  ["Jumlah kegiatan", kelompok.length],
                  ["Total Bruto", rupiah(data?.totalBruto || 0)],
                  ["Total PPh", rupiah(data?.totalPajak || 0)],
                  ["Total Netto", rupiah(data?.totalNetto || 0)],
                ]
              : [
                  ["Jumlah transaksi", baris.length],
                  ["Total Bruto", rupiah(data?.totalBruto || 0)],
                  ["Total Pajak", rupiah(data?.totalPajak || 0)],
                  ["Total Netto", rupiah(data?.totalNetto || 0)],
                ]
          }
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

          {modeBendahara && (
            <div className="px-4 sm:px-5 py-3 border-b border-mist/60 bg-paper/40 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-navy">Detail SPTB</h2>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {kelompok.length} kegiatan • {baris.length} rincian belanja
              </span>
            </div>
          )}

          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!data ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 text-brand animate-spin" /></div>
          ) : !baris.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">Belum ada transaksi belanja pada periode ini.</p>
          ) : modeBendahara ? (
            <TabelDetailBendahara kelompok={kelompok} data={data} />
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

function TabelDetailBendahara({ kelompok, data }) {
  return (
    <>
      {/* Tampilan kartu rapi di HP (tanpa geser samping) */}
      <div className="md:hidden divide-y divide-mist">
        {kelompok.map((k) => (
          <div key={k.kunci} className="p-4 space-y-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-navy text-white text-xs font-extrabold shrink-0 tabular-nums">
                  {k.no}
                </span>
                <p className="text-sm font-extrabold text-navy break-words">{k.kegiatan}</p>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {k.bidang ? `Bidang ${k.bidang}` : ""}{k.tanggal ? ` • ${tgl(k.tanggal)}` : ""} • {k.rincian.length} rincian
              </p>
            </div>

            <div className="rounded-2xl border border-mist overflow-hidden divide-y divide-mist/70">
              {k.rincian.map((r, idx) => (
                <div key={`${r.jenis}-${r.id}-${idx}`} className="p-3 bg-white flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-paper border border-mist text-navy tabular-nums">
                        {r.kode_akun}
                      </span>
                      <span className="text-xs font-bold text-navy">{r.label_jenis}</span>
                    </div>
                    {r.uraian && r.uraian.trim().toLowerCase() !== k.kegiatan.trim().toLowerCase() && (
                      <p className="text-[11px] text-slate-500 mt-1 break-words">{r.uraian}</p>
                    )}
                    <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      PPh: <span className={Number(r.pajak) > 0 ? "text-rose-600 font-semibold" : ""}>{rupiah(r.pajak)}</span>
                    </p>
                  </div>
                  <p className="text-xs font-extrabold text-navy tabular-nums whitespace-nowrap shrink-0">
                    {rupiah(r.bruto)}
                  </p>
                </div>
              ))}
              <div className="px-3 py-2.5 bg-paper/70 flex items-center justify-between gap-3">
                <span className="text-xs font-extrabold text-navy">Total</span>
                <div className="text-right tabular-nums">
                  <p className="text-xs font-black text-navy">{rupiah(k.totalBruto)}</p>
                  {k.totalPajak > 0 && (
                    <p className="text-[11px] font-semibold text-rose-600">PPh {rupiah(k.totalPajak)}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}

        <div className="p-4 bg-paper/80 flex items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wide text-navy">Total Keseluruhan</span>
          <div className="text-right tabular-nums">
            <p className="text-sm font-black text-navy">{rupiah(data?.totalBruto || 0)}</p>
            <p className="text-[11px] font-semibold text-slate-500">PPh {rupiah(data?.totalPajak || 0)}</p>
          </div>
        </div>
      </div>

      {/* Tabel Detail SPTB per kegiatan (layar sedang & lebar) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm border-collapse min-w-[720px]">
          <thead>
            <tr className="text-slate-500 border-b border-mist bg-paper/60">
              <th className="py-3 px-3 font-bold w-14 border-r border-mist/70">No</th>
              <th className="py-3 px-4 font-bold col-nama border-r border-mist/70">Kegiatan</th>
              <th className="py-3 px-3 font-bold w-28 border-r border-mist/70">Akun</th>
              <th className="py-3 px-4 font-bold col-nama border-r border-mist/70">Jenis</th>
              <th className="py-3 px-4 font-bold text-right w-36 border-r border-mist/70">PPh</th>
              <th className="py-3 px-4 font-bold text-right w-44">Bruto</th>
            </tr>
          </thead>
          <tbody>
            {kelompok.map((k) => {
              const spanKegiatan = k.rincian.length + 1;
              return (
                <Fragment key={k.kunci}>
                  {k.rincian.map((r, idx) => (
                    <tr
                      key={`${r.jenis}-${r.id}-${idx}`}
                      className="hover:bg-paper/40 border-b border-mist/60"
                    >
                      {idx === 0 && (
                        <>
                          <td
                            rowSpan={spanKegiatan}
                            className="py-3.5 px-3 font-extrabold text-navy align-top border-r border-b border-mist tabular-nums bg-white"
                          >
                            {k.no}
                          </td>
                          <td
                            rowSpan={spanKegiatan}
                            className="py-3.5 px-4 col-nama align-top border-r border-b border-mist bg-white min-w-52"
                          >
                            <p className="font-bold text-navy leading-snug">{k.kegiatan}</p>
                            <p className="text-[11px] text-slate-500 mt-1">
                              {k.bidang ? `Bidang ${k.bidang}` : ""}
                              {k.tanggal ? ` • ${tgl(k.tanggal)}` : ""}
                              {k.uang_muka_id ? ` • UM #${k.uang_muka_id}` : ""}
                            </p>
                          </td>
                        </>
                      )}
                      <td className="py-3 px-3 font-mono text-xs font-bold text-navy border-r border-mist/60 whitespace-nowrap tabular-nums">
                        {r.kode_akun}
                      </td>
                      <td className="py-3 px-4 col-nama border-r border-mist/60">
                        <span className="font-semibold text-navy block">{r.label_jenis}</span>
                        {r.uraian && r.uraian.trim().toLowerCase() !== k.kegiatan.trim().toLowerCase() && (
                          <span className="text-[11px] text-slate-500 block mt-0.5">{r.uraian}</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 whitespace-nowrap text-right tabular-nums border-r border-mist/60 ${
                          Number(r.pajak) > 0 ? "text-rose-600 font-semibold" : "text-slate-400"
                        }`}
                      >
                        {rupiah(r.pajak)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-navy tabular-nums">
                        {rupiah(r.bruto)}
                      </td>
                    </tr>
                  ))}

                  {/* Baris subtotal Total per kegiatan */}
                  <tr className="bg-paper/70 border-b border-mist">
                    <td
                      colSpan={2}
                      className="py-2.5 px-4 text-right text-xs font-extrabold uppercase tracking-wide text-slate-600 border-r border-mist/60"
                    >
                      Total
                    </td>
                    <td
                      className={`py-2.5 px-4 whitespace-nowrap text-right text-xs font-extrabold tabular-nums border-r border-mist/60 ${
                        k.totalPajak > 0 ? "text-rose-600" : "text-slate-500"
                      }`}
                    >
                      {rupiah(k.totalPajak)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-right text-sm font-black text-navy tabular-nums">
                      {rupiah(k.totalBruto)}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-paper border-t-2 border-mist">
              <td colSpan={4} className="py-3.5 px-4 text-right text-xs font-extrabold uppercase tracking-wide text-navy border-r border-mist/70">
                Total Keseluruhan
              </td>
              <td className="py-3.5 px-4 whitespace-nowrap text-right text-sm font-black text-rose-600 tabular-nums border-r border-mist/70">
                {rupiah(data?.totalPajak || 0)}
              </td>
              <td className="py-3.5 px-4 whitespace-nowrap text-right text-sm font-black text-navy tabular-nums">
                {rupiah(data?.totalBruto || 0)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
