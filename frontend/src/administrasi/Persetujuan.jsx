import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BookOpenCheck, CheckCircle2, ExternalLink, Loader2, RotateCcw, Search, Send, Undo2, XCircle } from "lucide-react";
import { apiKwitansi } from "../services/sesiKwitansi";
import { Halaman, KartuRingkas, PesanGalat, Toast } from "./bersama/Komponen";
import { konfirmasi, mintaIsian } from "./bersama/Dialog";
import { hariIni, kelasSaring, rupiah, tgl, tglWaktu } from "./bersama/alat";
import { akunUm, labelAkun } from "./bersama/pagu";
import { jalur } from "./jalur";
import { namaPersetujuan } from "./menu";

// =========================================================
// PERSETUJUAN PPK DAN BUKU BKU  /administrasi/persetujuan
// =========================================================
//
// Operator mengajukan SPBY yang sudah tersimpan ke PPK. PPK menyetujui
// (Nomor BKU terbit otomatis, berurutan menurut waktu persetujuan) atau
// mengembalikan dengan catatan. Bendahara membaca Buku BKU dan yang sudah
// disetujui; admin memantau semuanya.
// Server yang memutuskan semua aturan; halaman ini hanya menampilkan.

const BIDANG = ["BMN", "PTUK", "TU", "AKLAP", "PA"];

const STATUS = {
  belum: { label: "Belum diajukan", kelas: "bg-slate-100 text-slate-600" },
  diajukan: { label: "Menunggu PPK", kelas: "bg-amber-50 text-amber-700 border border-amber-200" },
  disetujui: { label: "Disetujui", kelas: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  dikembalikan: { label: "Dikembalikan", kelas: "bg-rose-50 text-rose-700 border border-rose-200" },
};

const kelasTombol =
  "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer";

// Uang muka ditampilkan di daftar yang sama, tetapi memakai rutenya sendiri
// (api/kwitansi/uang-muka) dan tidak mendapat Nomor BKU.
const STATUS_UANG_MUKA = { draft: "belum", cair: "disetujui", selesai: "disetujui" };
const barisUangMuka = (u) => ({
  isUangMuka: true,
  jenis: "uang-muka",
  id: u.id,
  bidang: u.bidang,
  uraian: `${u.keperluan} (${[...new Set(akunUm(u).map((r) => r.kode_akun))].join(", ")})`,
  tanggal: u.tanggal,
  nilai: u.nominal,
  label: "Uang Muka",
  status: STATUS_UANG_MUKA[u.status] || u.status,
  catatan: u.catatan_ppk,
  diajukan_oleh: u.diajukan_oleh,
  diajukan_pada: u.diajukan_pada,
  waktu: u.diajukan_pada || u.dibuat_pada,
  ajuan_sendiri: u.ajuan_sendiri,
  anggaran: u.anggaran,
  daftar_anggaran: u.daftar_anggaran,
});

const selisihKas = (um) => {
  const n = Number(um.total_spj) - Number(um.nominal);
  return n > 0 ? `kurang bayar ${rupiah(n)}` : n < 0 ? `lebih bayar ${rupiah(-n)}` : "nihil";
};

// Uang muka bisa memakai beberapa akun, SPJ selalu satu.
const daftarAnggaran = (d) => d.daftar_anggaran || (d.anggaran ? [d.anggaran] : []);

function SisaPagu({ a }) {
  if (!a.pagu) return <p>Pagu akun {labelAkun(a)} belum diisi.</p>;
  if (a.sisa < 0) return <p className="font-bold text-rose-700">Melebihi pagu akun {labelAkun(a)} sebesar {rupiah(-a.sisa)}.</p>;
  return (
    <p>
      Sisa pagu akun {labelAkun(a)} setelah ini: <span className="font-bold text-emerald-700">{rupiah(a.sisa)}</span>
    </p>
  );
}

// Yang perlu dilihat PPK sebelum memutuskan (db/pemeriksaanPpk.js).
function BahanPeriksa({ d }) {
  const { uang_muka: um } = d;
  const anggaran = daftarAnggaran(d);
  if (d.status !== "diajukan" || !anggaran.length) return null;
  return (
    <div className="mt-1 text-xs text-slate-500 space-y-0.5">
      {!d.isUangMuka &&
        (um ? (
          <p>
            <Link to={jalur("uang-muka", um.id)} className="font-semibold text-brand hover:underline">Uang Muka #{um.id}</Link>{" "}
            {rupiah(um.nominal)}, total {um.jumlah_spj} SPJ {rupiah(um.total_spj)}: <span className="font-bold text-navy">{selisihKas(um)}</span>
          </p>
        ) : (
          <p>Tidak dihubungkan ke uang muka.</p>
        ))}
      {anggaran.length === 1 ? (
        <SisaPagu a={anggaran[0]} />
      ) : (
        <>
          <p>Sisa pagu setelah ini:</p>
          {anggaran.map((a) => (
            <p key={labelAkun(a)}>
              {labelAkun(a)}{" "}
              <span className={`font-bold whitespace-nowrap ${!a.pagu ? "" : a.sisa < 0 ? "text-rose-700" : "text-emerald-700"}`}>
                {!a.pagu ? "belum diisi" : a.sisa < 0 ? `lebih ${rupiah(-a.sisa)}` : rupiah(a.sisa)}
              </span>
            </p>
          ))}
        </>
      )}
    </div>
  );
}

export default function Persetujuan({ operator }) {
  const ppk = operator.peran === "ppk";
  const op = operator.peran === "operator";
  const bendahara = operator.peran === "bendahara" && !operator.pemantau;
  const semuaBidang = !op;

  // Tab: operator mulai dari yang perlu diajukan, lainnya dari antrean PPK.
  const TAB = op
    ? [
        ["perlu", "Perlu diajukan"],
        ["diajukan", "Menunggu PPK"],
        ["disetujui", "Disetujui"],
        ["bku", "Buku BKU"],
      ]
    : bendahara
    ? [
        ["bku", "Buku BKU"],
        ["disetujui", "Sudah disetujui"],
      ]
    : ppk
    ? [
        ["uang-muka", "Uang Muka"],
        ["spj", "SPJ"],
        ["disetujui", "Disetujui"],
        ["dikembalikan", "Dikembalikan"],
        ["bku", "Buku BKU"],
      ]
    : [
        ["diajukan", "Menunggu persetujuan"],
        ["disetujui", "Disetujui"],
        ["dikembalikan", "Dikembalikan"],
        ["bku", "Buku BKU"],
      ];

  const tahunIni = Number(hariIni().slice(0, 4));
  // Dashboard PPK membuka langsung tab yang dituju (?tab=spj).
  const [param] = useSearchParams();
  const [tab, setTab] = useState(() => TAB.find(([k]) => k === param.get("tab"))?.[0] || TAB[0][0]);
  // PPK mulai dari semua tahun supaya antrean akhir tahun tidak terlewat.
  const [tahun, setTahun] = useState(ppk ? "" : String(tahunIni));
  const [bidang, setBidang] = useState("");
  const [cari, setCari] = useState("");
  const [data, setData] = useState(null);
  const [bku, setBku] = useState(null);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(null); // kunci baris yang sedang diproses
  const [putaran, setPutaran] = useState(0);
  const [toast, setToast] = useState(null);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams({ tahun, bidang });
    Promise.all([
      apiKwitansi({ url: `api/kwitansi/persetujuan?${q}` }),
      apiKwitansi({ url: `api/kwitansi/persetujuan/bku?${new URLSearchParams({ tahun: tahun || tahunIni, bidang })}` }),
    ])
      .then(([d, b]) => {
        if (usang) return;
        setData([...d.dokumen, ...d.uangMuka.map(barisUangMuka)].sort((x, y) => String(y.waktu || "").localeCompare(String(x.waktu || ""))));
        setBku(b.baris);
        setGalat("");
      })
      .catch((e) => {
        if (usang) return;
        setData([]);
        setBku([]);
        setGalat(e.message || "Gagal memuat data persetujuan");
      });
    return () => {
      usang = true;
    };
  }, [tahun, bidang, putaran, tahunIni]);

  const semua = useMemo(() => data || [], [data]);
  const hitung = (s) => semua.filter((d) => d.status === s).length;
  const antrean = {
    "uang-muka": semua.filter((d) => d.status === "diajukan" && d.isUangMuka).length,
    spj: semua.filter((d) => d.status === "diajukan" && !d.isUangMuka).length,
  };

  const tersaring = useMemo(() => {
    const c = cari.trim().toLowerCase();
    const cocokTab = (d) =>
      tab === "perlu"
        ? d.status === "belum" || d.status === "dikembalikan"
        : tab === "uang-muka" || tab === "spj"
          ? d.status === "diajukan" && Boolean(d.isUangMuka) === (tab === "uang-muka")
          : d.status === tab;
    return semua.filter(
      (d) => cocokTab(d) && (!c || [d.uraian, d.label, d.bidang, d.nomor_bku, d.diajukan_oleh].join(" ").toLowerCase().includes(c)),
    );
  }, [semua, tab, cari]);

  const jalankan = async (d, aksi, body, pesan) => {
    setSibuk(`${d.jenis}-${d.id}`);
    try {
      let url = aksi === "ajukan" ? "api/kwitansi/persetujuan/ajukan" : `api/kwitansi/persetujuan/${d.pengajuan_id}/${aksi}`;
      let kirim = aksi === "ajukan" ? { jenis: d.jenis, id: d.id } : body;
      if (d.isUangMuka) {
        url = `api/kwitansi/uang-muka/${d.id}/${aksi === "ajukan" ? "ajukan" : "putus"}`;
        kirim = aksi === "ajukan" ? {} : { status: aksi === "setujui" ? "disetujui" : "dikembalikan", catatan: body.catatan };
      }
      const hasil = await apiKwitansi({ url, method: "POST", body: kirim });
      kabari(typeof pesan === "function" ? pesan(hasil) : pesan);
      setPutaran((n) => n + 1);
    } catch (e) {
      kabari(e.message || "Gagal memproses", "error");
    } finally {
      setSibuk(null);
    }
  };

  const ajukan = (d) => jalankan(d, "ajukan", null, "Diajukan ke PPK");
  const tarik = async (d) => {
    const ok = await konfirmasi({
      judul: "Tarik Pengajuan?",
      pesan: `Tarik pengajuan "${d.uraian}"? Dokumen bisa diubah lagi lalu diajukan ulang.`,
      labelYa: "Ya, Tarik",
      nada: "peringatan",
    });
    if (ok) jalankan(d, "tarik", {}, "Pengajuan ditarik");
  };
  const setujui = async (d) => {
    const lebih = daftarAnggaran(d).filter((a) => a.pagu > 0 && a.sisa < 0);
    const peringatan = lebih.length
      ? `Perhatian: melebihi pagu akun ${lebih.map((a) => `${labelAkun(a)} sebesar ${rupiah(-a.sisa)}`).join(", ")}.`
      : "";
    if (d.isUangMuka) {
      const ok = await konfirmasi({
        judul: "Setujui Uang Muka?",
        pesan: `Setujui Uang Muka "${d.uraian}" sebesar ${rupiah(d.nilai)}?`,
        peringatan,
        labelYa: "Ya, Setujui",
        nada: "sukses",
      });
      if (ok) jalankan(d, "setujui", {}, "Uang muka disetujui");
      return;
    }
    const ok = await konfirmasi({
      judul: `Setujui ${d.label}?`,
      pesan: `Setujui ${d.label} "${d.uraian}" sebesar ${rupiah(d.nilai)}? Nomor BKU akan terbit dan tidak bisa dipakai ulang.`,
      peringatan,
      labelYa: "Ya, Setujui",
      nada: "sukses",
    });
    if (ok) jalankan(d, "setujui", {}, (h) => `Disetujui. Nomor BKU ${h.nomor.join(", ")}`);
  };
  const kembalikan = async (d) => {
    const catatan = await mintaIsian({
      judul: "Kembalikan ke Operator",
      pesan: `Tulis catatan perbaikan untuk operator ${d.bidang} pada "${d.uraian}".`,
      labelInput: "Catatan perbaikan",
      placeholder: "Contoh: Lengkapi bukti lampiran atau perbaiki kode akun...",
      labelYa: "Kembalikan",
      pesanWajib: "Catatan perbaikan wajib diisi.",
      nada: "bahaya",
    });
    if (catatan) jalankan(d, "kembalikan", { catatan }, "Dikembalikan ke operator");
  };
  const batalkan = async (d) => {
    const alasan = await mintaIsian({
      judul: "Batalkan Persetujuan?",
      pesan: `Persetujuan "${d.uraian}" akan dibatalkan dan Nomor BKU ${d.nomor_bku} akan ditandai batal.`,
      labelInput: "Alasan pembatalan",
      placeholder: "Tulis alasan pembatalan persetujuan...",
      labelYa: "Batalkan Persetujuan",
      pesanWajib: "Alasan pembatalan wajib diisi.",
      nada: "bahaya",
    });
    if (alasan) jalankan(d, "batalkan", { alasan }, "Persetujuan dibatalkan");
  };

  const aksi = (d) => {
    const proses = sibuk === `${d.jenis}-${d.id}`;
    const tombol = [];
    if (op && (d.status === "belum" || d.status === "dikembalikan")) {
      tombol.push(
        <button key="a" type="button" onClick={() => ajukan(d)} disabled={proses || !!d.belumSiap} title={d.belumSiap || "Ajukan ke PPK"} className={`${kelasTombol} bg-brand text-white hover:bg-navy`}>
          {proses ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Ajukan
        </button>,
      );
    }
    if (op && d.status === "diajukan" && !d.isUangMuka) {
      tombol.push(
        <button key="t" type="button" onClick={() => tarik(d)} disabled={proses} className={`${kelasTombol} border border-mist bg-white hover:bg-paper text-slate-700`}>
          <Undo2 className="w-3.5 h-3.5" /> Tarik
        </button>,
      );
    }
    if (ppk && d.status === "diajukan") {
      // Pengaju dan penyetuju harus orang berbeda; server juga menolaknya.
      tombol.push(
        <button key="s" type="button" onClick={() => setujui(d)} disabled={proses || d.ajuan_sendiri} title={d.ajuan_sendiri ? "Harus disetujui PPK lain" : "Setujui"} className={`${kelasTombol} bg-emerald-600 text-white hover:bg-emerald-700`}>
          {proses ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Setujui
        </button>,
      );
      tombol.push(
        <button key="k" type="button" onClick={() => kembalikan(d)} disabled={proses} className={`${kelasTombol} border border-rose-200 bg-white hover:bg-rose-50 text-rose-700`}>
          <RotateCcw className="w-3.5 h-3.5" /> Kembalikan
        </button>,
      );
    }
    if (ppk && d.status === "disetujui" && !d.isUangMuka) {
      tombol.push(
        <button key="b" type="button" onClick={() => batalkan(d)} disabled={proses} className={`${kelasTombol} border border-mist bg-white hover:bg-rose-50 text-rose-700`}>
          <XCircle className="w-3.5 h-3.5" /> Batalkan
        </button>,
      );
    }
    tombol.push(
      <Link key="l" to={jalur(d.jenis, d.id)} title="Buka dokumen" aria-label="Buka dokumen" className={`${kelasTombol} border border-mist bg-white hover:bg-paper text-slate-600`}>
        <ExternalLink className="w-3.5 h-3.5" />
      </Link>,
    );
    return <div className="flex flex-wrap items-center justify-center gap-1.5">{tombol}</div>;
  };

  const ajuanSendiri = (d) =>
    ppk && d.status === "diajukan" && d.ajuan_sendiri && (
      <p className="text-xs font-semibold text-amber-700 mt-0.5">Anda yang mengajukan, jadi harus disetujui PPK lain.</p>
    );

  const lencana = (d) => (
    <div className="flex flex-col items-center gap-1">
      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap ${STATUS[d.status]?.kelas || ""}`}>{STATUS[d.status]?.label || d.status}</span>
      {d.nomor_bku && <span className="text-[11px] font-bold text-emerald-700 tabular-nums">BKU {d.nomor_bku}</span>}
    </div>
  );

  const catatan = (d) =>
    d.catatan && d.status === "dikembalikan" ? <p className="text-xs text-rose-700 mt-1">Catatan PPK: {d.catatan}</p> : null;

  const menunggu = semua.filter((d) => d.status === "diajukan");
  const bkuSah = (bku || []).filter((b) => !b.batal);
  const ringkas = op
    ? [
        ["Perlu diajukan", hitung("belum") + hitung("dikembalikan")],
        ["Menunggu PPK", hitung("diajukan")],
        ["Disetujui", hitung("disetujui")],
        ["Nomor BKU terbit", bkuSah.length],
      ]
    : bendahara
    ? [
        ["Nomor BKU terbit", bkuSah.length],
        ["Total netto BKU", rupiah(bkuSah.reduce((a, b) => a + (Number(b.netto) || 0), 0))],
        ["Sudah disetujui", hitung("disetujui")],
        ["Masih menunggu PPK", menunggu.length],
      ]
    : [
        ["Menunggu persetujuan", menunggu.length],
        ["Nilai menunggu", rupiah(menunggu.reduce((a, d) => a + d.nilai, 0))],
        ["Disetujui", hitung("disetujui")],
        ["Nomor BKU terbit", bkuSah.length],
      ];

  return (
    <Halaman
      judul={namaPersetujuan(operator)}
      keterangan={ppk ? "Setujui SPBY dari semua bidang" : semuaBidang ? "Semua bidang" : `Bidang ${operator.bidang}`}
    >
      <div className="space-y-6">
        <KartuRingkas isi={ringkas} />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 space-y-3">
            <div role="tablist" className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-1">
              {TAB.map(([kode, label]) => (
                <button
                  key={kode}
                  type="button"
                  role="tab"
                  aria-selected={tab === kode}
                  onClick={() => setTab(kode)}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    tab === kode ? "bg-navy text-white" : "bg-paper text-slate-600 hover:bg-mist/60"
                  }`}
                >
                  {label}
                  {antrean[kode] > 0 && ` (${antrean[kode]})`}
                </button>
              ))}
            </div>
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input aria-label="Cari" className={kelasSaring + " w-full pl-10"} placeholder="Cari uraian, jenis, nomor BKU…" value={cari} onChange={(e) => setCari(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                {semuaBidang && (
                  <select aria-label="Bidang" className={kelasSaring} value={bidang} onChange={(e) => setBidang(e.target.value)}>
                    <option value="">Semua bidang</option>
                    {BIDANG.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                )}
                <select aria-label="Tahun" className={kelasSaring} value={tab === "bku" ? tahun || tahunIni : tahun} onChange={(e) => setTahun(e.target.value)}>
                  {[tahunIni + 1, tahunIni, tahunIni - 1].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                  {tab !== "bku" && <option value="">Semua tahun</option>}
                </select>
              </div>
            </div>
          </div>
          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!data ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 text-brand animate-spin" />
            </div>
          ) : tab === "bku" ? (
            <BukuBku baris={bku || []} cari={cari} semuaBidang={semuaBidang} />
          ) : !tersaring.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">
              {cari ? "Tidak ada yang cocok dengan pencarian." : tab in antrean ? "Tidak ada pengajuan yang menunggu." : "Belum ada dokumen di sini."}
            </p>
          ) : (
            <>
              {/* HP: kartu */}
              <ul className="xl:hidden divide-y divide-mist/60">
                {tersaring.map((d) => (
                  <li key={`${d.jenis}-${d.id}`} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold line-clamp-2">{d.uraian}</p>
                        <p className="text-xs text-slate-500">
                          {d.label}, {tgl(d.tanggal)}
                          {semuaBidang && `, ${d.bidang}`}
                        </p>
                        {catatan(d)}{ajuanSendiri(d)}
                        <BahanPeriksa d={d} />
                        {d.belumSiap && op && <p className="text-xs text-amber-700 mt-1">{d.belumSiap}</p>}
                      </div>
                      {lencana(d)}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-sm font-extrabold tabular-nums">{rupiah(d.nilai)}</span>
                      {aksi(d)}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Laptop: tabel */}
              <table className="hidden xl:table w-full table-fixed text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-mist bg-paper/40">
                    <th className="py-3 pl-5 pr-3 font-bold w-28">Tanggal</th>
                    {semuaBidang && <th className="py-3 px-3 font-bold w-20">Bidang</th>}
                    <th className="py-3 px-3 font-bold w-36">Jenis</th>
                    <th className="col-nama py-3 px-3 font-bold">Uraian</th>
                    <th className="py-3 px-3 font-bold text-right w-36">Nilai</th>
                    <th className="py-3 px-3 font-bold w-32">Status</th>
                    <th className="py-3 pl-3 pr-5 font-bold w-72">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {tersaring.map((d) => (
                    <tr key={`${d.jenis}-${d.id}`} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">{tgl(d.tanggal)}</td>
                      {semuaBidang && <td className="py-3 px-3">{d.bidang}</td>}
                      <td className="py-3 px-3">{d.label}</td>
                      <td className="col-nama py-3 px-3" title={d.uraian}>
                        <span className="line-clamp-2 font-semibold">{d.uraian}</span>
                        {catatan(d)}{ajuanSendiri(d)}
                        <BahanPeriksa d={d} />
                        {d.status === "diajukan" && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            Diajukan {d.diajukan_oleh} · {tglWaktu(d.diajukan_pada)}
                          </p>
                        )}
                        {d.belumSiap && op && <p className="text-xs text-amber-700 mt-0.5">{d.belumSiap}</p>}
                      </td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap">{rupiah(d.nilai)}</td>
                      <td className="py-3 px-3">{lencana(d)}</td>
                      <td className="py-3 pl-3 pr-5">{aksi(d)}</td>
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

// Isi Buku BKU: satu baris = satu Nomor BKU. Nomor yang dibatalkan tetap
// tampil (dicoret) supaya urutannya terlihat tanpa celah.
function BukuBku({ baris, cari, semuaBidang }) {
  const c = cari.trim().toLowerCase();
  const tampil = baris.filter((b) => !c || [b.nomor, b.uraian, b.label, b.bidang, b.kode_akun].join(" ").toLowerCase().includes(c));
  if (!tampil.length) {
    return (
      <div className="py-16 px-4 text-center">
        <BookOpenCheck className="w-8 h-8 text-slate-300 mx-auto" />
        <p className="mt-2 text-sm font-semibold text-slate-400">{c ? "Tidak ada yang cocok dengan pencarian." : "Belum ada Nomor BKU tahun ini."}</p>
      </div>
    );
  }
  const coret = (b) => (b.batal ? "line-through text-slate-400" : "");
  return (
    <>
      <ul className="xl:hidden divide-y divide-mist/60">
        {tampil.map((b) => (
          <li key={b.id} className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-sm font-extrabold tabular-nums ${coret(b)}`}>BKU {b.nomor}</p>
              <p className={`text-sm font-semibold line-clamp-2 ${coret(b)}`}>{b.uraian}</p>
              <p className="text-xs text-slate-500">
                {b.label}
                {semuaBidang && `, ${b.bidang}`} · {tglWaktu(b.disetujui_pada)}
              </p>
              {b.batal && <p className="text-xs text-rose-700 mt-1">Batal: {b.alasan_batal}</p>}
            </div>
            <span className={`text-sm font-extrabold tabular-nums whitespace-nowrap ${coret(b)}`}>{rupiah(b.netto)}</span>
          </li>
        ))}
      </ul>
      <table className="hidden xl:table w-full table-fixed text-sm">
        <thead>
          <tr className="text-slate-500 border-b border-mist bg-paper/40">
            <th className="py-3 pl-5 pr-3 font-bold w-24">No. BKU</th>
            <th className="py-3 px-3 font-bold w-40">Disetujui</th>
            {semuaBidang && <th className="py-3 px-3 font-bold w-20">Bidang</th>}
            <th className="col-nama py-3 px-3 font-bold">Uraian</th>
            <th className="py-3 px-3 font-bold text-right w-32">Bruto</th>
            <th className="py-3 px-3 font-bold text-right w-28">Pajak</th>
            <th className="py-3 pl-3 pr-5 font-bold text-right w-32">Netto</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-mist/60">
          {tampil.map((b) => (
            <tr key={b.id} className={b.batal ? "bg-rose-50/40" : "hover:bg-paper/40 transition-colors"}>
              <td className={`py-3 pl-5 pr-3 font-extrabold tabular-nums ${coret(b)}`}>{b.nomor}</td>
              <td className="py-3 px-3 text-xs whitespace-nowrap">{tglWaktu(b.disetujui_pada)}</td>
              {semuaBidang && <td className="py-3 px-3">{b.bidang}</td>}
              <td className="col-nama py-3 px-3" title={b.uraian}>
                <span className={`line-clamp-2 font-semibold ${coret(b)}`}>{b.uraian}</span>
                <p className="text-xs text-slate-500">
                  {b.label}
                  {b.kode_akun && ` · Akun ${b.kode_akun}`}
                </p>
                {b.batal && <p className="text-xs text-rose-700">Batal: {b.alasan_batal}</p>}
              </td>
              <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${coret(b)}`}>{rupiah(b.bruto)}</td>
              <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap ${coret(b)}`}>{rupiah(b.pajak)}</td>
              <td className={`py-3 pl-3 pr-5 text-right font-bold tabular-nums whitespace-nowrap ${coret(b)}`}>{rupiah(b.netto)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
