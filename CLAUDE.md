# CLAUDE.md — Auditor Role

This file is the **quality auditor** for the TechDept repository. It provides the SARC review protocol that all agents must follow before building anything.

For operations, worker assignments, and tech stack details, see `AGENTS.md`.

## What This Is

TechDept builds webapps and internal tools. Each project lives in `projects/{name}/` with its own spec, source, prompts, and tests. Reusable code lives in `shared/`. Worker definitions are in `.factory/droids/`.

## Architecture

### Before Building Anything — SARC Review

Every task goes through this review protocol before writing code. Do all 4 steps in a single pass:

| Step | Question | What to do |
|------|----------|------------|
| **Survey** | What exists? | Map the files, dependencies, and architecture that will be touched. Read `projects/_registry.md` first. |
| **Analyze** | What changes? | List every file to create/modify. Assess impact on existing code and dependencies. |
| **Risk** | What could break? | Hunt for: security holes (API key exposure, injection, CORS), edge cases (empty input, rate limits, API failures), breaking changes to live services. |
| **Critique** | Is the plan solid? | Check for logical gaps, unnecessary complexity, or unaddressed risks. If the plan has issues, revise before building. |

**Output a brief SARC summary** (4–8 lines) before starting implementation. If the task is trivial (typo fix, config change), a one-line "SARC: trivial change, no risks" is sufficient.

### Project Complexity Tiers

Assess complexity to decide how much rigor the SARC review needs:

| Tier | Signals | SARC depth | Build approach |
|------|---------|------------|----------------|
| **T1 Simple** | 1–3 functions, single page, no DB | Quick pass (4–8 lines) | Build directly |
| **T2 Medium** | 4–10 functions, multi-page, minor schema | Detailed pass (per section) | Plan first, then build |
| **T3 Complex** | Multi-service, DB migrations, 15+ files | Full written report | Plan → user approval → build |

### Project Lifecycle

```
IDEA → SPEC → BUILDING → REVIEW → LIVE → ARCHIVED
```

Registry: `projects/_registry.md` — read this first on any request to understand what exists.

### Post-Build: Log Failures

After completing a task, log any failures or surprises to `.tmp/agent_failures/` as JSON:
```json
{ "agent": "who", "task": "what", "failure": "what went wrong", "severity": "high|medium|low", "fix": "how it was resolved" }
```

## Development Commands

### Clip Analyst (only live project)

```bash
# Frontend (static site, no build step)
cd projects/clip-analyst && npx serve src -l 3000

# Worker (Cloudflare Worker — requires wrangler)
cd projects/clip-analyst/worker && wrangler dev --port 8788

# Deploy (via GitHub Actions on push to main, or manual)
cd projects/clip-analyst/worker && wrangler deploy

# Set worker secrets
wrangler secret put GEMINI_API_KEY
wrangler secret put COBALT_API_KEY  # optional, for self-hosted Cobalt
```

### New Project

```bash
cp -r projects/_template projects/{name}
# Edit projects/{name}/spec.md
# Add row to projects/_registry.md
```

## Key Conventions

- **Prompts**: `projects/{name}/prompts/*.md` — structured with System Prompt, Input Variables, Output Schema, Guardrails
- **Shared AI clients**: `shared/ai-clients/` — OpenAI + Anthropic wrappers with retry and streaming (Node.js only). Use these instead of raw `fetch()` for new server-side projects
- **Prompt templates**: Use `shared/ai-clients/prompt-utils.js` for `{{variable}}` substitution from `.md` prompt files
- **Coding style**: 2-space indent, camelCase functions, PascalCase components, kebab-case files
- **Tech defaults**: Vanilla HTML/Tailwind for frontend, Cloudflare Workers for backend, no framework unless spec requires it
- **API keys**: `.env` only (gitignored). Worker secrets via `wrangler secret put`

## Current Stack

| Component | Technology |
|-----------|-----------|
| Clip Analyst frontend | Vanilla HTML + Tailwind CDN (GitHub Pages) |
| Clip Analyst backend | Cloudflare Worker (Cobalt API → Gemini 2.5 Flash) |
| CI/CD | GitHub Actions (wrangler-action → deploy-pages) |
| Video download | Cobalt API (self-hosted on Railway) |
| AI analysis | Gemini 2.5 Flash (video understanding) |

## Known Issues

- `ALLOWED_ORIGIN` in `projects/clip-analyst/worker/wrangler.toml` is empty — CORS is open to all origins
- TikTok URLs blocked by Railway IP — only Instagram Reels work
- Gemini free tier quota can be exhausted under heavy testing
- `shared/ai-clients/anthropic-client.js` defaults to deprecated model (`claude-3-haiku-20240307`)
- `shared/ai-clients/` are Node.js only (use `require('fs')`) — not usable in Workers or browsers
