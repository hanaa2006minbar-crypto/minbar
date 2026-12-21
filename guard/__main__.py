"""python -m guard  → يفحص data/events.json وكود src/. يخرج برمز 1 عند أي مشكلة."""
import json
import sys
from pathlib import Path

from .events import validate_events
from .site import check_site

root = Path(__file__).resolve().parent.parent
events = json.loads((root / "data" / "events.json").read_text(encoding="utf-8"))
problems = ["data: " + m for m in validate_events(events)] + ["site: " + m for m in check_site(root)]
if problems:
    print("GUARD FAILED\n - " + "\n - ".join(problems), file=sys.stderr)
    sys.exit(1)
print(f"guard ok · {len(events)} events · site rules passed")
