// Fitur SPBY Manual: semua isi SPBY & Kwitansi diketik sendiri, termasuk penanda tangan.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { ChevronDown, Loader2, Plus, Search } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { angka, hariIni, kelasInput, kelasSaring, rupiah, tgl } from "../../bersama/alat";
import {
  AksiBaris,
  BagianFoto,
  Halaman,
  InputRupiah,
  KartuRingkas,
  KartuSimpan,
  Medan,
  PesanGalat,
  Toast,
} from "../../bersama/Komponen";

const ATUR = {
  slug: "spby-manual",
  judul: "SPBY Manual",
  labelBaru: "SPBY baru",
  keterangan: "Surat Perintah Bayar (SPBY) & Kwitansi yang semua isinya diketik sendiri",
  keperluan: {
    label: "Untuk pembayaran",
    petunjuk: "Dicetak apa adanya",
    kurang: "untuk pembayaran",
    maks: 450,
  },
  kepada: { label: "Kepada" },
};

const BIDANG = ["BMN", "PTUK", "TU", "AKLAP", "PA"];

export default function SpbyManual(sesi) {
  return (
    <Routes>
      <Route index element={<Daftar {...sesi} />} />
      <Route path=":id" element={<Form {...sesi} />} />
    </Routes>
  );
}

function InputSaranPegawai({ value, onChange, onSelect, daftar = [] }) {
  const [terbuka, setTerbuka] = useState(false);
  const [modeSemua, setModeSemua] = useState(false);
  const wadahRef = useRef(null);

  useEffect(() => {
    const tutupLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) setTerbuka(false);
    };
    document.addEventListener("mousedown", tutupLuar);
    return () => document.removeEventListener("mousedown", tutupLuar);
  }, []);

  const tersaring = useMemo(() => {
    const k = String(value || "").trim().toLowerCase();
    if (!k || modeSemua) return daftar;
    const cocok = daftar.filter((item) => item.nama.toLowerCase().includes(k));
    return cocok.length ? cocok : daftar;
  }, [value, daftar, modeSemua]);

  return (
    <div ref={wadahRef} className="relative">
      <div className="relative">
        <input
          className={kelasInput + " pr-9"}
          placeholder="Pilih atau ketik nama pegawai"
          value={value}
          onFocus={() => {
            setModeSemua(true);
            setTerbuka(true);
          }}
          onChange={(e) => {
            setModeSemua(false);
            setTerbuka(true);
            onChange(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setTerbuka(false);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            setModeSemua(true);
            setTerbuka((v) => !v);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-navy cursor-pointer"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${terbuka ? "rotate-180" : ""}`} />
        </button>
      </div>

      {terbuka && tersaring.length > 0 && (
        <ul className="absolute left-0 right-0 z-40 mt-1.5 max-h-56 overflow-y-auto rounded-2xl bg-white border border-mist shadow-xl py-1.5 divide-y divide-mist/50">
          {tersaring.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  onSelect(item);
                  setTerbuka(false);
                }}
                className="w-full text-left px-3.5 py-2 bg-white hover:bg-paper text-navy transition-colors cursor-pointer"
              >
                <span className="block text-sm font-bold leading-snug">{item.nama}</span>
                {item.nip && <span className="block text-[11px] text-slate-400">NIP. {item.nip}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Daftar({ operator }) {
  const alamat = `api/kwitansi/${ATUR.slug}`;
  const semuaBidang = operator.peran !== "operator";
  const tahunIni = Number(hariIni().slice(0, 4));
  const [daftar, setDaftar] = useState(null);
  const [galat, setGalat] = useState("");
  const [tahun, setTahun] = useState(String(tahunIni));
  const [bidang, setBidang] = useState("");
  const [cari, setCari] = useState("");
  const [putaran, setPutaran] = useState(0);
  const [toast, setToast] = useState(null);

  const kabari = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: `${alamat}?${new URLSearchParams({ tahun, bidang })}` })
      .then((r) => {
        if (usang) return;
        setDaftar(r);
        setGalat("");
      })
      .catch((e) => {
        if (usang) return;
        setDaftar([]);
        setGalat(e.message || "Gagal memuat daftar");
      });
    return () => {
      usang = true;
    };
  }, [alamat, tahun, bidang, putaran]);

  const tersaring = useMemo(() => {
    const c = cari.trim().toLowerCase();
    return (daftar || []).filter((d) => !c || [d.kepada, d.uraian, d.nomor_spby].join(" ").toLowerCase().includes(c));
  }, [daftar, cari]);

  const hapus = async (d) => {
    if (!window.confirm(`Hapus SPBY kepada ${d.kepada} sebesar ${rupiah(d.total)}? Data tidak bisa dikembalikan.`)) return;
    try {
      await apiKwitansi({ url: `${alamat}/${d.id}`, method: "DELETE" });
      kabari("SPBY dihapus");
      setPutaran((n) => n + 1);
    } catch (e) {
      kabari(e.message || "Gagal menghapus", "error");
    }
  };

  const aksi = (d) => (
    <AksiBaris
      bisaUbah={!["bendahara", "ppk"].includes(operator.peran)}
      keUbah={jalur(ATUR.slug, d.id)}
      bukaPdf={() => bukaPdf({ url: `${alamat}/${d.id}/pdf` }).catch((e) => kabari(e.message, "error"))}
      hapus={() => hapus(d)}
    />
  );

  const semua = daftar || [];
  return (
    <Halaman judul={ATUR.judul} keterangan={semuaBidang ? "Semua bidang" : `Bidang ${operator.bidang}`}>
      <div className="space-y-6">
        <KartuRingkas
          isi={[
            ["Jumlah SPBY", semua.length],
            ["Total nominal", rupiah(semua.reduce((a, d) => a + Number(d.total), 0))],
          ]}
        />

        <section className="bg-white rounded-3xl border border-mist shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-mist/70 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Cari"
                className={kelasSaring + " w-full pl-10"}
                placeholder="Cari kepada, uraian, nomor…"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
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
              <select aria-label="Tahun" className={kelasSaring} value={tahun} onChange={(e) => setTahun(e.target.value)}>
                {[tahunIni + 1, tahunIni, tahunIni - 1].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
                <option value="">Semua tahun</option>
              </select>
              {operator.peran === "operator" && (
                <Link
                  to={jalur(ATUR.slug, "baru")}
                  className="inline-flex items-center gap-2 bg-brand hover:bg-navy text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all"
                >
                  <Plus className="w-4 h-4" /> {ATUR.labelBaru}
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
              {semua.length ? "Tidak ada yang cocok dengan pencarian." : "Belum ada SPBY."}
            </p>
          ) : (
            <>
              <ul className="lg:hidden divide-y divide-mist/60">
                {tersaring.map((d) => (
                  <li key={d.id} className="p-4 space-y-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{d.kepada}</p>
                      <p className="text-xs text-slate-500">
                        {tgl(d.tanggal)}
                        {semuaBidang && `, ${d.bidang}`}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{d.uraian}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-extrabold tabular-nums">{rupiah(d.total)}</span>
                      {aksi(d)}
                    </div>
                  </li>
                ))}
              </ul>

              <table className="hidden lg:table w-full table-fixed text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-mist bg-paper/40">
                    <th className="py-3 pl-5 pr-3 font-bold w-32">Tanggal</th>
                    {semuaBidang && <th className="py-3 px-3 font-bold w-20">Bidang</th>}
                    <th className="py-3 px-3 font-bold w-1/5 col-nama">Kepada</th>
                    <th className="col-nama py-3 px-3 font-bold">Untuk pembayaran</th>
                    <th className="py-3 px-3 font-bold text-right w-36">Nominal</th>
                    <th className="py-3 pl-3 pr-5 font-bold w-40">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {tersaring.map((d) => (
                    <tr key={d.id} className="hover:bg-paper/40 transition-colors">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">{tgl(d.tanggal)}</td>
                      {semuaBidang && <td className="py-3 px-3">{d.bidang}</td>}
                      <td className="col-nama py-3 px-3 font-bold truncate" title={d.kepada}>{d.kepada}</td>
                      <td className="col-nama py-3 px-3" title={d.uraian}><span className="line-clamp-2">{d.uraian}</span></td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap">{rupiah(d.total)}</td>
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

function Form({ operator }) {
  const alamat = `api/kwitansi/${ATUR.slug}`;
  const { id } = useParams();
  const baru = id === "baru";
  const navigate = useNavigate();
  const bendahara = ["bendahara", "ppk"].includes(operator.peran);
  const [form, setForm] = useState(() => ({
    tanggal: hariIni(),
    nomor_spby: "",
    no_bku: "",
    kepada: "",
    keperluan: "",
    nominal: "",
    kegiatan: "",
    kode_akun: "",
    ppk_nama: "",
    ppk_nip: "",
    bendahara_nama: "",
    bendahara_nip: "",
    ttd_penerima_nama: "",
    ttd_penerima_nip: "",
    foto: [],
  }));
  const [pegawai, setPegawai] = useState([]);
  const [batas, setBatas] = useState(8);
  const [siap, setSiap] = useState(false);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState("");

  useEffect(() => {
    let usang = false;
    Promise.all([
      apiKwitansi({ url: `${alamat}/referensi` }),
      baru ? null : apiKwitansi({ url: `${alamat}/${id}` }),
      apiKwitansi({ url: "api/kwitansi/pegawai" }).catch(() => []),
    ])
      .then(([ref, baris, daftarPegawai]) => {
        if (usang) return;
        setBatas(ref.batas.nota);
        setPegawai(Array.isArray(daftarPegawai) ? daftarPegawai : []);
        setForm((f) => ({ ...f, ...(baris ? { ...baris.isian, nominal: String(baris.total), foto: baris.foto } : ref.bawaan) }));
        setSiap(true);
      })
      .catch((e) => !usang && setGalat(e.message || "Gagal memuat data"));
    return () => {
      usang = true;
    };
  }, [alamat, id, baru]);

  const ubah = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const teks = (k, maks, lain) => (
    <input maxLength={maks} className={kelasInput} value={form[k]} onChange={(e) => ubah(k, e.target.value)} {...lain} />
  );

  const kurang = [
    !form.tanggal && "tanggal",
    !Number(form.nominal) && "nominal",
    !form.kepada.trim() && "kepada",
    !form.keperluan.trim() && ATUR.keperluan.kurang,
  ].filter(Boolean);

  const jalankan = async (nama, kerja) => {
    setProses(nama);
    setGalat("");
    try {
      await kerja();
    } catch (e) {
      setGalat(e.message || "Permintaan gagal");
    } finally {
      setProses("");
    }
  };

  const lihatPdf = () =>
    jalankan("pdf", () =>
      bendahara ? bukaPdf({ url: `${alamat}/${id}/pdf` }) : bukaPdf({ url: `${alamat}/pdf`, method: "POST", body: { isian: form } }),
    );

  const simpan = () =>
    jalankan("simpan", async () => {
      await apiKwitansi({ url: baru ? alamat : `${alamat}/${id}`, method: baru ? "POST" : "PUT", body: { isian: form } });
      navigate(jalur(ATUR.slug));
    });

  const bolehSimpan = siap && !bendahara && (!baru || operator.peran === "operator");

  return (
    <Halaman judul={baru ? ATUR.labelBaru : `Ubah ${ATUR.judul}`} keterangan={ATUR.keterangan} kembali={jalur(ATUR.slug)}>
      <PesanGalat className="mb-6">{galat}</PesanGalat>
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
            <Medan label={ATUR.keperluan.label} petunjuk={ATUR.keperluan.petunjuk} className="sm:col-span-2">
              <textarea rows={3} maxLength={ATUR.keperluan.maks} className={kelasInput} value={form.keperluan} onChange={(e) => ubah("keperluan", e.target.value)} />
            </Medan>
            <Medan label={ATUR.kepada.label} className="sm:col-span-2">
              {teks("kepada", 200)}
            </Medan>
            <Medan label="Nominal (Rp)">
              <InputRupiah value={form.nominal} onChange={(v) => ubah("nominal", angka(v))} />
            </Medan>
            <Medan label="Tanggal SPBY & Kwitansi">
              <input type="date" className={kelasInput} value={form.tanggal} onChange={(e) => ubah("tanggal", e.target.value)} />
            </Medan>
            <Medan label="Kegiatan, Output, MAK">{teks("kegiatan", 100)}</Medan>
            <Medan label="Kode akun">{teks("kode_akun", 50)}</Medan>
            <Medan label="Nomor SPBY" petunjuk="Boleh dikosongkan">{teks("nomor_spby", 100)}</Medan>
            <Medan label="No. BKU (Kwitansi)" petunjuk="Boleh dikosongkan">{teks("no_bku", 50)}</Medan>
          </section>

          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
            <h2 className="text-sm font-extrabold mb-4">Penanda Tangan & Pegawai yang Membayarkan</h2>
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
              <Medan label="Nama Pejabat Pembuat Komitmen">{teks("ppk_nama", 150)}</Medan>
              <Medan label="NIP Pejabat Pembuat Komitmen">{teks("ppk_nip", 30, { inputMode: "numeric" })}</Medan>
              <Medan label="Nama Bendahara Pengeluaran">{teks("bendahara_nama", 150)}</Medan>
              <Medan label="NIP Bendahara Pengeluaran">{teks("bendahara_nip", 30, { inputMode: "numeric" })}</Medan>
              <Medan label="Nama pegawai (Kolom ke-3 Kwitansi)">
                <InputSaranPegawai
                  value={form.ttd_penerima_nama}
                  daftar={pegawai}
                  onChange={(v) => ubah("ttd_penerima_nama", v)}
                  onSelect={(peg) =>
                    setForm((f) => ({
                      ...f,
                      ttd_penerima_nama: peg.nama,
                      ttd_penerima_nip: String(peg.nip || "").replace(/\s+/g, ""),
                    }))
                  }
                />
              </Medan>
              <Medan label="NIP pegawai (Kolom ke-3 Kwitansi)">{teks("ttd_penerima_nip", 30, { inputMode: "numeric" })}</Medan>
            </div>
          </section>

          <BagianFoto
            judul="Foto bukti"
            petunjuk="Opsional, menjadi lampiran PDF"
            jenis="nota"
            foto={form.foto}
            batas={batas}
            ubah={(fungsi) => setForm((f) => ({ ...f, foto: fungsi(f.foto) }))}
            galat={setGalat}
          />
        </div>

        <KartuSimpan
          baris={[
            ["Kepada", form.kepada],
            ["Tanggal", tgl(form.tanggal)],
            ["Kegiatan", form.kegiatan],
            ["Kode akun", form.kode_akun],
          ]}
          total={form.nominal}
          kurang={kurang}
          catatan={baru && operator.peran !== "operator" && "Data baru dibuat dari akun operator bidang."}
          proses={proses}
          lihatPdf={bendahara && baru ? undefined : lihatPdf}
          pdfAktif={kurang.length === 0}
          simpan={bolehSimpan ? simpan : undefined}
          labelSimpan={baru ? "Simpan" : "Simpan perubahan"}
        />
      </div>
    </Halaman>
  );
}
