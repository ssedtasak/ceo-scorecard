# Workflow: Manage Scorecard Metrics

Manage metrics configuration in Cloudflare KV.

## When to Use

- Add a new metric to the scorecard
- Update an existing metric's properties
- Delete a metric
- Reorder metrics within a section
- View current configuration

## Prerequisites

```bash
# Set environment variables
export CF_ACCOUNT_ID="your-account-id"
export CF_API_TOKEN="your-api-token"
export KV_NAMESPACE_ID="your-kv-namespace-id"
```

Get these from Cloudflare Dashboard:
- **Account ID**: Overview page of your Cloudflare account
- **API Token**: My Profile → API Tokens → Create Custom Token
- **KV Namespace ID**: Workers & Pages → KV → your namespace

## Commands

### List All Metrics

```bash
python tools/manage-config.py list
```

Shows all metrics with their section and owner.

### List All Sections

```bash
python tools/manage-config.py sections
```

### Export Full Configuration

```bash
python tools/manage-config.py export > config-backup.json
```

### Add a New Metric

```bash
python tools/manage-config.py add-metric '{"id": "new-metric", "name": "New Metric", "sectionId": "marketing", "target": "100", "owner": "Bungkee", "subtitle": "Optional subtitle"}'
```

### Update a Metric

```bash
python tools/manage-config.py update-metric <metric-id> '<json-updates>'
```

Example:
```bash
python tools/manage-config.py update-metric ev-adspend '{"target": "฿400K", "subtitle": "Updated subtitle"}'
```

### Delete a Metric

```bash
python tools/manage-config.py delete-metric <metric-id>
```

### Reorder a Metric

```bash
python tools/manage-config.py reorder <metric-id> <new-order>
```

Order is 1-based within each section.

Example:
```bash
# Move ev-adspend to position 2 within Evergreen section
python tools/manage-config.py reorder ev-adspend 2
```

## Metric JSON Schema

```json
{
  "id": "unique-id-kebab-case",
  "name": "Display Name",
  "subtitle": "Optional subtitle",
  "sectionId": "section-id",
  "target": "Target value",
  "owner": "Owner name",
  "order": 1
}
```

## Common Issues

| Issue | Solution |
|-------|----------|
| "CF_ACCOUNT_ID required" | Set the environment variable before running |
| "Metric ID already exists" | Use a unique ID or update existing metric |
| "Metric not found" | Check the exact ID with `list` command |
