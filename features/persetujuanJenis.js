// =========================================================
// JENIS DOKUMEN YANG BISA DIAJUKAN KE PPK
// =========================================================
//
// Satu entri = satu fitur SPBY. Modul persetujuan membaca tabel fitur
// lewat keterangan di sini, jadi fitur tidak perlu diubah selain
// memasang penjaga kunci di rute ubah/hapusnya.
//
//   tabel     tabel Postgres fitur
//   saring    syarat tambahan (tabel bersama spby_umum dibedakan jenis)
//   uraian    ekspresi SQL uraian singkat
//   tanggal   kolom tanggal dokumen (untuk saringan tahun)
//   aktif     ekspresi SQL: dokumen tidak dibatalkan
//   siap      ekspresi SQL: dokumen sudah boleh diajukan
//   belumSiap pesan kalau `siap` salah
//   baris(b)  baris transaksi yang masing-masing mendapat satu Nomor BKU.
//             kunci = kunci isian yang diisi nomor itu supaya tercetak di
//             PDF; kosong kalau PDF fitur itu tidak memuat No. BKU.
//
// Hanya untuk tabel yang kolomnya tidak seragam (servis kendaraan):
//   gabung    JOIN ke tabel pelengkap
//   bidang, total, dibuatOleh   ekspresi SQL pengganti kolom bernama sama
//   kolomAkun                   kolom kode akun, pengganti isian.kode_akun
//   akunBawaan()                akun kalau kolom itu kosong (data lama)
//   tulisNomor(koneksi, id, nomor)  pengganti penulisan ke kolom isian;
//             nomor = { kunci: "00013" }, atau { kunci: "" } saat dibatalkan

const { hitungKonsumsi } = require("./fitur/konsumsi/hitung");

const satuBaris = (kunci) => (b) => [
  { kunci, bruto: Number(b.total) || 0, pajak: 0, netto: Number(b.total) || 0 },
];

const spbyUmum = (slug, label) => ({
  label,
  tabel: "spby_umum",
  saring: `t.jenis = '${slug}'`,
  uraian: "t.uraian",
  tanggal: "t.tanggal",
  aktif: "true",
  siap: "true",
  // PDF SPBY & kwitansi mencetak isian.no_bku di kolom No. BKU.
  baris: satuBaris("no_bku"),
});

const JENIS = {
  "perjalanan-dinas": {
    label: "Perjalanan Dinas",
    tabel: "perjalanan_dinas",
    uraian: "COALESCE(NULLIF(t.maksud, ''), 'Perjalanan dinas ' || t.kota_tujuan)",
    tanggal: "t.tanggal_kembali",
    aktif: "t.status = 'aktif'",
    siap: "COALESCE(t.isian->>'tahap', 'selesai') <> 'uang_muka'",
    belumSiap: "Perjalanan dinas masih di tahap uang muka. Lanjutkan ke tahap selesai dulu.",
    baris: satuBaris("no_bku"),
  },
  konsumsi: {
    label: "Konsumsi",
    tabel: "konsumsi",
    uraian: "t.nama_kegiatan",
    tanggal: "t.tanggal_kegiatan",
    aktif: "t.status = 'aktif'",
    siap: "true",
    // Dua restoran = dua kwitansi = dua Nomor BKU.
    baris: (b) =>
      hitungKonsumsi(b.isian || {}).resto.map((r) => ({
        kunci: r.ke === 2 ? "no_bku_2" : "no_bku",
        uraian: r.penyedia ? `${b.nama_kegiatan} (${r.penyedia})` : b.nama_kegiatan,
        bruto: r.subtotal,
        pajak: r.pph,
        netto: r.netto,
      })),
  },
  fotokopi: {
    label: "Fotokopi",
    tabel: "fotokopi",
    uraian: "t.nama_kegiatan",
    tanggal: "t.tanggal_kegiatan",
    aktif: "t.status = 'aktif'",
    siap: "true",
    baris: (b) => [
      { kunci: "no_bku", bruto: Number(b.total) || 0, pajak: Number(b.pajak_pph) || 0, netto: Number(b.netto) || 0 },
    ],
  },
  "langganan-aplikasi": {
    label: "Langganan Aplikasi",
    tabel: "langganan_aplikasi",
    uraian: "'Langganan ' || t.nama_aplikasi",
    tanggal: "t.tanggal_bayar",
    aktif: "t.status = 'aktif'",
    siap: "true",
    baris: satuBaris("no_bku"),
  },
  "bbm-kepala-biro": {
    label: "BBM Kepala Biro",
    tabel: "bbm_kepala_biro",
    uraian: "COALESCE(NULLIF(t.keperluan, ''), 'BBM ' || t.jenis_bbm)",
    tanggal: "t.tanggal_bayar",
    aktif: "t.status = 'aktif'",
    siap: "true",
    baris: satuBaris("no_bku"),
  },
  // Hanya SPBY yang dibuat dari web. Laporan WhatsApp dan rekap :8004 tidak
  // ikut: PDF-nya berkas asli bot, jadi nomornya tidak bisa dicetak.
  "servis-kendaraan": {
    label: "Servis Kendaraan",
    tabel: "servis_kendaraan",
    gabung: "JOIN spby_servis w ON w.servis_id = t.id",
    saring: "t.sumber = 'web-spby'",
    // Kendaraan dinas diurus Tata Usaha (lihat fitur/servis-kendaraan/rute.js).
    bidang: "'TU'::text",
    total: "t.biaya",
    dibuatOleh: "w.dibuat_oleh",
    uraian: "concat_ws(' ', 'Servis', NULLIF(t.nama_kendaraan, ''), NULLIF(t.plat, ''), 'di ' || NULLIF(t.bengkel, ''))",
    tanggal: "t.tanggal_servis",
    aktif: "true",
    siap: "true",
    baris: satuBaris("no_bku"),
    kolomAkun: "w.kode_akun",
    akunBawaan: () => process.env.SPBY_SERVIS_AKUN || "523129",
    tulisNomor: (koneksi, id, nomor) =>
      koneksi.query("UPDATE spby_servis SET no_bku = $2 WHERE servis_id = $1", [id, nomor.no_bku]),
  },
  "peralatan-kantor": spbyUmum("peralatan-kantor", "Peralatan Kantor"),
  "pemeliharaan-komputer": spbyUmum("pemeliharaan-komputer", "Pemeliharaan Komputer"),
  "spby-manual": spbyUmum("spby-manual", "SPBY Manual"),
  "honor-narasumber": {
    label: "Honor Tim / Narasumber",
    tabel: "honor_narasumber",
    uraian: "t.nama_kegiatan",
    tanggal: "t.tanggal_kegiatan",
    aktif: "t.status = 'aktif'",
    siap: "true",
    baris: (b) => [
      { kunci: "no_bku", bruto: Number(b.total) || 0, pajak: Number(b.pajak_pph) || 0, netto: Number(b.netto) || 0 },
    ],
  },
};

module.exports = { JENIS };
