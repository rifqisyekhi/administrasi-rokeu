-- =========================================================
-- ADMINISTRASI ROKEU — SUBKOMPONEN DI UANG MUKA
-- =========================================================
--
-- Kosong = uang muka lama yang hanya punya kode akun.
--
-- Dijalankan OTOMATIS saat server menyala (db/uangMuka.js -> pastikanSkema),
-- setelah 019 dan 021. BISA DIJALANKAN BERULANG.

ALTER TABLE uang_muka ADD COLUMN IF NOT EXISTS subkomponen TEXT NOT NULL DEFAULT '';
ALTER TABLE uang_muka_rincian ADD COLUMN IF NOT EXISTS subkomponen TEXT NOT NULL DEFAULT '';
