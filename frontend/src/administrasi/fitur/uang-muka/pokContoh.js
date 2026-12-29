// =========================================================
// DATA CONTOH POK UNTUK FORM UANG MUKA (SEMENTARA)
// =========================================================
//
// Pilihan kegiatan (jalur POK: kegiatan.KRO.RO.komponen.subkomponen) beserta
// akun MAK di bawahnya. Kode dan uraian kegiatan di sini KARANGAN, bukan data
// DIPA/POK asli. Diganti data POK dari server (Unggah POK) setelah backend-nya ada.

export const KEGIATAN_POK_CONTOH = [
  {
    kode: "2158.EBA.994.002.A",
    uraian: "Operasional dan pemeliharaan kantor",
    akun: ["521111", "521811", "523121", "523129"],
  },
  {
    kode: "2158.EBA.994.002.B",
    uraian: "Rapat koordinasi dan konsumsi kegiatan",
    akun: ["521119", "521211", "522151"],
  },
  {
    kode: "2158.EBA.962.051.A",
    uraian: "Monitoring dan evaluasi pelaksanaan anggaran",
    akun: ["521211", "524111", "524113"],
  },
  {
    kode: "2158.EBA.962.052.A",
    uraian: "Layanan dukungan administrasi",
    akun: ["521119", "522119", "522141"],
  },
];

// Nama akun cadangan bila akun belum ada di daftar pagu bidang dari server.
export const NAMA_AKUN_CONTOH = {
  521111: "Belanja Keperluan Perkantoran",
  521119: "Belanja Barang Operasional Lainnya",
  521211: "Belanja Bahan",
  521811: "Belanja Barang Persediaan Barang Konsumsi",
  522119: "Belanja Langganan Daya dan Jasa Lainnya",
  522141: "Belanja Sewa",
  522151: "Belanja Jasa Profesi",
  523121: "Belanja Pemeliharaan Peralatan dan Mesin",
  523129: "Belanja Pemeliharaan Peralatan dan Mesin Lainnya",
  524111: "Belanja Perjalanan Dinas Biasa",
  524113: "Belanja Perjalanan Dinas Dalam Kota",
};
