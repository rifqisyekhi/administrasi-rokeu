import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import logoKemnaker from "../assets/logo-kemnaker.png";
import { ClipboardCheck, LayoutDashboard, LogOut, Menu, PanelLeftClose, ShieldCheck } from "lucide-react";
import { menuUntuk } from "./menu";
import { DASAR, jalur } from "./jalur";

// Menu Dashboard (halaman awal) di atas daftar fitur.
const MENU_DASBOR = { path: DASAR, label: "Dashboard", Ikon: LayoutDashboard, akhir: true };
// Semua peran, di bawah daftar fitur.
const MENU_PERSETUJUAN = { path: jalur("persetujuan"), label: "Persetujuan PPK", Ikon: ClipboardCheck, pisah: true };
// Khusus admin, di bawah daftar fitur.
const MENU_AKSES = { path: jalur("kelola-akses"), label: "Kelola Akses", Ikon: ShieldCheck, pisah: true };

// =========================================================
// KERANGKA ADMINISTRASI ROKEU (SIDEBAR ALA GAJIHUB)
// =========================================================
//
// Satu modul di VPS (:8005), satu login operator/bendahara. Sidebar navy
// berisi fitur dari ./menu.js; tiap fitur di /administrasi/<slug>/.... Meniru AppShell
// GajiHub: pil putih untuk menu aktif, bisa diciutkan jadi rel ikon di
// layar lebar, jadi laci (drawer) di HP, akun & keluar di kaki sidebar.


const labelPeran = (op) =>
  op.pemantau ? "Pemantau" : op.peran === "ppk" ? "PPK" : op.peran === "bendahara" ? "Bendahara" : op.developer ? "Developer" : op.peran === "admin" ? "Admin" : `Operator ${op.bidang || ""}`.trim();

const inisial = (nama) =>
  String(nama || "")
    .split(" ")
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

export default function KerangkaAdministrasi({ operator, keluar, children }) {
  const [buka, setBuka] = useState(false); // laci di HP
  const [ciut, setCiut] = useState(false); // rel ikon di layar lebar
  const { pathname } = useLocation();
  // PPK membuka Persetujuan lebih dulu, jadi menunya di atas.
  const daftarMenu =
    operator.peran === "ppk"
      ? [MENU_DASBOR, { ...MENU_PERSETUJUAN, pisah: false }, ...menuUntuk(operator).map((m, i) => (i === 0 ? { ...m, pisah: true } : m))]
      : [MENU_DASBOR, ...menuUntuk(operator), MENU_PERSETUJUAN, ...(operator.peran === "admin" ? [{ ...MENU_AKSES, pisah: false }] : [])];
  const aktif =
    pathname.replace(/\/$/, "") === DASAR
      ? MENU_DASBOR
      : daftarMenu.find((m) => m !== MENU_DASBOR && (pathname === m.path || pathname.startsWith(`${m.path}/`)));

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
          {daftarMenu.map((m, i) => (
            <div key={m.path}>
              {(m.pisah || i === 1) && <div className={`border-t border-nav-line ${ciut ? "mx-2 my-2.5" : "my-2"}`} />}
              <NavLink
                to={m.path}
                end={m.akhir}
                onClick={() => setBuka(false)}
                title={ciut ? m.label : undefined}
                aria-label={ciut ? m.label : undefined}
                className={({ isActive }) =>
                  `mb-1 flex items-center rounded-xl font-bold transition ${
                    ciut ? "h-11 justify-center" : "gap-3 px-3.5 py-2.5 text-[13.5px]"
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
            </div>
          ))}
        </nav>

        {/* Kaki: akun + keluar. */}
        <div className={`border-t border-nav-line ${ciut ? "p-2.5" : "p-3.5"}`}>
          <div className={`flex items-center rounded-xl border border-nav-line bg-nav-hover ${ciut ? "flex-col gap-2 p-1" : "gap-2.5 p-2.5"}`}>
            <div
              className="w-[34px] h-[34px] rounded-[9px] bg-brand text-white text-[13px] font-extrabold flex items-center justify-center shrink-0"
              title={ciut ? `${operator.nama} • ${labelPeran(operator)}` : undefined}
            >
              {inisial(operator.nama) || "?"}
            </div>
            {!ciut && (
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-bold leading-tight text-white truncate" title={operator.nama}>{operator.nama}</p>
                <p className="text-[10.5px] truncate">{labelPeran(operator)}</p>
              </div>
            )}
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
