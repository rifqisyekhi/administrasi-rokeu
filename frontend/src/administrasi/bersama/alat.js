// Fungsi kecil bersama untuk halaman SPBY (servis kendaraan, SPBY tanpa rincian).

export const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");
export const angka = (v) => String(v ?? "").replace(/[^\d]/g, "").slice(0, 12);
export const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

// Semua tanggal di layar: dd/mm/yyyy.
export const tgl = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").slice(0, 10));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "-";
};
export const rentang = (a, b) => (a === b ? tgl(a) : `${tgl(a)} – ${tgl(b)}`);

// Cap waktu server → "14/12/2026 09.30" WIB.
export const tglWaktu = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  const bagian = (opsi) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...opsi }).format(d);
  return `${bagian({ day: "2-digit", month: "2-digit", year: "numeric" })} ${bagian({ hour: "2-digit", minute: "2-digit" })}`;
};

// "14/12/2026" → "2026-12-14"; "" bila belum lengkap atau tidak ada di kalender.
// `longgar` menerima 1/2/2026 (dipakai setelah selesai mengetik).
export function bacaTanggal(teks, longgar = false) {
  const m = (longgar ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/ : /^(\d{2})\/(\d{2})\/(\d{4})$/).exec(teks);
  if (!m) return "";
  const [h, b, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(t, b - 1, h));
  if (t < 1900 || d.getUTCMonth() !== b - 1 || d.getUTCDate() !== h) return "";
  return `${m[3]}-${String(b).padStart(2, "0")}-${String(h).padStart(2, "0")}`;
}

// Rapikan ketikan tanggal; garis miring ditambahkan sendiri saat mengetik di akhir.
export function susunKetikan(mentah, tambahGaris) {
  const iso = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(mentah); // hasil tempel
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  let s = mentah.trim().replace(/[-. ]/g, "/").replace(/[^\d/]/g, "").replace(/\/{2,}/g, "/");
  if (tambahGaris) {
    s = s
      .replace(/^(\d)\//, (_, h) => `0${h}/`)
      .replace(/^(\d\d)(?!\/)/, "$1/")
      .replace(/^(\d\d\/)(\d)\//, (_, h, b) => `${h}0${b}/`)
      .replace(/^(\d\d\/\d\d)(?!\/)/, "$1/");
  }
  return s.slice(0, 10);
}

export const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl bg-paper/60 hover:bg-paper focus:bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all";
export const kelasSaring =
  "px-3.5 py-2.5 rounded-xl bg-white border border-mist focus:border-brand focus:ring-4 focus:ring-brand/10 outline-none text-sm font-medium transition-all";
export const kelasTombolKotak =
  "w-9 h-9 rounded-xl border border-mist bg-white hover:bg-paper inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

// Perkecil foto di browser supaya unggahan ringan; server memeriksa ulang.
export async function kompresFoto(berkas) {
  const url = URL.createObjectURL(berkas);
  try {
    const img = new window.Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error(`Foto ${berkas.name} tidak bisa dibaca (pakai JPG atau PNG)`);
    });
    const skala = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const kanvas = document.createElement("canvas");
    kanvas.width = Math.round(img.naturalWidth * skala);
    kanvas.height = Math.round(img.naturalHeight * skala);
    const ctx = kanvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, kanvas.width, kanvas.height);
    ctx.drawImage(img, 0, 0, kanvas.width, kanvas.height);
    return { nama: berkas.name, dataUrl: kanvas.toDataURL("image/jpeg", 0.75) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
