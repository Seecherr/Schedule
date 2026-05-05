import time
import requests
from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor, as_completed
from django.core.management.base import BaseCommand
from api.services import LNUService
from api.models import RoomLesson

class Command(BaseCommand):
    help = 'Preloads room data by fetching schedules for all groups.'

    def handle(self, *args, **options):
        self.stdout.write("Fetching all groups...")
        # LNU returns all groups if we search with an empty string
        groups = LNUService.search_groups("")
        if not groups:
            self.stdout.write(self.style.ERROR("Could not fetch groups list."))
            return
            
        group_names = [g['name'] for g in groups]
        self.stdout.write(self.style.SUCCESS(f"Found {len(group_names)} groups. Preloading data for current and next week..."))

        today = datetime.now()
        monday_this = today - timedelta(days=today.weekday())
        sunday_this = monday_this + timedelta(days=6)
        monday_next = monday_this + timedelta(weeks=1)
        sunday_next = monday_next + timedelta(days=6)

        weeks = [
            (monday_this.strftime('%d.%m.%Y'), sunday_this.strftime('%d.%m.%Y')),
            (monday_next.strftime('%d.%m.%Y'), sunday_next.strftime('%d.%m.%Y'))
        ]

        # Use ThreadPoolExecutor to speed up fetching
        total = len(group_names) * 2
        completed = 0
        
        def fetch_and_cache(group, sdate, edate):
            try:
                schedule = LNUService.fetch_timetable(group, sdate, edate)
                if not schedule:
                    return 0
                
                # Cache rooms from schedule
                for day in schedule:
                    for lesson in day.get('lessons', []):
                        room = lesson.get('room', '').strip()
                        if not room:
                            continue
                        try:
                            rl, created = RoomLesson.objects.get_or_create(
                                room=room,
                                date=day['date'],
                                number=lesson.get('number', 0),
                                subject=lesson.get('subject', ''),
                                lesson_type=lesson.get('type', ''),
                                defaults={
                                    'day_name': day.get('day_name', ''),
                                    'time': lesson.get('time', ''),
                                    'teacher': lesson.get('teacher', ''),
                                    'group_name': group,
                                    'subgroup': lesson.get('subgroup'),
                                }
                            )
                            if not created:
                                existing_groups = set([g.strip() for g in rl.group_name.split(',') if g.strip()])
                                if group:
                                    existing_groups.add(group.strip())
                                rl.group_name = ', '.join(sorted(existing_groups))
                                rl.save()
                        except Exception:
                            pass
                return 1
            except Exception:
                return 0

        # We will use 10 workers to not overwhelm the dekanat server
        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = []
            for group in group_names:
                for sdate, edate in weeks:
                    futures.append(executor.submit(fetch_and_cache, group, sdate, edate))

            for future in as_completed(futures):
                completed += 1
                if completed % 100 == 0:
                    self.stdout.write(f"Progress: {completed}/{total} requests completed...")

        self.stdout.write(self.style.SUCCESS(f"Finished! Total cached lessons now: {RoomLesson.objects.count()}"))
        
        # Print list of unique rooms found
        rooms = list(RoomLesson.objects.values_list('room', flat=True).distinct())
        self.stdout.write(f"Distinct rooms found: {len(rooms)}")
