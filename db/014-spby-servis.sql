-- =========================================================
-- ADMINISTRASI ROKEU — SPBY SERVIS KENDARAAN DARI WEB
-- =========================================================
--
-- Dijalankan OTOMATIS saat server menyala (db/servisKendaraan.js ->
-- pastikanSkema). BISA DIJALANKAN BERULANG — IF NOT EXISTS.
--
-- Data servisnya sendiri (kendaraan, tanggal, bengkel, biaya) ada di
-- tabel servis_kendaraan milik bot SisKA, dipakai BERSAMA: laporan
-- WhatsApp (sumber 'whatsapp'), rekap :8004 (sumber 'dashboard'), dan
-- SPBY yang dibuat di sini (sumber 'web-spby'). Struktur tabel bot itu
-- tidak diubah. Tabel ini hanya pelengkap baris 'web-spby': nomor SPBY
-- dan foto nota/dokumentasi untuk menyusun PDF.
--
-- Sengaja tanpa foreign key ke tabel bot; baris servis yang dihapus dari
-- :8004 membuat pelengkapnya tidak terpakai lagi.

BEGIN;

CREATE TABLE IF NOT EXISTS spby_servis (
    servis_id         BIGINT      PRIMARY KEY,
    nomor_spby        TEXT        NOT NULL DEFAULT '',
    no_bku            TEXT        NOT NULL DEFAULT '',
    ttd_penerima_nama TEXT        NOT NULL DEFAULT '',
    ttd_penerima_nip  TEXT        NOT NULL DEFAULT '',
    -- [{jenis: 'nota' | 'dokumentasi', nama, dataUrl}]
    foto              JSONB       NOT NULL DEFAULT '[]'::jsonb,
    dibuat_oleh       TEXT        NOT NULL DEFAULT '',
    diubah_oleh       TEXT        NOT NULL DEFAULT '',
    dibuat_pada       TIMESTAMPTZ NOT NULL DEFAULT now(),
    diubah_pada       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE spby_servis ADD COLUMN IF NOT EXISTS no_bku TEXT NOT NULL DEFAULT '';
ALTER TABLE spby_servis ADD COLUMN IF NOT EXISTS ttd_penerima_nama TEXT NOT NULL DEFAULT '';
ALTER TABLE spby_servis ADD COLUMN IF NOT EXISTS ttd_penerima_nip TEXT NOT NULL DEFAULT '';
-- Kosong = data lama, dibaca sebagai akun bawaan servis (523129).
ALTER TABLE spby_servis ADD COLUMN IF NOT EXISTS kegiatan TEXT NOT NULL DEFAULT '';
ALTER TABLE spby_servis ADD COLUMN IF NOT EXISTS kode_akun TEXT NOT NULL DEFAULT '';

COMMIT;
