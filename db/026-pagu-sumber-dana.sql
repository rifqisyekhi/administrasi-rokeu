-- =========================================================
-- ADMINISTRASI ROKEU — SD/CP (SUMBER DANA) PADA PAGU
-- =========================================================
--
-- Kolom SD/CP di dokumen anggaran: RM atau PNBP. Kosong = baris lama yang
-- belum dipilih.
--
-- Dijalankan OTOMATIS saat server menyala (db/paguAnggaran.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.

BEGIN;

ALTER TABLE pagu_subkomponen
    ADD COLUMN IF NOT EXISTS sumber_dana TEXT NOT NULL DEFAULT ''
    CHECK (sumber_dana IN ('', 'RM', 'PNBP'));

COMMIT;
