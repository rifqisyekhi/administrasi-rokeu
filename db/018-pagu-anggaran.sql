-- =========================================================
-- ADMINISTRASI ROKEU — PAGU ANGGARAN PER BIDANG & AKUN
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/paguAnggaran.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.

BEGIN;

CREATE TABLE IF NOT EXISTS pagu_anggaran (
    id          BIGSERIAL   PRIMARY KEY,
    tahun       INTEGER     NOT NULL,
    bidang      TEXT        NOT NULL,
    kode_akun   TEXT        NOT NULL,
    uraian      TEXT        NOT NULL DEFAULT '',
    pagu        BIGINT      NOT NULL DEFAULT 0,
    diubah_oleh TEXT        NOT NULL DEFAULT '',
    diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tahun, bidang, kode_akun)
);

CREATE INDEX IF NOT EXISTS pagu_anggaran_tahun_bidang_idx
    ON pagu_anggaran (tahun, bidang);

COMMIT;
