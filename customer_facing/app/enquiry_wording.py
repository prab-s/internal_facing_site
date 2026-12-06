"""Local defaults keep the enquiry form usable when the CMS API is unavailable."""
import json
from pathlib import Path

DEFAULTS = {field['key']: field['default'] for group in json.loads(Path(__file__).with_suffix('.json').read_text()) for field in group['fields']}
