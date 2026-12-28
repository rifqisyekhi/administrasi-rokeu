// Komponen bersama untuk halaman SPBY (servis kendaraan, SPBY tanpa rincian).

import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, FileText, Loader2, Pencil, Save, Trash2, Upload } from "lucide-react";
import { kelasInput, kelasTombolKotak, kompresFoto, rupiah } from "./alat";

export function Halaman({ judul, keterangan, kembali, children }) {
  return (
    <div className="min-h-screen bg-paper font-sans text-navy pb-16">
      <header className="bg-white border-b border-mist sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center gap-3">
          {kembali && (
            <Link to={kembali} title="Kembali ke daftar" aria-label="Kembali ke daftar" className="p-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-slate-600 shadow-2xs">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">{judul}</h1>
            <p className="text-xs text-slate-500 font-medium truncate">{keterangan}</p>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">{children}</main>
    </div>
  );
}

export function KartuRingkas({ isi }) {
  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${isi.length > 2 ? "lg:grid-cols-4" : ""}`}>
      {isi.map(([label, nilai]) => (
        <div key={label} className="min-w-0 bg-white rounded-2xl border border-mist shadow-2xs p-4">
          <p className="text-xs font-bold text-slate-500">{label}</p>
          <p className="text-base sm:text-2xl font-black tabular-nums mt-1 truncate" title={String(nilai)}>{nilai}</p>
        </div>
      ))}
    </div>
  );
}

export function PesanGalat({ children, className = "" }) {
  if (!children) return null;
  return (
    <div role="alert" className={`p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2 ${className}`}>
      <AlertCircle className="w-4 h-4 shrink-0" /> <span className="min-w-0">{children}</span>
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  const galat = toast.type === "error";
  return (
    <div
      role="status"
      className={`fixed bottom-6 right-4 sm:right-6 left-4 sm:left-auto z-50 max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border animate-naik ${
        galat ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-white border-emerald-200 text-navy"
      }`}
    >
      {galat ? <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
      <span className="text-xs font-bold break-words">{toast.text}</span>
    </div>
  );
}

// Tombol PDF, ubah, hapus untuk satu baris daftar.
export function AksiBaris({ bisaPdf = true, bisaUbah, keUbah, bukaPdf, hapus }) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={bukaPdf}
        disabled={!bisaPdf}
        title={bisaPdf ? "Buka PDF SPBY" : "Data ini tidak punya PDF"}
        aria-label="Buka PDF SPBY"
        className={kelasTombolKotak + " text-brand"}
      >
        <FileText className="w-4 h-4" />
      </button>
      {bisaUbah && (
        <>
          <Link to={keUbah} title="Ubah" aria-label="Ubah" className={kelasTombolKotak + " text-slate-500"}>
            <Pencil className="w-4 h-4" />
          </Link>
          <button type="button" onClick={hapus} title="Hapus" aria-label="Hapus" className={kelasTombolKotak + " text-slate-400 hover:text-rose-600"}>
            <Trash2 className="w-4 h-4" />
          </button>
        </>
      )}
    </div>
  );
}

export function Medan({ label, petunjuk, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block text-xs font-bold text-slate-600 mb-1.5">{label}</span>
      {children}
      {petunjuk && <span className="block text-xs text-slate-500 mt-1">{petunjuk}</span>}
    </label>
  );
}

// Penanda tangan kolom ke-3 kwitansi: hanya ditampilkan, server yang
// mengisinya (features/ttdOperator.js). Data tersimpan memakai pembuatnya.
export function TtdOperator({ operator, nama, nip }) {
  const dariAkun = operator?.peran === "operator" ? operator : null;
  const tampil = nama ? { nama, nip } : { nama: String(dariAkun?.nama || "").split(",")[0].trim(), nip: dariAkun?.nip };
  return (
    <div className="rounded-xl border border-mist bg-paper/60 px-3.5 py-2.5">
      <p className="text-sm font-bold text-navy break-words">{tampil.nama || "-"}</p>
      <p className="text-xs text-slate-500 tabular-nums">NIP {tampil.nip || "-"}</p>
      <p className="text-xs text-slate-500 mt-1">Otomatis dari akun operator yang membuat data ini</p>
    </div>
  );
}

export function InputRupiah({ value, onChange }) {
  return (
    <input
      inputMode="numeric"
      className={kelasInput}
      value={value ? Number(value).toLocaleString("id-ID") : ""}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// `ubah(fungsi)` seperti setState untuk daftar foto [{jenis, nama, dataUrl}].
export function BagianFoto({ judul, petunjuk, jenis, foto, batas, ubah, galat }) {
  const [proses, setProses] = useState(false);
  const milik = foto.filter((f) => f.jenis === jenis);
  const penuh = milik.length >= batas;

  const pilih = async (e) => {
    const berkas = Array.from(e.target.files || []);
    e.target.value = "";
    if (!berkas.length) return;
    const sisa = batas - milik.length;
    setProses(true);
    galat("");
    try {
      const hasil = [];
      for (const b of berkas.slice(0, sisa)) hasil.push({ jenis, ...(await kompresFoto(b)) });
      ubah((lama) => [...lama, ...hasil]);
      if (berkas.length > sisa) galat(`Hanya ${sisa} foto ditambahkan (maksimal ${batas}).`);
    } catch (err) {
      galat(err.message || "Gagal memuat foto");
    } finally {
      setProses(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold">{judul}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {petunjuk} ({milik.length}/{batas})
          </p>
        </div>
        <label
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-mist bg-white text-sm font-bold text-brand shrink-0 focus-within:ring-4 focus-within:ring-brand/10 ${
            proses || penuh ? "opacity-50" : "hover:bg-paper cursor-pointer"
          }`}
        >
          {proses ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          Unggah
          <input type="file" accept="image/*" multiple className="sr-only" disabled={proses || penuh} onChange={pilih} />
        </label>
      </div>
      {milik.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {milik.map((f, i) => (
            <div key={i} className="min-w-0 rounded-2xl border border-mist overflow-hidden">
              <img src={f.dataUrl} alt={f.nama} className="w-full h-32 object-cover bg-paper" />
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                <span className="text-xs text-slate-600 truncate min-w-0">{f.nama}</span>
                <button
                  type="button"
                  onClick={() => ubah((lama) => lama.filter((x) => x !== f))}
                  title="Hapus foto"
                  aria-label={`Hapus foto ${f.nama}`}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// Kartu kanan form: ringkasan, total, isian yang kurang, Lihat PDF, Simpan.
// `proses` = "pdf" | "simpan" | "" ; `simpan` kosong = hanya melihat.
export function KartuSimpan({ baris, total, kurang, catatan, proses, lihatPdf, pdfAktif, simpan, labelSimpan }) {
  return (
    <aside className="min-w-0 lg:sticky lg:top-28 bg-white rounded-3xl border border-mist shadow-2xs p-5">
      <h2 className="text-base font-extrabold">Ringkasan SPBY</h2>
      <dl className="mt-3 space-y-2 text-sm">
        {baris.map(([label, nilai]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-slate-500 shrink-0">{label}</dt>
            <dd className="font-semibold text-right truncate min-w-0">{nilai || "-"}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-center justify-between gap-3 bg-paper rounded-2xl px-4 py-3">
        <span className="text-sm font-bold">Total</span>
        <span className="text-lg font-black tabular-nums truncate">{rupiah(total)}</span>
      </div>
      {kurang.length > 0 && <p className="mt-3 text-xs font-semibold text-amber-700">Belum diisi: {kurang.join(", ")}.</p>}
      {catatan && <p className="mt-3 text-xs font-semibold text-amber-700">{catatan}</p>}
      {lihatPdf && (
        <button
          type="button"
          onClick={lihatPdf}
          disabled={!!proses || !pdfAktif}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 border-2 border-brand text-brand hover:bg-brand hover:text-white disabled:border-slate-300 disabled:text-slate-400 disabled:bg-transparent disabled:cursor-not-allowed px-5 py-2.5 rounded-2xl font-bold text-sm transition-all cursor-pointer"
        >
          {proses === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} Lihat PDF
        </button>
      )}
      {simpan && (
        <button
          type="button"
          onClick={simpan}
          disabled={!!proses || kurang.length > 0}
          className="mt-2 w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-navy disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-md transition-all cursor-pointer"
        >
          {proses === "simpan" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {labelSimpan}
        </button>
      )}
    </aside>
  );
}
