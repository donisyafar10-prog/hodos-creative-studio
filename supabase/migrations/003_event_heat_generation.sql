-- Add catatan waktu prestasi to participants (best time saat daftar)
ALTER TABLE participants
ADD COLUMN catatan_waktu_prestasi TEXT;

-- Ensure results table has waktu_akhir and posisi (already exists)
-- Add index for faster heat generation
CREATE INDEX IF NOT EXISTS idx_participants_event_category ON participants(event_category_id);
CREATE INDEX IF NOT EXISTS idx_heat_lanes_heat ON heat_lanes(heat_id);