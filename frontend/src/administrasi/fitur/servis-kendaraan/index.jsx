// Fitur Servis Kendaraan: daftar (laporan WhatsApp + web) + form baru/ubah.
// Khusus Tata Usaha; admin mengubah, bendahara memantau. Server juga menolak.

import { Routes, Route } from "react-router-dom";
import DaftarServis from "./DaftarServis";
import FormServis from "./FormServis";

export default function ServisKendaraan(sesi) {
  if (sesi.operator.peran === "operator" && sesi.operator.bidang !== "TU") {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center px-4">
        <p className="text-sm font-semibold text-slate-500 text-center">Servis kendaraan hanya untuk operator Tata Usaha (TU).</p>
      </div>
    );
  }
  return (
    <Routes>
      <Route index element={<DaftarServis {...sesi} />} />
      <Route path=":id" element={<FormServis {...sesi} />} />
    </Routes>
  );
}
