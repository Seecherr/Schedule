"""
UniSchedule — Test Suite
Covers:
  - Functional tests  (registration, login, profile, timetable, room, university search)
  - Load / stress     (concurrent timetable requests)
  - Regression        (edge cases & bug-prone paths)
"""

from django.test import TestCase, Client
from django.contrib.auth.models import User
from django.urls import reverse
from rest_framework.authtoken.models import Token
from unittest.mock import patch, MagicMock
import threading
import json

from .models import Profile, University, RoomLesson


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_user(username="testuser", password="testpass123", role="student"):
    user = User.objects.create_user(username=username, password=password)
    user.profile.role = role
    user.profile.save()
    return user


def _auth_client(user):
    token, _ = Token.objects.get_or_create(user=user)
    c = Client()
    c.defaults["HTTP_AUTHORIZATION"] = f"Token {token.key}"
    return c


# ---------------------------------------------------------------------------
# TC-01..04  Registration
# ---------------------------------------------------------------------------

class RegistrationTests(TestCase):

    def test_TC01_register_student_success(self):
        """TC-01: Valid student registration returns 201 + token."""
        res = self.client.post(
            "/api/register/",
            data=json.dumps({
                "username": "student1",
                "password": "pass1234",
                "role": "student",
                "full_name": "Ivan Franko",
                "group": "ФЕІ-11",
                "university": "ЛНУ",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertIn("token", data)
        self.assertEqual(data["role"], "student")

    def test_TC02_register_teacher_success(self):
        """TC-02: Valid teacher registration returns 201 + teacher role."""
        res = self.client.post(
            "/api/register/",
            data=json.dumps({
                "username": "teacher1",
                "password": "pass1234",
                "role": "teacher",
                "full_name": "Oksana Kovalchuk",
                "teacher_name": "Коваль О.М.",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()["role"], "teacher")

    def test_TC03_register_duplicate_username(self):
        """TC-03: Duplicate username returns 400."""
        _make_user("existing")
        res = self.client.post(
            "/api/register/",
            data=json.dumps({"username": "existing", "password": "pass1234"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)

    def test_TC04_register_missing_password(self):
        """TC-04: Missing password returns 400."""
        res = self.client.post(
            "/api/register/",
            data=json.dumps({"username": "newuser"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)


# ---------------------------------------------------------------------------
# TC-05..08  Login
# ---------------------------------------------------------------------------

class LoginTests(TestCase):

    def setUp(self):
        self.user = _make_user("loginuser", "correct_pass")

    def test_TC05_login_success(self):
        """TC-05: Correct credentials return token + has_schedule_setup."""
        res = self.client.post(
            "/api/login/",
            data=json.dumps({"username": "loginuser", "password": "correct_pass"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("token", data)
        self.assertIn("has_schedule_setup", data)

    def test_TC06_login_wrong_password(self):
        """TC-06: Wrong password returns 400 with error message."""
        res = self.client.post(
            "/api/login/",
            data=json.dumps({"username": "loginuser", "password": "wrong"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("error", res.json())

    def test_TC07_login_missing_fields(self):
        """TC-07: Empty body returns 400."""
        res = self.client.post(
            "/api/login/",
            data=json.dumps({}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)

    def test_TC08_login_nonexistent_user(self):
        """TC-08: Non-existent user returns 400."""
        res = self.client.post(
            "/api/login/",
            data=json.dumps({"username": "nobody", "password": "pass"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)


# ---------------------------------------------------------------------------
# TC-09..12  Profile
# ---------------------------------------------------------------------------

class ProfileTests(TestCase):

    def setUp(self):
        self.user = _make_user("profuser", "profpass")
        self.client = _auth_client(self.user)

    def test_TC09_get_profile_authenticated(self):
        """TC-09: Authenticated GET /api/profile/ returns profile data."""
        res = self.client.get("/api/profile/")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("role", data)

    def test_TC10_get_profile_unauthenticated(self):
        """TC-10: Unauthenticated request returns 401."""
        res = Client().get("/api/profile/")
        self.assertEqual(res.status_code, 401)

    def test_TC11_update_profile_group(self):
        """TC-11: PUT /api/profile/update/ changes group field."""
        res = self.client.put(
            "/api/profile/update/",
            data=json.dumps({"group": "ФЕІ-21"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["group"], "ФЕІ-21")

    def test_TC12_update_profile_role(self):
        """TC-12: Role can be updated to teacher."""
        res = self.client.put(
            "/api/profile/update/",
            data=json.dumps({"role": "teacher", "teacher_name": "Іванов І.І."}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["role"], "teacher")


# ---------------------------------------------------------------------------
# TC-13..16  University Search
# ---------------------------------------------------------------------------

class UniversitySearchTests(TestCase):

    def setUp(self):
        University.objects.create(edbo_id=1, name="Львівський національний університет", name_en="Lviv National University", short_name="ЛНУ", region="Львівська", city="Львів")
        University.objects.create(edbo_id=2, name="Київський університет", name_en="Kyiv University", short_name="КНУ", region="Київська", city="Київ")
        University.objects.create(edbo_id=3, name="Харківський технологічний університет", short_name="ХТУ", region="Харківська", city="Харків")

    def test_TC13_search_by_partial_name(self):
        """TC-13: Searching 'Львів' returns LNU."""
        res = self.client.get("/api/universities/search/?q=Львів")
        self.assertEqual(res.status_code, 200)
        names = [u["name"] for u in res.json()]
        self.assertTrue(any("Львів" in n for n in names))

    def test_TC14_search_too_short_query(self):
        """TC-14: Query shorter than 2 chars returns empty list."""
        res = self.client.get("/api/universities/search/?q=Л")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), [])

    def test_TC15_search_multiword(self):
        """TC-15: Multi-word query (AND logic) narrows results."""
        res = self.client.get("/api/universities/search/?q=Київський університет")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(len(data) >= 1)
        self.assertIn("Київський університет", data[0]["name"])

    def test_TC16_search_no_results(self):
        """TC-16: Query matching nothing returns empty list."""
        res = self.client.get("/api/universities/search/?q=ZZZZNOTEXISTS")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), [])


# ---------------------------------------------------------------------------
# TC-17..21  Timetable (mocked LNUService)
# ---------------------------------------------------------------------------

MOCK_SCHEDULE = [
    {
        "date": "12.05.2026",
        "day_name": "Вівторок",
        "lessons": [
            {
                "number": 1,
                "time": "08:30–09:50",
                "subject": "Математика",
                "type": "Л",
                "teacher": "Іваненко",
                "room": "101",
                "subgroup": None,
            }
        ],
    }
]


class TimetableTests(TestCase):

    @patch("api.services.LNUService.fetch_timetable", return_value=MOCK_SCHEDULE)
    def test_TC17_timetable_by_group(self, mock_fetch):
        """TC-17: ?group= returns schedule with mode=student."""
        res = self.client.get("/api/timetable/?group=ФЕІ-11")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["mode"], "student")
        self.assertEqual(data["group"], "ФЕІ-11")
        self.assertIn("schedule", data)

    @patch("api.services.LNUService.fetch_teacher_timetable", return_value=MOCK_SCHEDULE)
    def test_TC18_timetable_by_teacher(self, mock_fetch):
        """TC-18: ?teacher= returns schedule with mode=teacher."""
        res = self.client.get("/api/timetable/?teacher=Іваненко")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["mode"], "teacher")
        self.assertEqual(data["teacher"], "Іваненко")

    def test_TC19_timetable_no_params(self):
        """TC-19: No group or teacher param returns 400."""
        res = self.client.get("/api/timetable/")
        self.assertEqual(res.status_code, 400)
        self.assertIn("error", res.json())

    @patch("api.services.LNUService.fetch_timetable", return_value=MOCK_SCHEDULE)
    def test_TC20_timetable_week_offset(self, mock_fetch):
        """TC-20: week_offset param is accepted and week_start changes."""
        res0 = self.client.get("/api/timetable/?group=ФЕІ-11&week_offset=0")
        res1 = self.client.get("/api/timetable/?group=ФЕІ-11&week_offset=1")
        self.assertEqual(res0.status_code, 200)
        self.assertEqual(res1.status_code, 200)
        self.assertNotEqual(res0.json()["week_start"], res1.json()["week_start"])

    @patch("api.services.LNUService.fetch_timetable", side_effect=Exception("timeout"))
    def test_TC21_timetable_service_error(self, mock_fetch):
        """TC-21: LNUService exception returns 500 with error key."""
        res = self.client.get("/api/timetable/?group=ФЕІ-11")
        self.assertEqual(res.status_code, 500)
        self.assertIn("error", res.json())


# ---------------------------------------------------------------------------
# TC-22..25  Room Timetable
# ---------------------------------------------------------------------------

class RoomTimetableTests(TestCase):

    def setUp(self):
        RoomLesson.objects.create(
            room="101/А",
            date="12.05.2026",
            day_name="Вівторок",
            number=1,
            time="08:30–09:50",
            subject="Математика",
            lesson_type="Л",
            teacher="Іваненко",
            group_name="ФЕІ-11",
        )

    def test_TC22_room_timetable_success(self):
        """TC-22: Valid room query returns schedule data."""
        res = self.client.get("/api/timetable/room/?room=101")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["mode"], "room")
        self.assertIn("schedule", data)
        self.assertIn("cached_count", data)

    def test_TC23_room_timetable_missing_param(self):
        """TC-23: Missing room= returns 400."""
        res = self.client.get("/api/timetable/room/")
        self.assertEqual(res.status_code, 400)
        self.assertIn("error", res.json())

    def test_TC24_room_cyrillic_latin_normalization(self):
        """TC-24: Latin 'A' in query matches Cyrillic 'А' in DB (fuzzy match)."""
        # Store a room with Cyrillic А
        RoomLesson.objects.create(
            room="202/А", date="12.05.2026", day_name="Вівторок",
            number=2, time="10:10–11:30", subject="Фізика",
            lesson_type="Лаб", teacher="Петренко", group_name="ФЕІ-12",
        )
        # Query with Latin A
        res = self.client.get("/api/timetable/room/?room=202/A")
        self.assertEqual(res.status_code, 200)

    def test_TC25_room_timetable_week_offset(self):
        """TC-25: week_offset shifts date window."""
        res0 = self.client.get("/api/timetable/room/?room=101&week_offset=0")
        res1 = self.client.get("/api/timetable/room/?room=101&week_offset=1")
        self.assertEqual(res0.status_code, 200)
        self.assertEqual(res1.status_code, 200)
        self.assertNotEqual(res0.json()["week_start"], res1.json()["week_start"])


# ---------------------------------------------------------------------------
# TC-26..28  LNU Faculties / Groups / Teachers (mocked)
# ---------------------------------------------------------------------------

class LNUEndpointsTests(TestCase):

    @patch("api.services.LNUService.get_faculties", return_value=[{"id": "1", "name": "Факультет ФЕІ"}])
    def test_TC26_get_faculties(self, mock_fac):
        """TC-26: /api/lnu/faculties/ returns list of faculties."""
        res = self.client.get("/api/lnu/faculties/")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.json(), list)
        self.assertEqual(res.json()[0]["name"], "Факультет ФЕІ")

    @patch("api.services.LNUService.search_groups", return_value=[{"id": "ФЕІ-11", "name": "ФЕІ-11"}])
    def test_TC27_search_groups(self, mock_groups):
        """TC-27: /api/lnu/groups/?q= returns filtered groups."""
        res = self.client.get("/api/lnu/groups/?q=ФЕІ")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.json(), list)

    @patch("api.services.LNUService.search_teachers", return_value=[{"id": "Іваненко І.І.", "name": "Іваненко І.І."}])
    def test_TC28_search_teachers(self, mock_teachers):
        """TC-28: /api/lnu/teachers/?q= returns teacher list."""
        res = self.client.get("/api/lnu/teachers/?q=Іва")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()[0]["name"], "Іваненко І.І.")


# ---------------------------------------------------------------------------
# TC-29..30  Model — Profile auto-create
# ---------------------------------------------------------------------------

class ModelTests(TestCase):

    def test_TC29_profile_created_on_user_save(self):
        """TC-29: Creating a User automatically creates a Profile."""
        user = User.objects.create_user(username="autocreate", password="pass")
        self.assertTrue(hasattr(user, "profile"))
        self.assertIsInstance(user.profile, Profile)

    def test_TC30_profile_default_role_is_student(self):
        """TC-30: Default role on new profile is student."""
        user = User.objects.create_user(username="roletest", password="pass")
        self.assertEqual(user.profile.role, "student")


# ---------------------------------------------------------------------------
# TC-31..32  Room caching (_cache_room_data)
# ---------------------------------------------------------------------------

class RoomCacheTests(TestCase):

    def setUp(self):
        RoomLesson.objects.all().delete()


    def test_TC31_cache_room_creates_room_lesson(self):
        """TC-31: _cache_room_data saves a RoomLesson record."""
        from api.views import _cache_room_data
        schedule = [{"date": "12.05.2026", "day_name": "Вівторок", "lessons": [
            {"number": 1, "time": "08:30–09:50", "subject": "Хімія",
             "type": "Л", "teacher": "Мельник", "room": "301", "subgroup": None}
        ]}]
        _cache_room_data(schedule, group_name="ХФ-21")
        self.assertEqual(RoomLesson.objects.filter(room="301").count(), 1)

    def test_TC32_cache_room_no_room_skipped(self):
        """TC-32: Lessons without a room field are NOT cached."""
        from api.views import _cache_room_data
        schedule = [{"date": "12.05.2026", "day_name": "Вівторок", "lessons": [
            {"number": 2, "time": "10:10–11:30", "subject": "Біологія",
             "type": "Л", "teacher": "Шевченко", "room": "", "subgroup": None}
        ]}]
        _cache_room_data(schedule, group_name="БФ-11")
        self.assertEqual(RoomLesson.objects.count(), 0)


# ---------------------------------------------------------------------------
# TC-33..34  LNUService unit tests (mocked HTTP)
# ---------------------------------------------------------------------------

class LNUServiceUnitTests(TestCase):

    @patch("api.services.requests.get")
    def test_TC33_search_teachers_short_query(self, mock_get):
        """TC-33: search_teachers with <2 chars returns [] without HTTP call."""
        from api.services import LNUService
        result = LNUService.search_teachers("І")
        self.assertEqual(result, [])
        mock_get.assert_not_called()

    @patch("api.services.requests.get")
    def test_TC34_get_faculties_network_error_returns_empty(self, mock_get):
        """TC-34: Network error in get_faculties returns [] gracefully."""
        mock_get.side_effect = Exception("Connection refused")
        from api.services import LNUService
        result = LNUService.get_faculties()
        self.assertEqual(result, [])


# ---------------------------------------------------------------------------
# TC-35  Load — concurrent timetable requests
# ---------------------------------------------------------------------------

class LoadTests(TestCase):

    @patch("api.services.LNUService.fetch_timetable", return_value=MOCK_SCHEDULE)
    def test_TC35_concurrent_timetable_requests(self, mock_fetch):
        """TC-35: 6 simultaneous timetable requests all return 200."""
        results = []

        def do_request():
            c = Client()
            res = c.get("/api/timetable/?group=ФЕІ-11")
            results.append(res.status_code)

        threads = [threading.Thread(target=do_request) for _ in range(6)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(len(results), 6)
        self.assertTrue(all(s == 200 for s in results), f"Some requests failed: {results}")


# ---------------------------------------------------------------------------
# TC-36  Regression — week_offset negative value
# ---------------------------------------------------------------------------

class RegressionTests(TestCase):

    @patch("api.services.LNUService.fetch_timetable", return_value=MOCK_SCHEDULE)
    def test_TC36_negative_week_offset(self, mock_fetch):
        """TC-36: Negative week_offset (past weeks) is handled without error."""
        res = self.client.get("/api/timetable/?group=ФЕІ-11&week_offset=-2")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("week_start", data)

    @patch("api.services.LNUService.fetch_timetable", return_value=MOCK_SCHEDULE)
    def test_TC37_timetable_caches_room_data_on_fetch(self, mock_fetch):
        """TC-37: After fetching a group timetable, RoomLesson is populated."""
        self.client.get("/api/timetable/?group=ФЕІ-11")
        # The mock schedule has room 101 — should be cached
        self.assertGreater(RoomLesson.objects.count(), 0)

    def test_TC38_university_search_limit_50(self):
        """TC-38: University search returns at most 50 results."""
        for i in range(60):
            University.objects.create(edbo_id=100 + i, name=f"Університет Тест {i}")
        res = self.client.get("/api/universities/search/?q=Університет")
        self.assertEqual(res.status_code, 200)
        self.assertLessEqual(len(res.json()), 50)
