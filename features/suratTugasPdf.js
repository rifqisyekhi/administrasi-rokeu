// =========================================================
// PDF SURAT TUGAS (TAHAP 1 PERJALANAN DINAS)
// =========================================================
//
// Meniru "ST Format 1 atau 2 Orang" dan "ST Format lebih dari 2 Orang"
// (Word) Biro Keuangan: kertas F4 (8,5 × 13 inci), Arial 12, spasi 1,15,
// kop Sekretariat Jenderal. Isi: Menimbang, Dasar, MENUGASKAN (Kepada,
// Untuk), Pembiayaan, lalu tanda tangan Kepala Biro Keuangan dan BMN.
//   - 1–2 orang: nama, NIP, pangkat/golongan, jabatan di badan surat.
//   - > 2 orang: "Nama-nama terlampir." + halaman Lampiran berisi tabel
//     Daftar Pejabat/Pegawai yang Diberi Tugas.
// Kalimat surat disusun di features/suratTugas.js (kalimat()).

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const { tanggalPanjang } = require("./spbyServisPdf");
const { kalimat } = require("./suratTugas");

const FONT_DIR = path.join(__dirname, "..", "assets", "fonts");
const KOP = path.join(__dirname, "..", "assets", "images", "kop-kemnaker.png");
const KOP_RASIO = 178 / 804;
const ISI = "ST-Arial";
const TEBAL = "ST-Arial-Tebal";
const HURUF = 12;
const SPASI = 2.4; // ≈ spasi 1,15 untuk Arial 12

// F4 (Folio) 8,5 × 13 inci; tepi kiri/kanan 0,51 inci seperti di Word.
const KERTAS = [612, 936];
const TEPI = { top: 40, bottom: 28, left: 37, right: 37 };

function pasangFont(doc) {
  for (const [nama, berkas, cadangan] of [[ISI, "arial.ttf", "Helvetica"], [TEBAL, "arialbd.ttf", "Helvetica-Bold"]]) {
    const lokasi = path.join(FONT_DIR, berkas);
    doc.registerFont(nama, fs.existsSync(lokasi) ? lokasi : cadangan);
  }
}

function halamanBaru(doc, { kop = true } = {}) {
  doc.addPage({ size: KERTAS, margins: TEPI });
  const x = TEPI.left;
  const w = KERTAS[0] - TEPI.left - TEPI.right;
  let y = 17;
  if (kop && fs.existsSync(KOP)) {
    const lebar = 455; // logo ±61 pt tinggi, seperti kop di Word
    doc.image(KOP, x, y, { width: lebar });
    y += lebar * KOP_RASIO + 2;
  } else {
    y = TEPI.top;
  }
  return { x, w, y };
}

const tulis = (doc, isi, x, y, opsi = {}) => {
  doc.font(opsi.tebal ? TEBAL : ISI).fontSize(opsi.ukuran || HURUF);
  doc.text(String(isi ?? ""), x, y, { lineGap: SPASI, ...opsi });
  return doc.y;
};

// Lebar kolom badan surat (twip Word → pt): label 1414, titik dua 283,
// nomor butir 426, sisanya isi.
const KOL = { label: 70.7, titik: 14.2, nomor: 21.3 };

// Satu baris "Label : n. isi". Mengembalikan y berikutnya.
function butir(doc, { x, w, y, label = "", nomor = "", isi, jarakBawah = 2 }) {
  const xTitik = x + KOL.label;
  const xNomor = xTitik + KOL.titik;
  const xIsi = nomor ? xNomor + KOL.nomor : xNomor;
  const wIsi = x + w - xIsi;
  if (label) tulis(doc, label, x, y, { lineBreak: false });
  if (label) tulis(doc, ":", xTitik, y, { lineBreak: false });
  if (nomor) tulis(doc, nomor, xNomor, y, { lineBreak: false });
  const akhir = tulis(doc, isi, xIsi, y, { width: wIsi, align: "justify" });
  return akhir + jarakBawah;
}

// Pindah halaman kalau sisa ruang kurang dari `butuh`.
function cukup(doc, pos, butuh) {
  if (pos.y + butuh <= KERTAS[1] - TEPI.bottom) return pos;
  return halamanBaru(doc, { kop: false });
}

function blokTtd(doc, { x, w, y, kepalaBiro, tanggal }) {
  // Kolom tanda tangan 4536 twip (±227 pt), rata kanan halaman.
  const lebar = 240;
  const xT = x + w - lebar;
  let yy = y;
  if (tanggal) {
    yy = tulis(doc, "Ditetapkan di Jakarta", xT, yy, { width: lebar });
    yy = tulis(doc, `pada tanggal ${tanggalPanjang(tanggal)}`, xT, yy, { width: lebar }) + 8;
  }
  yy = tulis(doc, "Kepala Biro Keuangan dan BMN,", xT, yy, { width: lebar, align: "center" });
  yy += 50;
  doc.font(ISI).fontSize(HURUF);
  return tulis(doc, kepalaBiro?.nama || "", xT, yy, { width: lebar, align: "center" });
}

function halamanSurat(doc, st, kepalaBiro) {
  const k = kalimat(st);
  let pos = halamanBaru(doc);
  const { x, w } = pos;
  let y = pos.y;

  y = tulis(doc, "SURAT TUGAS", x, y, { width: w, align: "center", tebal: true });
  y = tulis(doc, `NOMOR ${st.nomor || ""}`, x, y, { width: w, align: "center" }) + 6;

  y = butir(doc, { x, w, y, label: "Menimbang", nomor: "a.", isi: k.menimbang, jarakBawah: 6 });
  k.dasar.forEach((d, i) => {
    y = butir(doc, { x, w, y, label: i === 0 ? "Dasar" : "", nomor: `${i + 1}.`, isi: d });
  });

  y += 4;
  y = tulis(doc, "MENUGASKAN", x, y, { width: w, align: "center", tebal: true }) + 4;

  if (st.peserta.length > 2) {
    y = butir(doc, { x, w, y, label: "Kepada", isi: "Nama-nama terlampir.", jarakBawah: 8 });
  } else {
    // Format 1–2 orang: kolom label 2400 twip, titik dua 283, isi.
    const xNomor = x + KOL.label + KOL.titik;
    const xLabel = xNomor + KOL.nomor;
    const xTitik = xLabel + 120;
    const xIsi = xTitik + 14.2;
    st.peserta.forEach((p, i) => {
      if (i === 0) {
        tulis(doc, "Kepada", x, y, { lineBreak: false });
        tulis(doc, ":", x + KOL.label, y, { lineBreak: false });
      }
      tulis(doc, `${i + 1}.`, xNomor, y, { lineBreak: false });
      const baris = [
        ["Nama", p.nama],
        ["NIP", p.nip || "-"],
        ["Pangkat, gol, ruang", p.golongan || "-"],
        ["Jabatan", [p.jabatan, p.luar_biro ? p.unit : ""].filter(Boolean).join(", ") || "-"],
      ];
      for (const [l, v] of baris) {
        tulis(doc, l, xLabel, y, { lineBreak: false });
        tulis(doc, ":", xTitik, y, { lineBreak: false });
        y = tulis(doc, v, xIsi, y, { width: x + w - xIsi });
      }
      y += 6;
    });
    y += 2;
  }

  k.untuk.forEach((u, i) => {
    y = butir(doc, { x, w, y, label: i === 0 ? "Untuk" : "", nomor: `${i + 1}.`, isi: u });
  });
  y += 4;
  y = butir(doc, { x, w, y, label: "Pembiayaan", isi: k.pembiayaan, jarakBawah: 0 });
  y = butir(doc, { x, w, y, isi: `Akun: ${k.akun}`, jarakBawah: 12 });

  y = tulis(doc, "Demikian Surat Tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.", x, y, { width: w, align: "justify" }) + 10;

  // Blok tanda tangan ±125 pt; pindah halaman hanya kalau memang tidak muat.
  pos = cukup(doc, { x, w, y }, 125);
  blokTtd(doc, { x, w, y: pos.y, kepalaBiro, tanggal: st.tanggal });
}

function halamanLampiran(doc, st, kepalaBiro) {
  let pos = halamanBaru(doc);
  const { x, w } = pos;
  let y = pos.y;

  // Kepala lampiran menjorok 5670 twip (±283 pt), seperti di Word.
  const xKepala = x + 283.5;
  y = tulis(doc, "Lampiran Surat Tugas", xKepala, y);
  y = tulis(doc, `Nomor: ${st.nomor || ""}`, xKepala, y);
  y = tulis(doc, `Tanggal: ${tanggalPanjang(st.tanggal)}`, xKepala, y) + 16;
  y = tulis(doc, "DAFTAR PEJABAT/PEGAWAI YANG DIBERI TUGAS", x, y, { width: w, align: "center" }) + 10;

  // Kolom (twip Word): No 559, Nama 2271, NIP 2694, Pangkat 1848,
  // Jabatan 2126, Keterangan 1843 — diskalakan ke lebar halaman.
  const relatif = [559, 2271, 2694, 1848, 2126, 1843];
  const skala = w / relatif.reduce((a, b) => a + b, 0);
  const lebar = relatif.map((r) => r * skala);
  const xs = lebar.reduce((a, l) => [...a, a[a.length - 1] + l], [x]);
  const kepala = ["No.", "Nama", "NIP", "Pangkat/Gol. Ruang", "Jabatan", "Keterangan"];
  const UKURAN = 11;
  const pad = 4;

  const tinggiBaris = (sel, tebal) => {
    doc.font(tebal ? TEBAL : ISI).fontSize(UKURAN);
    return Math.max(...sel.map((s, i) => doc.heightOfString(String(s || ""), { width: lebar[i] - 2 * pad, lineGap: 1 }))) + 2 * pad;
  };
  const gambarBaris = (sel, tebal, align) => {
    const h = tinggiBaris(sel, tebal);
    if (y + h > KERTAS[1] - TEPI.bottom) {
      pos = halamanBaru(doc, { kop: false });
      y = pos.y;
      gambarBaris(kepala, true, () => "center");
    }
    doc.lineWidth(0.6);
    sel.forEach((s, i) => {
      doc.rect(xs[i], y, lebar[i], h).stroke();
      doc.font(tebal ? TEBAL : ISI).fontSize(UKURAN)
        .text(String(s || ""), xs[i] + pad, y + pad, { width: lebar[i] - 2 * pad, align: align(i), lineGap: 1 });
    });
    y += h;
  };

  gambarBaris(kepala, true, () => "center");
  st.peserta.forEach((p, i) => {
    const jabatan = [p.jabatan, p.luar_biro ? p.unit : ""].filter(Boolean).join(", ");
    gambarBaris([`${i + 1}.`, p.nama, p.nip || "-", p.golongan || "-", jabatan || "-", p.keterangan || ""], false, (j) => (j === 0 || j === 2 ? "center" : "left"));
  });

  y += 24;
  pos = cukup(doc, { x, w, y }, 120);
  blokTtd(doc, { x, w, y: pos.y, kepalaBiro });
}

function tulisSuratTugasPdf({ st, kepalaBiro }, tujuan) {
  const doc = new PDFDocument({
    autoFirstPage: false,
    info: { Title: `Surat Tugas ${st.nomor || ""}`.trim(), Author: "Administrasi Rokeu Biro Keuangan dan BMN" },
  });
  pasangFont(doc);
  doc.pipe(tujuan);
  halamanSurat(doc, st, kepalaBiro);
  if (st.peserta.length > 2) halamanLampiran(doc, st, kepalaBiro);
  doc.end();
  return doc;
}

module.exports = { tulisSuratTugasPdf };
