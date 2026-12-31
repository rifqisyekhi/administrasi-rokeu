-- =========================================================
-- ADMINISTRASI ROKEU — BUKU KAS BENDAHARA
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/bukuKas.js -> pastikanSkema).
-- BISA DIJALANKAN BERULANG.
--
-- Satu baris = satu uang yang berpindah lewat Bendahara:
--   pencairan     keluar  uang muka dicairkan (otomatis dari fitur Uang Muka)
--   kurang_bayar  keluar  Bendahara membayar kekurangan saat uang muka selesai (otomatis)
--   lebih_bayar   masuk   Operator menyetor kelebihan saat uang muka selesai (otomatis)
--   terima_up     masuk   UP diterima, diketik Bendahara
--   terima_gup    masuk   penggantian GUP diterima, diketik Bendahara
--
-- Tidak ada hapus: baris yang salah ditandai batal dengan alasan (tetap
-- terlihat, tidak dihitung). Baris kurang/lebih bayar dibatalkan otomatis
-- saat uang mukanya dibuka kembali.

BEGIN;

CREATE TABLE IF NOT EXISTS buku_kas (
    id               BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tanggal          DATE        NOT NULL,
    jenis            TEXT        NOT NULL
                                 CHECK (jenis IN ('pencairan', 'kurang_bayar', 'lebih_bayar', 'terima_up', 'terima_gup')),
    nominal          BIGINT      NOT NULL CHECK (nominal > 0),
    sumber_dana      TEXT        NOT NULL DEFAULT 'RM' CHECK (sumber_dana IN ('RM', 'PNBP')),
    -- Kosong untuk baris yang diketik Bendahara.
    uang_muka_id     BIGINT,
    bidang           TEXT        NOT NULL DEFAULT '',
    uraian           TEXT        NOT NULL DEFAULT '',
    dicatat_oleh     TEXT        NOT NULL DEFAULT '',
    dicatat_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
    batal            BOOLEAN     NOT NULL DEFAULT false,
    alasan_batal     TEXT        NOT NULL DEFAULT '',
    dibatalkan_oleh  TEXT        NOT NULL DEFAULT '',
    dibatalkan_pada  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS buku_kas_tanggal_idx ON buku_kas (tanggal, id);

-- Satu uang muka hanya punya satu pencairan dan satu baris selisih yang
-- berlaku, jadi menekan tombol dua kali tidak mencatat dua kali.
CREATE UNIQUE INDEX IF NOT EXISTS buku_kas_pencairan_unik
    ON buku_kas (uang_muka_id) WHERE jenis = 'pencairan' AND NOT batal;
CREATE UNIQUE INDEX IF NOT EXISTS buku_kas_selisih_unik
    ON buku_kas (uang_muka_id) WHERE jenis IN ('kurang_bayar', 'lebih_bayar') AND NOT batal;

COMMIT;
