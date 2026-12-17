import { useCallback, useEffect, useState } from "react";
import logoKemnaker from "./assets/logo-kemnaker.png";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { apiKwitansi, bacaSesi, hapusSesi, masuk, simpanSesi } from "./services/sesiKwitansi";

// =========================================================
// GERBANG LOGIN PERJALANAN DINAS
// =========================================================
//
// Membungkus Administrasi Rokeu: tanpa sesi sah, yang tampil form
// login. Akun sementara: nomor telepon (WhatsApp) di Master Data SISKA
// sebagai nama pengguna sekaligus kata sandi. Hanya operator bidang yang
// bisa masuk. Anak menerima `operator`, `keluar`, dan `segarkanSesi` lewat
// fungsi render.
//
// Tampilan form meniru halaman login GajiHub: panel navy di kiri (layar
// lebar), form di tengah panel kanan.

// Nomor WA bot SisKA dari frontend/.env (VITE_NOMOR_BOT_SISKA=62...), dibakar
// saat build. Kosong = tautan bantuan di bawah form tidak ditampilkan.
const NOMOR_BOT_SISKA = String(import.meta.env.VITE_NOMOR_BOT_SISKA || "").replace(/\D/g, "");
const KUNCI_INGAT = "kwitansi-ingat-nomor";

export default function KwitansiMasuk({ children }) {
  const [sesi, setSesi] = useState(bacaSesi);
  const [memeriksa, setMemeriksa] = useState(!!bacaSesi());

  // Membaca ulang peran dari server (dipakai juga setelah admin mengubah
  // perannya sendiri di Kelola Akses).
  const segarkanSesi = useCallback(
    () =>
      apiKwitansi({ url: "api/kwitansi/saya" }).then((r) => {
        const s = { ...bacaSesi(), operator: r.operator };
        simpanSesi(s);
        setSesi(s);
      }),
    [],
  );

  // Sesi tersimpan diperiksa ulang ke server (token bisa kedaluwarsa).
  useEffect(() => {
    if (!bacaSesi()) return;
    segarkanSesi()
      .catch(() => {
        hapusSesi();
        setSesi(null);
      })
      .finally(() => setMemeriksa(false));
  }, [segarkanSesi]);

  const keluar = () => {
    hapusSesi();
    setSesi(null);
  };

  if (memeriksa) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-brand animate-spin" />
      </div>
    );
  }
  if (!sesi) return <FormMasuk onMasuk={setSesi} />;
  return children({ operator: sesi.operator, keluar, segarkanSesi });
}

function bacaIngat() {
  try {
    return localStorage.getItem(KUNCI_INGAT) || "";
  } catch {
    return "";
  }
}

function FormMasuk({ onMasuk }) {
  const [usn, setUsn] = useState(bacaIngat);
  const [pw, setPw] = useState("");
  const [lihatPw, setLihatPw] = useState(false);
  const [ingat, setIngat] = useState(true);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState(false);

  const kirim = async (e) => {
    e.preventDefault();
    setProses(true);
    setGalat("");
    try {
      const sesi = await masuk(usn, pw);
      try {
        if (ingat) localStorage.setItem(KUNCI_INGAT, usn);
        else localStorage.removeItem(KUNCI_INGAT);
      } catch {
        // storage diblokir — tidak apa-apa
      }
      onMasuk(sesi);
    } catch (err) {
      setGalat(err.message || "Gagal masuk");
    } finally {
      setProses(false);
    }
  };

  const kelasInput =
    "w-full rounded-xl border border-transparent bg-mist py-3.5 px-4 text-base sm:text-sm font-semibold text-navy outline-none transition placeholder:text-slate-600 focus:border-brand focus:bg-white focus:ring-3 focus:ring-brand/20";

  return (
    <div className="grid min-h-dvh bg-paper text-navy lg:grid-cols-2">
      {/* ---------- Panel kiri (layar lebar) ---------- */}
      <div className="relative hidden select-none overflow-hidden bg-navy lg:flex flex-col items-center justify-center px-12 text-center">
        <div aria-hidden="true" className="absolute -left-[14%] -top-[8%] size-[340px] rounded-full bg-brand/50 blur-3xl" />
        <div aria-hidden="true" className="absolute left-[62%] top-[58%] size-[400px] rounded-full bg-white/7 blur-3xl" />
        <div className="relative max-w-[26rem]">
          <h2 className="text-balance text-[1.6rem] font-semibold leading-tight tracking-tight text-white">
            Surat tugas, SPBY, dan kwitansi dalam satu tempat
          </h2>
          <p className="mt-3 text-base leading-relaxed text-nav-text">
            Isi datanya sekali, dokumen langsung jadi PDF siap tanda tangan.
          </p>
        </div>
      </div>

      {/* ---------- Form ---------- */}
      <main className="flex items-center justify-center px-6 py-8 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mx-auto grid size-[76px] place-items-center rounded-[22px] bg-navy p-3.5 shadow-[0_10px_28px_rgba(19,65,107,0.28)]">
            <img src={logoKemnaker} alt="Logo Kemnaker" className="w-full h-full object-contain brightness-0 invert" />
          </div>
          <h1 className="mt-6 text-center text-[1.75rem] sm:text-[2rem] font-extrabold leading-tight tracking-tight">
            Administrasi Rokeu
          </h1>
          <p className="mt-2.5 text-center text-sm font-semibold text-brand">Biro Keuangan dan BMN</p>

          <form onSubmit={kirim} className="mt-7 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">Nomor WhatsApp</span>
              <input
                type="text"
                inputMode="tel"
                autoComplete="username"
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                required
                autoFocus
                placeholder="08123456789"
                className={kelasInput}
              />
            </label>

            <div>
              <label htmlFor="kata-sandi" className="mb-1.5 block text-xs font-semibold text-slate-500">
                Password
              </label>
              <div className="relative">
                <input
                  id="kata-sandi"
                  type={lihatPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  required
                  className={`${kelasInput} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setLihatPw((v) => !v)}
                  className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg cursor-pointer"
                  title={lihatPw ? "Sembunyikan password" : "Tampilkan password"}
                  aria-label={lihatPw ? "Sembunyikan password" : "Tampilkan password"}
                >
                  {lihatPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={ingat}
                onChange={(e) => setIngat(e.target.checked)}
                className="size-4 accent-navy cursor-pointer"
              />
              Ingat nomor saya di perangkat ini
            </label>

            <button
              type="submit"
              disabled={proses}
              className="w-full rounded-xl bg-navy py-3.5 text-base font-bold text-white transition hover:bg-navy-deep active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {proses ? "Memproses..." : "Masuk"}
            </button>

            {galat && (
              <p role="alert" className="pt-1 text-center text-sm font-semibold text-rose-600">
                {galat}
              </p>
            )}
          </form>

          {NOMOR_BOT_SISKA && (
            <p className="mt-5 text-center text-xs text-slate-500">
              Belum terdaftar atau lupa password?{" "}
              <a
                href={`https://wa.me/${NOMOR_BOT_SISKA}?text=menu`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand hover:underline"
              >
                Chatbot SisKA
              </a>
            </p>
          )}
          <p className="mt-8 text-center text-xs text-slate-500">Kementerian Ketenagakerjaan Republik Indonesia</p>
        </div>
      </main>
    </div>
  );
}
