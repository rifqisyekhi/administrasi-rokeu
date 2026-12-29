import { useRef, useState } from "react";
import { apiKwitansi } from "../../../services/sesiKwitansi";

// =========================================================
// SIMPAN SPJ SEKALIGUS MENGHUBUNGKANNYA KE UANG MUKA
// =========================================================
//
// Dipasang di form SPJ bersama <PilihUangMuka />. `jenis` = slug fitur.
//
//   const um = usePakaiUangMuka("fotokopi");
//   <PilihUangMuka value={um.id} onChange={(val, item) => { um.pilih(val, item); ... }} />
//   <AkunLengkap um={um.item} ... />
//   await um.simpan({ alamat, id: baru ? null : id, body: { isian } });
//
// Kalau SPJ tersimpan tetapi gagal dihubungkan, menekan Simpan lagi
// memperbarui SPJ yang sama, jadi datanya tidak dobel.

export function usePakaiUangMuka(jenis) {
  const [id, setId] = useState("");
  const [item, setItem] = useState(null);
  const idBaru = useRef(null);

  const pilih = (val, dipilih = null) => {
    setId(val);
    setItem(val ? dipilih : null);
  };

  const simpan = async ({ alamat, id: idLama, body }) => {
    const ada = idLama || idBaru.current;
    const hasil = await apiKwitansi({ url: ada ? `${alamat}/${ada}` : alamat, method: ada ? "PUT" : "POST", body });
    const refId = ada || hasil?.id;
    if (!idLama) idBaru.current = refId;
    if (!id) return;
    try {
      await apiKwitansi({ url: `api/kwitansi/uang-muka/${id}/spj`, method: "POST", body: { jenis, ref_id: Number(refId) } });
    } catch (e) {
      throw new Error(`SPJ sudah tersimpan, tetapi gagal dihubungkan ke uang muka: ${e.message || "galat server"}`, { cause: e });
    }
  };

  const kosongkan = () => {
    pilih("");
    idBaru.current = null;
  };

  return { id, item, pilih, simpan, kosongkan };
}

// Akun lengkap dari uang muka yang dipilih. Uang muka lama hanya punya 6
// angka akun, jadi kegiatannya tetap memakai isian form.
export function gantiKodeAkun(akun, bawaan, { subkomponen, kode_akun }) {
  if (subkomponen) return `026.01.WA.${subkomponen}.${kode_akun}`;
  const pecah = (teks) => String(teks || "").split(" — ")[0].trim().split(".");
  const asal = pecah(akun).length === 9 ? pecah(akun) : pecah(bawaan);
  return [...asal.slice(0, 8), kode_akun].join(".");
}
