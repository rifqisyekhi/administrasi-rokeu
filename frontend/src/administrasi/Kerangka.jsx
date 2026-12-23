import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import logoKemnaker from "../assets/logo-kemnaker.png";
import { Check, ChevronDown, ChevronsUpDown, ClipboardCheck, FileSpreadsheet, FileUp, FolderOpen, LayoutDashboard, Loader2, LogOut, Menu, PanelLeftClose, ShieldCheck, SlidersHorizontal, Split, Store } from "lucide-react";
import { gantiPeran } from "../services/sesiKwitansi";
import { menuSpj, menuUntuk, namaPersetujuan, susunOperator } from "./menu";
import { DASAR, jalur } from "./jalur";

// Menu Dashboard (halaman awal) di atas daftar fitur.
const MENU_DASBOR = { path: DASAR, label: "Dashboard", Ikon: LayoutDashboard, akhir: true };
// Semua peran, di bawah daftar fitur. Namanya mengikuti peran (namaPersetujuan).
const MENU_PERSETUJUAN = { path: jalur("persetujuan"), Ikon: ClipboardCheck, pisah: true };
// Khusus admin, di bawah daftar fitur.
const MENU_AKSES = { path: jalur("kelola-akses"), label: "Kelola Akses", Ikon: ShieldCheck, pisah: true };
// Sub-menu lipat di bawah Unggah POK (khusus admin).
const SUB_MENU_POK = [
  { path: jalur("unggah-pok"), label: "Unggah POK", Ikon: FileSpreadsheet, akhir: true },
  { path: jalur("unggah-pok", "batas-rm"), label: "Batas RM", Ikon: Split },
  { path: jalur("unggah-pok", "batas-gup"), label: "Atur Batas GUP", Ikon: SlidersHorizontal },
  { path: jalur("unggah-pok", "rekanan"), label: "Data Rekanan", Ikon: Store },
];

// =========================================================
// KERANGKA ADMINISTRASI ROKEU (SIDEBAR ALA GAJIHUB)
// =========================================================
//
// Satu modul di VPS (:8005), satu login operator/bendahara. Sidebar navy
// berisi fitur dari ./menu.js; tiap fitur di /administrasi/<slug>/.... Meniru AppShell
// GajiHub: pil putih untuk menu aktif, bisa diciutkan jadi rel ikon di
// layar lebar, jadi laci (drawer) di HP, akun, ganti peran & keluar di kaki sidebar.


const labelPeran = (op) =>
  op.pemantau ? "Pemantau" : op.peran === "ppk" ? "PPK" : op.peran === "bendahara" ? "Bendahara" : op.developer ? "Developer" : op.peran === "admin" ? "Admin" : `Operator ${op.bidang || ""}`.trim();

const inisial = (nama) =>
  String(nama || "")
    .split(" ")
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

// Kotak akun. Kalau akunnya punya beberapa peran, mengekliknya membuka
// pilihan "Ganti peran"; kalau hanya satu, sekadar tulisan.
function Akun({ operator, ciut }) {
  const daftar = operator.daftarPeran || [];
  const ganda = daftar.length > 1;
  const [buka, setBuka] = useState(false);
  const [proses, setProses] = useState(null); // label peran yang dituju
  const [galat, setGalat] = useState("");
  const wadah = useRef(null);

  useEffect(() => {
    if (!buka) return;
    const diLuar = (e) => !wadah.current?.contains(e.target) && setBuka(false);
    const esc = (e) => e.key === "Escape" && setBuka(false);
    document.addEventListener("mousedown", diLuar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", diLuar);
      document.removeEventListener("keydown", esc);
    };
  }, [buka]);

  const pilih = async (p) => {
    setProses(labelPeran(p));
    setGalat("");
    try {
      await gantiPeran(p);
      // Dimuat ulang dari Dashboard: halaman tadi belum tentu ada di peran baru.
      window.location.assign(DASAR);
    } catch (e) {
      setGalat(e.message || "Gagal mengganti peran");
      setProses(null);
    }
  };

  const isi = (
    <>
      <span
        className="w-[34px] h-[34px] rounded-[9px] bg-brand text-white text-[13px] font-extrabold flex items-center justify-center shrink-0"
        title={ciut ? `${operator.nama} • ${labelPeran(operator)}` : undefined}
      >
        {inisial(operator.nama) || "?"}
      </span>
      {!ciut && (
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-[12.5px] font-bold leading-tight text-white truncate" title={operator.nama}>{operator.nama}</span>
          <span className="block text-[10.5px] truncate">{labelPeran(operator)}</span>
        </span>
      )}
    </>
  );
  if (!ganda) return <div className={`flex items-center gap-2.5 min-w-0 ${ciut ? "" : "flex-1"}`}>{isi}</div>;

  return (
    <div ref={wadah} className={`min-w-0 ${ciut ? "relative" : "flex-1"}`}>
      <button
        type="button"
        onClick={() => setBuka((v) => !v)}
        aria-expanded={buka}
        aria-label={`Ganti peran, sekarang ${labelPeran(operator)}`}
        title={ciut ? undefined : "Ganti peran"}
        className="flex w-full items-center gap-2.5 rounded-lg hover:text-white cursor-pointer"
      >
        {isi}
        {!ciut && <ChevronsUpDown className="w-4 h-4 shrink-0" />}
      </button>
      {buka && (
        <div
          className={`absolute z-10 rounded-2xl border border-mist bg-white p-1.5 text-navy shadow-[0_12px_32px_rgba(0,0,0,0.28)] ${
            ciut ? "bottom-0 left-full ml-5 w-56" : "bottom-full inset-x-0 mb-2"
          }`}
        >
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-bold text-slate-500">Ganti peran</p>
          <ul className="max-h-72 overflow-y-auto">
            {daftar.map((p) => {
              const label = labelPeran(p);
              const dipakai = p.peran === operator.peran && (p.bidang || null) === (operator.bidang || null);
              return (
                <li key={label}>
                  <button
                    type="button"
                    disabled={Boolean(proses)}
                    aria-current={dipakai || undefined}
                    onClick={() => (dipakai ? setBuka(false) : pilih(p))}
                    className={`flex w-full min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-left cursor-pointer disabled:cursor-wait ${
                      dipakai ? "bg-brand/10 text-brand" : "hover:bg-paper"
                    }`}
                  >
                    <span className="text-[13px] font-bold">{label}</span>
                    {proses === label ? <Loader2 className="w-4 h-4 animate-spin" /> : dipakai && <Check className="w-4 h-4" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {galat && <p role="alert" className="px-3 py-1.5 text-xs font-semibold text-rose-600">{galat}</p>}
        </div>
      )}
    </div>
  );
}

export default function KerangkaAdministrasi({ operator, keluar, children }) {
  const [buka, setBuka] = useState(false); // laci di HP
  const [ciut, setCiut] = useState(false); // rel ikon di layar lebar
  const { pathname } = useLocation();
  const menuPersetujuan = { ...MENU_PERSETUJUAN, label: namaPersetujuan(operator) };
  const fitur = menuUntuk(operator);
  // Admin jarang membuka SPJ satu per satu: menunya dilipat di bawah supaya
  // tugas admin sendiri tetap terlihat.
  const admin = operator.peran === "admin";
  const grup = admin ? fitur.filter(menuSpj).map((m) => ({ ...m, pisah: false })) : [];
  const punyaPok = admin && fitur.some((m) => m.slug === "unggah-pok");
  const subPok = punyaPok ? SUB_MENU_POK : [];
  const menuPok = punyaPok
    ? [{ path: jalur("unggah-pok"), label: "POK & FA", Ikon: FileUp, anak: subPok }]
    : [];
  // PPK membuka Persetujuan lebih dulu, jadi menunya di atas.
  const menuAtas = admin
    ? [
        MENU_DASBOR,
        MENU_AKSES,
        ...menuPok,
        { ...menuPersetujuan, pisah: true },
        ...fitur.filter((m) => !menuSpj(m) && m.slug !== "unggah-pok").map((m) => ({ ...m, pisah: false })),
      ]
    : operator.peran === "ppk"
      ? [MENU_DASBOR, { ...menuPersetujuan, pisah: false }, ...fitur.map((m, i) => (i === 0 ? { ...m, pisah: true } : m))]
<<<<<<< HEAD
      : [MENU_DASBOR, ...fitur, menuPersetujuan];
  const daftarMenu = [...menuAtas.flatMap((m) => (m.anak ? m.anak : [m])), ...grup];
  const jalurBersih = pathname.replace(/\/$/, "");
  const cocokMenu = (m) =>
    m.akhir ? jalurBersih === m.path : jalurBersih === m.path || jalurBersih.startsWith(`${m.path}/`);
=======
      : operator.peran === "operator" || operator.pemantau
        ? [MENU_DASBOR, ...susunOperator([...fitur, { ...menuPersetujuan, slug: "persetujuan" }])]
        : [MENU_DASBOR, ...fitur, menuPersetujuan];
  const daftarMenu = [...menuAtas, ...grup];
>>>>>>> 993821a7d5daf2d20c5d22bdbe81884a784c6448
  const aktif =
    jalurBersih === DASAR
      ? MENU_DASBOR
      : daftarMenu.find((m) => m !== MENU_DASBOR && cocokMenu(m)) ||
        (punyaPok && jalurBersih.startsWith(`${jalur("unggah-pok")}/`) ? subPok[0] : null) ||
        // Dokumen SPJ yang dibuka PPK/Bendahara dari Persetujuan.
        daftarMenu.find((m) => m.path === MENU_PERSETUJUAN.path);
  // Grup terbuka sendiri saat halaman di dalamnya dibuka, kecuali sudah diatur pengguna.
  const [pilihanGrup, setPilihanGrup] = useState(null);
  const diGrup = grup.includes(aktif);
  const grupBuka = pilihanGrup ?? diGrup;
  const [pilihanPok, setPilihanPok] = useState(null);
  const diPok = subPok.includes(aktif);
  const pokBuka = pilihanPok ?? diPok;

  const tautan = (m, dalam = false) => (
    <NavLink
      to={m.path}
      end={m.akhir}
      onClick={() => setBuka(false)}
      title={ciut ? m.label : undefined}
      aria-label={ciut ? m.label : undefined}
      className={({ isActive }) =>
        `mb-1 flex items-center rounded-xl font-bold transition ${
          ciut ? "h-11 justify-center" : `gap-3 py-2.5 pr-3.5 text-[13.5px] ${dalam ? "pl-7" : "pl-3.5"}`
        } ${
          isActive || aktif === m
            ? "bg-white text-navy shadow-[0_8px_18px_rgba(0,0,0,0.22)]"
            : "hover:bg-nav-hover hover:text-white"
        }`
      }
    >
      <m.Ikon className="w-[19px] h-[19px] shrink-0" />
      {!ciut && m.label}
    </NavLink>
  );

  return (
    <div className={`min-h-screen bg-paper md:grid ${ciut ? "md:grid-cols-[68px_1fr]" : "md:grid-cols-[264px_1fr]"}`}>
      {/* Bilah atas HP: hamburger + nama menu aktif. */}
      <div className="md:hidden flex items-center gap-2 border-b border-mist bg-white px-4 py-2.5">
        <button
          type="button"
          aria-label="Buka menu"
          onClick={() => setBuka(true)}
          className="grid w-11 h-11 place-items-center rounded-lg border border-mist bg-paper cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="text-sm font-extrabold text-navy truncate">{aktif?.label || "Administrasi Rokeu"}</span>
      </div>

      {buka && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setBuka(false)} />}

      <aside
        data-sidebar
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-nav-line bg-navy text-nav-text transition-transform duration-200 ${
          buka ? "translate-x-0" : "-translate-x-full"
        } md:sticky md:top-0 md:h-screen md:translate-x-0 ${ciut ? "md:w-[68px]" : ""}`}
      >
        {/* Kepala: logo selalu tampil; teks hilang saat diciutkan. */}
        <div className={`flex items-center pt-[22px] pb-3 ${ciut ? "flex-col gap-2 px-2" : "gap-3 px-[22px]"}`}>
          <div className="w-11 h-11 rounded-xl bg-brand p-1.5 flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(0,0,0,0.28)]">
            <img src={logoKemnaker} alt="Logo Kemnaker" className="w-full h-full object-contain brightness-0 invert" />
          </div>
          {!ciut && (
            <div className="min-w-0 flex-1">
              <p className="text-[19px] font-extrabold leading-tight tracking-tight text-white truncate">Administrasi</p>
              <p className="text-[11px] font-semibold truncate">Rokeu Kemnaker</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCiut((v) => !v)}
            title={ciut ? "Lebarkan menu samping" : "Ciutkan menu samping"}
            aria-label={ciut ? "Lebarkan menu samping" : "Ciutkan menu samping"}
            className="hidden md:grid w-8 h-8 shrink-0 place-items-center rounded-lg border border-nav-line hover:bg-nav-hover hover:text-white cursor-pointer"
          >
            <PanelLeftClose className={`w-4 h-4 transition-transform ${ciut ? "rotate-180" : ""}`} />
          </button>
        </div>

        <nav className={`flex-1 overflow-y-auto pt-2 pb-3 ${ciut ? "px-2.5" : "px-3"}`}>
          {!ciut && <p className="px-3.5 pb-2 text-[10px] font-bold uppercase tracking-wider">Menu</p>}
          {menuAtas.map((m, i) => (
            <div key={m.path}>
<<<<<<< HEAD
              {(m.pisah || i === 1) && <div className={`border-t border-nav-line ${ciut ? "mx-2 my-2.5" : "my-2"}`} />}
              {m.anak ? (
                <>
                  <button
                    type="button"
                    onClick={() => setPilihanPok(!pokBuka)}
                    aria-expanded={pokBuka}
                    aria-controls="grup-pok"
                    title={ciut ? m.label : undefined}
                    aria-label={ciut ? m.label : undefined}
                    className={`mb-1 w-full flex items-center rounded-xl font-bold transition cursor-pointer hover:bg-nav-hover hover:text-white ${
                      ciut ? "h-11 justify-center" : "gap-3 px-3.5 py-2.5 text-[13.5px]"
                    } ${diPok ? "text-white" : ""}`}
                  >
                    <m.Ikon className="w-[19px] h-[19px] shrink-0" />
                    {!ciut && (
                      <>
                        <span className="flex-1 text-left text-[13.5px] font-bold">{m.label}</span>
                        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${pokBuka ? "rotate-180" : ""}`} />
                      </>
                    )}
                  </button>
                  <div id="grup-pok" hidden={!pokBuka}>
                    {m.anak.map((sub) => (
                      <div key={sub.path}>{tautan(sub, true)}</div>
                    ))}
                  </div>
                </>
              ) : (
                tautan(m)
              )}
=======
              {(m.pisah || m.judul || i === 1) && <div className={`border-t border-nav-line ${ciut ? "mx-2 my-2.5" : "my-2"}`} />}
              {m.judul && !ciut && <p className="px-3.5 pt-1.5 pb-1.5 text-[11px] font-bold">{m.judul}</p>}
              {tautan(m)}
>>>>>>> 993821a7d5daf2d20c5d22bdbe81884a784c6448
            </div>
          ))}
          {grup.length > 0 && (
            <>
              <div className={`border-t border-nav-line ${ciut ? "mx-2 my-2.5" : "my-2"}`} />
              <button
                type="button"
                onClick={() => setPilihanGrup(!grupBuka)}
                aria-expanded={grupBuka}
                aria-controls="grup-spj"
                title={ciut ? "Data SPJ" : undefined}
                aria-label={ciut ? "Data SPJ" : undefined}
                className={`mb-1 w-full flex items-center rounded-xl font-bold transition cursor-pointer hover:bg-nav-hover hover:text-white ${
                  ciut ? "h-11 justify-center" : "gap-3 px-3.5 py-2.5 text-[13.5px]"
                } ${diGrup ? "text-white" : ""}`}
              >
                <FolderOpen className="w-[19px] h-[19px] shrink-0" />
                {!ciut && (
                  <>
                    <span className="flex-1 text-left text-[13.5px] font-bold">Data SPJ</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${grupBuka ? "rotate-180" : ""}`} />
                  </>
                )}
              </button>
              <div id="grup-spj" hidden={!grupBuka}>
                {grup.map((m) => (
                  <div key={m.path}>{tautan(m, true)}</div>
                ))}
              </div>
            </>
          )}
        </nav>

        {/* Kaki: akun + keluar. */}
        <div className={`border-t border-nav-line ${ciut ? "p-2.5" : "p-3.5"}`}>
          <div className={`flex items-center rounded-xl border border-nav-line bg-nav-hover ${ciut ? "flex-col gap-2 p-1" : "relative gap-2.5 p-2.5"}`}>
            <Akun operator={operator} ciut={ciut} />
            <button
              type="button"
              onClick={keluar}
              title="Keluar"
              aria-label="Keluar"
              className="grid w-9 h-9 place-items-center rounded-lg border border-nav-line hover:border-nav-text hover:text-white cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="isi-halaman min-w-0">{children}</div>
    </div>
  );
}
