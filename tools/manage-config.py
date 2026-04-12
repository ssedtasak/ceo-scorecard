#!/usr/bin/env python3
"""Tool: manage-config - Manage scorecard metrics and sections configuration

Usage:
    python manage-config.py list                    # List current config
    python manage-config.py add-metric <json>        # Add a new metric
    python manage-config.py update-metric <id> <json>  # Update a metric
    python manage-config.py delete-metric <id>       # Delete a metric
    python manage-config.py reorder <metric-id> <new-order>  # Reorder a metric
    python manage-config.py add-section <json>       # Add a new section
    python manage-config.py export                   # Export current config as JSON
"""

import os
import sys
import json
import argparse

# Cloudflare API credentials (from environment)
CF_ACCOUNT_ID = os.environ.get('CF_ACCOUNT_ID', '')
CF_API_TOKEN = os.environ.get('CF_API_TOKEN', '')
KV_NAMESPACE_ID = os.environ.get('KV_NAMESPACE_ID', '')

BASE_URL = f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}"

def make_request(method, endpoint, data=None):
    """Make authenticated request to Cloudflare API."""
    import urllib.request
    import urllib.error
    
    url = f"{BASE_URL}/{endpoint}"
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
    data = {
        'value': json.dumps(value)
    }
    result = make_request('PUT', f'storage/kv/namespaces/{KV_NAMESPACE_ID}/values/{key}', data)
    if result.get('success'):
        print(f"✓ Updated {key}")
    else:
        print(f"✗ Failed to update {key}", file=sys.stderr)
        sys.exit(1)
    return result

def list_metrics():
    """List all metrics."""
    metrics = get_kv_value('config:metrics') or []
    sections = get_kv_value('config:sections') or []
    
    section_map = {s['id']: s['name'].split(' — ')[0] for s in sections}
    
    print(f"\n📊 Total Metrics: {len(metrics)}\n")
    print(f"{'ID':<25} {'Name':<30} {'Section':<20} {'Owner':<10}")
    print("-" * 90)
    
    for m in sorted(metrics, key=lambda x: (x.get('sectionId', ''), x.get('order', 0))):
        section_name = section_map.get(m.get('sectionId', ''), 'Unknown')
        print(f"{m.get('id', ''):<25} {m.get('name', ''):<30} {section_name:<20} {m.get('owner', ''):<10}")

def list_sections():
    """List all sections."""
    sections = get_kv_value('config:sections') or []
    
    print(f"\n📁 Total Sections: {len(sections)}\n")
    print(f"{'ID':<20} {'Name':<40} {'Order':<8} {'Color':<10}")
    print("-" * 80)
    
    for s in sorted(sections, key=lambda x: x.get('order', 0)):
        print(f"{s.get('id', ''):<20} {s.get('name', ''):<40} {s.get('order', 0):<8} {s.get('color', ''):<10}")

def add_metric(json_str):
    """Add a new metric."""
    try:
        metric = json.loads(json_str)
    except json.JSONDecodeError:
        print("✗ Invalid JSON. Example:", file=sys.stderr)
        print('  {"id": "new-metric", "name": "New Metric", "sectionId": "marketing", "target": "100", "owner": "Bungkee"}', file=sys.stderr)
        sys.exit(1)
    
    # Validate required fields
    required = ['id', 'name', 'sectionId', 'owner']
    for field in required:
        if field not in metric:
            print(f"✗ Missing required field: {field}", file=sys.stderr)
            sys.exit(1)
    
    metrics = get_kv_value('config:metrics') or []
    
    # Check for duplicate ID
    if any(m['id'] == metric['id'] for m in metrics):
        print(f"✗ Metric ID '{metric['id']}' already exists", file=sys.stderr)
        sys.exit(1)
    
    # Set default order to end of section
    section_metrics = [m for m in metrics if m.get('sectionId') == metric['sectionId']]
    metric['order'] = metric.get('order', max([m.get('order', 0) for m in section_metrics], default=0) + 1)
    
    metrics.append(metric)
    put_kv_value('config:metrics', metrics)
    print(f"✓ Added metric '{metric['id']}'")

def update_metric(metric_id, json_str):
    """Update an existing metric."""
    try:
        updates = json.loads(json_str)
    except json.JSONDecodeError:
        print("✗ Invalid JSON", file=sys.stderr)
        sys.exit(1)
    
    metrics = get_kv_value('config:metrics') or []
    
    found = False
    for i, m in enumerate(metrics):
        if m['id'] == metric_id:
            metrics[i].update(updates)
            found = True
            break
    
    if not found:
        print(f"✗ Metric '{metric_id}' not found", file=sys.stderr)
        sys.exit(1)
    
    put_kv_value('config:metrics', metrics)
    print(f"✓ Updated metric '{metric_id}'")

def delete_metric(metric_id):
    """Delete a metric."""
    metrics = get_kv_value('config:metrics') or []
    
    original_len = len(metrics)
    metrics = [m for m in metrics if m['id'] != metric_id]
    
    if len(metrics) == original_len:
        print(f"✗ Metric '{metric_id}' not found", file=sys.stderr)
        sys.exit(1)
    
    put_kv_value('config:metrics', metrics)
    print(f"✓ Deleted metric '{metric_id}'")

def reorder_metric(metric_id, new_order):
    """Reorder a metric within its section."""
    new_order = int(new_order)
    metrics = get_kv_value('config:metrics') or []
    
    # Find the metric
    metric = None
    for m in metrics:
        if m['id'] == metric_id:
            metric = m
            break
    
    if not metric:
        print(f"✗ Metric '{metric_id}' not found", file=sys.stderr)
        sys.exit(1)
    
    section_id = metric.get('sectionId')
    section_metrics = sorted([m for m in metrics if m.get('sectionId') == section_id], 
                             key=lambda x: x.get('order', 0))
    
    # Remove from current position
    section_metrics = [m for m in section_metrics if m['id'] != metric_id]
    
    # Insert at new position
    new_order = max(0, min(new_order, len(section_metrics)))
    section_metrics.insert(new_order, metric)
    
    # Update order for all section metrics
    for i, m in enumerate(section_metrics):
        for sm in metrics:
            if sm['id'] == m['id']:
                sm['order'] = i + 1
                break
    
    put_kv_value('config:metrics', metrics)
    print(f"✓ Reordered metric '{metric_id}' to position {new_order + 1}")

def export_config():
    """Export full configuration as JSON."""
    config = {
        'sections': get_kv_value('config:sections') or [],
        'metrics': get_kv_value('config:metrics') or [],
        'users': get_kv_value('users') or []
    }
    print(json.dumps(config, indent=2, ensure_ascii=False))

def main():
    parser = argparse.ArgumentParser(description='Manage CEO Scorecard configuration')
    subparsers = parser.add_subparsers(dest='command', help='Commands')
    
    subparsers.add_parser('list', help='List all metrics and sections')
    subparsers.add_parser('sections', help='List all sections')
    subparsers.add_parser('export', help='Export full config as JSON')
    
    add_parser = subparsers.add_parser('add-metric', help='Add a new metric')
    add_parser.add_argument('json', help='Metric JSON')
    
    update_parser = subparsers.add_parser('update-metric', help='Update a metric')
    update_parser.add_argument('id', help='Metric ID')
    update_parser.add_argument('json', help='Update JSON')
    
    delete_parser = subparsers.add_parser('delete-metric', help='Delete a metric')
    delete_parser.add_argument('id', help='Metric ID')
    
    reorder_parser = subparsers.add_parser('reorder', help='Reorder a metric')
    reorder_parser.add_argument('id', help='Metric ID')
    reorder_parser.add_argument('order', help='New order (1-based)')
    
    args = parser.parse_args()
    
    if not args.command:
        parser.print_help()
        sys.exit(1)
    
    # Check required env vars for write operations
    if args.command in ['add-metric', 'update-metric', 'delete-metric', 'reorder'] and not CF_ACCOUNT_ID:
        print("✗ CF_ACCOUNT_ID environment variable required", file=sys.stderr)
        sys.exit(1)
    
    if args.command == 'list':
        list_metrics()
        print()
        list_sections()
    elif args.command == 'sections':
        list_sections()
    elif args.command == 'export':
        export_config()
    elif args.command == 'add-metric':
        add_metric(args.json)
    elif args.command == 'update-metric':
        update_metric(args.id, args.json)
    elif args.command == 'delete-metric':
        delete_metric(args.id)
    elif args.command == 'reorder':
        reorder_metric(args.id, args.order)

if __name__ == '__main__':
    main()
