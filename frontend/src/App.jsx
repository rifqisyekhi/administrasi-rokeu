import { BrowserRouter, Routes, Route, Navigate, Outlet, useOutletContext, useParams } from 'react-router-dom'
import KwitansiMasuk from './KwitansiMasuk'
import KerangkaAdministrasi from './administrasi/Kerangka'
import { MENU_ADMINISTRASI } from './administrasi/menu'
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
            <Route key={m.slug} path={`${m.slug}/*`} element={<Halaman komponen={m.Halaman} />} />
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
