"""Validate the template registry and its assets in an image or deployed volume."""
import json
import sys
from pathlib import Path


def validate(root):
    registry = json.loads((root / "registry.json").read_text())
    required = [
        "vent-tech-customer_site_logo.png",
        "vent-tech-customer_site_logo_grey_bg.png",
        "white_Vent-tech_logo_transparent_2.png",
        "Red_white_Vent-tech_logo_transparent.png",
    ]
    for group in ("product_templates", "series_templates", "product_type_templates"):
        entries = registry.get(group)
        if not isinstance(entries, list) or not entries:
            raise ValueError(f"Registry group {group} must contain templates")
        for entry in entries:
            for field in ("path", "stylesheet"):
                value = entry.get(field, "")
                path = Path(value)
                if not value.startswith("templates/") or ".." in path.parts:
                    raise ValueError(f"Invalid {field} for {entry.get('id')}: {value!r}")
                required.append(str(path.relative_to("templates")))
    missing = [name for name in required if not (root / name).is_file()]
    if missing:
        raise ValueError("Missing template assets:\n" + "\n".join(f"  - {name}" for name in missing))
    print(f"Validated registry and {len(required)} template assets in {root}")


if __name__ == "__main__":
    try:
        validate(Path(sys.argv[1]))
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Template validation failed: {error}", file=sys.stderr)
        sys.exit(1)
