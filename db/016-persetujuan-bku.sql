-- =========================================================
-- ADMINISTRASI ROKEU — PERSETUJUAN PPK DAN NOMOR BKU OTOMATIS
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/persetujuan.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG.
--
-- Alur: operator mengajukan SPBY/SPJ yang sudah tersimpan ke PPK →
-- PPK menyetujui atau mengembalikan. Saat disetujui, setiap baris
-- transaksi dokumen itu mendapat Nomor BKU berurutan 00001, 00002, ...
-- menurut urutan waktu persetujuan, dan kembali ke 00001 tiap tahun.
--
-- Nomor BKU tidak pernah dipakai ulang. Persetujuan yang dibatalkan PPK
-- menandai barisnya "batal" (nomornya tetap tercatat), lalu persetujuan
-- berikutnya mendapat nomor baru.

BEGIN;

-- Peran baru: PPK (semua bidang, memantau dan menyetujui).
ALTER TABLE akses_administrasi DROP CONSTRAINT IF EXISTS akses_administrasi_peran_check;
ALTER TABLE akses_administrasi ADD CONSTRAINT akses_administrasi_peran_check
    CHECK (peran IN ('admin', 'bendahara', 'ppk', 'operator'));

-- Satu baris = satu dokumen yang pernah diajukan ke PPK.
-- jenis = slug fitur (konsumsi, fotokopi, perjalanan-dinas, ...),
-- ref_id = id baris di tabel fitur itu.
CREATE TABLE IF NOT EXISTS pengajuan_spj (
    id             BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    jenis          TEXT        NOT NULL,
    ref_id         BIGINT      NOT NULL,
    bidang         TEXT        NOT NULL,
    uraian         TEXT        NOT NULL DEFAULT '',
    nilai          BIGINT      NOT NULL DEFAULT 0,
    status         TEXT        NOT NULL CHECK (status IN ('diajukan', 'disetujui', 'dikembalikan')),
    catatan        TEXT        NOT NULL DEFAULT '',
    diajukan_oleh  TEXT        NOT NULL DEFAULT '',
    diajukan_pada  TIMESTAMPTZ NOT NULL DEFAULT now(),
    diputus_oleh   TEXT        NOT NULL DEFAULT '',
    diputus_pada   TIMESTAMPTZ,
    riwayat        JSONB       NOT NULL DEFAULT '[]'::jsonb,
    UNIQUE (jenis, ref_id)
);

-- Pegawai yang mengajukan (pegawai.id), supaya PPK yang juga operator tidak
-- bisa menyetujui ajuannya sendiri. Kosong untuk pengajuan lama.
ALTER TABLE pengajuan_spj ADD COLUMN IF NOT EXISTS diajukan_id BIGINT;

CREATE INDEX IF NOT EXISTS pengajuan_spj_status ON pengajuan_spj (status, diajukan_pada);

-- Penghitung Nomor BKU per tahun anggaran. Dinaikkan dengan
-- INSERT ... ON CONFLICT DO UPDATE, yang mengunci barisnya sampai
-- transaksi selesai, jadi dua persetujuan bersamaan tidak bisa
-- mendapat nomor yang sama.
CREATE TABLE IF NOT EXISTS bku_urut (
    tahun       INTEGER     PRIMARY KEY,
    terakhir    INTEGER     NOT NULL DEFAULT 0,
    diubah_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Satu baris = satu Nomor BKU (satu transaksi di dalam dokumen).
CREATE TABLE IF NOT EXISTS bku (
    id             BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tahun          INTEGER     NOT NULL,
    nomor          INTEGER     NOT NULL,
    pengajuan_id   BIGINT      NOT NULL REFERENCES pengajuan_spj (id),
    jenis          TEXT        NOT NULL,
    ref_id         BIGINT      NOT NULL,
    bidang         TEXT        NOT NULL,
    -- Kunci isian dokumen yang diisi nomor ini (no_bku, no_bku_2),
    -- kosong kalau dokumennya tidak mencetak No. BKU.
    kunci_isian    TEXT        NOT NULL DEFAULT '',
    kode_akun      TEXT        NOT NULL DEFAULT '',
    uraian         TEXT        NOT NULL DEFAULT '',
    bruto          BIGINT      NOT NULL DEFAULT 0,
    pajak          BIGINT      NOT NULL DEFAULT 0,
    netto          BIGINT      NOT NULL DEFAULT 0,
    disetujui_oleh TEXT        NOT NULL DEFAULT '',
    disetujui_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
    batal          BOOLEAN     NOT NULL DEFAULT false,
    alasan_batal   TEXT        NOT NULL DEFAULT '',
    dibatalkan_oleh TEXT       NOT NULL DEFAULT '',
    dibatalkan_pada TIMESTAMPTZ,
    UNIQUE (tahun, nomor)
);

CREATE INDEX IF NOT EXISTS bku_dokumen ON bku (jenis, ref_id);

COMMIT;
