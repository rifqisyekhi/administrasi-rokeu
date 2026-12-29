import { useEffect, useId, useState } from "react";
import { apiKwitansi } from "../../services/sesiKwitansi";
import { kelasInput } from "./alat";
import { akunDalamUm, akunUm, labelAkun, labelUm, subkomponenDari, teksPagu, useDokumenDibuka, usePagu } from "./pagu";

// =========================================================
// PILIH KODE AKUN (SEMUA FORM SPJ)
// =========================================================
//
// Kalau pagu bidangnya sudah diisi admin, pilihannya subkomponen + akun yang
// ada pagunya beserta sisanya. Kalau belum, operator memilih akun 6 angka dan
// kode kegiatan di depannya terisi sendiri ("Ubah kegiatan" untuk menggantinya).
//   AkunLengkap  isian satu teks "026.01.WA.2158.EBA.994.002.A.521119"
//   AkunKegiatan isian terpisah: kegiatan "2158.EBA.994" dan akun "521119"
//   AkunPerdin   seperti AkunLengkap, hanya akun perjalanan dinas
// `tanggal` menentukan tahun pagunya; `um` = uang muka yang dipilih di form.

const AWALAN = "026.01.WA.2158";
const POLA_KEGIATAN = /^[A-Z0-9]{2,5}\.[A-Z0-9]{2,5}\.[A-Z0-9]{2,5}\.[A-Z0-9]{1,4}$/;

// Pilihan yang ada pagunya, dikelompokkan per subkomponen.
export function SelectPagu({ pagu, subkomponen, kode, pilih, tampilkanLama, ...lain }) {
  const nilai = `${subkomponen}|${kode}`;
  const ada = pagu.some((p) => `${p.subkomponen}|${p.kode_akun}` === nilai);
  const kelompok = [...new Set(pagu.map((p) => p.subkomponen))];
  const lama = !ada && kode && tampilkanLama;
  return (
    <select
      {...lain}
      className={kelasInput}
      value={ada || lama ? nilai : ""}
      onChange={(e) => {
        const [s, k] = e.target.value.split("|");
        pilih(s, k);
      }}
    >
      {!ada && !lama && <option value="">— Pilih akun —</option>}
      {lama && <option value={nilai}>{labelAkun({ subkomponen, kode_akun: kode })} · belum ada pagunya</option>}
      {kelompok.map((s) => {
        const isi = pagu.filter((p) => p.subkomponen === s);
        return (
          <optgroup key={s} label={isi[0].nama || s}>
            {isi.map((p) => (
              <option key={p.kode_akun} value={`${s}|${p.kode_akun}`}>
                {teksPagu(p)}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}

function Pilihan({ subkomponen, kode, ubahKode, pilihPagu, kosongkan, kegiatan, ubahKegiatan, contoh, salah, cetak, tanggal, um, saring, disabled, className = "" }) {
  const nomor = useId();
  const { jenis, refId } = useDokumenDibuka();
  const { akun: semuaAkun, pagu: semuaPagu, gagal } = usePagu({ tanggal, jenis, refId });
  const [buka, setBuka] = useState(false);
  const [tautanUm, setTautanUm] = useState(null);

  useEffect(() => {
    if (!refId) return;
    let usang = false;
    const q = new URLSearchParams({ jenis, ref_id: refId });
    apiKwitansi({ url: `api/kwitansi/uang-muka/tautan?${q}` })
      .then((r) => !usang && setTautanUm(r?.terhubung ? r : null))
      .catch(() => !usang && setTautanUm(null));
    return () => {
      usang = true;
    };
  }, [jenis, refId]);

  const pakaiPagu = semuaPagu.length > 0;
  // Terkunci kalau uang mukanya hanya satu akun; kalau beberapa, dipilih salah
  // satunya. Uang muka lama hanya punya kode akun, jadi subkomponennya dipilih.
  const terhubung = um || (refId ? tautanUm : null);
  const akunTerhubung = akunUm(terhubung);
  const terkunci = Boolean(disabled || (akunTerhubung.length === 1 && (akunTerhubung[0].subkomponen || !pakaiPagu)));
  const daftar = (saring || semuaAkun).filter((a) => !terhubung || terkunci || akunTerhubung.some((r) => r.kode_akun === a.kode));
  const pagu = semuaPagu.filter(
    (p) => (!saring || saring.some((a) => a.kode === p.kode_akun)) && (!terhubung || terkunci || akunDalamUm(terhubung, p)),
  );
  const terpilih = pagu.find((p) => p.subkomponen === subkomponen && p.kode_akun === kode);

  // Akun bawaan form baru yang tidak ada pagunya tidak ikut tersimpan.
  const buangBawaan = Boolean(kosongkan && pakaiPagu && !refId && !terkunci && kode && !terpilih);
  useEffect(() => {
    if (buangBawaan) kosongkan();
  }, [buangBawaan, kosongkan]);

  // Akun tersimpan yang tidak ada di daftar tetap tampil apa adanya.
  const pilihan = !kode || daftar.some((a) => a.kode === kode) ? daftar : [{ kode, uraian: "" }, ...daftar];

  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={`${nomor}-akun`} className="block text-xs font-bold text-slate-600 mb-1.5">
        Kode akun <span className="text-rose-500">*</span>
      </label>
      {pakaiPagu ? (
        <SelectPagu
          id={`${nomor}-akun`}
          pagu={pagu}
          subkomponen={subkomponen}
          kode={kode}
          pilih={pilihPagu}
          tampilkanLama={Boolean(refId || terkunci)}
          disabled={terkunci}
        />
      ) : (
        <select id={`${nomor}-akun`} className={kelasInput} value={kode} disabled={terkunci} onChange={(e) => ubahKode(e.target.value)}>
          {!kode && <option value="">— Pilih akun —</option>}
          {pilihan.map((a) => (
            <option key={a.kode} value={a.kode}>
              {a.uraian ? `${a.kode} — ${a.uraian}` : a.kode}
            </option>
          ))}
        </select>
      )}
      {pakaiPagu && !pagu.length && <p className="text-xs font-semibold text-amber-700 mt-1">Belum ada akun yang cocok di pagu bidang ini.</p>}
      {refId && tautanUm && terkunci && (
        <p className="text-xs font-semibold text-amber-700 mt-1">
          Kode akun terkunci karena SPJ ini sudah terhubung ke Uang Muka #{tautanUm.uang_muka_id} ({labelUm(tautanUm)}).
        </p>
      )}
      {!terkunci && akunTerhubung.length > 1 && (
        <p className="text-xs font-semibold text-emerald-700 mt-1">Pilih salah satu akun dari uang muka ini.</p>
      )}
      {gagal && <p className="text-xs font-semibold text-rose-600 mt-1">Daftar akun gagal dimuat. Muat ulang halaman untuk memilih akun lain.</p>}
      {(!pakaiPagu || terpilih || terkunci || refId) && kode && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-slate-500">
          <span className="min-w-0 break-words">
            {terpilih?.nama && <span className="block">{terpilih.nama}</span>}
            Kode lengkap: <span className="font-semibold tabular-nums break-all">{cetak}</span>
          </span>
          {!terkunci && !pakaiPagu && ubahKegiatan && (
            <button type="button" onClick={() => setBuka(!buka)} aria-expanded={buka} className="font-bold text-brand hover:underline cursor-pointer">
              {buka ? "Tutup" : "Ubah kegiatan"}
            </button>
          )}
        </div>
      )}
      {buka && !terkunci && !pakaiPagu && (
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

const lengkap = (subkomponen, kode) => `026.01.WA.${subkomponen}.${kode}`;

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
      subkomponen={`2158.${kegiatan}`}
      kode={kode}
      ubahKode={(k) => onChange(`${AWALAN}.${kegiatan}.${k}`)}
      pilihPagu={(s, k) => onChange(lengkap(s, k))}
      kegiatan={ketik ?? kegiatan}
      ubahKegiatan={ubahKegiatan}
      contoh="EBA.994.002.A"
      salah={salah}
      cetak={`${AWALAN}.${kegiatan}.${kode}`}
    />
  );
}

export function AkunKegiatan({ kegiatan, kode, ubahKegiatan, ubahKode, ...lain }) {
  // Sama dengan akunLengkap di features/mak.js.
  const k = String(kegiatan || "").trim();
  const depan = /^\d{3}\./.test(k) ? k : `026.01.WA.${subkomponenDari(k)}`;
  return (
    <Pilihan
      {...lain}
      subkomponen={subkomponenDari(k)}
      kode={kode || ""}
      ubahKode={ubahKode}
      pilihPagu={(s, a) => {
        ubahKegiatan(s);
        ubahKode(a);
      }}
      kosongkan={() => ubahKode("")}
      kegiatan={kegiatan || ""}
      ubahKegiatan={ubahKegiatan}
      contoh="2158.EBA.994"
      cetak={`${depan}.${kode || "…"}`}
    />
  );
}

// `daftar` = akun perjalanan dinas dari server: [{ kode lengkap, uraian }].
export function AkunPerdin({ value, daftar, onChange, ...lain }) {
  const bagian = String(value || "").split(".");
  const kode = bagian.length === 9 ? bagian[8] : "";
  return (
    <Pilihan
      {...lain}
      saring={daftar.map((a) => ({ kode: a.kode.split(".").pop(), uraian: a.uraian }))}
      subkomponen={bagian.slice(3, 8).join(".")}
      kode={kode}
      ubahKode={(k) => onChange(daftar.find((a) => a.kode.endsWith(`.${k}`))?.kode || "")}
      pilihPagu={(s, k) => onChange(lengkap(s, k))}
      cetak={value}
    />
  );
}
