-- Add new columns to participants
ALTER TABLE participants
ADD COLUMN tempat_lahir TEXT,
ADD COLUMN tanggal_lahir DATE,
ADD COLUMN atlet_id TEXT UNIQUE; -- HDS-XXXXX format

-- Allow official to manage teams (insert teams for their account)
DROP POLICY IF EXISTS "Super admin/admin can manage teams" ON teams;
CREATE POLICY "Official/admin/super_admin can manage teams" ON teams
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'admin', 'official'))
  );

-- gender column already exists with check ('putra','putri')
-- tahun_lahir already exists (int)