// Isian tanggal dd/mm/yyyy. Pengganti <input type="date">, yang tampilannya
// mengikuti bahasa browser (bisa mm/dd/yyyy).
//
// `value` dan `onChange` tetap memakai yyyy-mm-dd seperti input bawaan, jadi
// form dan API tidak berubah. Tanggal yang belum lengkap dikirim sebagai "".

import { useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { bacaTanggal, susunKetikan, tgl } from "./alat";

export default function InputTanggal({ value, onChange, className = "", disabled, min }) {
  const [ketikan, setKetikan] = useState("");
  const [selesai, setSelesai] = useState(false);
  const kalender = useRef(null);

  const kirim = (iso) => iso !== value && onChange({ target: { value: iso } });

  const ketik = (e) => {
    const el = e.target;
    const sebelum = value ? tgl(value) : ketikan;
    const menambahDiAkhir = el.value.length > sebelum.length && el.selectionStart === el.value.length;
    const teks = susunKetikan(el.value, menambahDiAkhir);
    setSelesai(false);
    setKetikan(teks);
    kirim(bacaTanggal(teks));
  };

  // Saat pindah isian, 1/2/2026 pun diterima.
  const keluar = () => {
    setSelesai(true);
    if (!value) kirim(bacaTanggal(ketikan, true));
  };

  const pesan =
    !value && ketikan && selesai
      ? "Tanggal tidak sah, tulis dd/mm/yyyy"
      : value && min && value < min
        ? `Tidak boleh sebelum ${tgl(min)}`
        : "";

  return (
    <span className="block">
      <span className="relative block">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/yyyy"
          className={`${className} w-full pr-8 tabular-nums disabled:opacity-60`}
          value={value ? tgl(value) : ketikan}
          disabled={disabled}
          aria-invalid={Boolean(pesan)}
          onChange={ketik}
          onBlur={keluar}
        />
        {/* Hanya untuk memunculkan kalender bawaan browser */}
        <input
          ref={kalender}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          className="absolute right-0 bottom-0 w-10 h-full opacity-0 pointer-events-none"
          value={value || ""}
          min={min || undefined}
          disabled={disabled}
          onChange={(e) => {
            setKetikan("");
            kirim(e.target.value);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          title="Pilih dari kalender"
          aria-label="Pilih dari kalender"
          onClick={() => kalender.current?.showPicker?.()}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 w-8 h-9 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-brand cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Calendar className="w-4 h-4" />
        </button>
      </span>
      {pesan && <span className="block text-xs font-semibold text-rose-600 mt-1">{pesan}</span>}
    </span>
  );
}
