// Fitur SPBY Manual: semua isi SPBY diketik sendiri, termasuk penanda tangan.

import SpbyUmum from "../../bersama/SpbyUmum";

const ATUR = {
  slug: "spby-manual",
  judul: "SPBY Manual",
  labelBaru: "SPBY baru",
  keterangan: "Surat Perintah Bayar (SPBY) yang semua isinya diketik sendiri",
  keperluan: {
    label: "Untuk pembayaran",
    petunjuk: "Dicetak apa adanya",
    kurang: "untuk pembayaran",
    maks: 450,
  },
  kepada: { label: "Kepada" },
  manual: true,
};

export default function SpbyManual(sesi) {
  return <SpbyUmum atur={ATUR} {...sesi} />;
}
