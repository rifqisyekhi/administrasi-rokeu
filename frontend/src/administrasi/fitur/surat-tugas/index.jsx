// Fitur Surat Tugas (tahap 1 perjalanan dinas): daftar per bidang + form
// baru/ubah. Perjalanan dinas (SPBY dkk.) dibuat dari surat tugas.

import { Routes, Route } from "react-router-dom";
import DaftarSuratTugas from "./DaftarSuratTugas";
import FormSuratTugas from "./FormSuratTugas";

export default function SuratTugas(sesi) {
  return (
    <Routes>
      <Route index element={<DaftarSuratTugas {...sesi} />} />
      <Route path=":id" element={<FormSuratTugas {...sesi} />} />
    </Routes>
  );
}
