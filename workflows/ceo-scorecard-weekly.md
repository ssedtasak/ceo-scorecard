# Workflow: CEO Scorecard Weekly Review

Weekly KPI review process for Monday meetings.

## Objective

Prepare weekly scorecard review for CEO meeting every Monday.

## Inputs

- Current month scorecard data (from Cloudflare KV)
- Previous week entries

## Steps

1. **Fetch current data**
   - GET /api/data/:month
   - Verify all 29 metrics have entries

2. **Identify attention items**
   - Filter for Red/Light Red status
   - Flag Yellow status without notes

3. **Generate summary**
   - Count metrics by status
   - List items needing CEO attention

4. **Export JSON** (optional)
   - CEO/Lead can export for offline review

## Outputs

- Summary of Red/Yellow items
- List of metrics pending data entry
- Action items for next week

## Edge Cases

- Missing data → flag which metrics not entered
- No entries yet → prompt team to enter data
- Historical month → allow read-only access
