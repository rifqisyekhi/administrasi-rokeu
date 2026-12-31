-- =========================================================
-- ADMINISTRASI ROKEU — BATAS GUP & DATA REKANAN (ADMIN)
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/batasGupRekanan.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.

BEGIN;

CREATE TABLE IF NOT EXISTS rekanan (
    id          BIGSERIAL   PRIMARY KEY,
    nama        TEXT        NOT NULL,
    kategori    TEXT        NOT NULL DEFAULT 'Lainnya',
    npwp        TEXT        NOT NULL DEFAULT '',
    bank        TEXT        NOT NULL DEFAULT '',
    rekening    TEXT        NOT NULL DEFAULT '',
    atas_nama   TEXT        NOT NULL DEFAULT '',
    alamat      TEXT        NOT NULL DEFAULT '',
    status      TEXT        NOT NULL DEFAULT 'Aktif'
                            CHECK (status IN ('Aktif', 'Nonaktif')),
    dibuat_oleh TEXT        NOT NULL DEFAULT '',
    diubah_oleh TEXT        NOT NULL DEFAULT '',
    dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rekanan_nama_idx
    ON rekanan (lower(nama));

CREATE TABLE IF NOT EXISTS batas_gup (
    id              BIGSERIAL   PRIMARY KEY,
    tahun           INTEGER     NOT NULL,
    sumber          TEXT        NOT NULL CHECK (sumber IN ('RM', 'PNBP')),
    batas_pengajuan BIGINT      NOT NULL DEFAULT 0,
    dasar_hitung    TEXT        NOT NULL DEFAULT 'bruto'
                                CHECK (dasar_hitung IN ('bruto', 'netto')),
    catatan         TEXT        NOT NULL DEFAULT '',
    diubah_oleh     TEXT        NOT NULL DEFAULT '',
    dibuat_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tahun, sumber)
);

CREATE TABLE IF NOT EXISTS riwayat_batas_gup (
    id              BIGSERIAL   PRIMARY KEY,
    tahun           INTEGER     NOT NULL,
    sumber          TEXT        NOT NULL CHECK (sumber IN ('RM', 'PNBP')),
    batas_pengajuan BIGINT      NOT NULL DEFAULT 0,
    dasar_hitung    TEXT        NOT NULL DEFAULT 'bruto',
    ringkasan       TEXT        NOT NULL DEFAULT '',
    diubah_oleh     TEXT        NOT NULL DEFAULT '',
    dibuat_pada     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS riwayat_batas_gup_tahun_idx
    ON riwayat_batas_gup (tahun, id DESC);

COMMIT;
