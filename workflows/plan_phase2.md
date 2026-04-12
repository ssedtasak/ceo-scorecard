# Implementation Plan: CEO Scorecard Phase 2

## Overview

Phase 2 adds features that enhance UX and data management beyond the MVP. Based on the spec's roadmap, Phase 2 focuses on: Settings UI panel, CSV export, historical trends, and notification readiness.

**Prerequisites:** Phase 1-3 MVP must be complete and deployed.

---

## Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| Settings UI via KV CLI stays | Config changes are infrequent; Settings UI is low ROI |
| CSV export via client-side conversion | No backend needed, keeps Worker simple |
| Charts via Chart.js CDN | Lightweight, no build step, matches existing stack |
| Notification-ready architecture | Webhook endpoints now, LINE/Email later |

---

## Task List

### Phase 2A: CSV Export + Historical Data + UI Improvements

**Task 1: Week Column Headers - Move to Top**

**Description:** Change week labels from inline display `[1-7], [8-14]` to header row above columns for better readability.

**Acceptance criteria:**
- [ ] Week labels appear as column headers in a dedicated header row
- [ ] Format: "Wk1 [1-7]", "Wk2 [8-14]", "Wk3 [15-21]", "Wk4 [22-28]", "Rem [29-30]"
- [ ] Headers are styled distinctly (e.g., bold, background color)
- [ ] Current inline labels `[1-7]` in rows are removed

**Dependencies:** None

**Files likely touched:**
- `src/app.js` — header generation
- `src/index.html` — table structure

**Estimated scope:** Small (1-2 files)

---

**Task 2: Status Column - Show Actual Status Colors**

**Description:** Status column should display the actual colored status badges/indicators instead of just dropdown text.

**Acceptance criteria:**
- [ ] Each status value shows its color (Green, Light Green, Yellow, Light Red, Red)
- [ ] Color matches the status legend exactly (hex values from spec)
- [ ] Dropdown still works for editing
- [ ] Read-only view shows color indicator

**Dependencies:** Task 1

**Files likely touched:**
- `src/app.js` — status rendering
- `src/style.css` — status badge styles

**Estimated scope:** Small (1-2 files)

---

**Task 3: Remove Owner Name from Section Headers**

**Description:** Section headers should show only the section name, not the owner name.

**Acceptance criteria:**
- [ ] "Marketing" instead of "Marketing — Bungkee"
- [ ] "Production — Ning" → "Production"
- [ ] "Maki Baki — Bamm" → "Maki Baki"
- [ ] "KOL & Influencer — Bungkee" → "KOL & Influencer"
- [ ] Owner name still appears in the metric row's Owner column

**Dependencies:** Task 2

**Files likely touched:**
- `src/app.js` — section header rendering
- `src/index.html` — template structure

**Estimated scope:** XS (1 file)

---

**Task 4: CSV Export Feature**

**Description:** Add client-side CSV export so CEO can download scorecard data for offline analysis.

**Acceptance criteria:**
- [ ] Export button visible to CEO and Team Lead roles only
- [ ] Clicking Export downloads `scorecard-{month}.csv`
- [ ] CSV contains: Metric Name, Wk1-Wk4, Remainder, Monthly Actual, Target, Status, Owner, Notes

**Dependencies:** Task 3

**Files likely touched:**
- `src/app.js` — export function
- `src/index.html` — Export button placement

**Estimated scope:** Small (1-2 files)

---

**Task 5: Historical Month Navigation**

**Description:** Allow navigation to view previous months' data (read-only).

**Acceptance criteria:**
- [ ] Month navigation allows going back up to 6 months
- [ ] Cannot navigate to future months
- [ ] "Viewing historical data" indicator shown
- [ ] Save button disabled when viewing historical data

**Dependencies:** Task 4

**Files likely touched:**
- `src/app.js` — month navigation logic
- `src/index.html` — navigation UI

**Estimated scope:** Small (1-2 files)

---

### Checkpoint: Phase 2A
- [ ] Week headers display correctly above columns
- [ ] Status shows colored badges
- [ ] Section headers show only section name
- [ ] CSV export downloads correctly
- [ ] Historical navigation works for past months
- [ ] No breaking changes to existing functionality

---

### Phase 2B: Visual Dashboard Enhancements

**Task 7: Trend Indicators on Dashboard**

**Description:** Show week-over-week trend arrows (↑ ↓ →) on metrics.

**Acceptance criteria:**
- [ ] Trend arrow appears next to each metric
- [ ] Green arrow if improving, red if declining, gray if flat
- [ ] Tooltip shows "vs last week: +X%"

**Dependencies:** Task 5

**Files likely touched:**
- `src/app.js` — trend calculation
- `src/style.css` — trend arrow styling

**Estimated scope:** Small (2 files)

---

**Task 8: Status Summary Widget**

**Description:** Add a compact status summary (e.g., "5 Green, 2 Yellow, 1 Red") at the top of dashboard.

**Acceptance criteria:**
- [ ] Summary bar shows count of each status color
- [ ] Clicking a status count filters/highlights that status
- [ ] Updates when data changes

**Dependencies:** Task 7

**Files likely touched:**
- `src/app.js` — summary calculation
- `src/index.html` — summary widget placement

**Estimated scope:** Small (2 files)

---

### Checkpoint: Phase 2B
- [ ] Trends display correctly
- [ ] Status summary accurate and interactive

---

### Phase 2C: Data Management Tools

**Task 9: Config-Driven Metric Management**

**Description:** Create a JSON editor tool for admins to add/edit/remove metrics without re-seeding KV.

**Acceptance criteria:**
- [ ] Tool reads current config from KV
- [ ] Allows adding new metrics with all required fields
- [ ] Allows editing existing metric properties
- [ ] Allows reordering metrics within sections
- [ ] Saves updated config back to KV

**Dependencies:** None

**Files likely touched:**
- `tools/manage-config.py` — new Python script
- `workflows/manage_metrics.md` — new workflow doc

**Estimated scope:** Medium (2 files, 1 workflow)

---

**Task 10: Bulk Data Import**

**Description:** Allow importing weekly data via CSV upload (for recovery or initial data entry).

**Acceptance criteria:**
- [ ] Upload CSV button (Team Lead only)
- [ ] CSV format matches Export format
- [ ] Preview before import with validation
- [ ] Import merges with existing data (overwrites matching metrics)

**Dependencies:** Task 9

**Files likely touched:**
- `tools/import-csv.py` — new Python script
- `worker/src/index.ts` — new import endpoint
- `workflows/import_data.md` — new workflow doc

**Estimated scope:** Medium (3 files)

---

### Checkpoint: Phase 2C
- [ ] Config management tool works
- [ ] Bulk import validates and merges correctly

---

### Phase 2D: Notification Readiness

**Task 11: Webhook Endpoints for Notifications**

**Description:** Add webhook-style endpoints so future LINE/Email notifications can be triggered.

**Acceptance criteria:**
- [ ] `POST /api/webhook/weekly-summary` — triggers weekly summary webhook
- [ ] `POST /api/webhook/metric-alert` — triggers alert when status changes to Red
- [ ] Webhook payload includes necessary data for notification services
- [ ] Webhook URLs configured via environment variable

**Dependencies:** None

**Files likely touched:**
- `worker/src/index.ts` — new webhook handlers

**Estimated scope:** Small (1 file, ~50 lines)

---

**Task 12: Monday Reminder Endpoint**

**Description:** An endpoint that can be called by external scheduler (e.g., GitHub Actions) to trigger weekly reminder.

**Acceptance criteria:**
- [ ] `POST /api/webhook/monday-reminder` — calls configured webhook with reminder message
- [ ] Returns success/failure status
- [ ] Rate limited to prevent abuse

**Dependencies:** Task 11

**Files likely touched:**
- `worker/src/index.ts` — reminder handler

**Estimated scope:** Small (1 file, ~30 lines)

---

### Checkpoint: Phase 2D
- [ ] Webhook endpoints respond correctly
- [ ] Webhook payloads are well-formed JSON

---

## Phase Summary

| Phase | Tasks | Focus |
|-------|-------|-------|
| 2A | 1-5 | UI Improvements + Export + Historical |
| 2B | 6-8 | Visual Enhancements |
| 2C | 9-10 | Data Management |
| 2D | 11-12 | Notification Readiness |

---

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Chart.js CDN dependency | Low | Falls back to text-only if CDN fails |
| Bulk import overwrites data | Medium | Preview step + confirmation dialog |
| Webhook misconfiguration | Medium | Validation + error responses |

---

## Open Questions

1. Should CSV export include all months in a quarter, or just the selected month?
2. Do you want LINE Bot integration for notifications, or just the webhook endpoints?
3. Should the config editor support adding new sections, or just metrics within existing sections?

---

## Out of Scope (Not in Phase 2)

- Mobile responsive design (Phase 3)
- Dark mode (Phase 3)
- Audit log (future)
- Multi-company support (future)
- Drag-and-drop reordering (future)
- Auto-save (intentional — manual save is a feature)
