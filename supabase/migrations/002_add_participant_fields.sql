-- Add new columns to participants
ALTER TABLE participants
ADD COLUMN tempat_lahir TEXT,
ADD COLUMN tanggal_lahir DATE,
ADD COLUMN atlet_id TEXT UNIQUE; -- HSD-XXXXX format

-- Allow official to manage teams (insert teams for their account)
DROP POLICY IF EXISTS "Super admin/admin can manage teams" ON teams;
CREATE POLICY "Official/admin/super_admin can manage teams" ON teams
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'admin', 'official'))
  );

-- gender column already exists with check ('putra','putri')
-- tahun_lahir already exists (int)

-- Add columns to events for ranking system
ALTER TABLE events
ADD COLUMN cabang_olahraga TEXT CHECK (cabang_olahraga IN ('renang', 'selam')),
ADD COLUMN tingkat_kualitas INT CHECK (tingkat_kualitas BETWEEN 1 AND 5) DEFAULT 1;

-- Table for athlete ranking points
CREATE TABLE athlete_ranking_points (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES participants(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  kategori_id UUID REFERENCES event_categories(id) ON DELETE CASCADE,
  posisi INT NOT NULL,
  point INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE athlete_ranking_points ENABLE ROW LEVEL SECURITY;

-- Policies for ranking points
CREATE POLICY "Public read ranking points" ON athlete_ranking_points FOR SELECT USING (true);
CREATE POLICY "Wasit/admin/super_admin can manage ranking points" ON athlete_ranking_points
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'admin', 'wasit'))
  );