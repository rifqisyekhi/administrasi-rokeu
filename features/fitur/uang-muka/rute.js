// =========================================================
// API UANG MUKA KE PPK & TAUTAN SPJ — /api/kwitansi/uang-muka/...
// =========================================================
//
// Operator membuat dan mengajukan, PPK menyetujui atau mengembalikan,
// Bendahara mencairkan, operator menghubungkan SPJ, lalu Bendahara
// menyelesaikan setelah semua SPJ disetujui PPK (dan dapat membuka kembali
// dengan alasan). Admin hanya melihat.

const db = require("../../../db/uangMuka");
const dbPagu = require("../../../db/paguAnggaran");
const { ajuanSendiri } = require("../../../db/persetujuan");
const { bidangSpj } = require("../../../db/spj");
const { teks, periksaNominal, tanggalSah } = require("../../isianSpby");
const { POLA_SUBKOMPONEN, akunDalamUm, labelAkun, labelSpjUm, labelUm } = require("../../mak");
const { isiTandaTerima, tulisTandaTerima } = require("./tandaTerima");
// Cairkan, Selesaikan, dan Buka kembali ikut mencatat ke Buku Kas Bendahara.
const kas = require("../../../db/bukuKas");

const rupiah = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");
const pesanBedaAkun = (um, spj) => `Kode akun SPJ (${labelSpjUm(um, spj)}) tidak termasuk dalam akun uang muka (${labelUm(um)}).`;
const tahunSah = (v) => (/^\d{4}$/.test(String(v || "")) ? Number(v) : null);
// Angka uji sampai ada angka pasti: satu pengajuan maksimal 50% dari TOTAL
// pagu akun (bukan sisa pagu, supaya batasnya tidak terus mengecil).
// Sama dengan BATAS_UANG_MUKA di frontend fitur/uang-muka/index.jsx.
const BATAS_UANG_MUKA = 0.5;

function pasang(app, alat) {
  const { auth, GalatKwitansi, balasGalat, pejabat } = alat;
  const alamat = "/api/kwitansi/uang-muka";
  db.pastikanSkema();

  const rute = (pesan, kerja) => async (req, res) => {
    try {
      await kerja(req, res);
    } catch (err) {
      balasGalat(res, err, pesan);
    }
  };

  // Akun pemantau lama juga berperan bendahara, tetapi hanya boleh melihat.
  const wajibBendahara = (req, res, next) => {
    if (req.operator.peran !== "bendahara" || req.operator.pemantau) {
      return res.status(403).json({ error: "Hanya Bendahara yang bisa memproses pencairan atau penyelesaian uang muka." });
    }
    next();
  };

  // Baris milik bidang operator, atau balasan 404/403 sudah dikirim.
  async function ambil(req, res) {
    const baris = /^\d{1,15}$/.test(req.params.id) ? await db.satu(Number(req.params.id)) : null;
    if (!baris) {
      res.status(404).json({ error: "Data uang muka tidak ditemukan." });
      return null;
    }
    if (!auth.bolehBidang(req.operator, baris.bidang)) {
      res.status(403).json({ error: "Data uang muka ini milik bidang lain." });
      return null;
    }
    return baris;
  }

  // ajuan_sendiri: PPK ini juga yang mengajukan, jadi tidak bisa menyetujui.
  async function balas(req, res, id, kode = 200) {
    const baris = await db.satu(id);
    res.status(kode).json({ ...baris, ajuan_sendiri: ajuanSendiri(baris, req.operator) });
  }

  // `hasil` null = statusnya sudah berubah (mis. diproses orang lain).
  const pastikan = (hasil, pesan) => {
    if (!hasil) throw new GalatKwitansi(pesan);
  };

  function periksaSubkomponen(nilai) {
    const subkomponen = teks(nilai, 40);
    if (subkomponen && !POLA_SUBKOMPONEN.test(subkomponen)) throw new GalatKwitansi("Kode subkomponen tidak sah.");
    return subkomponen;
  }

  function periksa(body) {
    const b = body && typeof body === "object" ? body : {};
    const tanggal = teks(b.tanggal, 10);
    if (!tanggalSah(tanggal)) throw new GalatKwitansi("Tanggal tidak sah.");
    const keperluan = teks(b.keperluan, 400);
    if (!keperluan) throw new GalatKwitansi("Nama kegiatan / keperluan uang muka wajib diisi.");
    const sumber_dana = b.sumber_dana === "PNBP" ? "PNBP" : "RM";

    let rincian;
    if (Array.isArray(b.rincian)) {
      if (!b.rincian.length) throw new GalatKwitansi("Tambahkan minimal 1 baris rincian akun uang muka.");
      if (b.rincian.length > 50) throw new GalatKwitansi("Maksimal 50 baris rincian per pengajuan uang muka.");
      rincian = b.rincian.map((item, idx) => {
        const r = item && typeof item === "object" ? item : {};
        const kode_akun = teks(r.kode_akun, 6);
        if (!/^\d{6}$/.test(kode_akun)) {
          throw new GalatKwitansi(`Pilih kode akun 6 digit pada baris DP #${idx + 1}.`);
        }
        const jenis = teks(r.jenis, 80);
        const uraian = teks(r.uraian, 300);
        const nominal = periksaNominal(r.nominal, `Nominal DP #${idx + 1}`, GalatKwitansi);
        return { subkomponen: periksaSubkomponen(r.subkomponen), kode_akun, jenis, uraian, nominal, sumber_dana };
      });
    } else {
      const kode_akun = teks(b.kode_akun, 6);
      if (!/^\d{6}$/.test(kode_akun)) throw new GalatKwitansi("Pilih kode akun.");
      const nominal = periksaNominal(b.nominal, "Nominal uang muka", GalatKwitansi);
      rincian = [{ subkomponen: periksaSubkomponen(b.subkomponen), kode_akun, jenis: "", uraian: "", nominal, sumber_dana }];
    }

    const kode_akun = rincian[0].kode_akun;
    const nominal = rincian.reduce((a, r) => a + r.nominal, 0);
    return { tanggal, sumber_dana, kode_akun, keperluan, nominal, rincian };
  }

  // Begitu pagu bidang ini mulai diisi, semua baris harus memakai akun yang
  // ada pagunya. Baris berakun sama dijumlah dulu sebelum dibandingkan dengan
  // sisa pagu dan batas BATAS_UANG_MUKA. Hanya dicek saat Operator menyimpan
  // dan mengajukan; PPK dan Bendahara tidak mengecek ulang.
  async function periksaPagu(bidang, { tanggal, rincian }) {
    const pagu = await dbPagu.paguBidang({ tahun: Number(tanggal.slice(0, 4)), bidang });
    if (!pagu.length) return;
    const jumlah = new Map();
    for (const r of rincian) {
      const a = pagu.find((x) => x.subkomponen === r.subkomponen && x.kode_akun === r.kode_akun);
      if (!a) throw new GalatKwitansi(`Akun ${labelAkun(r)} belum ada pagunya. Pilih akun lain.`);
      jumlah.set(a, (jumlah.get(a) || 0) + r.nominal);
    }
    for (const [a, n] of jumlah) {
      if (n > a.sisa) {
        throw new GalatKwitansi(`Uang muka ${rupiah(n)} melebihi sisa pagu akun ${labelAkun(a)} (${rupiah(a.sisa)}).`);
      }
      const batas = Math.floor(Number(a.pagu) * BATAS_UANG_MUKA);
      if (n > batas) {
        throw new GalatKwitansi(
          `Uang muka ${rupiah(n)} melebihi batas ${BATAS_UANG_MUKA * 100}% pagu akun ${labelAkun(a)} (${rupiah(batas)}).`,
        );
      }
    }
  }

  // Pilihan akun beserta sisa pagu bidangnya. `pagu` kosong = pagu bidang itu
  // belum diisi, form memakai daftar `akun`. Admin yang membetulkan SPJ
  // mengirim jenis dan ref_id supaya bidangnya mengikuti dokumennya.
  app.get(`${alamat}/referensi`, auth.wajibLogin, rute("Gagal memuat referensi uang muka", async (req, res) => {
    const op = req.operator;
    let bidang = op.bidang;
    if (auth.lihatSemua(op)) {
      const refId = /^\d{1,15}$/.test(String(req.query.ref_id || "")) ? Number(req.query.ref_id) : 0;
      bidang = teks(req.query.bidang, 20) || (refId ? await bidangSpj(teks(req.query.jenis, 60), refId) : null);
    }
    const tahun = tahunSah(req.query.tahun) || new Date().getFullYear();
    res.json({ akun: dbPagu.daftarAkun(), pagu: bidang ? await dbPagu.paguBidang({ tahun, bidang }) : [] });
  }));

  app.get(alamat, auth.wajibLogin, rute("Gagal memuat daftar uang muka", async (req, res) => {
    const op = req.operator;
    const bidang = auth.lihatSemua(op) ? teks(req.query.bidang, 20) || null : op.bidang;
    res.json(await db.daftar({ bidang, tahun: tahunSah(req.query.tahun) }));
  }));

  app.get(`${alamat}/tautan`, auth.wajibLogin, rute("Gagal memeriksa tautan uang muka", async (req, res) => {
    const jenis = teks(req.query.jenis, 60);
    const refId = /^\d{1,15}$/.test(String(req.query.ref_id || "")) ? Number(req.query.ref_id) : 0;
    if (!jenis || !refId) return res.json({ terhubung: false });
    const t = await db.tautanSpj(jenis, refId);
    if (!t || !auth.bolehBidang(req.operator, t.bidang)) return res.json({ terhubung: false });
    res.json({ terhubung: true, uang_muka_id: t.uang_muka_id, subkomponen: t.subkomponen, kode_akun: t.kode_akun, rincian: t.rincian });
  }));

  app.get(`${alamat}/:id`, auth.wajibLogin, rute("Gagal memuat uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (baris) res.json({ ...baris, ajuan_sendiri: ajuanSendiri(baris, req.operator) });
  }));

  app.get(`${alamat}/:id/spj-tersedia`, auth.wajibLogin, rute("Gagal memuat daftar SPJ", async (req, res) => {
    const baris = await ambil(req, res);
    if (baris) res.json(await db.spjTersedia(baris.bidang));
  }));

  // Tanda terima untuk ditandatangani saat uang berpindah tangan:
  //   tanpa ?jenis      uang muka yang dicairkan (status cair/selesai)
  //   ?jenis=selisih    kurang/lebih bayar setelah pertanggungjawaban selesai
  app.get(`${alamat}/:id/tanda-terima`, auth.wajibLogin, rute("Gagal membuat tanda terima", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const jenis = req.query.jenis === "selisih" ? "selisih" : "cair";
    if (jenis === "cair" && !["cair", "selesai"].includes(baris.status)) {
      throw new GalatKwitansi("Tanda terima baru ada setelah uang muka dicairkan.");
    }
    if (jenis === "selisih" && baris.status !== "selesai") {
      throw new GalatKwitansi("Tanda terima kurang/lebih bayar baru ada setelah pertanggungjawaban selesai.");
    }
    const isi = isiTandaTerima(baris, jenis, pejabat?.bendahara);
    if (!isi) throw new GalatKwitansi("Total SPJ sama dengan uang muka (nihil), jadi tidak ada uang yang dibayar atau dikembalikan.");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Tanda_Terima_${isi.judul.replace(/ /g, "_")}_Uang_Muka_${baris.id}.pdf"`);
    res.setHeader("Cache-Control", "no-store");
    tulisTandaTerima({ um: baris, isi, streamRes: res });
  }));

  app.post(alamat, auth.wajibLogin, auth.wajibOperator, rute("Gagal menyimpan uang muka", async (req, res) => {
    const op = req.operator;
    const isi = periksa(req.body);
    await periksaPagu(op.bidang, isi);
    const { id } = await db.buat({ ...isi, bidang: op.bidang, oleh: op.nama });
    if (req.body.langsung_ajukan) await db.ajukan(id, op);
    await balas(req, res, id, 201);
  }));

  app.put(`${alamat}/:id`, auth.wajibLogin, auth.wajibOperator, rute("Gagal mengubah uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const isi = periksa(req.body);
    await periksaPagu(baris.bidang, isi);
    pastikan(await db.ubah(baris.id, { ...isi, oleh: req.operator.nama }), "Uang muka yang sudah diajukan tidak bisa diubah.");
    await balas(req, res, baris.id);
  }));

  app.delete(`${alamat}/:id`, auth.wajibLogin, auth.wajibOperator, rute("Gagal menghapus uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    pastikan(await db.hapus(baris.id), "Hanya draf atau uang muka yang dikembalikan yang bisa dihapus.");
    res.status(204).end();
  }));

  app.post(`${alamat}/:id/ajukan`, auth.wajibLogin, auth.wajibOperator, rute("Gagal mengajukan uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    await periksaPagu(baris.bidang, baris);
    pastikan(await db.ajukan(baris.id, req.operator), "Uang muka ini sudah diajukan.");
    await balas(req, res, baris.id);
  }));

  app.post(`${alamat}/:id/putus`, auth.wajibLogin, auth.wajibPpk, rute("Gagal memutus uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const status = req.body?.status;
    if (status !== "disetujui" && status !== "dikembalikan") throw new GalatKwitansi("Keputusan tidak dikenal.");
    if (status === "disetujui" && ajuanSendiri(baris, req.operator)) {
      return res.status(403).json({ error: "Anda yang mengajukan uang muka ini, jadi harus disetujui PPK lain." });
    }
    const catatan = status === "dikembalikan" ? teks(req.body?.catatan, 400) : "";
    if (status === "dikembalikan" && !catatan) throw new GalatKwitansi("Alasan pengembalian wajib diisi.");
    pastikan(await db.putus(baris.id, { status, catatan, oleh: req.operator.nama }), "Uang muka ini tidak sedang menunggu persetujuan.");
    await balas(req, res, baris.id);
  }));

  app.post(`${alamat}/:id/cair`, auth.wajibLogin, wajibBendahara, rute("Gagal mencairkan uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    pastikan(await db.cairkan(baris.id, req.operator.nama), "Uang muka harus disetujui PPK dulu dan belum dicairkan.");
    await kas.catatPencairan(baris, req.operator.nama);
    await balas(req, res, baris.id);
  }));

  app.post(`${alamat}/:id/selesai`, auth.wajibLogin, wajibBendahara, rute("Gagal menyelesaikan uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    if (baris.status !== "cair") throw new GalatKwitansi("Uang muka harus dicairkan Bendahara dulu.");
    if (!baris.spj?.length) throw new GalatKwitansi("Hubungkan SPJ-nya dulu sebelum menyelesaikan uang muka.");
    if (baris.spj.some((s) => s.status_ppk !== "disetujui")) {
      throw new GalatKwitansi("Semua SPJ yang terhubung harus disetujui PPK dulu.");
    }
    const spjBedaAkun = baris.spj.find((s) => !akunDalamUm(baris, s));
    if (spjBedaAkun) throw new GalatKwitansi(pesanBedaAkun(baris, spjBedaAkun));
    const selisih = Number(baris.total_spj || 0) - Number(baris.nominal || 0);
    const catatanSelisih =
      selisih > 0
        ? `Kurang bayar ${rupiah(selisih)} (Bendahara membayar kekurangan ke Operator)`
        : selisih < 0
          ? `Lebih bayar ${rupiah(-selisih)} (Operator menyetor kelebihan ke Bendahara)`
          : "Nihil (total SPJ sama dengan uang muka)";
    pastikan(
      await db.selesaikan(baris.id, req.operator.nama, catatanSelisih),
      "Uang muka harus berstatus cair dan semua SPJ-nya disetujui PPK.",
    );
    await kas.catatSelisih(baris, req.operator.nama);
    await balas(req, res, baris.id);
  }));

  app.post(`${alamat}/:id/buka-kembali`, auth.wajibLogin, wajibBendahara, rute("Gagal membuka kembali uang muka", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    if (baris.status !== "selesai") throw new GalatKwitansi("Hanya uang muka berstatus selesai yang bisa dibuka kembali.");
    const alasan = teks(req.body?.alasan, 400);
    if (!alasan) throw new GalatKwitansi("Alasan membuka kembali uang muka wajib diisi.");
    pastikan(await db.bukaKembali(baris.id, { alasan, oleh: req.operator.nama }), "Gagal membuka kembali uang muka.");
    await kas.batalkanSelisih(baris.id, { alasan, oleh: req.operator.nama });
    await balas(req, res, baris.id);
  }));

  app.post(`${alamat}/:id/spj`, auth.wajibLogin, auth.wajibOperator, rute("Gagal menghubungkan SPJ", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    if (baris.status !== "cair") {
      throw new GalatKwitansi(
        baris.status === "selesai"
          ? "Uang muka ini sudah selesai."
          : "SPJ belum bisa dihubungkan. Uang muka ini belum dicairkan Bendahara.",
      );
    }
    const jenis = teks(req.body?.jenis, 60);
    const ref_id = Number(req.body?.ref_id);
    const spj = (await db.spjTersedia(baris.bidang)).find((s) => s.jenis === jenis && s.ref_id === ref_id);
    if (!spj) throw new GalatKwitansi("SPJ tidak ditemukan atau sudah terhubung ke uang muka lain.");
    if (!akunDalamUm(baris, spj)) throw new GalatKwitansi(pesanBedaAkun(baris, spj));
    pastikan(
      await db.tambahSpj(baris.id, { jenis, ref_id, oleh: req.operator.nama }),
      "SPJ hanya bisa dihubungkan ke uang muka yang sudah cair dan belum selesai.",
    );
    await balas(req, res, baris.id, 201);
  }));

  app.delete(`${alamat}/:id/spj/:spjId`, auth.wajibLogin, auth.wajibOperator, rute("Gagal melepas SPJ", async (req, res) => {
    const baris = await ambil(req, res);
    if (!baris) return;
    const spjId = /^\d{1,15}$/.test(req.params.spjId) ? Number(req.params.spjId) : 0;
    pastikan(await db.lepasSpj(baris.id, spjId), "SPJ tidak bisa dilepas dari uang muka ini.");
    await balas(req, res, baris.id);
  }));
}

module.exports = { pasang };
