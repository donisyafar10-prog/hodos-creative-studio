-- Add new columns to participants
ALTER TABLE participants
ADD COLUMN tempat_lahir TEXT,
ADD COLUMN tanggal_lahir DATE,
ADD COLUMN atlet_id TEXT UNIQUE; -- HSD-XXXXX format

-- gender column already exists with check ('putra','putri')
-- tahun_lahir already exists (int)