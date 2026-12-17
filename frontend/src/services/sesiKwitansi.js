// =========================================================
// SESI OPERATOR KWITANSI PERJALANAN DINAS
// =========================================================
//
// Token dari /api/kwitansi/login disimpan di localStorage dan dikirim
// sebagai Authorization: Bearer. Server menolak token kedaluwarsa
// (12 jam) dengan 401; saat itu sesi dihapus dan halaman kembali ke
// form login.
//
// Tiap tab memegang sesinya sendiri (sesiTab): mengganti peran di satu tab
// tidak mengubah peran tab lain yang formnya sedang diisi. Tab baru atau
// yang dimuat ulang memakai peran yang terakhir dipilih.

import { apiTU } from "./ApiTU";

const KUNCI = "kwitansi-sesi";
const KUNCI_PERAN = "kwitansi-peran-terakhir";
let sesiTab = null;

export function bacaSesi() {
  let s;
  try {
    s = JSON.parse(localStorage.getItem(KUNCI) || "null");
  } catch {
    return sesiTab; // storage diblokir
  }
  // Keluar atau masuk sebagai orang lain di tab lain berlaku di semua tab.
  if (!s?.token) sesiTab = null;
  else if (!sesiTab || sesiTab.operator?.id !== s.operator?.id) sesiTab = s;
  return sesiTab;
}

export function simpanSesi(sesi) {
  sesiTab = sesi;
  try {
    localStorage.setItem(KUNCI, JSON.stringify(sesi));
  } catch {
    // storage diblokir — sesi hanya hidup selama halaman terbuka
  }
}

export function hapusSesi() {
  sesiTab = null;
  try {
    localStorage.removeItem(KUNCI);
  } catch {
    // abaikan
  }
}

export async function masuk(username, password) {
  const sesi = await apiTU({ url: "api/kwitansi/login", method: "POST", options: { body: { username, password, peranTerakhir: bacaPeranTerakhir() } } });
  simpanSesi(sesi);
  return sesi;
}

function bacaPeranTerakhir() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_PERAN) || "null");
  } catch {
    return null;
  }
}

// Berpindah ke peran lain milik akun yang sama. Halaman dimuat ulang oleh
// pemanggil supaya data peran lama tidak tertinggal di layar.
export async function gantiPeran({ peran, bidang }) {
  const sesi = await apiKwitansi({ url: "api/kwitansi/ganti-peran", method: "POST", body: { peran, bidang } });
  simpanSesi(sesi);
  try {
    localStorage.setItem(KUNCI_PERAN, JSON.stringify({ peran, bidang }));
  } catch {
    // storage diblokir — login berikutnya mulai dari peran pertama
  }
}

// apiTU dengan token. 401 = sesi habis: dihapus, lalu halaman dimuat ulang
// supaya form login muncul.
export async function apiKwitansi({ url, method = "GET", body }) {
  const sesi = bacaSesi();
  try {
    return await apiTU({ url, method, token: sesi?.token, options: body !== undefined ? { body } : {} });
  } catch (e) {
    if (/sesi habis/i.test(e.message || "")) {
      hapusSesi();
      window.location.reload();
    }
    throw e;
  }
}

// PDF diambil sebagai blob (butuh header token), lalu dibuka di tab baru.
// Jendela dibuka lebih dulu, di dalam klik, supaya tidak diblokir.
export async function bukaPdf({ url, method = "GET", body }) {
  const jendela = window.open("", "_blank");
  try {
    const base = (import.meta.env.VITE_API_TU || "").replace(/\/$/, "");
    const res = await fetch(`${base}/${url.replace(/^\//, "")}`, {
      method,
      headers: {
        Authorization: `Bearer ${bacaSesi()?.token || ""}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      throw new Error(e.error || `Error: ${res.status}`);
    }
    const href = URL.createObjectURL(await res.blob());
    if (jendela) jendela.location.href = href;
    else window.location.href = href;
  } catch (e) {
    if (jendela) jendela.close();
    throw e;
  }
}
