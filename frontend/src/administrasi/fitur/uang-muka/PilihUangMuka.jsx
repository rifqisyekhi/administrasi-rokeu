import { useEffect, useId, useMemo, useState } from "react";
import { apiKwitansi } from "../../../services/sesiKwitansi";
import { kelasInput, rupiah } from "../../bersama/alat";
import { labelAkun } from "../../bersama/pagu";

// =========================================================
// PILIH UANG MUKA CAIR (DIPASANG DI FORM SPJ BARU)
// =========================================================
//
// Menampilkan daftar uang muka berstatus "cair" milik bidang yang login,
// ditambah pilihan "Tanpa uang muka". Opsional `kodeAkun` dan `subkomponen`
// menyaring hanya uang muka dengan akun itu (dipakai Perjalanan Dinas).

export default function PilihUangMuka({
  value = "",
  onChange,
  kodeAkun = "",
  subkomponen = "",
  disabled = false,
  className = "",
}) {
  const idInput = useId();
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: "api/kwitansi/uang-muka" })
      .then((r) => {
        if (usang) return;
        setDaftar(Array.isArray(r) ? r : []);
        setGagal(false);
      })
      .catch(() => !usang && setGagal(true))
      .finally(() => !usang && setMemuat(false));
    return () => {
      usang = true;
    };
  }, []);

  const cocok = useMemo(
    () =>
      daftar.filter(
        (u) =>
          (!kodeAkun || String(u.kode_akun || "") === String(kodeAkun)) &&
          (!subkomponen || !u.subkomponen || u.subkomponen === subkomponen),
      ),
    [daftar, kodeAkun, subkomponen],
  );
  const pilihan = useMemo(() => cocok.filter((u) => u.status === "cair"), [cocok]);

  // Belum cair: tetap terlihat, tetapi belum bisa dipilih.
  const menunggu = cocok.filter((u) => ["diajukan", "disetujui"].includes(u.status));

  const terpilih = useMemo(
    () => pilihan.find((u) => String(u.id) === String(value)) || null,
    [pilihan, value],
  );

  const ubah = (val) => {
    const item = pilihan.find((u) => String(u.id) === String(val)) || null;
    if (onChange) onChange(val, item);
  };

  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={idInput} className="block text-xs font-bold text-slate-600 mb-1.5">
        Hubungkan ke Uang Muka
      </label>
      <select
        id={idInput}
        className={kelasInput}
        value={value}
        disabled={disabled || memuat}
        onChange={(e) => ubah(e.target.value)}
      >
        <option value="">Tanpa uang muka</option>
        {pilihan.map((u) => (
          <option key={u.id} value={String(u.id)}>
            {labelAkun(u)} — {u.keperluan} ({rupiah(u.nominal)})
          </option>
        ))}
        {menunggu.map((u) => (
          <option key={u.id} value={String(u.id)} disabled>
            {u.status === "diajukan" ? "Menunggu PPK" : "Belum dicairkan"}: {labelAkun(u)} — {u.keperluan} ({rupiah(u.nominal)})
          </option>
        ))}
      </select>
      {!terpilih && !pilihan.length && menunggu.length > 0 && (
        <p className="text-xs font-semibold text-amber-700 mt-1">Uang muka baru bisa dipilih setelah dicairkan Bendahara.</p>
      )}
      {gagal && (
        <p className="text-xs font-semibold text-rose-600 mt-1">
          Daftar uang muka gagal dimuat.
        </p>
      )}
      {terpilih && !kodeAkun && (
        <p className="text-xs text-emerald-700 font-semibold mt-1">
          Kode akun mengikuti uang muka ({labelAkun(terpilih)}) dan terkunci.
        </p>
      )}
    </div>
  );
}
