import requests
import re
import urllib.parse
from bs4 import BeautifulSoup
from datetime import datetime, timedelta


class LNUService:
    BASE_URL = 'https://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi'

    LESSON_TIMES = {
        1: "08:30–09:50",
        2: "10:10–11:30",
        3: "11:50–13:10",
        4: "13:30–14:50",
        5: "15:05–16:25",
        6: "16:40–18:00",
        7: "18:10–19:30",
    }

    DAY_NAMES = {
        0: "Понеділок",
        1: "Вівторок",
        2: "Середа",
        3: "Четвер",
        4: "П'ятниця",
        5: "Субота",
        6: "Неділя",
    }

    @staticmethod
    def get_faculties():
        """Fetch list of faculties from LNU dekanat."""
        try:
            response = requests.get(f"{LNUService.BASE_URL}?n=700", timeout=5)
            response.encoding = 'windows-1251'
            soup = BeautifulSoup(response.text, 'html.parser')
            select = soup.find('select', {'name': 'faculty'})

            faculties = []
            if select:
                for option in select.find_all('option'):
                    val = option.get('value')
                    name = option.get_text(strip=True)
                    if val and val != '0':
                        faculties.append({'id': val, 'name': name})
            return faculties
        except Exception as e:
            print(f"LNU Service Error (Get Faculties): {e}")
            return []

    @staticmethod
    def search_groups(query, faculty_id='0'):
        """Search for groups by name."""
        # Allow empty query to return all groups

        params = {
            'n': '701',
            'lev': '142',
            'faculty': '0',
            'query': ''
        }

        try:
            response = requests.get(LNUService.BASE_URL, params=params, timeout=5)
            response.encoding = 'cp1251'
            data = response.json()
            all_suggestions = data.get('suggestions', [])

            q_lower = query.lower().strip()
            filtered = [s for s in all_suggestions if q_lower in s.lower()]

            if not query:
                return [{'id': s, 'name': s} for s in all_suggestions]
            return [{'id': s, 'name': s} for s in filtered[:50]]

        except Exception as e:
            print(f"LNU Service Error (Search Groups): {e}")
            raise e

    @staticmethod
    def search_teachers(query):
        """Search for teachers by name using LNU dekanat autocomplete."""
        if len(query) < 2:
            return []

        try:
            # The dekanat API uses windows-1251 encoding
            try:
                query_encoded = query.encode('windows-1251')
            except Exception:
                query_encoded = query.encode('utf-8')

            # Build the URL manually with proper encoding
            encoded_q = urllib.parse.quote(query_encoded)
            url = f"{LNUService.BASE_URL}?n=701&lev=141&query={encoded_q}"

            response = requests.get(url, timeout=5)
            response.encoding = 'cp1251'
            data = response.json()
            all_suggestions = data.get('suggestions', [])

            # Filter locally since API may return all teachers
            q_lower = query.lower().strip()
            filtered = [s for s in all_suggestions if q_lower in s.lower()]

            return [{'id': s, 'name': s} for s in filtered[:30]]

        except Exception as e:
            print(f"LNU Service Error (Search Teachers): {e}")
            raise e

    @staticmethod
    def fetch_timetable(group_name, start_date_str, end_date_str):
        """Fetch timetable for a student group."""
        try:
            timetable_url = f"{LNUService.BASE_URL}?n=700"
            try:
                group_encoded = urllib.parse.quote(group_name.encode('windows-1251'))
            except Exception:
                group_encoded = urllib.parse.quote(group_name)

            body_str = f"group={group_encoded}&sdate={start_date_str}&edate={end_date_str}&faculty=0&course=0&teacher=&n=700"
            headers = {'Content-Type': 'application/x-www-form-urlencoded'}

            res = requests.post(timetable_url, data=body_str, headers=headers, timeout=15)
            res.encoding = 'windows-1251'

            return LNUService._parse_timetable_html(res.text)

        except Exception as e:
            print(f"LNU Service Error (Timetable): {e}")
            raise e

    @staticmethod
    def fetch_teacher_timetable(teacher_name, start_date_str, end_date_str):
        """Fetch timetable for a teacher by name."""
        try:
            timetable_url = f"{LNUService.BASE_URL}?n=700"
            try:
                teacher_encoded = urllib.parse.quote(teacher_name.encode('windows-1251'))
            except Exception:
                teacher_encoded = urllib.parse.quote(teacher_name)

            body_str = f"group=&sdate={start_date_str}&edate={end_date_str}&faculty=0&course=0&teacher={teacher_encoded}&n=700"
            headers = {'Content-Type': 'application/x-www-form-urlencoded'}

            res = requests.post(timetable_url, data=body_str, headers=headers, timeout=15)
            res.encoding = 'windows-1251'

            return LNUService._parse_timetable_html(res.text)

        except Exception as e:
            print(f"LNU Service Error (Teacher Timetable): {e}")
            raise e

    @staticmethod
    def _parse_timetable_html(html_text):
        """
        Shared parser for timetable HTML (works for both group and teacher schedules).
        Returns a sorted list of day objects with lessons.
        """
        soup = BeautifulSoup(html_text, 'html.parser')

        days_map = {}  # date_str -> { day_name, lessons: [] }

        all_rows = soup.find_all('tr')

        for row in all_rows:
            cells = row.find_all('td')
            if not cells:
                continue

            # Find associated date header
            prev_h4s = row.find_all_previous('h4')
            target_h4 = None
            for h in prev_h4s:
                if "Розклад" not in h.get_text():
                    target_h4 = h
                    break

            if not target_h4:
                continue

            h4_text = target_h4.get_text(separator=' ', strip=True)
            date_match = re.search(r'(\d{1,2}\.\d{2}\.\d{4})', h4_text)
            if not date_match:
                continue

            date_str = date_match.group(1)

            if date_str not in days_map:
                day_name = ""
                small = target_h4.find('small')
                if small:
                    day_name = small.get_text(strip=True)
                else:
                    try:
                        dt = datetime.strptime(date_str, '%d.%m.%Y')
                        day_name = LNUService.DAY_NAMES.get(dt.weekday(), '')
                    except:
                        pass

                days_map[date_str] = {
                    'date': date_str,
                    'day_name': day_name,
                    'lessons': []
                }

            # Row number extraction
            row_lesson_num = 0
            if cells:
                first_cell_text = cells[0].get_text(separator=' ', strip=True)
                m_num = re.search(r'^(\d+)$', first_cell_text)
                if m_num:
                    row_lesson_num = int(m_num.group(1))

            for cell in cells:
                cell_text = cell.get_text(separator='\n', strip=True)
                if not cell_text:
                    continue

                if any(x in cell_text for x in ['(Л)', '(Лаб)', '(ПрС)']):
                    extracted_lessons = LNUService._parse_cell_for_lessons(cell_text)

                    for lesson in extracted_lessons:
                        if row_lesson_num > 0:
                            lesson['number'] = row_lesson_num
                            lesson['time'] = LNUService.LESSON_TIMES.get(row_lesson_num, "")

                    if extracted_lessons:
                        days_map[date_str]['lessons'].extend(extracted_lessons)

        # Convert to sorted list
        def parse_date(d):
            return datetime.strptime(d['date'], '%d.%m.%Y')

        schedule = sorted(days_map.values(), key=lambda x: parse_date(x))

        for day in schedule:
            day['lessons'].sort(key=lambda x: x['number'])

        return schedule

    @staticmethod
    def _parse_cell_for_lessons(cell_text):
        """Parse a single table cell text which may contain multiple lessons."""
        lessons = []
        lines = [l.strip() for l in cell_text.split('\n') if l.strip()]

        current_lesson = None

        for i, line in enumerate(lines):
            type_match = re.search(r'(.*?)\s*\((Л|Лаб|ПрС)\)$', line)

            if type_match:
                if current_lesson:
                    lessons.append(LNUService._finalize_lesson(current_lesson))

                raw_subj = type_match.group(1).strip()
                l_type = type_match.group(2)

                num_match = re.search(r'^(\d+)\.\s*(.*)', raw_subj)
                l_num = 0
                if num_match:
                    l_num = int(num_match.group(1))
                    subj_name = num_match.group(2)
                else:
                    subj_name = raw_subj

                current_lesson = {
                    'subject': subj_name,
                    'type': l_type,
                    'teacher_lines': [],
                    'number': l_num,
                    'raw_lines': [line]
                }
            else:
                if current_lesson:
                    current_lesson['teacher_lines'].append(line)
                    current_lesson['raw_lines'].append(line)

        if current_lesson:
            lessons.append(LNUService._finalize_lesson(current_lesson))

        return lessons

    @staticmethod
    def _finalize_lesson(lesson_data):
        """Construct final lesson object from parsed lines."""
        teacher_name = ""
        subgroup = None
        room = ""

        remaining_text_lines = []

        for line in lesson_data['teacher_lines']:
            # Check for Subgroup
            sg_match = re.search(r'\(підгр\.?\s*(\d+)\)', line, re.IGNORECASE)
            if sg_match:
                try:
                    subgroup = int(sg_match.group(1))
                except:
                    pass
                line = re.sub(r'\(підгр\.?\s*\d+\)', '', line, flags=re.IGNORECASE).strip()

            # Check for Room
            room_match = re.search(r'ауд\.\s*(\S+)', line)
            if room_match:
                room = room_match.group(1)
                line = line.replace(room_match.group(0), '').strip()
            else:
                if re.search(r'^[№N]?\d+[\w/.-]*$', line) or re.search(r'^\d+/[а-яА-ЯіїєґI]+$', line, re.IGNORECASE):
                    room = line
                    line = ""

            if line:
                remaining_text_lines.append(line)

        full_teacher_str = " ".join(remaining_text_lines)

        t_clean = full_teacher_str
        t_clean = re.sub(r'\s*\(.*?\)', '', t_clean)

        titles = ['професор', 'доцент', 'асистент', 'ст. викладач', 'викладач', 'зав. кафедрою', 'Збірна група', 'Потік']
        for t in titles:
            t_clean = t_clean.replace(t, '').strip()

        t_clean = re.sub(r'\s+', ' ', t_clean).strip()

        words = t_clean.split()
        if len(words) > 3:
            teacher_name = " ".join(words[:3])
        else:
            teacher_name = t_clean

        return {
            'number': lesson_data['number'],
            'time': LNUService.LESSON_TIMES.get(lesson_data['number'], ""),
            'subject': lesson_data['subject'],
            'type': lesson_data['type'],
            'teacher': teacher_name,
            'subgroup': subgroup,
            'room': room,
        }
