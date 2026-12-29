import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiKwitansi } from "../../services/sesiKwitansi";
import { rupiah } from "./alat";

// Pilihan akun dari server, dipakai semua form SPJ dan Uang Muka.
//   akun  [{ kode, uraian }]  daftar umum, dipakai selama pagu bidang belum diisi
//   pagu  [{ subkomponen, nama, kode_akun, uraian, pagu, sisa }]
// Aturan kodenya sama dengan features/mak.js.

export const labelAkun = ({ subkomponen, kode_akun }) =>
  subkomponen ? `${subkomponen.replace(/^2158\./, "")}.${kode_akun}` : String(kode_akun || "");

// Akun di satu uang muka (bisa beberapa), tanpa pengulangan.
export function akunUm(um) {
  const baris = um?.rincian?.length ? um.rincian : um ? [um] : [];
  return baris.filter((r, i) => baris.findIndex((x) => x.subkomponen === r.subkomponen && x.kode_akun === r.kode_akun) === i);
}
export const labelUm = (um) => akunUm(um).map(labelAkun).join(", ");
// Uang muka lama tanpa subkomponen hanya dicocokkan kode akunnya.
export const akunDalamUm = (um, { subkomponen, kode_akun }) =>
  akunUm(um).some((r) => r.kode_akun === kode_akun && (!r.subkomponen || !subkomponen || r.subkomponen === subkomponen));

export const teksPagu = (p) => `${p.subkomponen.replace(/^2158\./, "")} · ${p.kode_akun} ${p.uraian} · sisa ${rupiahSisa(p.sisa)}`;
const rupiahSisa = (n) => (n < 0 ? `-${rupiah(-n)}` : rupiah(n));

// "2158.EBA.994" → "2158.EBA.994.002.A"; yang sudah lengkap tidak diubah.
export function subkomponenDari(kegiatan) {
  const k = String(kegiatan || "").trim().toUpperCase().replace(/^026\.01\.WA\./, "") || "2158.EBA.994";
  return k.split(".").length === 3 ? `${k}.002.A` : k;
}

// Dokumen yang sedang dibuka, dari alamat /administrasi/<slug>/<id>.
export function useDokumenDibuka() {
  const m = /\/administrasi\/([a-z0-9-]+)\/(\d+)\/?$/.exec(useLocation().pathname);
  return { jenis: m?.[1] || "", refId: m?.[2] || "" };
}

export function usePagu({ tanggal = "", bidang = "", jenis = "", refId = "", putaran = 0 }) {
  const [data, setData] = useState({ akun: [], pagu: [], gagal: false });
  const tahun = /^20\d{2}/.exec(tanggal)?.[0] || "";

  useEffect(() => {
    let usang = false;
    const q = new URLSearchParams({ tahun, bidang, jenis, ref_id: refId });
    apiKwitansi({ url: `api/kwitansi/uang-muka/referensi?${q}` })
      .then((r) => !usang && setData({ akun: r.akun, pagu: r.pagu, gagal: false }))
      .catch(() => !usang && setData((d) => ({ ...d, gagal: true })));
    return () => {
      usang = true;
    };
  }, [tahun, bidang, jenis, refId, putaran]);

  return data;
}
