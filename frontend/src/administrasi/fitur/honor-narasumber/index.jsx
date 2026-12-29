// Fitur Honor Tim / Narasumber: daftar + form + cetak PDF SPBY, Kwitansi & Nominatif.

import { useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { Loader2, Plus, Search, Trash2 } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { angka, hariIni, kelasInput, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import { AksiBaris, Halaman, InputRupiah, KartuRingkas, KartuSimpan, Medan, PesanGalat, Toast, TtdOperator } from "../../bersama/Komponen";
import { konfirmasi } from "../../bersama/Dialog";
import InputTanggal from "../../bersama/InputTanggal";
import { AkunKegiatan } from "../../bersama/PilihAkun";
import PilihUangMuka from "../uang-muka/PilihUangMuka";
import { usePakaiUangMuka } from "../uang-muka/pakaiUangMuka";

const ALAMAT = "api/kwitansi/honor-narasumber";
const PENERIMA_KOSONG = { nama: "", nip: "", golongan: "", peran: "Narasumber", satuan: "OJ", jumlah_jam: 1, tarif: "", persen_pph: 0 };

export default function HonorNarasumber(sesi) {
  return (
    <Routes>
      <Route index element={<Daftar {...sesi} />} />
      <Route path=":id" element={<Form {...sesi} />} />
    </Routes>
  );
}

function Daftar({ operator }) {
  const [daftar, setDaftar] = useState(null);
  const [tahun, setTahun] = useState(hariIni().slice(0, 4));
  const [cari, setCari] = useState("");
  const [galat, setGalat] = useState("");
  const [toast, setToast] = useState(null);
  const [putaran, setPutaran] = useState(0);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `${ALAMAT}?tahun=${tahun}` })
      .then((r) => !usang && (setDaftar(Array.isArray(r) ? r : []), setGalat("")))
      .catch((e) => !usang && (setDaftar([]), setGalat(e.message || "Gagal memuat daftar honor")));
    return () => {
      usang = true;
    };
  }, [tahun, putaran]);

  const tersaring = useMemo(() => {
    const c = cari.trim().toLowerCase();
    return (daftar || []).filter((d) => !c || [d.nama_kegiatan, d.penerima_utama, d.bidang].join(" ").toLowerCase().includes(c));
  }, [daftar, cari]);

  const hapus = async (d) => {
    const ok = await konfirmasi({
      judul: "Hapus Data Honor?",
      pesan: `Hapus honor "${d.nama_kegiatan}"? Data tidak bisa dikembalikan.`,
      labelYa: "Hapus",
      nada: "bahaya",
      ikon: "hapus",
    });
    if (!ok) return;
    try {
      await apiKwitansi({ url: `${ALAMAT}/${d.id}`, method: "DELETE" });
      kabari("Data honor dihapus");
      setPutaran((p) => p + 1);
    } catch (e) {
      kabari(e.message || "Gagal menghapus", "error");
    }
  };

  const semua = daftar || [];
  return (
    <Halaman judul="Honor Tim / Narasumber" keterangan="SPBY, Kwitansi, dan Daftar Nominatif Honorarium">
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Jumlah pengajuan", semua.length],
            ["Total bruto", rupiah(semua.reduce((a, d) => a + Number(d.total || 0), 0))],
            ["Total netto", rupiah(semua.reduce((a, d) => a + Number(d.netto || 0), 0))],
          ]}
        />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input className={kelasSaring + " w-full pl-10"} placeholder="Cari kegiatan atau penerima…" value={cari} onChange={(e) => setCari(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <select className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)}>
                {[2027, 2026, 2025].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              {operator.peran === "operator" && (
                <Link to={jalur("honor-narasumber", "baru")} className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md">
                  <Plus className="w-4 h-4" /> Honor baru
                </Link>
              )}
            </div>
          </div>

          <PesanGalat className="m-4">{galat}</PesanGalat>

          {!daftar ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 text-brand animate-spin" /></div>
          ) : !tersaring.length ? (
            <p className="py-16 px-4 text-center text-sm font-semibold text-slate-400">Belum ada data honor tim/narasumber.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead>
                  <tr className="text-slate-500 border-b border-mist bg-paper/40">
                    <th className="py-3 px-4 font-bold">Tanggal</th>
                    <th className="py-3 px-4 font-bold">Bidang</th>
                    <th className="py-3 px-4 font-bold col-nama">Kegiatan</th>
                    <th className="py-3 px-4 font-bold">Penerima</th>
                    <th className="py-3 px-4 font-bold text-right">Bruto</th>
                    <th className="py-3 px-4 font-bold text-right">Netto</th>
                    <th className="py-3 px-4 font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {tersaring.map((d) => (
                    <tr key={d.id} className="hover:bg-paper/40">
                      <td className="py-3 px-4 whitespace-nowrap">{tgl(d.tanggal_kegiatan)}</td>
                      <td className="py-3 px-4 font-bold">{d.bidang}</td>
                      <td className="py-3 px-4 min-w-48 col-nama font-semibold">{d.nama_kegiatan}</td>
                      <td className="py-3 px-4">{d.penerima_utama} ({d.jumlah_penerima})</td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-bold tabular-nums">{rupiah(d.total)}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-emerald-700 tabular-nums">{rupiah(d.netto)}</td>
                      <td className="py-3 px-4">
                        <div className="flex justify-center">
                          <AksiBaris
                            bisaUbah={!["bendahara", "ppk"].includes(operator.peran)}
                            keUbah={jalur("honor-narasumber", d.id)}
                            bukaPdf={() => bukaPdf({ url: `${ALAMAT}/${d.id}/pdf` }).catch((e) => kabari(e.message, "error"))}
                            hapus={() => hapus(d)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      <Toast toast={toast} />
    </Halaman>
  );
}

function Form({ operator }) {
  const { id } = useParams();
  const baru = id === "baru";
  const navigate = useNavigate();
  // Bendahara dan PPK hanya melihat. Data baru dibuat operator.
  const hanyaLihat = ["bendahara", "ppk"].includes(operator.peran) || (baru && operator.peran !== "operator");
  const [form, setForm] = useState({
    jenis_honor: "narasumber",
    dalam_rangka: "",
    tanggal_kegiatan: hariIni(),
    tanggal_spby: hariIni(),
    kegiatan: "2158.EBA.994",
    kode_akun: "522151",
    nomor_spby: "",
    no_bku: "",
    penerima: [{ ...PENERIMA_KOSONG }],
  });
  const [pegawai, setPegawai] = useState([]);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState("");

  useEffect(() => {
    apiKwitansi({ url: "api/kwitansi/pegawai" })
      .then((p) => setPegawai(Array.isArray(p) ? p : []))
      .catch(() => {});
    if (!baru) {
      apiKwitansi({ url: `${ALAMAT}/${id}` })
        .then((b) => b?.isian && setForm((f) => ({ ...f, ...b.isian })))
        .catch((e) => setGalat(e.message || "Gagal memuat data"));
    }
  }, [id, baru]);

  const um = usePakaiUangMuka("honor-narasumber");
  const totalBruto = form.penerima.reduce((a, p) => a + (Number(p.jumlah_jam) || 1) * (Number(p.tarif) || 0), 0);
  const totalPajak = form.penerima.reduce(
    (a, p) => a + Math.round(((Number(p.jumlah_jam) || 1) * (Number(p.tarif) || 0) * (Number(p.persen_pph) || 0)) / 100),
    0,
  );

  const ubahPenerima = (i, k, v) =>
    setForm((f) => ({ ...f, penerima: f.penerima.map((p, idx) => (idx === i ? { ...p, [k]: v } : p)) }));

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

  return (
    <Halaman judul={baru ? "Honor Baru" : hanyaLihat ? "Lihat Honor" : "Ubah Honor"} keterangan="SPBY, Kwitansi, dan Daftar Nominatif Honorarium" kembali={jalur("honor-narasumber")}>
      <PesanGalat className="mb-6">{galat}</PesanGalat>
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 grid sm:grid-cols-2 gap-4">
            {baru && operator.peran === "operator" && (
              <PilihUangMuka
                className="sm:col-span-2"
                value={um.id}
                onChange={(val, item) => {
                  um.pilih(val, item);
                  if (item) setForm((f) => ({ ...f, kode_akun: item.kode_akun, kegiatan: item.subkomponen || f.kegiatan }));
                }}
              />
            )}
            <AkunKegiatan
              className="sm:col-span-2"
              kegiatan={form.kegiatan}
              kode={form.kode_akun}
              tanggal={form.tanggal_kegiatan}
              um={um.item}
              disabled={hanyaLihat}
              ubahKegiatan={(v) => setForm((f) => ({ ...f, kegiatan: v }))}
              ubahKode={(v) => setForm((f) => ({ ...f, kode_akun: v }))}
            />
            <Medan wajib label="Dalam rangka / Nama Kegiatan" className="sm:col-span-2">
              <textarea rows={2} className={kelasInput} value={form.dalam_rangka} onChange={(e) => setForm((f) => ({ ...f, dalam_rangka: e.target.value }))} />
            </Medan>
            <Medan label="Jenis Honorarium">
              <select className={kelasInput} value={form.jenis_honor} onChange={(e) => setForm((f) => ({ ...f, jenis_honor: e.target.value }))}>
                <option value="narasumber">Honorarium Narasumber / Moderator</option>
                <option value="tim">Honorarium Tim Pelaksana Kegiatan</option>
              </select>
            </Medan>
            <Medan wajib label="Tanggal Kegiatan">
              <InputTanggal className={kelasInput} value={form.tanggal_kegiatan} onChange={(e) => setForm((f) => ({ ...f, tanggal_kegiatan: e.target.value }))} />
            </Medan>
            <Medan label="Nomor SPBY">
              <input className={kelasInput} value={form.nomor_spby} onChange={(e) => setForm((f) => ({ ...f, nomor_spby: e.target.value }))} />
            </Medan>
            <Medan label="No. BKU">
              <input className={kelasInput} value={form.no_bku} onChange={(e) => setForm((f) => ({ ...f, no_bku: e.target.value }))} />
            </Medan>
            <div className="sm:col-span-2 min-w-0">
              <p className="text-xs font-bold text-slate-600 mb-1.5">Penanda tangan kwitansi</p>
              <TtdOperator operator={operator} nama={form.ttd_penerima_nama} nip={form.ttd_penerima_nip} />
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Daftar Penerima Honor ({form.penerima.length})</h2>
              {!hanyaLihat && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, penerima: [...f.penerima, { ...PENERIMA_KOSONG }] }))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah penerima
                </button>
              )}
            </div>

            {form.penerima.map((p, i) => (
              <div key={i} className="rounded-2xl border border-mist p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Penerima #{i + 1}</span>
                  {!hanyaLihat && form.penerima.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, penerima: f.penerima.filter((_, idx) => idx !== i) }))}
                      className="text-rose-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Medan wajib label="Nama penerima">
                    <input
                      list="daftar-pegawai-honor"
                      className={kelasInput}
                      value={p.nama}
                      onChange={(e) => {
                        const nama = e.target.value;
                        const peg = pegawai.find((x) => x.nama === nama);
                        ubahPenerima(i, "nama", nama);
                        if (peg?.nip) ubahPenerima(i, "nip", String(peg.nip).replace(/\s+/g, ""));
                      }}
                    />
                  </Medan>
                  <Medan label="Peran">
                    <input className={kelasInput} value={p.peran} onChange={(e) => ubahPenerima(i, "peran", e.target.value)} />
                  </Medan>
                  <Medan label="Jumlah (OJ/OK)">
                    <input type="number" min="1" className={kelasInput} value={p.jumlah_jam} onChange={(e) => ubahPenerima(i, "jumlah_jam", Math.max(1, Number(e.target.value) || 1))} />
                  </Medan>
                  <Medan wajib label="Tarif Satuan (Rp)">
                    <InputRupiah value={p.tarif} onChange={(v) => ubahPenerima(i, "tarif", angka(v))} />
                  </Medan>
                  <Medan label="PPh Pasal 21">
                    <select className={kelasInput} value={p.persen_pph} onChange={(e) => ubahPenerima(i, "persen_pph", Number(e.target.value))}>
                      <option value={0}>0% (Bebas Pajak)</option>
                      <option value={5}>5% (Gol III / Non-PNS NPWP)</option>
                      <option value={6}>6% (Non-NPWP)</option>
                      <option value={15}>15% (Gol IV / Eselon)</option>
                    </select>
                  </Medan>
                  <Medan label="NIP">
                    <input className={kelasInput} value={p.nip} onChange={(e) => ubahPenerima(i, "nip", e.target.value)} />
                  </Medan>
                </div>
              </div>
            ))}
            <datalist id="daftar-pegawai-honor">
              {pegawai.map((peg, idx) => (
                <option key={idx} value={peg.nama} />
              ))}
            </datalist>
          </section>
        </div>

        <KartuSimpan
          baris={[
            ["Penerima", `${form.penerima.length} orang`],
            ["Total Bruto", rupiah(totalBruto)],
            ["Potongan PPh 21", rupiah(totalPajak)],
            ["Netto", rupiah(totalBruto - totalPajak)],
          ]}
          total={totalBruto}
          kurang={[
            !form.tanggal_kegiatan && "tanggal kegiatan",
            !form.dalam_rangka.trim() && "nama kegiatan",
            form.penerima.some((p) => !p.nama.trim()) && "nama penerima",
            form.penerima.some((p) => !(Number(p.tarif) > 0)) && "tarif",
          ].filter(Boolean)}
          proses={proses}
          lihatPdf={
            hanyaLihat && baru
              ? undefined
              : () =>
                  jalankan("pdf", () =>
                    hanyaLihat ? bukaPdf({ url: `${ALAMAT}/${id}/pdf` }) : bukaPdf({ url: `${ALAMAT}/pdf`, method: "POST", body: { isian: form } }),
                  )
          }
          pdfAktif={Boolean(form.dalam_rangka.trim() && totalBruto > 0)}
          simpan={
            hanyaLihat
              ? undefined
              : () =>
                  jalankan("simpan", async () => {
                    await um.simpan({ alamat: ALAMAT, id: baru ? null : id, body: { isian: form } });
                    navigate(jalur("honor-narasumber"));
                  })
          }
          labelSimpan={baru ? "Simpan" : "Simpan perubahan"}
        />
      </div>
    </Halaman>
  );
}
