import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { angka, hariIni, kelasInput } from "../../bersama/alat";
import { BagianFoto, Halaman, InputRupiah, KartuSimpan, Medan, PesanGalat, TtdOperator } from "../../bersama/Komponen";
import InputTanggal from "../../bersama/InputTanggal";
import { AkunKegiatan } from "../../bersama/PilihAkun";
import PilihUangMuka from "../uang-muka/PilihUangMuka";
import { usePakaiUangMuka } from "../uang-muka/pakaiUangMuka";

// =========================================================
// FORM SERVIS KENDARAAN (BARU / UBAH)
// =========================================================
//
// Operator TU memilih kendaraan dari Master Data, mengisi tanggal, bengkel
// ("Kepada" di SPBY), biaya, dan mengunggah foto nota serta dokumentasi.
// Data dari WhatsApp/rekap hanya dikoreksi datanya; foto dan PDF laporan
// WhatsApp tetap berkas asli dari bot.

const ALAMAT = "api/kwitansi/servis-kendaraan";

export default function FormServis({ operator }) {
  const { id } = useParams();
  const baru = id === "baru";
  const navigate = useNavigate();
  const bendahara = ["bendahara", "ppk"].includes(operator.peran);
  const [ref, setRef] = useState({ kendaraan: [], batas: { nota: 6, dokumentasi: 4 }, kegiatan: "", akun: "" });
  const [form, setForm] = useState(() => ({
    kendaraan_id: "",
    tanggal_servis: hariIni(),
    bengkel: "",
    biaya: "",
    nomor_spby: "",
    no_bku: "",
    kegiatan: "",
    kode_akun: "",
    ttd_penerima_nama: "",
    ttd_penerima_nip: "",
    keterangan: "",
    foto: [],
  }));
  const um = usePakaiUangMuka("servis-kendaraan");
  const [tersimpan, setTersimpan] = useState(null);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState("");

  useEffect(() => {
    let usang = false;
    const gagal = (e) => !usang && setGalat(e.message || "Gagal memuat data");
    apiKwitansi({ url: `${ALAMAT}/referensi` })
      .then((r) => {
        if (usang) return;
        setRef(r);
        if (baru) setForm((f) => ({ ...f, kegiatan: f.kegiatan || r.kegiatan, kode_akun: f.kode_akun || r.akun }));
      })
      .catch(gagal);
    if (!baru) {
      apiKwitansi({ url: `${ALAMAT}/${id}` })
        .then((b) => {
          if (usang) return;
          setTersimpan(b);
          setForm({
            kendaraan_id: String(b.kendaraan_id || ""),
            tanggal_servis: b.tanggal_servis,
            bengkel: b.bengkel || "",
            biaya: String(b.biaya || ""),
            nomor_spby: b.nomor_spby || "",
            no_bku: b.no_bku || "",
            kegiatan: b.kegiatan || "",
            kode_akun: b.kode_akun || "",
            ttd_penerima_nama: b.ttd_penerima_nama || "",
            ttd_penerima_nip: b.ttd_penerima_nip || "",
            keterangan: b.keterangan || "",
            foto: b.foto || [],
          });
        })
        .catch(gagal);
    }
    return () => {
      usang = true;
    };
  }, [id, baru]);

  const ubah = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const ubahFoto = (fungsi) => setForm((f) => ({ ...f, foto: fungsi(f.foto) }));

  const dariWeb = baru || tersimpan?.sumber === "web-spby";
  const kendaraan = ref.kendaraan.find((k) => String(k.id) === form.kendaraan_id);
  // Kendaraan data lama yang sudah dihapus dari Master Data tetap bisa dipakai.
  const idLama = String(tersimpan?.kendaraan_id || "");
  const pilihanLama = !!tersimpan && !ref.kendaraan.some((k) => String(k.id) === idLama);
  const pakaiLama = pilihanLama && form.kendaraan_id === idLama;

  const kurang = [
    !kendaraan && !pakaiLama && "kendaraan",
    !form.tanggal_servis && "tanggal",
    !Number(form.biaya) && "biaya",
    !form.bengkel.trim() && "nama bengkel",
    dariWeb && !form.foto.some((f) => f.jenis === "nota") && "foto nota",
  ].filter(Boolean);

  const jalankan = async (nama, kerja) => {
    setProses(nama);
    setGalat("");
    try {
      await kerja();
    } catch (e) {
      setGalat(e.message || "Permintaan gagal");
    } finally {
      setProses("");
    }
  };

  const lihatPdf = () =>
    jalankan("pdf", () =>
      dariWeb && !bendahara
        ? bukaPdf({ url: `${ALAMAT}/pdf`, method: "POST", body: { isian: form } })
        : bukaPdf({ url: `${ALAMAT}/${id}/pdf` }),
    );

  const simpan = () =>
    jalankan("simpan", async () => {
      await um.simpan({
        alamat: ALAMAT,
        id: baru ? null : id,
        body: { isian: dariWeb ? form : { ...form, foto: undefined } },
      });
      navigate(jalur("servis-kendaraan"));
    });

  const bolehSimpan = !bendahara && (baru ? operator.peran === "operator" : !!tersimpan);

  return (
    <Halaman
      judul={baru ? "Servis Baru" : "Ubah Servis"}
      keterangan="Surat Perintah Bayar (SPBY) & Kwitansi pemeliharaan kendaraan dinas"
      kembali={jalur("servis-kendaraan")}
    >
      <PesanGalat className="mb-6">{galat}</PesanGalat>
      {tersimpan && !dariWeb && (
        <p className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-semibold">
          {tersimpan.sumber === "whatsapp"
            ? "Data ini dari laporan WhatsApp. Perubahan hanya mengoreksi daftar; PDF aslinya tidak ikut berubah."
            : "Data ini dari rekap kendaraan dan tidak punya PDF SPBY."}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6 grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
            {baru && operator.peran === "operator" && (
              <PilihUangMuka
                className="sm:col-span-2"
                value={um.id}
                onChange={(val, item) => {
                  um.pilih(val, item);
                  if (item) setForm((f) => ({ ...f, kode_akun: item.kode_akun, kegiatan: item.subkomponen || f.kegiatan }));
                }}
              />
            )}
            {dariWeb && (
              <AkunKegiatan
                className="sm:col-span-2"
                kegiatan={form.kegiatan}
                kode={form.kode_akun}
                tanggal={form.tanggal_servis}
                um={um.item}
                disabled={bendahara}
                ubahKegiatan={(v) => ubah("kegiatan", v)}
                ubahKode={(v) => ubah("kode_akun", v)}
              />
            )}
            <Medan wajib label="Kendaraan dinas" className="sm:col-span-2">
              <select className={kelasInput} value={form.kendaraan_id} onChange={(e) => ubah("kendaraan_id", e.target.value)}>
                {pilihanLama && (
                  <option value={idLama}>
                    {tersimpan.nama_kendaraan} ({tersimpan.plat || "tanpa plat"})
                  </option>
                )}
                {!(pilihanLama && !idLama) && <option value="">Pilih kendaraan</option>}
                {["Mobil", "Motor"].map((j) => (
                  <optgroup key={j} label={j}>
                    {ref.kendaraan
                      .filter((k) => /motor/i.test(k.jenis || "") === (j === "Motor"))
                      .map((k) => (
                        <option key={k.id} value={String(k.id)}>
                          {k.nama} ({k.plat || "tanpa plat"})
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </Medan>
            <Medan wajib label="Nama bengkel" petunjuk={dariWeb && "Menjadi “Kepada” di SPBY"} className="sm:col-span-2">
              <input maxLength={200} className={kelasInput} value={form.bengkel} onChange={(e) => ubah("bengkel", e.target.value)} />
            </Medan>
            <Medan wajib label="Biaya (Rp)">
              <InputRupiah value={form.biaya} onChange={(v) => ubah("biaya", angka(v))} />
            </Medan>
            <Medan wajib label="Tanggal servis" petunjuk={dariWeb && "Dipakai juga sebagai tanggal SPBY"}>
              <InputTanggal className={kelasInput} value={form.tanggal_servis} onChange={(e) => ubah("tanggal_servis", e.target.value)} />
            </Medan>
            {dariWeb && (
              <>
                <Medan label="Nomor SPBY">
                  <input maxLength={100} className={kelasInput} value={form.nomor_spby} onChange={(e) => ubah("nomor_spby", e.target.value)} />
                </Medan>
                <Medan label="No. BKU (Kwitansi)">
                  <input maxLength={50} className={kelasInput} value={form.no_bku} onChange={(e) => ubah("no_bku", e.target.value)} />
                </Medan>
              </>
            )}
            <Medan label="Catatan" className="sm:col-span-2">
              <textarea rows={2} maxLength={500} className={kelasInput} value={form.keterangan} onChange={(e) => ubah("keterangan", e.target.value)} />
            </Medan>
          </section>

          {dariWeb && (
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <h2 className="text-sm font-extrabold mb-4">Tanda Tangan Operator (Kolom ke-3 Kwitansi)</h2>
              <TtdOperator operator={operator} nama={form.ttd_penerima_nama} nip={form.ttd_penerima_nip} />
            </section>
          )}

          {dariWeb && (
            <>
              <BagianFoto judul="Foto nota / kuitansi" wajib jenis="nota" foto={form.foto} batas={ref.batas.nota} ubah={ubahFoto} galat={setGalat} />
              <BagianFoto judul="Foto dokumentasi kendaraan" jenis="dokumentasi" foto={form.foto} batas={ref.batas.dokumentasi} ubah={ubahFoto} galat={setGalat} />
            </>
          )}
        </div>

        <KartuSimpan
          baris={[
            ["Kendaraan", kendaraan?.nama || (pakaiLama && tersimpan.nama_kendaraan)],
            ["Nomor polisi", kendaraan?.plat || (pakaiLama && tersimpan.plat)],
            ["Kepada", form.bengkel],
            ["Kegiatan", dariWeb ? form.kegiatan : ref.kegiatan],
            ["Kode akun", dariWeb ? form.kode_akun : ref.akun],
          ]}
          total={form.biaya}
          kurang={kurang}
          catatan={baru && operator.peran !== "operator" && "Hanya akun Operator TU yang bisa membuat data baru."}
          proses={proses}
          lihatPdf={dariWeb || tersimpan?.berkas_pdf ? lihatPdf : undefined}
          pdfAktif={!dariWeb || kurang.length === 0}
          simpan={bolehSimpan ? simpan : undefined}
          labelSimpan={baru ? "Simpan" : "Simpan perubahan"}
        />
      </div>
    </Halaman>
  );
}
