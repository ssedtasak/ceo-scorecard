# Repository Guidelines

CEO Scorecard is a weekly KPI tracking web app for 3 Thai F&B restaurant brands (Kinroll, Maki Baki, Onroll Nori). This guide covers development, deployment, and contribution standards.

## Project Structure

```
CEOdashboard/
├── src/                     # Frontend (Vanilla HTML + Tailwind CDN)
│   ├── index.html            # Single page: login + dashboard
│   ├── app.js                # All JS: auth, fetch, render, save
│   └── style.css             # Custom styles
├── worker/                  # Cloudflare Worker API (TypeScript)
│   ├── src/
│   │   └── index.ts          # Router, auth, CRUD endpoints
│   └── wrangler.toml         # Worker config + KV bindings
├── tools/
│   └── seed-kv.sh            # Seed config + users to KV
├── spec.md                   # Full PRD (source of truth)
└── CLAUDE.md                 # WAT framework instructions
```

## Development Commands

```bash
# Terminal 1: Worker (requires wrangler, uses remote KV)
cd worker && wrangler dev --port 8788 --remote

# Terminal 2: Frontend (static, no build step)
cd src && python3 -m http.server 3002
# Or: npx serve . -l 3002 (if port 3000/3001 free)

# Deploy Worker
cd worker && wrangler deploy

# Deploy Frontend (Cloudflare Pages)
wrangler pages deploy src --project-name=ceo-scorecard

# Set Worker secrets
wrangler secret put JWT_SECRET
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Vanilla HTML + Tailwind CSS (CDN) + vanilla JS |
| Backend | Cloudflare Workers (TypeScript) |
| Database | Cloudflare Workers KV |
| Auth | Name-select + JWT (7-day expiry) |
| Hosting | Cloudflare Pages + Workers |

## Coding Style

| Rule | Standard |
|------|----------|
| Indentation | 2 spaces |
| Functions/variables | camelCase |
| Components/files | kebab-case |
| Color values | Hex uppercase (#0066FF) |
| Font | JetBrains Mono for numbers, Nunito for text |

## Build & Deployment

1. **KV Namespace Setup** (one-time):
   ```bash
   wrangler kv namespace create SCORECARD_KV
   wrangler kv namespace create SCORECARD_KV --preview
   ```

2. **Get Namespace IDs**:
   ```bash
   wrangler kv namespace list
   ```
   Note the `id` (production) and preview namespace IDs.

3. **Configure `worker/wrangler.toml`** with your KV namespace IDs:
   ```toml
   [[kv_namespaces]]
   binding = "SCORECARD_KV"
   id = "your-production-id"
   preview_id = "your-preview-id"
   ```

4. **Seed data** (run from project root):
   ```bash
   bash tools/seed-kv.sh
   ```

5. **Deploy**:
   - Worker: `cd worker && wrangler deploy`
   - Frontend: `wrangler pages deploy src --project-name=ceo-scorecard`

## Testing Checklist

Before reporting completion:
- [ ] Frontend loads at `localhost:3002` (or your chosen port)
- [ ] Login with any user name works
- [ ] Dashboard renders all 6 sections with 29 metrics
- [ ] Weekly data entry saves correctly
- [ ] Status colors display correctly (5 levels)
- [ ] JWT persists across page refresh
- [ ] Worker API responds < 200ms

## Quick Test Commands

```bash
# Test config endpoint
curl http://localhost:8788/api/config

# Test login
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"userId":"bungkee"}'
```

## Git Conventions

- **Commits**: `feat:`, `fix:`, `chore:`, `docs:`, `style:`
- **Branches**: `main` for production
- **Never commit**: `.env`, secrets, `node_modules/`

## Key Principles

- **Manual Entry is a Feature**: No auto-fetch APIs. Metric owners must enter data manually.
- **Weekly Cadence**: Dashboard tracks week-to-week (Mon–Sun). Data entry every Monday.
- **Server-side Validation**: All role + owner checks happen in the Worker, never trust client.

## Tools & Workflows (WAT Framework)

This project uses the **WAT architecture** (Workflows, Agents, Tools) for maintainable task automation.

### Directory Layout

```
CEOdashboard/
├── .tmp/            # Temporary files (scraped data, intermediates). Regenerated as needed.
├── tools/           # Python scripts for deterministic execution
├── workflows/       # Markdown SOPs defining what to do and how
├── .env             # API keys and secrets (gitignored)
└── .env.example     # Template for environment variables
```

### How It Works

| Layer | Role |
|-------|------|
| **Workflows** | Markdown SOPs: objective, inputs, steps, outputs, edge cases |
| **Agents** | AI orchestrator: reads workflow, calls tools, handles errors |
| **Tools** | Python scripts: API calls, data transforms, file operations |

### Self-Improvement Loop

When a task fails or reveals a better approach:

1. **Identify** — What broke and why?
2. **Fix** — Update the tool script
3. **Verify** — Confirm the fix works
4. **Document** — Update the workflow with the new approach
5. **Resume** — Continue with a more robust system

### Creating New Workflows

```bash
# Use the template
cp workflows/_template.md workflows/[name].md
# Edit the workflow with your SOP
```

### Creating New Tools

Place Python scripts in `tools/` following this pattern:

```python
#!/usr/bin/env python3
"""Tool: [name]"""
import os
import sys

def main():
    # Read inputs from environment or arguments
    # Do one focused task
    # Output result or write to .tmp/
    pass

if __name__ == "__main__":
    main()
```

### Workflow Naming Convention

- `scrape_*.md` — Web scraping workflows
- `export_*.md` — Data export workflows
- `report_*.md` — Report generation workflows
- `analyze_*.md` — Analysis workflows
