-- =========================================================
-- ADMINISTRASI ROKEU — SATU PEGAWAI BEBERAPA PERAN
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/aksesAdministrasi.js ->
-- pastikanSkema), setelah 012. BISA DIJALANKAN BERULANG.
--
-- Dulu satu baris = satu pegawai. Sekarang satu baris = satu peran milik
-- satu pegawai (operator dihitung per bidang), jadi satu orang bisa
-- memegang beberapa peran dan berpindah lewat "Ganti peran" di sidebar.
-- Data lama tidak berubah: tiap pegawai tetap punya satu peran semula.

BEGIN;

ALTER TABLE akses_administrasi DROP CONSTRAINT IF EXISTS akses_administrasi_pkey;

CREATE UNIQUE INDEX IF NOT EXISTS akses_administrasi_peran_unik
    ON akses_administrasi (pegawai_id, peran, COALESCE(bidang, ''));

COMMIT;
