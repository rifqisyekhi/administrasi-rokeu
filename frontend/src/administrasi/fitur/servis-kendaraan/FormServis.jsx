import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { apiKwitansi, bukaPdf } from "../../../services/sesiKwitansi";
import { jalur } from "../../jalur";
import { angka, hariIni, kelasInput } from "../../bersama/alat";
import { BagianFoto, Halaman, InputRupiah, KartuSimpan, Medan, PesanGalat } from "../../bersama/Komponen";

// =========================================================
// FORM SERVIS KENDARAAN (BARU / UBAH)
// =========================================================
//
// Operator TU memilih kendaraan dari Master Data, mengisi tanggal, bengkel
// ("Kepada" di SPBY), biaya, dan mengunggah foto nota serta dokumentasi.
// Data dari WhatsApp/rekap hanya dikoreksi datanya; foto dan PDF laporan
// WhatsApp tetap berkas asli dari bot.

const ALAMAT = "api/kwitansi/servis-kendaraan";

function InputSaranPegawai({ value, onChange, onSelect, daftar = [] }) {
  const [terbuka, setTerbuka] = useState(false);
  const [modeSemua, setModeSemua] = useState(false);
  const wadahRef = useRef(null);

  useEffect(() => {
    const tutupLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) setTerbuka(false);
    };
    document.addEventListener("mousedown", tutupLuar);
    return () => document.removeEventListener("mousedown", tutupLuar);
  }, []);

  const tersaring = useMemo(() => {
    const k = String(value || "").trim().toLowerCase();
    if (!k || modeSemua) return daftar;
    const cocok = daftar.filter((item) => item.nama.toLowerCase().includes(k));
    return cocok.length ? cocok : daftar;
  }, [value, daftar, modeSemua]);

  return (
    <div ref={wadahRef} className="relative">
      <div className="relative">
        <input
          className={kelasInput + " pr-9"}
          placeholder="Pilih atau ketik nama pegawai"
          value={value}
          onFocus={() => {
            setModeSemua(true);
            setTerbuka(true);
          }}
          onChange={(e) => {
            setModeSemua(false);
            setTerbuka(true);
            onChange(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setTerbuka(false);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            setModeSemua(true);
            setTerbuka((v) => !v);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-navy cursor-pointer"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${terbuka ? "rotate-180" : ""}`} />
        </button>
      </div>

      {terbuka && tersaring.length > 0 && (
        <ul className="absolute left-0 right-0 z-40 mt-1.5 max-h-56 overflow-y-auto rounded-2xl bg-white border border-mist shadow-xl py-1.5 divide-y divide-mist/50">
          {tersaring.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  onSelect(item);
                  setTerbuka(false);
                }}
                className="w-full text-left px-3.5 py-2 bg-white hover:bg-paper text-navy transition-colors cursor-pointer"
              >
                <span className="block text-sm font-bold leading-snug">{item.nama}</span>
                {item.nip && <span className="block text-[11px] text-slate-400">NIP. {item.nip}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function FormServis({ operator }) {
  const { id } = useParams();
  const baru = id === "baru";
  const navigate = useNavigate();
  const bendahara = ["bendahara", "ppk"].includes(operator.peran);
  const [ref, setRef] = useState({ kendaraan: [], batas: { nota: 6, dokumentasi: 4 }, kegiatan: "", akun: "" });
  const [pegawai, setPegawai] = useState([]);
  const [form, setForm] = useState(() => ({
    kendaraan_id: "",
    tanggal_servis: hariIni(),
    bengkel: "",
    biaya: "",
    nomor_spby: "",
    no_bku: "",
    ttd_penerima_nama: "",
    ttd_penerima_nip: "",
    keterangan: "",
    foto: [],
  }));
  const [tersimpan, setTersimpan] = useState(null);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState("");

  useEffect(() => {
    let usang = false;
    const gagal = (e) => !usang && setGalat(e.message || "Gagal memuat data");
    apiKwitansi({ url: `${ALAMAT}/referensi` })
      .then((r) => !usang && setRef(r))
      .catch(gagal);
    apiKwitansi({ url: "api/kwitansi/pegawai" })
      .then((p) => !usang && setPegawai(Array.isArray(p) ? p : []))
      .catch(() => {});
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
      await apiKwitansi({
        url: baru ? ALAMAT : `${ALAMAT}/${id}`,
        method: baru ? "POST" : "PUT",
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
            <Medan label="Kendaraan dinas" className="sm:col-span-2">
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
            <Medan label="Tanggal servis" petunjuk={dariWeb && "Dipakai juga sebagai tanggal SPBY"}>
              <input type="date" className={kelasInput} value={form.tanggal_servis} onChange={(e) => ubah("tanggal_servis", e.target.value)} />
            </Medan>
            <Medan label="Biaya (Rp)">
              <InputRupiah value={form.biaya} onChange={(v) => ubah("biaya", angka(v))} />
            </Medan>
            <Medan label="Nama bengkel" petunjuk={dariWeb && "Menjadi “Kepada” di SPBY"} className={dariWeb ? "" : "sm:col-span-2"}>
              <input maxLength={200} className={kelasInput} value={form.bengkel} onChange={(e) => ubah("bengkel", e.target.value)} />
            </Medan>
            {dariWeb && (
              <>
                <Medan label="Nomor SPBY" petunjuk="Boleh dikosongkan">
                  <input maxLength={100} className={kelasInput} value={form.nomor_spby} onChange={(e) => ubah("nomor_spby", e.target.value)} />
                </Medan>
                <Medan label="No. BKU (Kwitansi)" petunjuk="Boleh dikosongkan">
                  <input maxLength={50} className={kelasInput} value={form.no_bku} onChange={(e) => ubah("no_bku", e.target.value)} />
                </Medan>
              </>
            )}
            <Medan label="Catatan" petunjuk="Opsional, tidak dicetak di PDF" className="sm:col-span-2">
              <textarea rows={2} maxLength={500} className={kelasInput} value={form.keterangan} onChange={(e) => ubah("keterangan", e.target.value)} />
            </Medan>
          </section>

          {dariWeb && (
            <section className="bg-white rounded-3xl border border-mist shadow-2xs p-5 sm:p-6">
              <h2 className="text-sm font-extrabold mb-4">Pegawai yang Membayarkan (Kolom ke-3 Kwitansi)</h2>
              <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
                <Medan label="Nama pegawai">
                  <InputSaranPegawai
                    value={form.ttd_penerima_nama}
                    daftar={pegawai}
                    onChange={(v) => ubah("ttd_penerima_nama", v)}
                    onSelect={(peg) =>
                      setForm((f) => ({
                        ...f,
                        ttd_penerima_nama: peg.nama,
                        ttd_penerima_nip: String(peg.nip || "").replace(/\s+/g, ""),
                      }))
                    }
                  />
                </Medan>
                <Medan label="NIP">
                  <input
                    maxLength={30}
                    inputMode="numeric"
                    className={kelasInput}
                    value={form.ttd_penerima_nip}
                    onChange={(e) => ubah("ttd_penerima_nip", e.target.value.replace(/\s+/g, ""))}
                  />
                </Medan>
              </div>
            </section>
          )}

          {dariWeb && (
            <>
              <BagianFoto judul="Foto nota / kuitansi" petunjuk="Wajib minimal satu" jenis="nota" foto={form.foto} batas={ref.batas.nota} ubah={ubahFoto} galat={setGalat} />
              <BagianFoto judul="Foto dokumentasi kendaraan" petunjuk="Opsional" jenis="dokumentasi" foto={form.foto} batas={ref.batas.dokumentasi} ubah={ubahFoto} galat={setGalat} />
            </>
          )}
        </div>

        <KartuSimpan
          baris={[
            ["Kendaraan", kendaraan?.nama || (pakaiLama && tersimpan.nama_kendaraan)],
            ["Nomor polisi", kendaraan?.plat || (pakaiLama && tersimpan.plat)],
            ["Kepada", form.bengkel],
            ["Kegiatan", ref.kegiatan],
            ["Kode akun", ref.akun],
          ]}
          total={form.biaya}
          kurang={kurang}
          catatan={baru && operator.peran !== "operator" && "Data baru dibuat dari akun operator TU."}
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
