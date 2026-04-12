# Agent Instructions

You're working on **CEO Scorecard** — a weekly KPI tracking web app for 3 Thai F&B restaurant brands (Kinroll, Maki Baki, Onroll Nori).

This repo combines two frameworks:
- **WAT**: Workflows, Agents, Tools for task automation
- **Agent Skills**: Production-grade engineering skills for consistent code quality

---

## Project Context

| Item | Detail |
|------|--------|
| **Product** | CEO Scorecard v1.0 (Lean MVP) |
| **Brands** | Kinroll (5 สาขา), Maki Baki (1 สาขา), Onroll Nori (2 สาขา) |
| **Users** | CEO (Arm), Team Leads, Members (Bungkee, Ning, Bamm) |
| **Philosophy** | Manual Entry is a Feature — no auto-fetch APIs |

---

## Architecture Overview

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
├── tools/                   # Python scripts for automation
├── workflows/               # Markdown SOPs (WAT framework)
├── skills/                  # Agent Skills (symlinked to ~/.factory/agent-skills/skills)
├── spec.md                  # Full PRD (source of truth)
├── CLAUDE.md                # WAT framework instructions
├── AGENTS.md                # This file
└── .tmp/                    # Temporary files (regenerated as needed)
```

---

## Skill-Driven Execution Model

This project uses **agent-skills** for engineering discipline. Skills are loaded from `skills/` (symlinked to `~/.factory/agent-skills/skills`).

### Core Rules

1. **Check for matching skill first** — Before any implementation, determine if a skill applies
2. **Invoke skill via `Skill` tool** — Use the skill tool with the skill name
3. **Follow skill exactly** — Don't partially apply; complete all steps
4. **Verify before moving on** — Each skill has exit criteria

### Intent → Skill Mapping

| User Intent | Skill(s) to Invoke |
|-------------|-------------------|
| New feature / functionality | `spec-driven-development` → `incremental-implementation` |
| Planning / task breakdown | `planning-and-task-breakdown` |
| Bug / failure / error | `debugging-and-error-recovery` |
| Code review | `code-review-and-quality` |
| Refactoring / simplification | `code-simplification` |
| API design | `api-and-interface-design` |
| Frontend / UI work | `frontend-ui-engineering` |
| Browser testing / debugging | `browser-testing-with-devtools` |
| Security concerns | `security-and-hardening` |
| Performance issues | `performance-optimization` |
| Git workflow | `git-workflow-and-versioning` |
| Deployment | `shipping-and-launch` |

### Lifecycle Mapping

For every request, follow this lifecycle:

```
DEFINE  →  spec-driven-development
PLAN    →  planning-and-task-breakdown
BUILD   →  incremental-implementation + test-driven-development
VERIFY  →  debugging-and-error-recovery
REVIEW  →  code-review-and-quality
SHIP    →  shipping-and-launch
```

### Anti-Rationalization

Ignore these incorrect thoughts:
- "This is too small for a skill"
- "I can just quickly implement this"
- "I'll gather context first"

Correct behavior: **Always check for and use skills first.**

---

## WAT Framework (Workflows & Tools)

### How It Works

| Layer | Role |
|-------|------|
| **Workflows** | Markdown SOPs in `workflows/`: objective, inputs, steps, edge cases |
| **Agents** | AI orchestrator: reads workflow, calls tools, handles errors |
| **Tools** | Python scripts in `tools/`: API calls, data transforms, file ops |

### Workflow Naming Convention

- `scrape_*.md` — Web scraping workflows
- `export_*.md` — Data export workflows
- `report_*.md` — Report generation workflows
- `analyze_*.md` — Analysis workflows

### Creating New Tools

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

---

## Development Commands

```bash
# Worker (requires wrangler, uses remote KV)
cd worker && wrangler dev --port 8788 --remote

# Frontend (static, no build step)
cd src && python3 -m http.server 3002

# Deploy Worker
cd worker && wrangler deploy

# Deploy Frontend
wrangler pages deploy src --project-name=ceo-scorecard

# Set secrets
wrangler secret put JWT_SECRET
wrangler secret put AI_API_KEY  # for Phase 4 AI Read API
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Vanilla HTML + Tailwind CSS (CDN) + vanilla JS |
| Backend | Cloudflare Workers (TypeScript) |
| Database | Cloudflare Workers KV |
| Auth | Name-select + JWT (7-day expiry) |
| Hosting | Cloudflare Pages + Workers |

---

## Coding Style

| Rule | Standard |
|------|----------|
| Indentation | 2 spaces |
| Functions/variables | camelCase |
| Components/files | kebab-case |
| Color values | Hex uppercase (#0066FF) |
| Font | JetBrains Mono for numbers, Nunito for text |

---

## Testing Checklist

Before reporting completion:
- [ ] Frontend loads at `localhost:3002`
- [ ] Login with any user name works
- [ ] Dashboard renders all 6 sections with 29 metrics
- [ ] Weekly data entry saves correctly
- [ ] Status colors display correctly (5 levels)
- [ ] JWT persists across page refresh
- [ ] Worker API responds < 200ms

---

## Quick Test Commands

```bash
# Test config endpoint
curl http://localhost:8788/api/config

# Test login
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"userId":"bungkee"}'
```

---

## Git Conventions

| Type | Prefix |
|------|--------|
| Features | `feat:` |
| Bug fixes | `fix:` |
| Chores | `chore:` |
| Documentation | `docs:` |
| Styles | `style:` |

- **Branches**: `main` for production
- **Never commit**: `.env`, secrets, `node_modules/`

---

## Key Principles

1. **Manual Entry is a Feature** — No auto-fetch APIs. Metric owners must enter data manually.
2. **Weekly Cadence** — Dashboard tracks Mon–Sun. Data entry every Monday.
3. **Server-side Validation** — All role + owner checks happen in the Worker, never trust client.
4. **Local files are transient** — Deliverables go to cloud services. `.tmp/` is disposable.

---

## Available Skills

Skills are in `skills/` (22 total):

| Category | Skills |
|----------|--------|
| Define | `idea-refine`, `spec-driven-development` |
| Plan | `planning-and-task-breakdown` |
| Build | `incremental-implementation`, `test-driven-development`, `context-engineering`, `source-driven-development`, `frontend-ui-engineering`, `api-and-interface-design` |
| Verify | `browser-testing-with-devtools`, `debugging-and-error-recovery` |
| Review | `code-review-and-quality`, `code-simplification`, `security-and-hardening`, `performance-optimization` |
| Ship | `git-workflow-and-versioning`, `ci-cd-and-automation`, `deprecation-and-migration`, `documentation-and-adrs`, `shipping-and-launch` |

---

## Self-Improvement Loop

When a task fails or reveals a better approach:

1. **Identify** — What broke and why?
2. **Fix** — Update the tool or skill
3. **Verify** — Confirm the fix works
4. **Document** — Update the workflow with the new approach
5. **Resume** — Continue with a more robust system





