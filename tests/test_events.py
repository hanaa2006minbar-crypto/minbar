import copy
import unittest

from guard.events import validate_events


def ok():
    return {"id": 1, "t": "الملتقى الوطني للذكاء الاصطناعي", "org": "مخبر", "city": "قسنطينة", "country": "الجزائر",
            "scope": "dz", "cat": "uni", "mode": "حضوري", "lang": "العربية", "opens": "2027-01-01",
            "deadline": "2027-02-10", "start": "2027-03-01", "end": "2027-03-02", "d": "وصف",
            "link": "https://example.org/register"}


class EventRules(unittest.TestCase):
    def test_valid_and_empty(self):
        self.assertEqual(validate_events([ok()]), [])
        self.assertEqual(validate_events([]), [])

    def test_duplicate_id(self):
        self.assertTrue(any("duplicate" in m for m in validate_events([ok(), ok()])))

    def test_unsafe_links(self):
        for bad in ("javascript:alert(1)", "data:text/html,x", "ftp://x.org", "https://a b.org"):
            e = ok(); e["link"] = bad
            self.assertTrue(validate_events([e]), bad)

    def test_link_optional(self):
        e = ok(); del e["link"]
        self.assertEqual(validate_events([e]), [])

    def test_bad_dates(self):
        e = ok(); e["start"] = "2027-02-31"
        self.assertTrue(validate_events([e]))
        e = ok(); e["deadline"] = "2027-04-01"
        self.assertTrue(any("deadline" in m for m in validate_events([e])))
        e = ok(); e["end"] = "2027-02-27"
        self.assertTrue(any("end" in m for m in validate_events([e])))

    def test_enums(self):
        for k, v in (("cat", "x"), ("scope", "x"), ("mode", "x")):
            e = ok(); e[k] = v
            self.assertTrue(validate_events([e]), k)

    def test_dates_required(self):
        e = copy.deepcopy(ok())
        for k in ("opens", "deadline", "start", "end"):
            del e[k]
        self.assertTrue(validate_events([e]))


if __name__ == "__main__":
    unittest.main()
