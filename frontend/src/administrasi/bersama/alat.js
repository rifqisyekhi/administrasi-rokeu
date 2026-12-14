// Fungsi kecil bersama untuk halaman SPBY (servis kendaraan, SPBY tanpa rincian).

export const rupiah = (n) => "Rp " + Math.floor(Number(n) || 0).toLocaleString("id-ID");
export const angka = (v) => String(v ?? "").replace(/[^\d]/g, "").slice(0, 12);
export const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const tgl = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : "-";
};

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
