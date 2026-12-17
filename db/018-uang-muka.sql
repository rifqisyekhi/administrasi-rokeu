-- =========================================================
-- ADMINISTRASI ROKEU — UANG MUKA KE PPK & TAUTAN SPJ
-- =========================================================

BEGIN;

CREATE TABLE IF NOT EXISTS uang_muka (
    id            BIGSERIAL   PRIMARY KEY,
    bidang        TEXT        NOT NULL,
    tahun         INTEGER     NOT NULL,
    tanggal       DATE        NOT NULL,
    kode_akun     TEXT        NOT NULL DEFAULT '521119',
    keperluan     TEXT        NOT NULL DEFAULT '',
    nominal       BIGINT      NOT NULL DEFAULT 0,
    status        TEXT        NOT NULL DEFAULT 'draft'
                              CHECK (status IN ('draft', 'diajukan', 'disetujui', 'cair', 'dikembalikan', 'selesai')),
    catatan_ppk   TEXT        NOT NULL DEFAULT '',
    dibuat_oleh   TEXT        NOT NULL DEFAULT '',
    diajukan_pada TIMESTAMPTZ,
    diputus_oleh  TEXT        NOT NULL DEFAULT '',
    diputus_pada  TIMESTAMPTZ,
    riwayat       JSONB       NOT NULL DEFAULT '[]'::jsonb,
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE uang_muka DROP CONSTRAINT IF EXISTS uang_muka_status_check;
ALTER TABLE uang_muka ADD CONSTRAINT uang_muka_status_check
    CHECK (status IN ('draft', 'diajukan', 'disetujui', 'cair', 'dikembalikan', 'selesai'));

CREATE INDEX IF NOT EXISTS uang_muka_bidang_idx
    ON uang_muka (bidang, tahun, tanggal DESC);

CREATE TABLE IF NOT EXISTS uang_muka_spj (
    id            BIGSERIAL   PRIMARY KEY,
    uang_muka_id  BIGINT      NOT NULL REFERENCES uang_muka (id) ON DELETE CASCADE,
    jenis         TEXT        NOT NULL,
    ref_id        BIGINT      NOT NULL,
    uraian        TEXT        NOT NULL DEFAULT '',
    nilai         BIGINT      NOT NULL DEFAULT 0,
    dibuat_oleh   TEXT        NOT NULL DEFAULT '',
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (jenis, ref_id)
);

CREATE INDEX IF NOT EXISTS uang_muka_spj_um_idx
    ON uang_muka_spj (uang_muka_id);

COMMIT;
