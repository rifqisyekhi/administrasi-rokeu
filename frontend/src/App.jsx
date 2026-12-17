import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom'
import KwitansiMasuk from './KwitansiMasuk'
import KerangkaAdministrasi from './administrasi/Kerangka'
import { MENU_ADMINISTRASI, menuUntuk } from './administrasi/menu'
import Beranda from './administrasi/Beranda'
import KelolaAkses from './administrasi/KelolaAkses'
import Persetujuan from './administrasi/Persetujuan'
import { DASAR, jalur } from './administrasi/jalur'

// =========================================================
// ADMINISTRASI ROKEU
// =========================================================
//
// Satu login dan satu sidebar untuk semua fitur di /administrasi/<fitur>/...
// Tiap fitur mengatur sub-halamannya sendiri di administrasi/fitur/<slug>/,
// dan daftar fitur ada di administrasi/menu.js. Fitur baru TIDAK perlu
// mengubah berkas ini.
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to={DASAR} replace />} />

        <Route path={DASAR} element={<LayoutAdministrasi />}>
          <Route index element={<Halaman komponen={Beranda} />} />
          {MENU_ADMINISTRASI.map((m) => (
            <Route key={m.slug} path={`${m.slug}/*`} element={<HalamanFitur fitur={m} />} />
          ))}
          {/* Khusus admin; halamannya sendiri menolak peran lain, server juga. */}
          <Route path="kelola-akses" element={<Halaman komponen={KelolaAkses} />} />
          {/* Semua peran: operator mengajukan, PPK menyetujui, lainnya memantau. */}
          <Route path="persetujuan" element={<Halaman komponen={Persetujuan} />} />
        </Route>

        {/* Alamat lama → alamat baru, supaya bookmark yang tersebar tidak mati. */}
        <Route path="/perjalanan-dinas" element={<Navigate to={jalur('perjalanan-dinas')} replace />} />
        <Route path="/perjalanan-dinas/:id" element={<AliasPerjalanan />} />
        <Route path="/admin/kwitansi" element={<Navigate to={jalur('perjalanan-dinas')} replace />} />
        <Route path="/admin/kwitansi/:id" element={<AliasPerjalanan />} />

        <Route path="*" element={<TidakDitemukan />} />
      </Routes>
    </BrowserRouter>
  )
}

// Login sekali, lalu sidebar membungkus halaman mana pun di modul ini.
function LayoutAdministrasi() {
  return (
    <KwitansiMasuk>
      {(sesi) => (
        <KerangkaAdministrasi {...sesi}>
          <Outlet context={sesi} />
        </KerangkaAdministrasi>
      )}
    </KwitansiMasuk>
  )
}

function Halaman({ komponen: Komponen }) {
  const sesi = useOutletContext()
  return <Komponen {...sesi} />
}

// Fitur di luar menu perannya: daftar dan form baru dialihkan ke Persetujuan,
// dokumen SPJ yang dibuka dari sana (/<slug>/<id>) tetap bisa dilihat.
function HalamanFitur({ fitur }) {
  const { operator } = useOutletContext()
  const { pathname } = useLocation()
  const sisa = pathname.slice(fitur.path.length).replace(/^\/|\/$/g, '')
  const punyaMenu = (fitur.khususBidang && operator.peran === 'operator') || menuUntuk(operator).some((m) => m.slug === fitur.slug)
  if (!punyaMenu && (fitur.peran || !sisa || sisa === 'baru')) return <Navigate to={jalur('persetujuan')} replace />
  return <Halaman komponen={fitur.Halaman} />
}

function AliasPerjalanan() {
  const { id } = useParams()
  return <Navigate to={jalur('perjalanan-dinas', id)} replace />
}

function TidakDitemukan() {
  return (
    <div className="min-h-screen bg-paper font-sans text-navy flex items-center justify-center px-4">
      <div className="text-center">
        <p className="text-5xl font-black text-brand">404</p>
        <p className="mt-2 text-sm font-semibold text-slate-500">Halaman tidak ditemukan.</p>
        <a href={DASAR} className="mt-4 inline-block text-sm font-bold text-brand hover:underline">
          Kembali ke Beranda
        </a>
      </div>
    </div>
  )
}

export default App
