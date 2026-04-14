#!/bin/bash
# Seed KV script for CEO Scorecard
# Usage: bash tools/seed-kv.sh
#
# NOTE: Run this from the project root, not from the worker directory.
# Use --remote flag to seed production KV, otherwise seeds preview (local dev)

set -e

# KV Namespace IDs (from wrangler.toml)
NAMESPACE_ID="d413d8f613514d798a6b32932bfce9da"
PREVIEW_ID="b7415c9843b144d8b31731ce9e9e3cf3"

# Determine which namespace to use and whether to use --remote
TARGET_NAMESPACE="${1:-preview}"
REMOTE_FLAG=""

if [ "$TARGET_NAMESPACE" = "prod" ] || [ "$TARGET_NAMESPACE" = "production" ]; then
  echo "🎯 Seeding PRODUCTION namespace..."
  SEED_NAMESPACE="$NAMESPACE_ID"
  REMOTE_FLAG="--remote"
elif [ "$TARGET_NAMESPACE" = "preview" ]; then
  echo "🔍 Seeding PREVIEW namespace..."
  SEED_NAMESPACE="$PREVIEW_ID"
else
  echo "Usage: bash tools/seed-kv.sh [preview|prod]"
  exit 1
fi

echo "🚀 Seeding CEO Scorecard KV data..."

# --- USERS ---
echo "📝 Seeding users..."
cat << 'USERSEOF' > /tmp/ceo_users.json
[
  { "id": "ceo", "name": "CEO (Arm)", "role": "ceo", "pin": "1111" },
  { "id": "lead-cos", "name": "CoS", "role": "lead", "pin": "2222" },
  { "id": "bungkee", "name": "Bungkee", "role": "member", "pin": "3333" },
  { "id": "ning", "name": "Ning", "role": "member", "pin": "4444" },
  { "id": "bamm", "name": "Bamm", "role": "member", "pin": "5555" }
]
USERSEOF
wrangler kv key put "users" --namespace-id "$SEED_NAMESPACE" $REMOTE_FLAG --path /tmp/ceo_users.json
echo "   ✅ users key seeded (with PINs)"

# --- SECTIONS ---
echo "📝 Seeding sections..."
cat << 'SECTEOF' > /tmp/ceo_sections.json
[
  { "id": "evergreen", "name": "Evergreen Metrics — Financial & Health", "icon": "🌿", "color": "#0066FF", "headerColor": "#0052CC", "textColor": "white", "order": 1 },
  { "id": "northstar", "name": "North Star Metrics — Monthly Priorities", "icon": "⭐", "color": "#FF6B35", "headerColor": "#E05520", "textColor": "white", "order": 2 },
  { "id": "focus", "name": "Focus Metrics — Weekly Priorities", "icon": "🎯", "color": "#FF3366", "headerColor": "#CC1144", "textColor": "white", "order": 3 },
  { "id": "marketing", "name": "Marketing — Bungkee", "icon": "📢", "color": "#B57BEE", "headerColor": "#9A5FD4", "textColor": "white", "order": 4 },
  { "id": "production", "name": "Production — Ning", "icon": "🎬", "color": "#7FFFCE", "headerColor": "#5FDDB0", "textColor": "#1A1A2E", "order": 5 },
  { "id": "makibaki", "name": "Maki Baki — Bamm", "icon": "🎨", "color": "#FF8FAB", "headerColor": "#F07090", "textColor": "white", "order": 6 },
  { "id": "kol", "name": "KOL & Influencer — Bungkee", "icon": "🤝", "color": "#7B5FFF", "headerColor": "#5A3FD4", "textColor": "white", "order": 7 }
]
SECTEOF
wrangler kv key put "config:sections" --namespace-id "$SEED_NAMESPACE" $REMOTE_FLAG --path /tmp/ceo_sections.json
echo "   ✅ config:sections key seeded (7 sections incl. Focus)"

# --- METRICS (31 total: Evergreen 2, Northstar 3, Focus 5, Marketing 6, Production 6, Maki Baki 4, KOL 7) ---
echo "📝 Seeding metrics..."
cat << 'METRICSEOF' > /tmp/ceo_metrics.json
[
  { "id": "ev-adspend", "name": "Total Ad Spend", "subtitle": "฿/month", "sectionId": "evergreen", "target": "฿395K", "owner": "CoS", "order": 1 },
  { "id": "ev-followers", "name": "Total Followers", "subtitle": "All 3 brands", "sectionId": "evergreen", "target": "+850/mo", "owner": "CoS", "order": 2 },
  { "id": "ns-tofu-cpm", "name": "TOFU CPM Avg", "subtitle": "Awareness ads across brands", "sectionId": "northstar", "target": "<฿15", "owner": "CoS", "order": 1 },
  { "id": "ns-mofu-er", "name": "MOFU Engagement Rate", "subtitle": "Avg ER across brands", "sectionId": "northstar", "target": "> 5%", "owner": "CoS", "order": 2 },
  { "id": "ns-bofu-conv", "name": "BOFU Conv Rate", "subtitle": "DM/Click → Visit", "sectionId": "northstar", "target": "> 3%", "owner": "CoS", "order": 3 },
  { "id": "focus-1", "name": "Focus Metric 1", "subtitle": "TBD", "sectionId": "focus", "target": "TBD", "owner": "CoS", "order": 1 },
  { "id": "focus-2", "name": "Focus Metric 2", "subtitle": "TBD", "sectionId": "focus", "target": "TBD", "owner": "CoS", "order": 2 },
  { "id": "focus-3", "name": "Focus Metric 3", "subtitle": "TBD", "sectionId": "focus", "target": "TBD", "owner": "CoS", "order": 3 },
  { "id": "focus-4", "name": "Focus Metric 4", "subtitle": "TBD", "sectionId": "focus", "target": "TBD", "owner": "CoS", "order": 4 },
  { "id": "focus-5", "name": "Focus Metric 5", "subtitle": "TBD", "sectionId": "focus", "target": "TBD", "owner": "CoS", "order": 5 },
  { "id": "mkt-kinroll-posts", "name": "Kinroll Posts", "subtitle": "Total / month", "sectionId": "marketing", "target": "20", "owner": "Bungkee", "order": 1 },
  { "id": "mkt-onroll-posts", "name": "Onroll Posts", "subtitle": "Total / month", "sectionId": "marketing", "target": "20", "owner": "Bungkee", "order": 2 },
  { "id": "mkt-kinroll-er", "name": "Kinroll ER", "subtitle": "%", "sectionId": "marketing", "target": "> 5%", "owner": "Bungkee", "order": 3 },
  { "id": "mkt-onroll-er", "name": "Onroll ER", "subtitle": "%", "sectionId": "marketing", "target": "> 5%", "owner": "Bungkee", "order": 4 },
  { "id": "mkt-kot", "name": "KOT Score", "subtitle": "Quality score", "sectionId": "marketing", "target": "> 8", "owner": "Bungkee", "order": 5 },
  { "id": "mkt-error-rate", "name": "Error Rate", "subtitle": "% posts with errors", "sectionId": "marketing", "target": "< 5%", "owner": "Bungkee", "order": 6 },
  { "id": "prd-kinroll-reels", "name": "Kinroll Reels", "subtitle": "Video edits / month", "sectionId": "production", "target": "15–18", "owner": "Ning", "order": 1 },
  { "id": "prd-onroll-reels", "name": "Onroll Reels", "subtitle": "Video edits / month", "sectionId": "production", "target": "20", "owner": "Ning", "order": 2 },
  { "id": "prd-avd", "name": "Avg View Duration (AVD)", "subtitle": "% watched", "sectionId": "production", "target": "> 50%", "owner": "Ning", "order": 3 },
  { "id": "prd-retention", "name": "Retention Rate", "subtitle": "% who watched to end", "sectionId": "production", "target": "> 40%", "owner": "Ning", "order": 4 },
  { "id": "prd-revision", "name": "Revision Rounds", "subtitle": "Avg revisions per asset", "sectionId": "production", "target": "≤ 2", "owner": "Ning", "order": 5 },
  { "id": "prd-photosets", "name": "Photo Sets", "subtitle": "K:15-18 + O:20 / month", "sectionId": "production", "target": "35–38", "owner": "Ning", "order": 6 },
  { "id": "mb-assets", "name": "Maki Baki Assets", "subtitle": "4/week target", "sectionId": "makibaki", "target": "16", "owner": "Bamm", "order": 1 },
  { "id": "mb-er", "name": "Maki Baki ER", "subtitle": "%", "sectionId": "makibaki", "target": "> 8%", "owner": "Bamm", "order": 2 },
  { "id": "mb-growth", "name": "Follower Growth", "subtitle": "Net new / month", "sectionId": "makibaki", "target": "+300", "owner": "Bamm", "order": 3 },
  { "id": "mb-revision", "name": "Revision Rounds", "subtitle": "Avg per asset", "sectionId": "makibaki", "target": "≤ 1.5", "owner": "Bamm", "order": 4 },
  { "id": "kol-kinroll", "name": "Kinroll KOL Outreach", "subtitle": "Nano 1K–10K", "sectionId": "kol", "target": "20+/mo", "owner": "Bungkee", "order": 1 },
  { "id": "kol-onroll", "name": "Onroll KOL Outreach", "subtitle": "Nano 1K–10K", "sectionId": "kol", "target": "15+/mo", "owner": "Bungkee", "order": 2 },
  { "id": "kol-maki", "name": "Maki Baki KOL Outreach", "subtitle": "Nano 1K–10K", "sectionId": "kol", "target": "10+/mo", "owner": "Bungkee", "order": 3 },
  { "id": "kol-response", "name": "KOL Response Rate", "subtitle": "% responded / contacted", "sectionId": "kol", "target": "> 30%", "owner": "Bungkee", "order": 4 },
  { "id": "kol-confirm", "name": "KOL Confirmation Rate", "subtitle": "% confirmed / responded", "sectionId": "kol", "target": "> 40%", "owner": "Bungkee", "order": 5 },
  { "id": "kol-post", "name": "KOL Post Rate", "subtitle": "% posted / confirmed", "sectionId": "kol", "target": "> 70%", "owner": "Bungkee", "order": 6 },
  { "id": "kol-reach", "name": "Total KOL Reach", "subtitle": "All brands / month", "sectionId": "kol", "target": "900K+", "owner": "Bungkee", "order": 7 }
]
METRICSEOF
wrangler kv key put "config:metrics" --namespace-id "$SEED_NAMESPACE" $REMOTE_FLAG --path /tmp/ceo_metrics.json
echo "   ✅ config:metrics key seeded (31 metrics incl. Focus 5)"

# --- Cleanup temp files ---
rm -f /tmp/ceo_users.json /tmp/ceo_sections.json /tmp/ceo_metrics.json

echo ""
echo "✅ Seed complete! All KV keys created."
echo ""
echo "Next steps:"
echo "1. Run: cd worker && wrangler dev --port 8788"
echo "2. In another terminal: npx serve src -l 3000"
echo "3. Visit: http://localhost:3000"
