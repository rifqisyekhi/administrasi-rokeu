-- =========================================================
-- ADMINISTRASI ROKEU — UANG MUKA KE PPK & TAUTAN SPJ
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/uangMuka.js -> pastikanSkema).
-- BISA DIJALANKAN BERULANG.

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
    diajukan_oleh TEXT        NOT NULL DEFAULT '',
    diajukan_id   BIGINT,
    diajukan_pada TIMESTAMPTZ,
    diputus_oleh  TEXT        NOT NULL DEFAULT '',
    diputus_pada  TIMESTAMPTZ,
    riwayat       JSONB       NOT NULL DEFAULT '[]'::jsonb,
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Untuk tabel yang terlanjur dibuat dari versi awal fitur ini.
ALTER TABLE uang_muka ADD COLUMN IF NOT EXISTS diajukan_oleh TEXT NOT NULL DEFAULT '';
ALTER TABLE uang_muka ADD COLUMN IF NOT EXISTS diajukan_id BIGINT;

CREATE INDEX IF NOT EXISTS uang_muka_bidang_idx
    ON uang_muka (bidang, tahun, tanggal DESC);

CREATE TABLE IF NOT EXISTS uang_muka_spj (
    id            BIGSERIAL   PRIMARY KEY,
    uang_muka_id  BIGINT      NOT NULL REFERENCES uang_muka (id) ON DELETE CASCADE,
    jenis         TEXT        NOT NULL,
    ref_id        BIGINT      NOT NULL,
    dibuat_oleh   TEXT        NOT NULL DEFAULT '',
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (jenis, ref_id)
);

CREATE INDEX IF NOT EXISTS uang_muka_spj_um_idx
    ON uang_muka_spj (uang_muka_id);

COMMIT;
