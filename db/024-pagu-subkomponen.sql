-- =========================================================
-- ADMINISTRASI ROKEU — PAGU PER BIDANG, SUBKOMPONEN & AKUN
-- =========================================================
--
-- Menggantikan pagu_anggaran (018) yang hanya per kode akun: akun yang sama
-- bisa ada di beberapa subkomponen dengan jatah masing-masing.
--   subkomponen  kode sampai subkomponen, mis. 2158.EBA.956.051.A
--
-- Dijalankan OTOMATIS saat server menyala (db/paguAnggaran.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.

BEGIN;

CREATE TABLE IF NOT EXISTS pagu_subkomponen (
    id          BIGSERIAL   PRIMARY KEY,
    tahun       INTEGER     NOT NULL,
    bidang      TEXT        NOT NULL,
    subkomponen TEXT        NOT NULL,
    nama        TEXT        NOT NULL DEFAULT '',
    kode_akun   TEXT        NOT NULL,
    uraian      TEXT        NOT NULL DEFAULT '',
    pagu        BIGINT      NOT NULL DEFAULT 0,
    diubah_oleh TEXT        NOT NULL DEFAULT '',
    dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tahun, bidang, subkomponen, kode_akun)
);

COMMIT;
