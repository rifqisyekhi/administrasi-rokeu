import { useEffect, useId, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiKwitansi } from "../../services/sesiKwitansi";
import { kelasInput } from "./alat";

// =========================================================
// PILIH KODE AKUN (SEMUA FORM SPJ)
// =========================================================
//
// Operator cukup memilih akun 6 angka; daftarnya sama dengan menu Uang Muka.
// Kode kegiatan di depannya terisi sendiri dan hanya dibuka lewat "Ubah
// kegiatan".
//   AkunLengkap  isian satu teks "026.01.WA.2158.EBA.994.002.A.521119"
//   AkunKegiatan isian terpisah: kegiatan "2158.EBA.994" dan akun "521119"

const AWALAN = "026.01.WA.2158";
const POLA_KEGIATAN = /^[A-Z0-9]{2,5}\.[A-Z0-9]{2,5}\.[A-Z0-9]{2,5}\.[A-Z0-9]{1,4}$/;

function Pilihan({ kode, ubahKode, kegiatan, ubahKegiatan, contoh, salah, cetak, disabled, className = "" }) {
  const nomor = useId();
  const { pathname } = useLocation();
  const [daftar, setDaftar] = useState([]);
  const [gagal, setGagal] = useState(false);
  const [buka, setBuka] = useState(false);
  const [tautanUm, setTautanUm] = useState(null);

  useEffect(() => {
    let usang = false;
    apiKwitansi({ url: "api/kwitansi/uang-muka/referensi" })
      .then((r) => !usang && setDaftar(r.akun))
      .catch(() => !usang && setGagal(true));
    return () => {
      usang = true;
    };
  }, []);

  useEffect(() => {
    const m = /\/administrasi\/([a-z0-9-]+)\/(\d+)\/?$/.exec(pathname);
    if (!m) return;
    let usang = false;
    const q = new URLSearchParams({ jenis: m[1], ref_id: m[2] });
    apiKwitansi({ url: `api/kwitansi/uang-muka/tautan?${q}` })
      .then((r) => !usang && setTautanUm(r?.terhubung ? r : null))
      .catch(() => !usang && setTautanUm(null));
    return () => {
      usang = true;
    };
  }, [pathname]);

  const terkunci = Boolean(disabled || tautanUm);

  // Akun tersimpan yang tidak ada di daftar tetap tampil apa adanya.
  const pilihan = !kode || daftar.some((a) => a.kode === kode) ? daftar : [{ kode, uraian: "" }, ...daftar];

  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={`${nomor}-akun`} className="block text-xs font-bold text-slate-600 mb-1.5">
        Kode akun <span className="text-rose-500">*</span>
      </label>
      <select id={`${nomor}-akun`} className={kelasInput} value={kode} disabled={terkunci} onChange={(e) => ubahKode(e.target.value)}>
        {!kode && <option value="">— Pilih akun —</option>}
        {pilihan.map((a) => (
          <option key={a.kode} value={a.kode}>
            {a.uraian ? `${a.kode} — ${a.uraian}` : a.kode}
          </option>
        ))}
      </select>
      {tautanUm && (
        <p className="text-xs font-semibold text-amber-700 mt-1">
          Kode akun terkunci karena SPJ ini sudah terhubung ke Uang Muka #{tautanUm.uang_muka_id} ({tautanUm.kode_akun}).
        </p>
      )}
      {gagal && <p className="text-xs font-semibold text-rose-600 mt-1">Daftar akun gagal dimuat. Muat ulang halaman untuk memilih akun lain.</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-slate-500">
        <span className="min-w-0 break-all">
          Kode lengkap: <span className="font-semibold tabular-nums">{cetak}</span>
        </span>
        {!terkunci && (
          <button type="button" onClick={() => setBuka(!buka)} aria-expanded={buka} className="font-bold text-brand hover:underline cursor-pointer">
            {buka ? "Tutup" : "Ubah kegiatan"}
          </button>
        )}
      </div>
      {buka && !terkunci && (
        <div className="mt-2">
          <label htmlFor={`${nomor}-kegiatan`} className="block text-xs font-bold text-slate-600 mb-1.5">
            Kode kegiatan
          </label>
          <input id={`${nomor}-kegiatan`} maxLength={100} className={kelasInput} value={kegiatan} onChange={(e) => ubahKegiatan(e.target.value)} />
          <p className={`text-xs mt-1 ${salah ? "font-semibold text-rose-600" : "text-slate-500"}`}>
            {salah ? `Belum dipakai, formatnya harus seperti ${contoh}` : `Contoh: ${contoh}. Ubah hanya kalau kegiatannya berbeda di DIPA/POK.`}
          </p>
        </div>
      )}
    </div>
  );
}

export function AkunLengkap({ value, bawaan, onChange, ...lain }) {
  const pecah = (teks) => String(teks || "").split(" — ")[0].trim().split(".");
  const asal = pecah(value).length === 9 ? pecah(value) : pecah(bawaan);
  const kegiatan = asal.slice(4, 8).join(".");
  // Data lama bisa hanya berisi 6 angka akunnya.
  const kode = String(value || "").match(/\b5\d{5}\b/)?.[0] || asal[8];
  // Ketikan kegiatan disimpan ke form hanya kalau formatnya benar.
  const [ketik, setKetik] = useState(null);
  const salah = ketik !== null && !POLA_KEGIATAN.test(ketik);

  const ubahKegiatan = (teks) => {
    const baru = teks.trim().toUpperCase();
    const benar = POLA_KEGIATAN.test(baru);
    setKetik(benar ? null : baru);
    if (benar) onChange(`${AWALAN}.${baru}.${kode}`);
  };

  return (
    <Pilihan
      {...lain}
      kode={kode}
      ubahKode={(k) => onChange(`${AWALAN}.${kegiatan}.${k}`)}
      kegiatan={ketik ?? kegiatan}
      ubahKegiatan={ubahKegiatan}
      contoh="EBA.994.002.A"
      salah={salah}
      cetak={`${AWALAN}.${kegiatan}.${kode}`}
    />
  );
}

export function AkunKegiatan({ kegiatan, kode, ubahKegiatan, ubahKode, ...lain }) {
  // Sama dengan susunAkunLengkap di pdf.js tiap fitur.
  const k = String(kegiatan || "2158.EBA.994").trim();
  const depan = /^\d{3}\./.test(k) ? k : `026.01.WA.${k}.002.A`;
  return (
    <Pilihan
      {...lain}
      kode={kode || ""}
      ubahKode={ubahKode}
      kegiatan={kegiatan || ""}
      ubahKegiatan={ubahKegiatan}
      contoh="2158.EBA.994"
      cetak={`${depan}.${kode || "…"}`}
    />
  );
}
