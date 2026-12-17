-- =========================================================
-- ADMINISTRASI ROKEU — HONOR TIM / NARASUMBER
-- =========================================================

BEGIN;

CREATE TABLE IF NOT EXISTS honor_narasumber (
    id                BIGSERIAL   PRIMARY KEY,
    bidang            TEXT        NOT NULL,
    status            TEXT        NOT NULL DEFAULT 'aktif'
                                  CHECK (status IN ('aktif', 'dibatalkan')),
    nama_kegiatan     TEXT        NOT NULL DEFAULT '',
    tanggal_kegiatan  DATE        NOT NULL,
    nomor_spby        TEXT        NOT NULL DEFAULT '',
    penerima_utama    TEXT        NOT NULL DEFAULT '',
    jumlah_penerima   INTEGER     NOT NULL DEFAULT 0,
    total             BIGINT      NOT NULL DEFAULT 0,
    pajak_pph         BIGINT      NOT NULL DEFAULT 0,
    netto             BIGINT      NOT NULL DEFAULT 0,
    isian             JSONB       NOT NULL,
    alasan_batal      TEXT        NOT NULL DEFAULT '',
    tanggal_batal     DATE,
    dibatalkan_oleh   TEXT        NOT NULL DEFAULT '',
    dibuat_oleh       TEXT        NOT NULL DEFAULT '',
    diubah_oleh       TEXT        NOT NULL DEFAULT '',
    riwayat           JSONB       NOT NULL DEFAULT '[]'::jsonb,
    dibuat_pada       TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS honor_narasumber_bidang_idx
    ON honor_narasumber (bidang, tanggal_kegiatan DESC);

COMMIT;
