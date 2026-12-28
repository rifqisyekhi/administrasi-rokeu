import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, MessageSquareText, Trash2, X } from "lucide-react";
import { ambilAntreanDialog, pasangPendengarDialog } from "./Dialog";

// =========================================================
// WADAH POP-UP DIALOG BERSAMA (DIPASANG DI KERANGKA)
// =========================================================

const GAYA_NADA = {
  utama: {
    lencana: "bg-brand/10 text-brand border-brand/20",
    tombol: "bg-navy hover:bg-navy-deep text-white",
    Ikon: HelpCircle,
  },
  bahaya: {
    lencana: "bg-rose-50 text-rose-600 border-rose-200",
    tombol: "bg-rose-600 hover:bg-rose-700 text-white",
    Ikon: AlertTriangle,
  },
  sukses: {
    lencana: "bg-emerald-50 text-emerald-700 border-emerald-200",
    tombol: "bg-emerald-600 hover:bg-emerald-700 text-white",
    Ikon: CheckCircle2,
  },
  peringatan: {
    lencana: "bg-amber-50 text-amber-700 border-amber-200",
    tombol: "bg-amber-600 hover:bg-amber-700 text-white",
    Ikon: AlertTriangle,
  },
};

export default function WadahDialog() {
  const [aktif, setAktif] = useState(null);
  const [isian, setIsian] = useState("");
  const [galat, setGalat] = useState("");
  const refAktif = useRef(null);
  const refInput = useRef(null);
  const refTombol = useRef(null);

  // Antrean diambil di luar setState: fungsi di dalam setState bisa
  // dijalankan dua kali, sehingga pop-up terambil tanpa sempat tampil.
  const tampilkan = (berikut) => {
    refAktif.current = berikut;
    setAktif(berikut);
    setIsian(berikut?.nilaiAwal || "");
    setGalat("");
  };

  useEffect(() => {
    const ambilBerikut = () => {
      if (refAktif.current) return;
      const berikut = ambilAntreanDialog();
      if (berikut) tampilkan(berikut);
    };
    const lepas = pasangPendengarDialog(ambilBerikut);
    ambilBerikut();
    return lepas;
  }, []);

  const tutup = (hasil) => {
    if (!aktif) return;
    const { resolve } = aktif;
    tampilkan(ambilAntreanDialog());
    resolve(hasil);
  };

  useEffect(() => {
    if (!aktif) return;
    const t = setTimeout(() => {
      if (aktif.tipe === "isian") refInput.current?.focus();
      else refTombol.current?.focus();
    }, 20);
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        const { resolve, tipe } = aktif;
        tampilkan(ambilAntreanDialog());
        resolve(tipe === "isian" ? null : false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [aktif]);

  if (!aktif) return null;

  const gaya = GAYA_NADA[aktif.nada] || GAYA_NADA.utama;
  const Ikon =
    aktif.ikon === "hapus"
      ? Trash2
      : aktif.tipe === "isian" && aktif.nada === "utama"
        ? MessageSquareText
        : gaya.Ikon;

  const kirim = (e) => {
    e?.preventDefault();
    if (aktif.tipe === "isian") {
      const bersih = isian.trim();
      if (aktif.wajib && !bersih) {
        setGalat(aktif.pesanWajib);
        refInput.current?.focus();
        return;
      }
      tutup(bersih);
      return;
    }
    tutup(true);
  };

  const batal = () => tutup(aktif.tipe === "isian" ? null : false);

  return (
    <div
      className="fixed inset-0 z-[60] bg-navy/45 backdrop-blur-[2px] flex items-center justify-center p-4 animate-pudar"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) batal();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-judul"
        onSubmit={kirim}
        className="w-full max-w-md bg-white rounded-3xl border border-mist shadow-2xl overflow-hidden animate-muncul text-navy font-sans"
      >
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${gaya.lencana}`}
            >
              <Ikon className="w-5 h-5" />
            </span>

            <div className="min-w-0 flex-1 pt-0.5">
              <h2 id="dialog-judul" className="text-base font-extrabold text-navy leading-snug break-words">
                {aktif.judul}
              </h2>
              {aktif.pesan && (
                <p className="text-sm text-slate-600 leading-relaxed mt-1.5 whitespace-pre-line break-words">
                  {aktif.pesan}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={batal}
              aria-label="Tutup dialog"
              className="p-1.5 rounded-xl text-slate-400 hover:bg-paper hover:text-navy transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {aktif.peringatan && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words">{aktif.peringatan}</span>
            </div>
          )}

          {aktif.tipe === "isian" && (
            <div className="space-y-1.5">
              {aktif.labelInput && (
                <label htmlFor="dialog-isian" className="block text-xs font-bold text-slate-600">
                  {aktif.labelInput}
                  {aktif.wajib && <span className="text-rose-500"> *</span>}
                </label>
              )}
              <textarea
                id="dialog-isian"
                ref={refInput}
                rows={3}
                value={isian}
                placeholder={aktif.placeholder}
                onChange={(e) => {
                  setIsian(e.target.value);
                  if (galat) setGalat("");
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") kirim(e);
                }}
                className="w-full rounded-xl border border-mist bg-paper px-3.5 py-2.5 text-sm font-medium text-navy outline-none focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/10 transition-all resize-none"
              />
              {galat && (
                <p role="alert" className="text-xs font-semibold text-rose-600">
                  {galat}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="px-5 sm:px-6 py-3.5 bg-paper/70 border-t border-mist flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            onClick={batal}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-mist bg-white hover:bg-paper text-sm font-bold text-slate-600 transition-colors cursor-pointer"
          >
            {aktif.labelBatal}
          </button>
          <button
            ref={refTombol}
            type="submit"
            className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-bold shadow-xs transition-colors cursor-pointer ${gaya.tombol}`}
          >
            {aktif.labelYa}
          </button>
        </div>
      </form>
    </div>
  );
}
