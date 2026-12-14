-- =========================================================
-- ADMINISTRASI ROKEU — SPBY TANPA RINCIAN
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/spbyUmum.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.
--
-- Satu tabel untuk fitur yang SPBY-nya cukup satu nominal tanpa rincian
-- barang: 'peralatan-kantor', 'pemeliharaan-komputer', 'spby-manual'.
-- Isian form disimpan utuh di `isian`; kolom lain ringkasan untuk daftar.

BEGIN;

CREATE TABLE IF NOT EXISTS spby_umum (
    id            BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    jenis         TEXT        NOT NULL,
    bidang        TEXT        NOT NULL,
    tanggal       DATE        NOT NULL,
    nomor_spby    TEXT        NOT NULL DEFAULT '',
    kepada        TEXT        NOT NULL,
    uraian        TEXT        NOT NULL,
    total         BIGINT      NOT NULL CHECK (total > 0),
    isian         JSONB       NOT NULL,
    -- [{jenis: 'nota', nama, dataUrl}]
    foto          JSONB       NOT NULL DEFAULT '[]'::jsonb,
    dibuat_oleh   TEXT        NOT NULL DEFAULT '',
    diubah_oleh   TEXT        NOT NULL DEFAULT '',
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spby_umum_jenis_bidang_tanggal
    ON spby_umum (jenis, bidang, tanggal DESC);

COMMIT;
