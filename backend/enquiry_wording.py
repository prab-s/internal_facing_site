"""Application-owned enquiry copy and compatibility for historical email labels."""
import json
from pathlib import Path

CATALOG = json.loads((Path(__file__).resolve().parents[1] / 'customer_facing/app/enquiry_wording.json').read_text())
DEFAULTS = {field['key']: field['default'] for group in CATALOG for field in group['fields']}


def record_wording(record):
    """Keep labels on existing submissions intact when application copy changes."""
    context = getattr(record, 'context_json', {}) or {}
    snapshot = context.get('enquiry_wording') if isinstance(context, dict) else None
    wording = dict(DEFAULTS)
    if isinstance(snapshot, dict):
        wording.update({key: value for key, value in snapshot.items()
                        if key in DEFAULTS and isinstance(value, str) and value.strip()})
    return wording
