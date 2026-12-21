"""حارس بيانات الفعاليات: يرفض أي فعالية ناقصة أو برابط غير آمن قبل أن تصل إلى الموقع."""
import re
from datetime import date

SCOPES = ("dz", "intl")
CATS = ("sci", "uni", "pro", "work")
MODES = ("حضوري", "عن بعد", "مختلط")
REQUIRED_TEXT = ("t", "org", "city", "lang", "d")
_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_IMG = re.compile(r"^events-img/[\w.-]+\.(?:jpe?g|png|webp)$")
_URL = re.compile(r"^https?://[^\s\"'<>]+$", re.I)


def _is_date(v):
    if not isinstance(v, str) or not _ISO.match(v):
        return False
    try:
        date.fromisoformat(v)
        return True
    except ValueError:
        return False


def validate_events(events):
    """يرجع قائمة أخطاء نصية (فارغة = سليم)."""
    if not isinstance(events, list):
        return ["events.json must be an array"]
    errors, ids = [], set()
    for i, e in enumerate(events, 1):
        tag = f"event #{i}" + (f" (id {e['id']})" if isinstance(e, dict) and "id" in e else "")
        err = lambda m, tag=tag: errors.append(f"{tag}: {m}")
        if not isinstance(e, dict):
            err("not an object")
            continue
        eid = e.get("id")
        if not isinstance(eid, int) or isinstance(eid, bool) or eid < 1:
            err("id must be a positive integer")
        elif eid in ids:
            err("duplicate id")
        else:
            ids.add(eid)
        for k in REQUIRED_TEXT:
            if not isinstance(e.get(k), str) or not e[k].strip():
                err(f'missing "{k}"')
        if e.get("scope") not in SCOPES:
            err("scope must be one of " + "/".join(SCOPES))
        if e.get("cat") not in CATS:
            err("cat must be one of " + "/".join(CATS))
        if e.get("mode") not in MODES:
            err("mode must be one of " + " / ".join(MODES))
        if e.get("country") is not None and not isinstance(e["country"], str):
            err("country must be a string")
        if e.get("link") is not None and not (isinstance(e["link"], str) and _URL.match(e["link"])):
            err("link must be a valid http(s) URL")
        if e.get("img") is not None and not (isinstance(e["img"], str) and _IMG.match(e["img"])):
            err("img must be a path like events-img/name.jpg")
        if "deadline" in e:
            for k in ("deadline", "start"):
                if not _is_date(e.get(k)):
                    err(f'"{k}" must be YYYY-MM-DD')
            for k in ("opens", "end"):
                if k in e and not _is_date(e[k]):
                    err(f'"{k}" must be YYYY-MM-DD')
            if _is_date(e.get("deadline")) and _is_date(e.get("start")):
                opens, end = e.get("opens") or e["deadline"], e.get("end") or e["start"]
                if _is_date(opens) and opens > e["deadline"]:
                    err("opens is after deadline")
                if _is_date(end) and end < e["start"]:
                    err("end is before start")
                if _is_date(end) and e["deadline"] > end:
                    err("deadline is after the event ends")
        else:
            err("missing dates: use opens/deadline/start/end as YYYY-MM-DD")
    return errors
