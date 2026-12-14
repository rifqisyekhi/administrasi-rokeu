// Fitur Peralatan Kantor: SPBY pembelian tanpa rincian barang.

import SpbyUmum from "../../bersama/SpbyUmum";

const ATUR = {
  slug: "peralatan-kantor",
  judul: "Peralatan Kantor",
  labelBaru: "Pembelian baru",
  keterangan: "Surat Perintah Bayar (SPBY) pembelian peralatan kantor",
  keperluan: {
    label: "Dalam rangka",
    petunjuk: "Dicetak: “Pembelian peralatan kantor dalam rangka …, sesuai bukti/faktur terlampir”",
    kurang: "dalam rangka",
    maks: 300,
  },
  kepada: { label: "Kepada", petunjuk: "Nama toko atau penerima uang" },
};

export default function PeralatanKantor(sesi) {
  return <SpbyUmum atur={ATUR} {...sesi} />;
}
