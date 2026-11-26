-- =========================================================
-- ADMINISTRASI ROKEU — HAK AKSES PEGAWAI
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/aksesAdministrasi.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.
--
-- Satu baris = satu pegawai yang diberi akses oleh admin lewat halaman
-- Kelola Akses: admin (semua bidang, bisa mengubah), bendahara (semua
-- bidang, hanya memantau), atau operator satu bidang.
--
-- pegawai_id menunjuk pegawai.id (tabel milik bot/Master Data). Sengaja
-- TANPA foreign key: repo ini hanya membaca tabel pegawai dan tidak boleh
-- mengikat atau mengunci tabel itu. Baris yang pegawainya sudah dihapus
-- dari Master Data tidak bisa dipakai login dan tampil sebagai "terhapus".

BEGIN;

CREATE TABLE IF NOT EXISTS akses_administrasi (
    pegawai_id   BIGINT      PRIMARY KEY,
    peran        TEXT        NOT NULL CHECK (peran IN ('admin', 'bendahara', 'operator')),
    bidang       TEXT        CHECK (bidang IN ('BMN', 'PTUK', 'TU', 'AKLAP', 'PA')),
    dibuat_oleh  TEXT        NOT NULL DEFAULT '',
    diubah_oleh  TEXT        NOT NULL DEFAULT '',
    dibuat_pada  TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada  TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Operator wajib punya bidang; admin dan bendahara tidak.
    CONSTRAINT akses_bidang_sesuai_peran CHECK ((peran = 'operator') = (bidang IS NOT NULL))
);

COMMIT;
