// =========================================================
// SURAT TUGAS — ATURAN ISI DAN KAITAN KE PERJALANAN DINAS
// =========================================================
//
// Surat Tugas adalah TAHAP 1 perjalanan dinas: kegiatan (dalam rangka,
// tempat, tanggal, tujuan, akun) dan pegawai yang ditugaskan diisi di
// sini. Perjalanan dinas (SPBY, kwitansi, rincian, SPD, nominatif) dibuat
// DARI surat tugas dan hanya melengkapi biaya; data di atas selalu dibaca
// dari surat tugas lewat gabungKePerjalanan(), jadi perubahan surat tugas
// ikut ke perjalanan dinasnya.
//
// Format meniru "ST Format 1 atau 2 Orang" dan "ST Format lebih dari 2
// Orang" (Word) Biro Keuangan: 1–2 orang ditulis di badan surat, lebih dari
// 2 orang "Nama-nama terlampir" + lampiran daftar pegawai.

const { PROVINSI, AKUN, GalatKwitansi } = require("./kwitansiTarif");
const { tanggalPanjang } = require("./spbyServisPdf");

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

const teks = (v, n = 1000) => String(v ?? "").trim().slice(0, n);
const nipRapat = (v) => String(v ?? "").replace(/\s+/g, "");

function tanggalSah(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || ""));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

// Nomor DIPA dari .env (KWITANSI_DIPA, mis. "SP DIPA-026.01.1.xxxxxx/2026
// tanggal 1 Desember 2025"). Di surat tugas ditulis "Nomor DIPA-...".
function dipaBawaan() {
  return String(process.env.KWITANSI_DIPA || "").replace(/^SP\s+/i, "").trim();
}

// Butir "Dasar" 1–4 TETAP (di format Word tidak ditandai kuning). Hanya
// butir terakhir, undangan/nota dinas kegiatannya, yang diisi operator.
// `dipa` = nomor DIPA yang dicatat saat surat tugas disimpan.
function dasarTetap(tahun, dipa) {
  return [
    "Peraturan Menteri Ketenagakerjaan Nomor 14 Tahun 2026 tentang Organisasi dan Tata Kerja Kementerian Ketenagakerjaan",
    "Peraturan Menteri Ketenagakerjaan Nomor 321 Tahun 2024 tentang Pengangkatan Pejabat Perbendaharaan Negara pada Satuan Kerja Pusat dan Satuan Unit Pelaksana Teknis Pusat Kementerian Ketenagakerjaan",
    `Daftar Isian Pelaksanaan Anggaran (DIPA) Sekretariat Jenderal Tahun Anggaran ${tahun} Nomor ${dipa || "DIPA-…"}`,
    `Petunjuk Operasional Kegiatan (POK) Sekretariat Jenderal Kementerian Ketenagakerjaan Tahun Anggaran ${tahun}`,
  ];
}

// "1.2/____/KU.02/VII/2026": bantuan isian nomor (nomor urut diketik).
function polaNomor(tanggal) {
  const m = /^(\d{4})-(\d{2})/.exec(String(tanggal || ""));
  return m ? `1.2/    /KU.02/${ROMAWI[Number(m[2]) - 1]}/${m[1]}` : "";
}

// "28 s.d. 29 Juli 2026", "30 Juli s.d. 2 Agustus 2026", "28 Juli 2026".
function rentangTanggal(a, b) {
  if (!b || a === b) return tanggalPanjang(a);
  const [ta, ba, ha] = a.split("-").map(Number);
  const [tb, bb, hb] = b.split("-").map(Number);
  if (ta === tb && ba === bb) return `${ha} s.d. ${hb} ${BULAN[bb - 1]} ${tb}`;
  if (ta === tb) return `${ha} ${BULAN[ba - 1]} s.d. ${hb} ${BULAN[bb - 1]} ${tb}`;
  return `${tanggalPanjang(a)} s.d. ${tanggalPanjang(b)}`;
}

const tanpaDalamRangka = (m) => String(m || "").replace(/^perjalanan dinas\s*/i, "").replace(/^dalam rangka\s*/i, "").replace(/[;.,\s]+$/, "");

// Kalimat-kalimat surat, dipakai PDF dan pratinjau form.
function kalimat(st) {
  const kegiatan = tanpaDalamRangka(st.maksud);
  const tempat = st.tempat || (st.jenis === "luar" ? st.kota_tujuan || st.provinsi : "Jakarta");
  const tahun = String(st.tanggal_mulai).slice(0, 4);
  const dipa = st.dipa || dipaBawaan() || "DIPA-…";
  // Dasar 1–4 tetap + undangan (bila diisi). Tanda baca akhir otomatis.
  const butir = [...dasarTetap(tahun, dipa), ...(st.undangan ? [st.undangan] : [])];
  const dasar = butir.map((d, i) => `${d.replace(/[;.,\s]+$/, "")}${i === butir.length - 1 ? "." : ";"}`);
  return {
    menimbang: `Dalam rangka ${kegiatan}, maka perlu menugaskan pegawai untuk melaksanakan kegiatan dimaksud;`,
    dasar,
    untuk: [
      `Melaksanakan perjalanan dinas dalam rangka ${kegiatan} pada tanggal ${rentangTanggal(st.tanggal_mulai, st.tanggal_selesai)} di ${tempat}; dan`,
      "membuat Laporan tertulis kepada Kepala Biro Keuangan dan Barang Milik Negara.",
    ],
    pembiayaan:
      `Biaya yang timbul sebagai akibat ditetapkan Surat Tugas ini dibebankan pada Daftar Isian Pelaksanaan Anggaran (DIPA) ` +
      `Sekretariat Jenderal Kementerian Ketenagakerjaan Tahun Anggaran ${tahun} Nomor ${dipa}.`,
    akun: st.akun,
  };
}

// Memeriksa dan merapikan isian form surat tugas. Melempar GalatKwitansi
// dengan pesan yang bisa ditampilkan ke operator.
function periksaSuratTugas(input = {}) {
  const jenis = input.jenis === "luar" ? "luar" : "dalam";
  const maksud = teks(input.maksud, 600);
  if (!maksud) throw new GalatKwitansi("Isi \"Dalam rangka\" (nama kegiatan).");

  const tanggal = teks(input.tanggal, 10);
  if (!tanggalSah(tanggal)) throw new GalatKwitansi("Tanggal surat tugas tidak sah.");
  const mulai = teks(input.tanggal_mulai, 10);
  const selesai = teks(input.tanggal_selesai, 10) || mulai;
  if (!tanggalSah(mulai)) throw new GalatKwitansi("Tanggal mulai tugas wajib diisi.");
  if (!tanggalSah(selesai)) throw new GalatKwitansi("Tanggal selesai tugas tidak sah.");
  if (selesai < mulai) throw new GalatKwitansi("Tanggal selesai tidak boleh sebelum tanggal mulai.");

  let provinsi = "";
  let kotaTujuan = "";
  if (jenis === "luar") {
    provinsi = teks(input.provinsi, 100);
    if (!PROVINSI.some((p) => p.nama === provinsi)) throw new GalatKwitansi("Pilih provinsi tujuan.");
    kotaTujuan = teks(input.kota_tujuan, 150);
  }

  const akun = teks(input.akun, 120);
  if (!AKUN.some((a) => a.kode === akun)) throw new GalatKwitansi("Pilih akun.");

  // Satu-satunya butir Dasar yang diisi: undangan/nota dinas kegiatan.
  const undangan = teks(input.undangan, 600).replace(/^\.+$/, "");

  const daftar = Array.isArray(input.peserta) ? input.peserta : [];
  if (!daftar.length) throw new GalatKwitansi("Tambahkan minimal satu pegawai yang ditugaskan.");
  if (daftar.length > 60) throw new GalatKwitansi("Pegawai yang ditugaskan paling banyak 60 orang.");
  const peserta = daftar.map((p, i) => {
    const nama = teks(p?.nama, 200);
    if (!nama) throw new GalatKwitansi(`Nama pegawai ke-${i + 1} kosong.`);
    return {
      nama,
      nip: nipRapat(p.nip).slice(0, 30),
      golongan: teks(p.golongan, 100),
      jabatan: teks(p.jabatan, 300),
      keterangan: teks(p.keterangan, 200),
      luar_biro: p.luar_biro === true || p.luar_biro === "true",
      unit: teks(p.unit, 200),
    };
  });

  return {
    nomor: teks(input.nomor, 120),
    tanggal,
    jenis,
    maksud,
    tempat: teks(input.tempat, 300),
    provinsi,
    kota_tujuan: kotaTujuan,
    tanggal_mulai: mulai,
    tanggal_selesai: selesai,
    akun,
    undangan,
    peserta,
  };
}

const kunciPeserta = (p) => nipRapat(p.nip) || teks(p.nama).toLowerCase();

// Isian perjalanan dinas + surat tugasnya → isian lengkap. Data kegiatan
// dan identitas peserta SELALU dari surat tugas; biaya per peserta
// (tingkat, menginap, tiket, ...) dari perjalanan dinas, dicocokkan lewat
// NIP/nama. Peserta yang dibatalkan sebagian tidak dimasukkan lagi.
function gabungKePerjalanan(isianPerdin = {}, st, pembatalan = []) {
  const lama = new Map((Array.isArray(isianPerdin.peserta) ? isianPerdin.peserta : []).map((p) => [kunciPeserta(p), p]));
  const batal = new Set(
    (pembatalan || []).filter((e) => !e.seluruh).flatMap((e) => (e.peserta || []).map(kunciPeserta)),
  );
  const jenis = st.jenis;
  return {
    ...isianPerdin,
    jenis,
    sampai_8_jam: jenis === "dalam" ? isianPerdin.sampai_8_jam === true || isianPerdin.sampai_8_jam === "true" : false,
    akun: st.akun,
    maksud: st.maksud,
    tempat: st.tempat,
    provinsi: jenis === "luar" ? st.provinsi : "",
    kota_tujuan: jenis === "luar" ? st.kota_tujuan : "",
    tanggal_berangkat: st.tanggal_mulai,
    tanggal_kembali: st.tanggal_selesai,
    nomor_surat_tugas: st.nomor,
    tanggal_surat_tugas: st.tanggal,
    peserta: st.peserta
      .filter((p) => !batal.has(kunciPeserta(p)))
      .map((p) => ({
        tingkat: "es4",
        menginap: jenis === "luar",
        ...(lama.get(kunciPeserta(p)) || {}),
        nama: p.nama,
        nip: p.nip,
        golongan: p.golongan,
        jabatan: p.jabatan,
        luar_biro: p.luar_biro,
        unit: p.unit,
      })),
  };
}

// Dasar 1–4 untuk ditampilkan (baca-saja) di form.
function referensiSuratTugas(tahun) {
  return { dasarTetap: dasarTetap(tahun, dipaBawaan()), dipa: dipaBawaan() };
}

module.exports = { periksaSuratTugas, gabungKePerjalanan, kalimat, rentangTanggal, polaNomor, referensiSuratTugas, dipaBawaan };
