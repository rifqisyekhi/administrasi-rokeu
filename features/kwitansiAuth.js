// =========================================================
// LOGIN OPERATOR KWITANSI PERJALANAN DINAS
// =========================================================
//
// AKUN SEMENTARA: nama pengguna dan kata sandi sama-sama nomor
// WhatsApp/telepon pegawai di Master Data SISKA (08… atau 62…).
// Ini bukan pengamanan yang kuat — nomor telepon mudah diketahui
// rekan kerja — dan perlu diganti kata sandi sungguhan sebelum
// dibuka ke luar jaringan kantor.
//
// PERAN dikelola admin lewat halaman Kelola Akses (tabel
// akses_administrasi, db/012). Urutan penentuan peran (peranPegawai):
//   1. KWITANSI_ADMIN di .env — admin awal, supaya selalu ada yang bisa
//      masuk dan membagi akses (juga saat tabel masih kosong).
//   2. Tabel akses_administrasi — admin / ppk / bendahara / operator bidang.
//   3. Pegawai berkategori "Developer" di Master Data — admin (pengujian).
//   4. Cara lama lewat .env (KWITANSI_BENDAHARA, KWITANSI_OPERATOR) —
//      masih dibaca selama masa peralihan; pindahkan ke Kelola Akses.
//   5. KWITANSI_LOGIN_SEMUA=1 — sementara, semua pegawai bisa masuk.
// Operator hanya melihat dan mengubah data bidangnya sendiri; admin, PPK,
// dan bendahara melihat semua bidang; PPK dan bendahara tidak bisa
// mengubah data (PPK hanya menyetujui/mengembalikan pengajuan).
//
// Token tanpa status: payload JSON + HMAC-SHA256, berlaku 12 jam.
// Kunci HMAC dari KWITANSI_RAHASIA; kalau kosong diturunkan dari
// DATABASE_URL supaya tetap sama setelah server direstart. Peran di token
// diperiksa ulang ke database tiap permintaan (cache 30 detik), jadi akses
// yang diubah/dicabut admin berlaku tanpa menunggu token habis.

const crypto = require("crypto");
const dbPegawai = require("../db/pegawai");
const dbAkses = require("../db/aksesAdministrasi");

// Kode bidang = isi kolom sub_unit di Master Data.
const BIDANG = ["BMN", "PTUK", "TU", "AKLAP", "PA"];

// Operator per bidang dari KWITANSI_OPERATOR di .env, bentuknya
//   BIDANG:Nama Lengkap|BIDANG:Nama Lengkap|...
// Nama harus persis seperti di Master Data (gelar boleh memuat koma,
// karena pemisah antar-operator adalah "|"). Bidang yang tidak dikenal
// diabaikan dengan peringatan.
function bacaOperator() {
  return String(process.env.KWITANSI_OPERATOR || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const i = s.indexOf(":");
      const bidang = s.slice(0, i).trim().toUpperCase();
      const nama = s.slice(i + 1).trim();
      if (i < 1 || !nama || !BIDANG.includes(bidang)) {
        console.warn(`[KWITANSI] KWITANSI_OPERATOR: entri "${s}" diabaikan (bentuk BIDANG:Nama, bidang ${BIDANG.join("/")}).`);
        return null;
      }
      return { bidang, nama };
    })
    .filter(Boolean);
}
const OPERATOR = bacaOperator();

const UMUR_TOKEN_MS = 12 * 60 * 60 * 1000;
const rapat = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// "0812-3456 789", "+62 812…", "812…" → "62812…"
function nomorBaku(t) {
  let d = String(t || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d;
}

function kunci() {
  return (
    process.env.KWITANSI_RAHASIA ||
    crypto.createHash("sha256").update(`kwitansi-perdin:${process.env.DATABASE_URL || ""}`).digest("hex")
  );
}

const b64 = (s) => Buffer.from(s).toString("base64url");
const tanda = (isi) => crypto.createHmac("sha256", kunci()).update(isi).digest("base64url");

function buatToken(operator) {
  const isi = b64(JSON.stringify({ ...operator, exp: Date.now() + UMUR_TOKEN_MS }));
  return `${isi}.${tanda(isi)}`;
}

function bacaToken(token) {
  const [isi, sig] = String(token || "").split(".");
  if (!isi || !sig) return null;
  const harus = tanda(isi);
  if (sig.length !== harus.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(harus))) return null;
  try {
    const data = JSON.parse(Buffer.from(isi, "base64url").toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function daftarAdmin() {
  return String(process.env.KWITANSI_ADMIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Bendahara: memantau perjalanan dinas semua bidang (daftar, statistik,
// PDF) tanpa bisa membuat, mengubah, membatalkan, atau menghapus.
// KWITANSI_BENDAHARA = daftar NIP/nomor WA dipisah koma.
function daftarBendahara() {
  return String(process.env.KWITANSI_BENDAHARA || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Pegawai ini admin awal dari .env? (Tidak bisa diubah lewat Kelola Akses.)
function adminEnv(p) {
  const nip = String(p.nip || "").replace(/\s+/g, "");
  return daftarAdmin().some((a) => a.replace(/\s+/g, "") === nip || nomorBaku(a) === nomorBaku(p.no_wa));
}

// Peran pegawai di kwitansi, atau null kalau tidak punya akses.
// Galat database dilempar (tidak ada cadangan peran di memori).
async function peranPegawai(p) {
  const nip = String(p.nip || "").replace(/\s+/g, "");
  const cocok = (daftar) => daftar.some((a) => a.replace(/\s+/g, "") === nip || nomorBaku(a) === nomorBaku(p.no_wa));
  if (adminEnv(p)) return { peran: "admin", bidang: null, adminAwal: true };
  const akses = p.id ? await dbAkses.satuPerPegawai(p.id) : null;
  if (akses) return { peran: akses.peran, bidang: akses.bidang || null };
  if (cocok(daftarBendahara())) return { peran: "bendahara", bidang: null };
  // Akun pengujian: pegawai berkategori "Developer" di Master Data mendapat
  // akses penuh seperti admin (semua bidang, bisa mengubah data).
  if (String(p.kategori_pegawai || "").trim().toLowerCase() === "developer") {
    return { peran: "admin", bidang: null, developer: true };
  }
  // Daftar lama di .env boleh bergelar; nama dari Master Data sudah tanpa gelar.
  const op = OPERATOR.find((o) => rapat(dbPegawai.tanpaGelar(o.nama)) === rapat(p.nama));
  if (op) return { peran: "operator", bidang: op.bidang };
  return loginSemuaPegawai() ? peranBukaSemua(p) : null;
}

// SEMENTARA: KWITANSI_LOGIN_SEMUA=1 di .env membuka login untuk semua
// pegawai di Master Data. Pegawai yang tidak terdaftar di atas menjadi
// operator bidang sesuai sub_unit-nya; sub_unit lain (mis. KOOR) hanya
// memantau semua bidang seperti bendahara (label "Pemantau"). Hapus atau
// isi 0 untuk kembali ke daftar operator saja.
function loginSemuaPegawai() {
  return ["1", "true", "ya"].includes(String(process.env.KWITANSI_LOGIN_SEMUA || "").trim().toLowerCase());
}

function peranBukaSemua(p) {
  const su = String(p.sub_unit || "").trim().toUpperCase();
  if (BIDANG.includes(su)) return { peran: "operator", bidang: su };
  return { peran: "bendahara", bidang: null, pemantau: true };
}

// Pembatas percobaan sederhana per IP: 10 kali gagal per 15 menit.
const gagal = new Map();
function terlaluSering(ip) {
  const now = Date.now();
  const c = (gagal.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  gagal.set(ip, c);
  return c.length >= 10;
}

async function login(req, res) {
  const ip = req.ip || "?";
  if (terlaluSering(ip)) return res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." });

  const usn = nomorBaku(req.body?.username);
  const pw = nomorBaku(req.body?.password);
  const tolak = (pesan = "Nomor telepon atau kata sandi salah.") => {
    gagal.get(ip).push(Date.now());
    res.status(401).json({ error: pesan });
  };
  if (usn.length < 9 || usn !== pw) return tolak();

  let p;
  try {
    p = await dbPegawai.satuPerWaAtauNol(usn);
  } catch (err) {
    console.error("[KWITANSI] Gagal mencari pegawai untuk login:", err?.message || err);
    return res.status(500).json({ error: "Gagal memeriksa akun" });
  }
  if (!p || nomorBaku(p.no_wa) !== usn) return tolak();

  let peran;
  try {
    peran = await peranPegawai(p);
  } catch (err) {
    console.error("[KWITANSI] Gagal membaca hak akses untuk login:", err?.message || err);
    return res.status(500).json({ error: "Gagal memeriksa hak akses" });
  }
  if (!peran) return tolak(`${p.nama} belum diberi akses. Minta admin menambahkan Anda di Kelola Akses.`);

  // Berhasil: hitungan gagal dari IP ini dihapus, supaya salah ketik
  // sebelumnya tidak ikut mengunci percobaan berikutnya.
  gagal.delete(ip);
  const operator = { id: p.id, ...dataOperator(p, peran) };
  res.json({ token: buatToken(operator), operator });
}

// Isi req.operator / token: identitas + peran saja.
const dataOperator = (p, peran) => ({ nama: p.nama, nip: String(p.nip || "").replace(/\s+/g, ""), ...peran });

// Cache peran per pegawai supaya pemeriksaan ulang tiap permintaan tidak
// selalu ke database. 30 detik; dikosongkan saat admin mengubah akses.
const CACHE_MS = 30 * 1000;
const cachePeran = new Map(); // pegawai_id → { waktu, operator | null }
function lupakanPeran(pegawaiId) {
  if (pegawaiId == null) cachePeran.clear();
  else cachePeran.delete(Number(pegawaiId));
}

async function operatorTerkini(id) {
  const simpan = cachePeran.get(Number(id));
  if (simpan && Date.now() - simpan.waktu < CACHE_MS) return simpan.operator;
  const p = await dbPegawai.satuPerId(id);
  const peran = p ? await peranPegawai(p) : null;
  const operator = peran ? { id: p.id, ...dataOperator(p, peran) } : null;
  cachePeran.set(Number(id), { waktu: Date.now(), operator });
  return operator;
}

// Middleware: menolak permintaan tanpa token sah, mengisi req.operator
// dengan peran TERKINI dari database. Token tanpa id (akun pengembang
// lokal dari dev:tanpa-login) dipakai apa adanya.
async function wajibLogin(req, res, next) {
  const m = /^Bearer\s+(.+)$/i.exec(req.get("authorization") || "");
  const op = m && bacaToken(m[1]);
  if (!op) return res.status(401).json({ error: "Sesi habis, silakan masuk lagi." });
  if (!op.id) {
    req.operator = op;
    return next();
  }
  let terkini;
  try {
    terkini = await operatorTerkini(op.id);
  } catch (err) {
    console.error("[KWITANSI] Gagal memeriksa ulang hak akses:", err?.message || err);
    return res.status(500).json({ error: "Gagal memeriksa hak akses" });
  }
  // "Sesi habis" dikenali frontend: sesi dihapus dan form login muncul.
  if (!terkini) return res.status(401).json({ error: "Sesi habis: akses Anda sudah dicabut admin." });
  req.operator = { ...terkini, exp: op.exp };
  next();
}

// Middleware untuk halaman Kelola Akses: hanya admin.
function wajibAdmin(req, res, next) {
  if (req.operator?.peran !== "admin") {
    return res.status(403).json({ error: "Hanya admin yang bisa mengelola akses." });
  }
  next();
}

// Admin, PPK, dan bendahara melihat semua bidang; operator hanya bidangnya.
const lihatSemua = (op) => op.peran === "admin" || op.peran === "bendahara" || op.peran === "ppk";
const bolehBidang = (op, bidang) => lihatSemua(op) || op.bidang === bidang;

// Middleware untuk rute yang mengubah data: bendahara hanya memantau.
// Middleware untuk rute yang MEMBUAT data baru: hanya operator bidang.
// Bidang data baru selalu bidang operator yang login (tidak dipilih);
// admin melihat, mengubah, dan membatalkan, tetapi tidak membuat.
function wajibOperator(req, res, next) {
  if (req.operator?.peran !== "operator" || !BIDANG.includes(req.operator.bidang)) {
    return res.status(403).json({ error: "Data baru dibuat dari akun operator bidang. Admin bisa melihat dan mengubah data yang sudah ada." });
  }
  next();
}

function wajibPengubah(req, res, next) {
  if (req.operator?.peran === "bendahara") {
    return res.status(403).json({ error: "Akun bendahara hanya untuk memantau, tidak bisa mengubah data." });
  }
  if (req.operator?.peran === "ppk") {
    return res.status(403).json({ error: "Akun PPK hanya untuk memantau dan menyetujui, tidak bisa mengubah data." });
  }
  next();
}

// Middleware untuk menyetujui/mengembalikan pengajuan: hanya PPK.
function wajibPpk(req, res, next) {
  if (req.operator?.peran !== "ppk") {
    return res.status(403).json({ error: "Hanya PPK yang bisa menyetujui atau mengembalikan pengajuan." });
  }
  next();
}

module.exports = {
  OPERATOR,
  BIDANG,
  loginSemuaPegawai,
  login,
  wajibLogin,
  wajibPengubah,
  wajibOperator,
  wajibAdmin,
  wajibPpk,
  lihatSemua,
  bolehBidang,
  buatToken,
  nomorBaku,
  peranPegawai,
  adminEnv,
  lupakanPeran,
};
