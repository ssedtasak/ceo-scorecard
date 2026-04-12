#!/usr/bin/env python3
"""Tool: import-csv - Bulk import weekly data from CSV

Usage:
    python import-csv.py --file data.csv --month 2026-04
    python import-csv.py --file data.csv --month 2026-04 --dry-run
    python import-csv.py --template                    # Generate CSV template

CSV Format:
    metric_id,w1,w2,w3,w4,rem,status,notes
    ev-adspend,95000,102000,,,,
    mkt-kinroll-posts,5,5,5,,green,
"""

import os
import sys
import csv
import json
import argparse
import urllib.request
import urllib.error
from datetime import datetime

# Cloudflare API credentials
CF_ACCOUNT_ID = os.environ.get('CF_ACCOUNT_ID', '')
CF_API_TOKEN = os.environ.get('CF_API_TOKEN', '')
KV_NAMESPACE_ID = os.environ.get('KV_NAMESPACE_ID', '')
API_BASE = f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}"

def make_request(method, endpoint, data=None):
    """Make authenticated request to Cloudflare API."""
    url = f"{API_BASE}/{endpoint}"
    headers = {
        'Authorization': f'Bearer {CF_API_TOKEN}',
        'Content-Type': 'application/json'
    }
    
    body = json.dumps(data).encode('utf-8') if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        error_body = e.read().decode('utf-8')
        print(f"Error {e.code}: {error_body}", file=sys.stderr)
        sys.exit(1)

def get_kv_value(key):
    """Get value from Cloudflare KV."""
    result = make_request('GET', f'storage/kv/namespaces/{KV_NAMESPACE_ID}/values/{key}')
    if result.get('result'):
        return json.loads(result['result'])
    return None

def put_kv_value(key, value):
    """Put value into Cloudflare KV."""
    data = {'value': json.dumps(value)}
    result = make_request('PUT', f'storage/kv/namespaces/{KV_NAMESPACE_ID}/values/{key}', data)
    if not result.get('success'):
        print(f"✗ Failed to update {key}: {result}", file=sys.stderr)
        sys.exit(1)
    return result

def generate_template():
    """Generate a CSV template."""
    metrics = get_kv_value('config:metrics') or []
    
    print("metric_id,w1,w2,w3,w4,rem,status,notes")
    for m in sorted(metrics, key=lambda x: x.get('order', 0)):
        print(f"{m['id']},,,,,,")

def parse_csv(file_path):
    """Parse CSV and return entries."""
    entries = {}
    skipped = 0
    errors = []
    
    with open(file_path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        
        for row_num, row in enumerate(reader, start=2):
            metric_id = row.get('metric_id', '').strip()
            if not metric_id:
                errors.append(f"Row {row_num}: Missing metric_id")
                skipped += 1
                continue
            
            # Parse weekly data
            weekly_data = {
                'w1': row.get('w1', '').strip(),
                'w2': row.get('w2', '').strip(),
                'w3': row.get('w3', '').strip(),
                'w4': row.get('w4', '').strip(),
                'rem': row.get('rem', '').strip()
            }
            
            status = row.get('status', '').strip()
            notes = row.get('notes', '').strip()
            
            # Only include if there's data
            has_data = any(v for v in weekly_data.values()) or status or notes
            if has_data:
                entries[metric_id] = {
                    'weeklyData': weekly_data,
                    'status': status,
                    'notes': notes
                }
            else:
                skipped += 1
    
    return entries, errors

def preview_import(entries, month):
    """Preview what will be imported."""
    print(f"\n📋 Preview: {month}")
    print(f"Total entries to import: {len(entries)}")
    print()
    
    print(f"{'Metric ID':<30} {'W1':<10} {'W2':<10} {'W3':<10} {'W4':<10} {'Rem':<8} {'Status':<10}")
    print("-" * 100)
    
    for metric_id, data in sorted(entries.items()):
        wd = data['weeklyData']
        print(f"{metric_id:<30} {wd['w1'] or '-':<10} {wd['w2'] or '-':<10} {wd['w3'] or '-':<10} {wd['w4'] or '-':<10} {wd['rem'] or '-':<8} {data['status'] or '-':<10}")

def import_data(file_path, month, dry_run=False):
    """Import data from CSV."""
    entries, errors = parse_csv(file_path)
    
    if errors:
        print("⚠️  Warnings:")
        for err in errors[:10]:
            print(f"  - {err}")
        if len(errors) > 10:
            print(f"  ... and {len(errors) - 10} more")
        print()
    
    if not entries:
        print("✗ No valid entries found in CSV")
        sys.exit(1)
    
    preview_import(entries, month)
    
    if dry_run:
        print("\n🔍 Dry run - no changes made")
        return
    
    # Get existing data
    existing = get_kv_value(f'data:{month}') or {
        'month': month,
        'entries': {},
        'targets': {},
        'lastUpdated': None
    }
    
    # Merge entries (new values overwrite existing)
    existing_entries = existing.get('entries', {})
    merged_count = 0
    for metric_id, entry_data in entries.items():
        if metric_id in existing_entries:
            merged_count += 1
        existing_entries[metric_id] = entry_data
    
    existing['entries'] = existing_entries
    existing['lastUpdated'] = datetime.utcnow().isoformat() + 'Z'
    
    put_kv_value(f'data:{month}', existing)
    
    print(f"\n✓ Imported {len(entries)} entries ({merged_count} merged with existing)")
    print(f"✓ Updated data:{month}")

def main():
    parser = argparse.ArgumentParser(description='Bulk import weekly data from CSV')
    parser.add_argument('--file', '-f', help='CSV file to import')
    parser.add_argument('--month', '-m', help='Target month (YYYY-MM)')
    parser.add_argument('--dry-run', action='store_true', help='Preview without importing')
    parser.add_argument('--template', action='store_true', help='Generate CSV template')
    
    args = parser.parse_args()
    
    if args.template:
        generate_template()
        return
    
    if not args.file or not args.month:
        print("Error: --file and --month are required", file=sys.stderr)
        print("Example: python import-csv.py --file data.csv --month 2026-04", file=sys.stderr)
        sys.exit(1)
    
    # Validate month format
    try:
        year, mon = args.month.split('-')
        datetime(int(year), int(mon), 1)
    except:
        print(f"✗ Invalid month format: {args.month} (use YYYY-MM)", file=sys.stderr)
        sys.exit(1)
    
    # Check env vars
    if not CF_ACCOUNT_ID or not CF_API_TOKEN:
        print("✗ CF_ACCOUNT_ID and CF_API_TOKEN environment variables required", file=sys.stderr)
        sys.exit(1)
    
    import_data(args.file, args.month, args.dry_run)

if __name__ == '__main__':
    main()
