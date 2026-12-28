import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Plus, Search } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { hariIni, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { AksiBaris, Halaman, KartuRingkas, PesanGalat, Toast } from "../../bersama/Komponen";
import { konfirmasi } from "../../bersama/Dialog";

// =========================================================
// DAFTAR SERVIS KENDARAAN DINAS
// =========================================================
//
// Satu daftar untuk tiga asal data: laporan WhatsApp bot SisKA, rekap
// :8004, dan SPBY yang dibuat di sini. PDF laporan WhatsApp adalah berkas
// asli dari bot; PDF dari web disusun server dari data tersimpan.

const SUMBER = {
  whatsapp: ["WhatsApp", "bg-emerald-50 text-emerald-700"],
  "web-spby": ["Web", "bg-brand/10 text-brand"],
};

function Asal({ sumber }) {
  const [label, warna] = SUMBER[sumber] || ["Rekap", "bg-slate-100 text-slate-600"];
  return <span className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap ${warna}`}>{label}</span>;
}

const jumlah = (baris) => baris.reduce((a, d) => a + (Number(d.biaya) || 0), 0);

export default function DaftarServis({ operator }) {
  const tahunIni = Number(hariIni().slice(0, 4));
  const [daftar, setDaftar] = useState(null);
  const [galat, setGalat] = useState("");
  const [tahun, setTahun] = useState(String(tahunIni));
  const [jenis, setJenis] = useState("");
  const [cari, setCari] = useState("");
  const [putaran, setPutaran] = useState(0);
  const [toast, setToast] = useState(null);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `api/kwitansi/servis-kendaraan${tahun ? `?tahun=${tahun}` : ""}` })
      .then((r) => {
        if (usang) return;
        setDaftar(r);
        setGalat("");
      })
      .catch((e) => {
        if (usang) return;
        setDaftar([]);
        setGalat(e.message || "Gagal memuat daftar servis kendaraan");
      });
    return () => {
      usang = true;
    };
  }, [tahun, putaran]);

  const tersaring = useMemo(() => {
    const c = cari.trim().toLowerCase();
    return (daftar || []).filter(
      (d) =>
        (!jenis || d.jenis === jenis) &&
        (!c || [d.nama_kendaraan, d.plat, d.bengkel, d.pelapor_nama, d.nomor_spby].join(" ").toLowerCase().includes(c)),
    );
  }, [daftar, jenis, cari]);

  const hapus = async (d) => {
    const ok = await konfirmasi({
      judul: "Hapus Data Servis?",
      pesan: `Hapus data servis ${d.nama_kendaraan} (${d.plat || "-"}) tanggal ${tgl(d.tanggal_servis)}? Data juga hilang dari rekap kendaraan dan tidak bisa dikembalikan.`,
      labelYa: "Hapus",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    try {
      await apiKwitansi({ url: `api/kwitansi/servis-kendaraan/${d.id}`, method: "DELETE" });
      kabari("Data servis dihapus");
      setPutaran((n) => n + 1);
    } catch (e) {
      kabari(e.message || "Gagal menghapus data servis", "error");
    }
  };

  const aksi = (d) => (
    <AksiBaris
      bisaPdf={d.sumber === "web-spby" || !!d.berkas_pdf}
      bisaUbah={!["bendahara", "ppk"].includes(operator.peran)}
      keUbah={jalur("servis-kendaraan", d.id)}
      bukaPdf={() => bukaPdf({ url: `api/kwitansi/servis-kendaraan/${d.id}/pdf` }).catch((e) => kabari(e.message, "error"))}
      hapus={() => hapus(d)}
    />
  );

  const semua = daftar || [];
  return (
    <Halaman judul="Servis Kendaraan" keterangan="SPBY pemeliharaan kendaraan dinas dari WhatsApp dan web">
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Jumlah servis", semua.length],
            ["Biaya mobil", rupiah(jumlah(semua.filter((d) => d.jenis !== "Motor")))],
            ["Biaya motor", rupiah(jumlah(semua.filter((d) => d.jenis === "Motor")))],
            ["Total biaya", rupiah(jumlah(semua))],
          ]}
        />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Cari"
                className={kelasSaring + " w-full pl-10"}
                placeholder="Cari kendaraan, plat, bengkel…"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Tahun" className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)}>
                {[tahunIni, tahunIni - 1, tahunIni - 2].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
                <option value="">Semua tahun</option>
              </select>
              <select aria-label="Jenis kendaraan" className={kelasSaring} value={jenis} onChange={(e) => setJenis(e.target.value)}>
                <option value="">Mobil dan motor</option>
                <option value="Mobil">Mobil</option>
                <option value="Motor">Motor</option>
              </select>
              {operator.peran === "operator" && (
                <Link
                  to={jalur("servis-kendaraan", "baru")}
                  className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all"
                >
                  <Plus className="w-4 h-4" /> Servis baru
                </Link>
              )}
            </div>
          </div>
          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!daftar ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 text-brand animate-spin" />
            </div>
          ) : !tersaring.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">
              {semua.length ? "Tidak ada yang cocok dengan saringan." : "Belum ada data servis kendaraan."}
            </p>
          ) : (
            <>
              {/* HP: kartu */}
              <ul className="lg:hidden divide-y divide-mist/60">
                {tersaring.map((d) => (
                  <li key={d.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{d.nama_kendaraan}</p>
                        <p className="text-xs text-slate-500 truncate">{d.plat || "-"}, {tgl(d.tanggal_servis)}</p>
                        <p className="text-xs text-slate-500 truncate">{d.bengkel || "-"}</p>
                      </div>
                      <Asal sumber={d.sumber} />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-extrabold tabular-nums">{rupiah(d.biaya)}</span>
                      {aksi(d)}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Laptop: tabel */}
              <table className="hidden lg:table w-full table-fixed text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-mist bg-paper/40">
                    <th className="py-3 pl-5 pr-3 font-bold w-32">Tanggal</th>
                    <th className="col-nama py-3 px-3 font-bold">Kendaraan</th>
                    <th className="py-3 px-3 font-bold">Bengkel</th>
                    <th className="py-3 px-3 font-bold">Pelapor</th>
                    <th className="py-3 px-3 font-bold w-24">Asal</th>
                    <th className="py-3 px-3 font-bold text-right w-32">Biaya</th>
                    <th className="py-3 pl-3 pr-5 font-bold w-40">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {tersaring.map((d) => (
                    <tr key={d.id} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">{tgl(d.tanggal_servis)}</td>
                      <td className="col-nama py-3 px-3">
                        <p className="font-bold truncate" title={d.nama_kendaraan}>{d.nama_kendaraan}</p>
                        <p className="text-xs text-slate-500 truncate">{d.plat || "-"}</p>
                      </td>
                      <td className="py-3 px-3 truncate" title={d.bengkel}>{d.bengkel || "-"}</td>
                      <td className="py-3 px-3 truncate" title={d.pelapor_nama}>{d.pelapor_nama || "-"}</td>
                      <td className="py-3 px-3"><Asal sumber={d.sumber} /></td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap">{rupiah(d.biaya)}</td>
                      <td className="py-3 pl-3 pr-5"><div className="flex justify-center">{aksi(d)}</div></td>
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
