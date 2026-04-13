# Product Requirements Document (PRD)

## CEO Scorecard — Lean Web App

| Field | Detail |
|---|---|
| Product Name | CEO Scorecard |
| Version | 1.0 (Lean) |
| Date | 12 April 2026 |
| Stakeholders | CEO, Team Leads, Team Members (Bungkee, Ning, Bamm) |
| Brands | Kinroll (5 สาขา), Maki Baki (1 สาขา), Onroll Nori (2 สาขา) |

---

## 1. Executive Summary

CEO Scorecard เป็น Web App สำหรับติดตาม KPI รายสัปดาห์ของ 3 แบรนด์ร้านอาหาร ยึดหลัก **"Manual Entry is a Feature"** — ไม่ดึงข้อมูลอัตโนมัติ เพื่อบังคับให้ Metric Owner รู้และเป็นเจ้าของตัวเลข

ระบบรองรับ 3 ระดับสิทธิ์ (CEO / Team Lead / Member) โดยใช้ **name-select authentication** (ไม่มี PIN) เพราะเป็นทีมภายใน 5 คน ใช้ **Cloudflare Pages + Workers + KV** เป็น infrastructure

---

## 2. Problem Statement

Scorecard ปัจจุบันเป็น **static HTML + localStorage** มีข้อจำกัด:

1. **ข้อมูลอยู่เฉพาะเครื่อง** — แต่ละคนเห็นข้อมูลคนละชุด
2. **ไม่มีระบบสิทธิ์** — ทุกคนแก้ไขได้ทุกอย่าง
3. **KPI ถูก hardcode** — แก้ไข metric ต้องแก้ HTML

---

## 3. Core Philosophy (ห้ามเปลี่ยน)

> **Manual Entry is a Feature:** ห้ามสร้าง API integration ดึงข้อมูลอัตโนมัติ ระบบเป็น manual โดยเจตนา เพื่อให้ metric owner ถูกบังคับให้รู้และเป็นเจ้าของตัวเลข

> **Weekly Cadence:** Dashboard ติดตาม performance แบบ week-to-week (จันทร์–อาทิตย์) ทุกวันจันทร์ metric owner ต้อง login มากรอกข้อมูลสัปดาห์ที่ผ่านมา

> **Action-Oriented Insight:** Dashboard แยก raw data ออกจาก insight โดยบังคับให้มี human analysis ผ่าน Status + Notes

---

## 4. User Roles & Permissions

ระบบมี 3 ระดับสิทธิ์ โดยใช้ **name-select** (เลือกชื่อจาก dropdown ไม่มี PIN) เพราะเป็นทีมภายใน:

| Permission | CEO | Team Lead | Member |
|---|---|---|---|
| ดู Dashboard ทุก section | Yes | Yes | Yes |
| กรอกข้อมูลรายสัปดาห์ | No | Yes | เฉพาะ metric ที่ตัวเองเป็น Owner |
| เลือก Status | No | Yes | เฉพาะ metric ที่ตัวเองเป็น Owner |
| เขียน Notes | No | Yes | เฉพาะ metric ที่ตัวเองเป็น Owner |
| ตั้ง Monthly Target | No | Yes | No |
| Export ข้อมูล (JSON) | Yes | Yes | No |
| ดู Historical data (เดือนก่อน) | Yes | Yes | Yes |

### 4.1 Default Users

| User ID | Name | Role |
|---|---|---|
| ceo | CEO | CEO |
| lead-cos | CoS (Team Lead) | Team Lead |
| bungkee | Bungkee | Member |
| ning | Ning | Member |
| bamm | Bamm | Member |

User management (เพิ่ม/ลบ) ทำผ่าน `wrangler kv:key put` โดยตรง — ไม่มี UI ใน v1

---

## 5. Feature Requirements

### 5.1 Authentication (Name Select)

ไม่มี PIN ไม่มี password เลือกชื่อจาก dropdown แล้วเข้าใช้งานได้เลย:

- Dropdown แสดงรายชื่อ user ทั้งหมด + role badge (CEO / Team Lead / Member)
- เลือกชื่อ → POST /api/auth/login → ได้ JWT กลับมา (expire 7 วัน)
- JWT เก็บใน localStorage ใช้ส่ง Authorization header ทุก request
- ถ้ามี JWT อยู่แล้ว (ยังไม่ expire) → ข้ามหน้า login ไปหน้า dashboard

### 5.2 Dashboard (Main View)

หน้าเดียว (single page) แสดง Scorecard table แบ่งเป็น **Section Cards** ตาม department:

**5.2.1 Section Header** — แถบสีตาม department พร้อม icon และชื่อ

**5.2.2 Metric Table** — แต่ละ section มี table columns:

| Column | Description | Editable By |
|---|---|---|
| Metric Name | ชื่อ metric + subtitle | Config (JSON) |
| Wk1–Wk4 | ข้อมูลสัปดาห์ที่ 1–4 | Owner / Lead |
| Remainder | วันที่เหลือของเดือน | Owner / Lead |
| Monthly Actual | **Auto-calculate** (sum Wk1–Wk4+Rem) | System |
| Monthly Target | เป้าหมายรายเดือน | Team Lead (inline edit) |
| Status | Dropdown สี 5 ระดับ | Owner / Lead |
| Owner | Badge ชื่อผู้รับผิดชอบ | Config (JSON) |
| Notes | Textarea สำหรับ context/plan | Owner / Lead |

**5.2.3 Week Header Labels** — แสดงช่วงวันที่จริง เช่น `[1-7]`, `[8-14]`, `[15-21]`, `[22-28]`, `[29-30]`

**5.2.4 Auto-Calculate Actual** — sum ของ Wk1–Wk4 + Remainder แสดงทศนิยม 1 ตำแหน่งถ้าไม่ใช่จำนวนเต็ม

### 5.3 Status System (Business Rule สำคัญ)

| Status | Color | Hex | Meaning |
|---|---|---|---|
| Green | เขียว | #00C853 | On track หรือ ahead of goal |
| Light Green | เขียวอ่อน | #C8FF00 | Behind เล็กน้อย แต่เชื่อว่าตามทัน |
| Yellow | เหลือง | #FFE600 | Behind + มีแผนแก้ไข |
| Light Red | แดงอ่อน | #FF6B6B | Behind + ยังไม่มีแผน |
| Red | แดง | #FF3B3B | ไม่มีทางตามทัน / miss target |

**Validation Rule:** Yellow + Notes ว่าง → warning "Yellow = ต้องเขียนแผนใน Notes!" ไม่ให้ save

### 5.4 Controls Bar (Sticky Top)

- **Month Navigation** — ปุ่ม ◀ ▶ (ย้อน 2 เดือน, ล่วงหน้า 2 เดือน)
- **Cadence Tag** — "Manual · Every Monday"
- **Last Updated** — timestamp ครั้งล่าสุดที่ save
- **Save Button** — กด save ด้วยมือ (ไม่มี auto-save)
- **Export Button** (CEO + Lead) — download JSON จากข้อมูลที่โหลดไว้แล้ว (client-side)
- **User Badge** — แสดงชื่อ + role ของ user ที่ login อยู่ + ปุ่ม Logout

### 5.5 Status Legend Bar

แถบแสดงคำอธิบายสีทั้ง 5 ระดับ อยู่ใต้ Controls Bar

---

## 6. Default Metrics (29 metrics, 6 sections)

### 6.1 Evergreen Metrics — Financial & Health

| # | Metric | Subtitle | Target | Owner |
|---|---|---|---|---|
| 1 | Total Ad Spend | ฿/month | ฿395K | CoS |
| 2 | Total Followers | All 3 brands | +850/mo | CoS |
| 3 | KANORI Gap | Onroll vs KANORI followers | Gap < 2K | CoS |

### 6.2 North Star Metrics — Monthly Priorities

| # | Metric | Subtitle | Target | Owner |
|---|---|---|---|---|
| 4 | TOFU CPM Avg | Awareness ads across brands | <฿15 | CoS |
| 5 | MOFU Engagement Rate | Avg ER across brands | > 5% | CoS |
| 6 | BOFU Conv Rate | DM/Click → Visit | > 3% | CoS |

### 6.3 Marketing — Bungkee | Social & Ads

| # | Metric | Subtitle | Target | Owner |
|---|---|---|---|---|
| 7 | Kinroll Posts | Total / month | 20 | Bungkee |
| 8 | Onroll Posts | Total / month | 20 | Bungkee |
| 9 | Kinroll ER | % | > 5% | Bungkee |
| 10 | Onroll ER | % | > 5% | Bungkee |
| 11 | KOT Score | Quality score | > 8 | Bungkee |
| 12 | Error Rate | % posts with errors | < 5% | Bungkee |

### 6.4 Production — Ning | Content & Video

| # | Metric | Subtitle | Target | Owner |
|---|---|---|---|---|
| 13 | Kinroll Reels | Video edits / month | 15–18 | Ning |
| 14 | Onroll Reels | Video edits / month | 20 | Ning |
| 15 | Avg View Duration (AVD) | % watched | > 50% | Ning |
| 16 | Retention Rate | % who watched to end | > 40% | Ning |
| 17 | Revision Rounds | Avg revisions per asset | ≤ 2 | Ning |
| 18 | Photo Sets | K:15-18 + O:20 / month | 35–38 | Ning |

### 6.5 Maki Baki — Bamm | Graphic + Menu

| # | Metric | Subtitle | Target | Owner |
|---|---|---|---|---|
| 19 | Maki Baki Assets | 4/week target | 16 | Bamm |
| 20 | Maki Baki ER | % | > 8% | Bamm |
| 21 | Follower Growth | Net new / month | +300 | Bamm |
| 22 | Revision Rounds | Avg per asset | ≤ 1.5 | Bamm |

### 6.6 KOL & Influencer — Bungkee

| # | Metric | Subtitle | Target | Owner |
|---|---|---|---|---|
| 23 | Kinroll KOL Outreach | Nano 1K–10K | 20+/mo | Bungkee |
| 24 | Onroll KOL Outreach | Nano 1K–10K | 15+/mo | Bungkee |
| 25 | Maki Baki KOL Outreach | Nano 1K–10K | 10+/mo | Bungkee |
| 26 | KOL Response Rate | % responded / contacted | > 30% | Bungkee |
| 27 | KOL Confirmation Rate | % confirmed / responded | > 40% | Bungkee |
| 28 | KOL Post Rate | % posted / confirmed | > 70% | Bungkee |
| 29 | Total KOL Reach | All brands / month | 900K+ | Bungkee |

---

## 7. User Flow

### 7.1 ต้นเดือน (Team Lead)

```
เลือกชื่อ → Dashboard → แก้ Monthly Target (inline edit) → Save
ถ้าต้องเพิ่ม/แก้ metric → แจ้ง admin แก้ config JSON แล้ว re-seed KV
```

### 7.2 ทุกวันจันทร์ (Member)

```
เลือกชื่อ → Dashboard → เห็น metric ที่ตัวเองเป็น Owner (highlight)
→ กรอก weekly data (Wk1/Wk2/Wk3/Wk4)
→ ดู Monthly Actual (auto-calculate)
→ เลือก Status → ถ้า Yellow → กรอก Notes
→ กด Save
```

### 7.3 Review Meeting (CEO)

```
เลือกชื่อ → Dashboard → Scan สี Status → เห็น Red/Yellow ทันที
→ อ่าน Notes ของ Yellow items → Export JSON ถ้าต้องการ
```

---

## 8. Technical Architecture

### 8.1 Stack Overview

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | Vanilla HTML + Tailwind CSS (CDN) + vanilla JS | Single page, no build step |
| Hosting (Frontend) | Cloudflare Pages | Static file serving, global CDN |
| Backend API | Cloudflare Workers (TypeScript) | Auth, data CRUD |
| Database | Cloudflare Workers KV | Key-value storage |
| Auth | Name-select + JWT (localStorage) | Session management |

### 8.2 Architecture Diagram

```
┌──────────────────────────────────────────┐
│              User Browser                 │
│  ┌──────────────────────────────────────┐│
│  │  Static HTML (Cloudflare Pages)      ││
│  │  - Login (name select dropdown)      ││
│  │  - Dashboard (scorecard table)       ││
│  │  - No build step, no framework       ││
│  └──────────────────┬───────────────────┘│
└─────────────────────┼────────────────────┘
                      │ fetch() calls
                      ▼
┌──────────────────────────────────────────┐
│        Cloudflare Workers (API)           │
│                                           │
│  POST /api/auth/login   → issue JWT       │
│  GET  /api/config       → sections+metrics│
│  GET  /api/data/:month  → month data      │
│  PUT  /api/data/:month  → save month data │
└──────────────────┬───────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│        Cloudflare Workers KV              │
│                                           │
│  "config:sections"  → JSON sections       │
│  "config:metrics"   → JSON metrics        │
│  "users"            → JSON user list      │
│  "data:2026-04"     → JSON month data     │
└──────────────────────────────────────────┘
```

### 8.3 KV Data Model

**Key: `config:sections`**
```json
[
  {
    "id": "evergreen",
    "name": "Evergreen Metrics — Financial & Health",
    "icon": "🌿",
    "color": "#0066FF",
    "headerColor": "#0052CC",
    "textColor": "white",
    "order": 1
  }
]
```

**Key: `config:metrics`**
```json
[
  {
    "id": "ev-adspend",
    "name": "Total Ad Spend",
    "subtitle": "฿/month",
    "sectionId": "evergreen",
    "target": "฿395K",
    "owner": "CoS",
    "order": 1
  }
]
```

**Key: `users`**
```json
[
  { "id": "ceo", "name": "CEO", "role": "ceo" },
  { "id": "lead-cos", "name": "CoS", "role": "lead" },
  { "id": "bungkee", "name": "Bungkee", "role": "member" },
  { "id": "ning", "name": "Ning", "role": "member" },
  { "id": "bamm", "name": "Bamm", "role": "member" }
]
```

**Key: `data:2026-04`**
```json
{
  "month": "2026-04",
  "lastUpdated": "2026-04-07T10:30:00Z",
  "entries": {
    "ev-adspend": {
      "weeklyData": { "w1": "95000", "w2": "102000", "w3": "", "w4": "", "rem": "" },
      "status": "lgreen",
      "notes": "Week 2 slightly over budget"
    }
  },
  "targets": {
    "ev-adspend": "฿395K"
  }
}
```

### 8.4 API Endpoints

**POST /api/auth/login**
```
Request:  { "userId": "bungkee" }
Response: { "token": "jwt...", "user": { "id": "bungkee", "name": "Bungkee", "role": "member" } }
```
No PIN. Just select name → get JWT. JWT payload: `userId`, `role`, `exp` (7 days).

**GET /api/config**
```
Response: { "sections": [...], "metrics": [...] }
```

**GET /api/data/:month**
```
Headers:  Authorization: Bearer <jwt>
Response: { "month": "2026-04", "entries": {...}, "targets": {...}, "lastUpdated": "..." }
```

**PUT /api/data/:month**
```
Headers:  Authorization: Bearer <jwt>
Request:  { "entries": {...}, "targets": {...} }
```
Workers ตรวจ role + owner ก่อน save:
- CEO → reject (read-only)
- Lead → save ได้ทุก metric + targets
- Member → save ได้เฉพาะ metric ที่ตัวเองเป็น owner (ไม่แก้ target ได้)

### 8.5 Security

| Concern | Solution |
|---|---|
| ไม่มี PIN = ใครก็ login ได้? | ใช่ — ยอมรับได้เพราะเป็นทีมภายใน 5 คน ไม่มีข้อมูลลับ |
| JWT ถูกขโมย | Low risk — internal tool, expire 7 days |
| Unauthorized writes | Server-side role + owner check ทุก PUT request |
| Data tampering | Server-side validation |
| CORS | ตั้ง ALLOWED_ORIGIN เฉพาะ domain ที่ deploy |

---

## 9. UI/UX Design

### 9.1 Design Style: "Retro-Pop Command Center"

| Element | Specification |
|---|---|
| Font (Display) | Nunito Black (900) |
| Font (Body) | Nunito SemiBold (600) |
| Font (Numbers) | JetBrains Mono Bold (700) |
| Background | Warm cream #FFF9E6 |
| Primary | Electric Blue #0066FF |
| Secondary | Electric Yellow #FFE600 |
| Dark/Border | Near-black #1A1A2E |
| Border Width | 3px solid |
| Box Shadow | 4-5px offset, solid black |
| Border Radius | 20-24px (cards), 30px (buttons/pills) |

### 9.2 Section Color Mapping

| Section | Background | Header | Text Color |
|---|---|---|---|
| Evergreen | #0066FF | #0052CC | White |
| North Star | #FF6B35 | #E05520 | White |
| Marketing | #B57BEE | #9A5FD4 | White |
| Production | #7FFFCE | #5FDDB0 | Dark (#1A1A2E) |
| Maki Baki | #FF8FAB | #F07090 | White |
| KOL | #7B5FFF | #5A3FD4 | White |

### 9.3 Responsive

Desktop only (>1024px). Table with horizontal scroll. ไม่ทำ mobile view ใน v1 — ทีมใช้คอม/แล็ปท็อปกรอกข้อมูล

---

## 10. Deployment

### 10.1 File Structure

```
ceo-scorecard/
├── src/                     # Frontend (static, no build)
│   ├── index.html           # Single page: login + dashboard
│   ├── app.js               # All JS: auth, fetch, render, save
│   └── style.css            # Custom styles (Tailwind via CDN)
├── worker/                  # Cloudflare Worker (API)
│   ├── src/
│   │   └── index.ts         # Single file: router + auth + data
│   └── wrangler.toml
├── tools/
│   └── seed-kv.sh           # Seed config + users to KV
├── spec.md
└── CLAUDE.md
```

### 10.2 Setup Steps

**Step 1: Create KV Namespace**
```bash
wrangler kv:namespace create "SCORECARD_KV"
wrangler kv:namespace create "SCORECARD_KV" --preview
```

**Step 2: Configure wrangler.toml**
```toml
name = "ceo-scorecard-api"
main = "worker/src/index.ts"
compatibility_date = "2026-04-01"

[vars]
JWT_SECRET = "change-this-to-random-string"
ALLOWED_ORIGIN = "https://ceo-scorecard.pages.dev"

[[kv_namespaces]]
binding = "SCORECARD_KV"
id = "your-kv-namespace-id"
preview_id = "your-preview-kv-namespace-id"
```

**Step 3: Seed Default Data**
```bash
bash tools/seed-kv.sh
```

**Step 4: Deploy**
```bash
# Worker
cd worker && wrangler deploy

# Frontend (Cloudflare Pages)
wrangler pages deploy src --project-name=ceo-scorecard
```

### 10.3 Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `JWT_SECRET` | Workers env | Sign/verify JWT |
| `ALLOWED_ORIGIN` | Workers env | CORS origin |

---

## 11. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Page Load Time | < 1 second (static HTML, no build) |
| API Response Time | < 200ms |
| Concurrent Users | 5 (internal team) |
| Browser Support | Chrome, Safari (latest) |
| Cost | Cloudflare Free tier |

---

## 12. Timeline

| Phase | Deliverable | Status |
|---|---|---|
| Phase 1 | Workers API (4 endpoints) + seed script | ✅ Complete |
| Phase 2 | Frontend HTML (login + dashboard + status + save) | ✅ Complete |
| Phase 3 | Deploy + test + fix | ✅ Complete |
| Phase 4 | Config Management & Bulk CSV | ✅ Complete |
| Phase 5 | AI Read API | ✅ Complete |
| **Total** | **Lean MVP + Features** | ✅ **All phases complete** |

### Phase 2 Enhancements (v1.1) — COMPLETED

| Feature | Description | Status |
|---|---|---|
| Week Headers | Labels moved to top of columns (Wk1, Wk2, etc.) | ✅ Complete |
| Status Colors | Colored dropdown with emoji options (Green, Yellow, Red) | ✅ Complete |
| Section Headers | Colorful headers by section icon (🌿 Evergreen=green, ⭐ North Star=gold, etc.) | ✅ Complete |
| CSV Export | Added alongside JSON export for spreadsheet compatibility | ✅ Complete |
| Trend Indicators | Week-over-week arrows (↑↓→) with color coding | ✅ Complete |
| Status Summary | Widget showing count of each status level | ✅ Complete |
| Historical Navigation | Limited to 6 months back, 2 months forward | ✅ Complete |
| Save Protection | Save button disabled for historical months | ✅ Complete |
| Webhook Endpoints | `/api/webhook/weekly-summary`, `/api/webhook/monday-reminder` | ✅ Complete |
| Config Tools | `tools/manage-config.py`, `tools/import-csv.py` for bulk operations | ✅ Complete |
| Owner Badge Colors | CEO=Purple, Lead=Blue, Member=Green with black text | ✅ Complete |
| Status Dropdown | Thai labels with colored backgrounds (-- เลือกสถานะ --) | ✅ Complete |
| Login UI | Name select dropdown with role badge | ✅ Complete |

**Production URL:** https://ceo-scorecard-v2.pages.dev

### Phase 4 (v1.2) — Config Management & Bulk CSV

| Feature | Description | Status |
|---|---|---|
| Config Modal UI | Team Lead can edit/delete sections and metrics via modal | ✅ Complete |
| PUT /api/config/metrics | Add/update metrics via API (Team Lead auth) | ✅ Complete |
| DELETE /api/config/metrics/:id | Delete metric via API (Team Lead auth) | ✅ Complete |
| PUT /api/config/sections | Add/update sections via API (Team Lead auth) | ✅ Complete |
| CSV Template Download | Download CSV template filtered by user's metrics | ✅ Complete |
| CSV Bulk Import | Upload CSV to bulk-update entries via PUT /api/data/:month | ✅ Complete |
| JWT Signature Fix | Fixed base64 decoding for HMAC-SHA256 signatures | ✅ Complete |

### Phase 5 (v1.3) — AI Read API

| Feature | Description | Status |
|---|---|---|
| GET /api/ai/snapshot | Read-only API for AI agents to fetch scorecard data | ✅ Complete |
| X-API-Key Auth | Separate from JWT, uses `AI_API_KEY` secret | ✅ Complete |
| Cache-Control | Returns `max-age=300` header to prevent polling | ✅ Complete |

#### AI Snapshot API

```
GET /api/ai/snapshot?month=2026-04
Headers: X-API-Key: <your-api-key>
```

Response format:
- Flat structure with sections and metrics
- Weekly data (w1-w4, rem) + calculated actual
- Status and notes for each metric

**Set API Key:** `wrangler secret put AI_API_KEY`

Read-only API ให้ AI agent/tool ดึงข้อมูล Scorecard ได้ โดยไม่ขัดกับ core philosophy ("Manual Entry is a Feature") เพราะ AI อ่านอย่างเดียว ไม่เขียน

**GET /api/ai/snapshot**

```
Headers:  X-API-Key: <ai-api-key>
Query:    ?month=2026-04  (optional, defaults to current month)
Response: {
  "month": "2026-04",
  "lastUpdated": "2026-04-07T10:30:00Z",
  "sections": [
    {
      "name": "Evergreen Metrics — Financial & Health",
      "metrics": [
        {
          "name": "Total Ad Spend",
          "subtitle": "฿/month",
          "owner": "CoS",
          "weekly": { "w1": "95000", "w2": "102000", "w3": "", "w4": "", "rem": "" },
          "actual": 197000,
          "target": "฿395K",
          "status": "lgreen",
          "notes": "Week 2 slightly over budget"
        }
      ]
    }
  ]
}
```

**Design decisions:**
- **Auth: API key** — ใช้ `AI_API_KEY` secret แยกจาก JWT (set via `wrangler secret put AI_API_KEY`)
- **Flat response** — รวม section + metric + entry data ใน object เดียว ไม่ต้อง cross-reference IDs เพื่อให้ LLM parse ง่าย
- **Read-only** — ไม่มี write endpoint สำหรับ AI, ห้ามเด็ดขาด
- **Rate limit** — ไม่ต้องทำใน v1 เพราะ Cloudflare free tier รองรับ 100K req/day แต่ใส่ `Cache-Control: max-age=300` header เพื่อป้องกัน polling ถี่เกินไป

**Implementation scope:**
- เพิ่ม 1 route ใน `worker/src/index.ts` (~30 lines handler + ~40 lines response shaping)
- เพิ่ม `AI_API_KEY` secret via `wrangler secret put`
- ไม่ต้องแก้ frontend, KV schema, หรือ seed script

---

## 13. Out of Scope (v1.0/v1.1)

- Settings UI panel (manage sections/metrics/users via KV CLI) — use `tools/manage-config.py`
- PIN / password authentication
- Auto-save (use explicit Save button)
- Mobile responsive / card view
- Historical trend charts / graphs
- LINE/Email notifications
- Multi-company support
- Audit log
- Drag-and-drop reordering
- Dark mode
- API integrations for **writing** data (ขัดกับ core philosophy — AI read API is allowed)

---

## 14. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| KV data loss | High | Weekly JSON export (manual) |
| ไม่มี PIN ใครก็เข้าได้ | Low | Internal tool 5 คน, ไม่มีข้อมูลลับ |
| Cloudflare free tier limit | Low | 100K req/day เพียงพอ |
| Member ไม่กรอกข้อมูล | High | Monday reminder (manual) |
| ต้องแก้ KPI config | Low | แก้ JSON + re-seed ใช้เวลา 2 นาที |
| AI API key leaked | Low | Key is read-only, rotate via `wrangler secret put AI_API_KEY` |
| AI agent polls too frequently | Low | Cache-Control header + Cloudflare free tier 100K req/day |

---

## Appendix: Status Decision Tree

```
ดู Monthly Actual vs Monthly Target
│
├─ Actual ≥ Target ──────────────────→ Green
│
├─ Actual < Target (เล็กน้อย)
│  └─ เชื่อว่าตามทันได้ ─────────────→ Light Green
│
├─ Actual < Target (ชัดเจน)
│  ├─ มีแผนแก้ไข ────────────────────→ Yellow (ต้องเขียน Notes)
│  ├─ ยังไม่มีแผน ───────────────────→ Light Red
│  └─ เป็นไปไม่ได้แล้ว ──────────────→ Red
```

## Appendix: Weekly Workflow

| Day | Who | Action |
|---|---|---|
| Monday AM | All Members | เลือกชื่อ → กรอกข้อมูลสัปดาห์ที่แล้ว → เลือก Status → เขียน Notes → Save |
| Monday PM | Team Lead | Review ข้อมูลทั้งหมด → ตรวจ Yellow items |
| Tuesday | CEO | Review Dashboard → เตรียม agenda สำหรับ weekly meeting |
| 1st of Month | Team Lead | แก้ Monthly Target (inline) → Save |
