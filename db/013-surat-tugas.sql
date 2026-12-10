-- =========================================================
-- ADMINISTRASI ROKEU — SURAT TUGAS (TAHAP 1 PERJALANAN DINAS)
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/suratTugas.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.
--
-- Satu baris = satu Surat Tugas beserta pegawai yang ditugaskan. Isian
-- form disimpan utuh di `isian` (JSONB); PDF disusun ulang dari situ.
-- Perjalanan dinas (SPBY, kwitansi, dst.) dibuat DARI surat tugas:
-- perjalanan_dinas.surat_tugas_id menunjuk ke sini (lihat 007), dan
-- data kegiatan/peserta di perjalanan dinas selalu dibaca dari sini.

BEGIN;

CREATE TABLE IF NOT EXISTS surat_tugas (
    id                BIGSERIAL PRIMARY KEY,
    bidang            TEXT        NOT NULL,
    nomor             TEXT        NOT NULL DEFAULT '',
    tanggal           DATE        NOT NULL,
    jenis             TEXT        NOT NULL CHECK (jenis IN ('dalam', 'luar')),
    maksud            TEXT        NOT NULL DEFAULT '',
    tempat            TEXT        NOT NULL DEFAULT '',
    kota_tujuan       TEXT        NOT NULL DEFAULT '',
    tanggal_mulai     DATE        NOT NULL,
    tanggal_selesai   DATE        NOT NULL,
    jumlah_peserta    INTEGER     NOT NULL DEFAULT 0,
    nama_peserta      TEXT        NOT NULL DEFAULT '',
    isian             JSONB       NOT NULL,
    dibuat_oleh       TEXT        NOT NULL DEFAULT '',
    diubah_oleh       TEXT        NOT NULL DEFAULT '',
    -- Jejak perubahan: [{waktu, oleh, aksi, catatan}]
    riwayat           JSONB       NOT NULL DEFAULT '[]'::jsonb,
    dibuat_pada       TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS surat_tugas_bidang_idx
    ON surat_tugas (bidang, tanggal_mulai DESC);

COMMIT;
