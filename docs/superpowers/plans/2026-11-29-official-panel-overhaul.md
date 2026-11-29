# Official/Tim Panel Overhaul & Data Format Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overhaul Official/Tim panel with team profile & athlete registration, add HSD-XXX auto ID, update Buku Acara/Hasil format with new columns, add admin dashboard for participant database.

**Architecture:** Next.js 14 App Router + Supabase. Extend `participants` table with new fields, create official panel pages, update PDF generation, add admin database view. All changes isolated to specific routes/components.

**Tech Stack:** Next.js 14, Supabase (PostgreSQL), TypeScript, Tailwind, shadcn/ui, jspdf

**Spec:** This plan implements the user's requirements for panel official overhaul, athlete ID format, and buku format updates.

## Global Constraints

- Indonesian language for all UI text
- Role-based access: official → `/registrasi` (renamed to panel official), admin/super_admin → `/admin`
- HSD-XXXXX ID: "HSD-" + 5 random digits (00001-99999), unique per participant — avoids collisions
- Buku Acara & Buku Hasil use same table format: ID | Pos | Lintasan | Nama Atlit | Ket | Lahir | Groub | Nama Tim | Prestasi | Penyisihan | Akhir (A4 Portrait)
- Vercel free tier, Supabase free tier
- Build must pass TypeScript + ESLint

## Review Focus

1. **Duplicate HSD IDs** — Random 5-digit (90k combinations) makes collision extremely unlikely; still use retry/unique check
2. **Migration data loss** — Adding columns to `participants` must handle existing rows (nullable or defaults)
3. **PDF column alignment** — 11 columns wide; verify font size/fit on A4 landscape
4. **Official panel access** — Middleware already allows official on `/registrasi`; confirm UI reflects "Panel Official" branding
5. **Admin dashboard performance** — Large participant lists need pagination/server-side filtering

---

### Task 1: Database Migration - Add Columns to Participants

**Files:**
- Create: `supabase/migrations/002_add_participant_fields.sql`
- Modify: `src/app/api/registrasi/participants/route.ts:41-80` (POST insert)

**Interfaces:**
- Consumes: existing `participants` table schema
- Produces: new columns `tempat_lahir`, `tanggal_lahir`, `atlet_id` (HSD-XXX), `gender` (rename from existing)

- [ ] **Step 1: Write migration SQL**

```sql
-- Add new columns to participants
ALTER TABLE participants 
ADD COLUMN tempat_lahir TEXT,
ADD COLUMN tanggal_lahir DATE,
ADD COLUMN atlet_id TEXT UNIQUE; -- HSD-XXX format

-- Update existing gender check constraint if needed
-- gender already exists with check ('putra','putri')
```

- [ ] **Step 2: Apply migration locally**

```bash
supabase db reset  # or supabase migration up
```

- [ ] **Step 3: Verify columns exist**

```sql
SELECT column_name FROM information_schema.columns WHERE table_name='participants';
```

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/002_add_participant_fields.sql
git commit -m "migration: add tempat_lahir, tanggal_lahir, atlet_id to participants"
```

---

### Task 2: HSD-XXX ID Generator Utility

**Files:**
- Create: `src/lib/atlet-id.ts`

**Interfaces:**
- Consumes: Supabase client
- Produces: `generateAtletId(supabase): Promise<string>` — returns unique "HSD-XXX"

- [ ] **Step 1: Write failing test**

```typescript
// tests/lib/atlet-id.test.ts
import { generateAtletId } from '@/lib/atlet-id'
const id = await generateAtletId(mockSupabase)
assert(id.startsWith('HSD-'))
assert(/^HSD-\d{3}$/.test(id))
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/lib/atlet-id.test.ts
```

- [ ] **Step 3: Implement generator**

```typescript
// src/lib/atlet-id.ts
export async function generateAtletId(supabase: any): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const num = String(Math.floor(Math.random() * 90000) + 10000).padStart(5, '0')
    const id = `HSD-${num}`
    const { data } = await supabase.from('participants').select('id').eq('atlet_id', id).single()
    if (!data) return id
  }
  throw new Error('Gagal generate ID unik setelah 10 percobaan')
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/lib/atlet-id.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/lib/atlet-id.ts
git commit -m "feat: add HSD-XXX ID generator utility"
```

---

### Task 3: Update Participants API - Include New Fields & Auto ID

**Files:**
- Modify: `src/app/api/registrasi/participants/route.ts:41-86` (POST handler)

**Interfaces:**
- Consumes: `generateAtletId()` from Task 2
- Produces: participant insert with `tempat_lahir`, `tanggal_lahir`, `atlet_id`, `gender`

- [ ] **Step 1: Update POST body validation**

```typescript
const { nama, tim, tempat_lahir, tanggal_lahir, gender, event_id, kategori_id, team_id } = body
if (!nama || !tempat_lahir || !tanggal_lahir || !gender || !event_id) {
  return NextResponse.json({ error: 'Field wajib: nama, tempat_lahir, tanggal_lahir, gender, event' }, { status: 400 })
}
```

- [ ] **Step 2: Generate atlet_id before insert**

```typescript
const atletId = await generateAtletId(supabase)
```

- [ ] **Step 3: Insert with new fields**

```typescript
const { data: participant, error } = await supabase
  .from('participants')
  .insert({
    nama,
    team_id: resolvedTeamId,
    tempat_lahir,
    tanggal_lahir,
    gender,
    atlet_id: atletId,
    event_category_id: kategori_id || null,
  })
  .select()
  .single()
```

- [ ] **Step 4: Build & verify**

```bash
npm run build
```

- [ ] **Step 5: Commit**

```bash
git add src/app/api/registrasi/participants/route.ts
git commit -m "feat: participants API - add tempat_lahir, tanggal_lahir, atlet_id auto-generation"
```

---

### Task 4: Official Panel Page - Team Profile & Athlete Registration

**Files:**
- Create: `src/app/registrasi/page.tsx` (replace wrapper — already exists, modify)
- Create: `src/components/registrasi/official-panel.tsx` (new main component)
- Modify: `src/components/registrasi/registrasi-page.tsx` → rename/refactor to `official-panel.tsx`

**Interfaces:**
- Consumes: `/api/registrasi/participants` (GET/POST), `/api/registrasi/categories`, `/api/registrasi/teams`
- Produces: UI with 2 tabs/sections — "Profil Tim" & "Daftarkan Atlit"

- [ ] **Step 1: Create official-panel.tsx with two sections**

```tsx
// Section 1: Profil Tim (read-only from profile: nama tim, email, role)
// Section 2: Daftarkan Atlit form (hanya simpan ke database tim, tanpa nomor acara):
//   - Nama (text)
//   - Tempat Lahir (text)
//   - Tanggal Lahir (date picker)
//   - Jenis Kelamin (select: putra/putri)
//   - Submit → POST /api/registrasi/participants (tanpa kategori_id)
// Catatan: Nomor acara di-assign nanti di Dashboard Registrasi (admin/official pilih kategori per atlet)
```

- [ ] **Step 2: Fetch team profile on load**

```typescript
const { data: profile } = await supabase.from('profiles').select('nama').eq('id', user.id).single()
// team_name = profile.nama
```

- [ ] **Step 3: Update page.tsx wrapper to use OfficialPanel**

```tsx
// src/app/registrasi/page.tsx
import OfficialPanel from '@/components/registrasi/official-panel'
return <OfficialPanel events={events} userName={profile?.nama} />
```

- [ ] **Step 4: Build & verify**

```bash
npm run build
```

- [ ] **Step 5: Commit**

```bash
git add src/components/registrasi/official-panel.tsx src/app/registrasi/page.tsx
git commit -m "feat: official panel - team profile + daftarkan atlet form"
```

---

### Task 5: Update Buku Acara PDF - New 11-Column Format

**Files:**
- Modify: `src/lib/pdf-helper.ts` (makeBukuAcaraPdf)
- Modify: `src/app/api/download/buku-acara/[eventId]/route.ts` (select new fields)

**Interfaces:**
- Consumes: participants with `atlet_id`, `tempat_lahir`, `tanggal_lahir`
- Produces: PDF with columns: ID | Pos | Lintasan | Nama Atlit | Ket | Lahir | Groub | Nama Tim | Prestasi | Penyisihan | Akhir

- [ ] **Step 1: Update API select to include new fields**

```typescript
// src/app/api/download/buku-acara/[eventId]/route.ts
.select('id, nama, atlet_id, tempat_lahir, tanggal_lahir, gender, teams(nama), event_category_id')
```

- [ ] **Step 2: Update PDF table header**

```typescript
const headers = ['ID', 'Pos', 'Lintasan', 'Nama Atlit', 'Ket', 'Lahir', 'Groub', 'Nama Tim', 'Prestasi', 'Penyisihan', 'Akhir']
```

- [ ] **Step 3: Map participant data to rows**

```typescript
const row = [
  p.atlet_id || '-',           // ID
  idx + 1,                     // Pos (urutan)
  '-',                         // Lintasan (belum di-assign)
  p.nama,                      // Nama Atlit
  p.gender === 'putra' ? 'P' : p.gender === 'putri' ? 'W' : '-', // Ket
  p.tanggal_lahir ? new Date(p.tanggal_lahir).toLocaleDateString('id-ID') : (p.tempat_lahir ? `${p.tempat_lahir}, ${p.tahun_lahir || '-'}` : '-'), // Lahir
  p.gender === 'campuran' ? 'Campuran' : (p.gender || '-'), // Groub
  p.teams?.nama || '-',        // Nama Tim
  '-',                         // Prestasi
  '-',                         // Penyisihan
  '-',                         // Akhir
]
```

- [ ] **Step 4: Adjust column widths / font size for 11 cols (A4 Portrait)**

```typescript
// A4 portrait width ~ 595pt (minus margins ~50pt each side = 495pt usable)
const colWidths = [28, 14, 16, 70, 14, 45, 20, 70, 30, 30, 30] // total ~367pt, fits with margins
doc.fontSize(7) // readable at 7pt
// Nama Atlit (70) & Nama Tim (70) not too wide, Lahir (45) fits date+place
```

- [ ] **Step 5: Build & test PDF generation**

```bash
npm run build
# test via browser /api/download/buku-acara/[eventId]
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/pdf-helper.ts src/app/api/download/buku-acara/[eventId]/route.ts
git commit -m "feat: buku acara PDF - new 11-column format with HSD ID"
```

---

### Task 6: Update Buku Hasil PDF - Same 11-Column Format

**Files:**
- Modify: `src/lib/pdf-helper.ts` (makeBukuHasilPdf)
- Modify: `src/app/api/download/buku-hasil/[eventId]/route.ts`

**Interfaces:**
- Consumes: results + participants + heat_lanes (for lintasan)
- Produces: PDF with same 11 columns, filled with actual results

- [ ] **Step 1: Update query to join heat_lanes for lintasan**

```typescript
// join participants → heat_lanes → heats for nomor_lintasan
```

- [ ] **Step 2: Map results to same 11-column format**

```typescript
// Pos = hasil posisi, Lintasan = heat_lanes.nomor_lintasan
// Prestasi/Penyisihan/Akhir = from results.waktu_akhir or heat_lanes.waktu_prestasi
```

- [ ] **Step 3: Build & test**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/pdf-helper.ts src/app/api/download/buku-hasil/[eventId]/route.ts
git commit -m "feat: buku hasil PDF - new 11-column format with results data"
```

---

### Task 7: Admin Dashboard - Participant Database View

**Files:**
- Create: `src/app/admin/database/page.tsx`
- Create: `src/components/admin/participant-table.tsx`
- Create: `src/app/api/admin/participants/route.ts` (GET with filters)

**Interfaces:**
- Consumes: Supabase participants with joins (teams, categories, events)
- Produces: Paginated, filterable, sortable table with all participant data

- [ ] **Step 1: Create API endpoint for admin participants**

```typescript
// src/app/api/admin/participants/route.ts
// GET: query params - event_id, category_id, search, page, limit
// Returns: { data: Participant[], total: number }
```

- [ ] **Step 2: Create participant-table component**

```tsx
// Columns: ID (atlet_id), Nama, Tempat Lahir, Tanggal Lahir, Gender, Tim, Event, Kategori, Status
// Features: search, filter by event/kategori, pagination, sort
```

- [ ] **Step 3: Create admin/database page**

```tsx
// Layout: sidebar nav (reuse admin layout), main area with ParticipantTable
// Add to admin sidebar navigation
```

- [ ] **Step 4: Update admin layout/nav to include "Database" link**

```tsx
// src/app/admin/layout.tsx or navbar equivalent
```

- [ ] **Step 5: Build & verify**

```bash
npm run build
```

- [ ] **Step 6: Commit**

```bash
git add src/app/admin/database/ src/app/api/admin/participants/ src/components/admin/
git commit -m "feat: admin dashboard - participant database view"
```

---

### Task 8: Update Event Detail Page - Match New Format

**Files:**
- Modify: `src/components/events/event-detail.tsx`
- Modify: `src/app/events/[id]/page.tsx` (fetch new fields)

**Interfaces:**
- Consumes: participants with new fields
- Produces: Table per acara with 11 columns matching PDF

- [ ] **Step 1: Update page.tsx select**

```typescript
.select('id, nama, atlet_id, tempat_lahir, tanggal_lahir, gender, teams(nama)')
```

- [ ] **Step 2: Update event-detail.tsx table**

```tsx
// Headers: ID, Pos, Lintasan, Nama Atlit, Ket, Lahir, Groub, Nama Tim, Prestasi, Penyisihan, Akhir
// Map same as PDF
```

- [ ] **Step 3: Build & verify**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/components/events/event-detail.tsx src/app/events/[id]/page.tsx
git commit -m "feat: event detail page - match new 11-column buku format"
```

---

### Task 9: Estafet Registration - Update for New Fields

**Files:**
- Modify: `src/app/api/registrasi/estafet/route.ts` (include tempat_lahir, tanggal_lahir for each athlete? No — estafet uses existing athletes)
- Modify: `src/components/registrasi/official-panel.tsx` (estafet section)

**Interfaces:**
- Estafet uses already-registered athletes (they already have tempat_lahir, tanggal_lahir)
- No new fields needed for estafet creation itself

- [ ] **Step 1: Verify estafet still works with new participant schema**

```bash
npm run build
```

- [ ] **Step 2: Test estafet flow manually**

- [ ] **Step 3: Commit if changes needed**

```bash
git commit -m "fix: estafet compatibility with new participant fields"
```

---

### Task 10: Final Integration Test & Deploy

**Files:** All above

- [ ] **Step 1: Full build**

```bash
npm run build
```

- [ ] **Step 2: Manual test checklist**

- [ ] Login as official → see "Panel Official" in navbar → click → see team profile + daftarkan atlet
- [ ] Daftarkan atlet baru → verify HSD-XXX generated → appears in table
- [ ] Login as admin → access /admin/database → see all participants with filters
- [ ] Download Buku Acara → verify 11 columns, HSD IDs present
- [ ] Download Buku Hasil → verify 11 columns, results data
- [ ] Event detail page (/events/[id]) → verify 11 columns
- [ ] Estafet registration still works

- [ ] **Step 3: Push & deploy**

```bash
git push origin master
```

- [ ] **Step 4: Verify Vercel deploy success**

---

## Execution Order

1. Task 1 (Migration) → 2 (ID Gen) → 3 (API) → 4 (Official Panel) → 5 (Buku Acara PDF) → 6 (Buku Hasil PDF) → 7 (Admin Dashboard) → 8 (Event Detail) → 9 (Estafet Check) → 10 (Deploy)

Tasks 5, 6, 8 can run in parallel after 3. Task 7 independent after 3.