-- =========================================================
-- ADMINISTRASI ROKEU — RINCIAN MULTI-AKUN UANG MUKA (ALA SAKTI)
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/uangMuka.js -> pastikanSkema).
-- BISA DIJALANKAN BERULANG.
-- Satu pengajuan uang muka (1 kegiatan) dapat berisi beberapa baris DP
-- ke akun MAK berbeda dengan sumber dana RM atau PNBP.

BEGIN;

CREATE TABLE IF NOT EXISTS uang_muka_rincian (
    id            BIGSERIAL   PRIMARY KEY,
    uang_muka_id  BIGINT      NOT NULL REFERENCES uang_muka (id) ON DELETE CASCADE,
    urutan        INTEGER     NOT NULL DEFAULT 1,
    sumber_dana   TEXT        NOT NULL DEFAULT 'RM'
                              CHECK (sumber_dana IN ('RM', 'PNBP')),
    kode_akun     TEXT        NOT NULL,
    jenis         TEXT        NOT NULL DEFAULT '',
    uraian        TEXT        NOT NULL DEFAULT '',
    nominal       BIGINT      NOT NULL DEFAULT 0,
    dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS uang_muka_rincian_um_idx
    ON uang_muka_rincian (uang_muka_id, urutan, id);

COMMIT;
