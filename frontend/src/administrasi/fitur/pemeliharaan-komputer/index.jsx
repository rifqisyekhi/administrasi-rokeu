// Fitur Pemeliharaan Komputer: SPBY biaya servis komputer/laptop/printer.

import SpbyUmum from "../../bersama/SpbyUmum";

const ATUR = {
  slug: "pemeliharaan-komputer",
  judul: "Pemeliharaan Komputer",
  labelBaru: "Pemeliharaan baru",
  keterangan: "Surat Perintah Bayar (SPBY) biaya pemeliharaan komputer",
  keperluan: {
    label: "Perangkat dan pekerjaan",
    petunjuk: "Dicetak: “Biaya pemeliharaan komputer … Biro Keuangan dan BMN, sesuai bukti/faktur terlampir”",
    kurang: "perangkat",
    maks: 300,
  },
  kepada: { label: "Kepada", petunjuk: "Nama toko atau tempat servis" },
};

export default function PemeliharaanKomputer(sesi) {
  return <SpbyUmum atur={ATUR} {...sesi} />;
}
