require("dotenv").config({ quiet: true });
const path = require("path");
const express = require("express");
const { pasangRuteKwitansi } = require("./features/ruteKwitansi");
const { tutup } = require("./db/kolam");
const { loginSemuaPegawai } = require("./features/kwitansiAuth");

const PORT = Number(process.env.PORT_ADMINISTRASI || 3005);
const HOST = process.env.HOST_ADMINISTRASI || "127.0.0.1";
const PUBLIK = path.join(__dirname, "public");

// DATABASE_URL kosong sudah ditolak oleh db/kolam.js saat dimuat.
for (const v of ["KWITANSI_PPK_NAMA", "KWITANSI_PPK_NIP", "KWITANSI_BENDAHARA_NAMA", "KWITANSI_BENDAHARA_NIP"]) {
  if (!process.env[v]) console.warn(`[ADMINISTRASI] ${v} kosong: nama/NIP penandatangan di PDF akan kosong.`);
}
if (loginSemuaPegawai()) {
  console.warn("[ADMINISTRASI] KWITANSI_LOGIN_SEMUA aktif: SEMUA pegawai di Master Data bisa masuk.");
}
if (!process.env.KWITANSI_ADMIN) {
  console.warn("[ADMINISTRASI] KWITANSI_ADMIN kosong: tidak ada admin awal. Kalau belum ada admin di Kelola Akses, tidak ada yang bisa membagi akses.");
}
if (process.env.KWITANSI_OPERATOR || process.env.KWITANSI_BENDAHARA) {
  console.warn("[ADMINISTRASI] KWITANSI_OPERATOR/KWITANSI_BENDAHARA masih dipakai (cara lama). Pindahkan ke /administrasi/kelola-akses lalu kosongkan.");
}

const app = express();
// Di belakang nginx: req.ip diambil dari X-Forwarded-For (pembatas
// percobaan login menghitung per IP).
app.set("trust proxy", "loopback");
app.use(express.json({ limit: "20mb" }));

pasangRuteKwitansi(app);

app.use(express.static(PUBLIK));
app.use("/assets", express.static(path.join(__dirname, "assets")));

// API yang tidak dikenal: 404 JSON, bukan index.html.
app.use("/api", (req, res) => res.status(404).json({ error: "Alamat API tidak ditemukan" }));

// Fallback SPA: path halaman (GET/HEAD tanpa titik) dijawab index.html.
// Ditulis sebagai middleware karena Express 5 menolak pola "*".
app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (req.path.includes(".")) return next();
  // dotfiles: path proyek bisa berada di folder bertitik (mis. .claude/).
  res.sendFile(path.join(PUBLIK, "index.html"), { dotfiles: "allow" });
});

// Express 5 juga memanggil callback ini saat gagal (dengan err); galatnya
// dilaporkan oleh server.on("error") di bawah.
const server = app.listen(PORT, HOST, (err) => {
  if (err) return;
  console.log(`[ADMINISTRASI] Administrasi Rokeu: http://${HOST}:${PORT}/administrasi`);
});
server.on("error", (err) => {
  console.error(`[ADMINISTRASI] Gagal membuka port ${PORT}:`, err.message);
  process.exit(1);
});

// pm2 restart mengirim SIGINT/SIGTERM: tutup server dan kolam koneksi
// dengan rapi supaya permintaan PDF yang sedang berjalan sempat selesai.
let berhenti = false;
function matikan(sinyal) {
  if (berhenti) return;
  berhenti = true;
  console.log(`[ADMINISTRASI] ${sinyal} diterima, menutup server...`);
  const paksa = setTimeout(() => process.exit(0), 10000);
  paksa.unref();
  server.close(async () => {
    try {
      await tutup();
    } catch (err) {
      console.error("[ADMINISTRASI] Gagal menutup koneksi database:", err?.message || err);
    }
    process.exit(0);
  });
}
process.on("SIGINT", () => matikan("SIGINT"));
process.on("SIGTERM", () => matikan("SIGTERM"));
