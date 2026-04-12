# Workflow: Bulk Import Weekly Data

Import weekly scorecard data from CSV file.

## When to Use

- Initial data entry for a new month
- Recovery from data loss
- Bulk update multiple metrics at once
- Importing data from external spreadsheet

## Prerequisites

```bash
# Set environment variables
export CF_ACCOUNT_ID="your-account-id"
export CF_API_TOKEN="your-api-token"
export KV_NAMESPACE_ID="your-kv-namespace-id"
```

## CSV Format

```csv
metric_id,w1,w2,w3,w4,rem,status,notes
ev-adspend,95000,102000,,,,
mkt-kinroll-posts,5,5,5,,green,Posted on schedule
```

| Column | Description | Required |
|--------|-------------|----------|
| metric_id | Unique metric identifier | Yes |
| w1-w4 | Week 1-4 values | No |
| rem | Remainder days value | No |
| status | green/lgreen/yellow/lred/red | No |
| notes | Text notes | No |

### Generate Template

```bash
python tools/import-csv.py --template
```

This fetches current metric IDs and generates a template CSV.

## Commands

### Preview (Dry Run)

```bash
python tools/import-csv.py --file data.csv --month 2026-04 --dry-run
```

Shows what will be imported without making changes.

### Import Data

```bash
python tools/import-csv.py --file data.csv --month 2026-04
```

### Import Specific Month

```bash
python tools/import-csv.py --file april-data.csv --month 2026-04
```

## Workflow

1. **Generate template** (optional but recommended):
   ```bash
   python tools/import-csv.py --template > template.csv
   ```

2. **Fill in the CSV** with your data

3. **Preview before import**:
   ```bash
   python tools/import-csv.py --file data.csv --month 2026-04 --dry-run
   ```

4. **Import**:
   ```bash
   python tools/import-csv.py --file data.csv --month 2026-04
   ```

5. **Verify** in the dashboard

## Status Values

| Value | Status |
|-------|--------|
| green | On Track |
| lgreen | Slightly Behind |
| yellow | Behind + Plan (requires notes) |
| lred | Behind, No Plan |
| red | Missed Target |

## Notes

- Import merges with existing data (matching metrics are overwritten)
- Empty cells are skipped (existing data preserved)
- Yellow status without notes will trigger validation warning

## Common Issues

| Issue | Solution |
|-------|----------|
| "No valid entries found" | Check CSV format and metric_id column |
| "Invalid month format" | Use YYYY-MM format, e.g., 2026-04 |
| "CF_ACCOUNT_ID required" | Set environment variables first |
