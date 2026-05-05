from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from django.contrib.auth import authenticate
from rest_framework.authtoken.models import Token

from .serializers import UserSerializer, ProfileSerializer, UniversitySerializer
from .models import Profile, University


@api_view(['POST'])
def register_user(request):
    """Register a new user with profile data in one step."""
    serializer = UserSerializer(data={
        'username': request.data.get('username'),
        'password': request.data.get('password'),
    })
    if serializer.is_valid():
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)

        # Update profile with extra fields
        profile = user.profile
        profile.university = request.data.get('university', '')
        profile.group = request.data.get('group', '')
        profile.full_name = request.data.get('full_name', '')
        profile.role = request.data.get('role', 'student')
        profile.teacher_name = request.data.get('teacher_name', '')
        profile.save()

        return Response({
            'token': token.key,
            'user_id': user.id,
            'role': profile.role,
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
def login_view(request):
    username = request.data.get('username')
    password = request.data.get('password')

    if not username or not password:
        return Response({'error': 'Username and password required'}, status=400)

    user = authenticate(username=username, password=password)
    if user:
        token, _ = Token.objects.get_or_create(user=user)
        profile = user.profile
        return Response({
            'token': token.key,
            'user_id': user.id,
            'role': profile.role,
            'has_schedule_setup': bool(profile.group or profile.teacher_name),
        })
    return Response({'error': 'Невірний логін або пароль'}, status=400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_profile(request):
    try:
        profile = request.user.profile
        serializer = ProfileSerializer(profile)
        return Response(serializer.data)
    except Profile.DoesNotExist:
        return Response(status=404)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_profile(request):
    try:
        profile = request.user.profile
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)
    except Profile.DoesNotExist:
        return Response(status=404)


@api_view(['GET'])
def search_universities(request):
    """Search universities by name (case-insensitive, multi-word AND)."""
    query = request.GET.get('q', '').strip()
    if len(query) < 2:
        return Response([])

    query_words = query.lower().split()
    all_universities = University.objects.all()

    results = []
    count = 0
    limit = 50

    for uni in all_universities:
        search_text = (uni.name or "").lower() + " " + (uni.name_en or "").lower()
        if all(word in search_text for word in query_words):
            results.append(uni)
            count += 1
            if count >= limit:
                break

    serializer = UniversitySerializer(results, many=True)
    return Response(serializer.data)


@api_view(['GET'])
def get_lnu_faculties(request):
    from .services import LNUService
    try:
        faculties = LNUService.get_faculties()
        return Response(faculties)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['GET'])
def search_lnu_groups(request):
    query = request.GET.get('q') or request.GET.get('query', '')
    faculty_id = request.GET.get('faculty_id', '0')
    from .services import LNUService
    try:
        results = LNUService.search_groups(query, faculty_id)
        return Response(results)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['GET'])
def search_lnu_teachers(request):
    """Search for teacher names via LNU dekanat autocomplete."""
    query = request.GET.get('q') or request.GET.get('query', '')
    from .services import LNUService
    try:
        results = LNUService.search_teachers(query)
        return Response(results)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['GET'])
def get_timetable(request):
    """
    Public timetable endpoint. Requires ?group= or ?teacher= query param.
    Supports ?week_offset= for week navigation.
    """
    week_offset = int(request.query_params.get('week_offset', 0))

    from datetime import datetime, timedelta
    today = datetime.now()
    monday = today - timedelta(days=today.weekday()) + timedelta(weeks=week_offset)
    sunday = monday + timedelta(days=6)

    sdate = monday.strftime('%d.%m.%Y')
    edate = sunday.strftime('%d.%m.%Y')

    from .services import LNUService

    group = request.query_params.get('group', '')
    teacher = request.query_params.get('teacher', '')

    if teacher:
        try:
            schedule = LNUService.fetch_teacher_timetable(teacher, sdate, edate)
            _cache_room_data(schedule, group_name='', teacher_name=teacher)
            return Response({
                "mode": "teacher",
                "teacher": teacher,
                "group": "",
                "week_start": sdate,
                "week_end": edate,
                "schedule": schedule,
            })
        except Exception as e:
            return Response({"error": f"Не вдалося завантажити розклад: {str(e)}"}, status=500)

    if group:
        try:
            schedule = LNUService.fetch_timetable(group, sdate, edate)
            _cache_room_data(schedule, group_name=group, teacher_name='')
            return Response({
                "mode": "student",
                "group": group,
                "teacher": "",
                "week_start": sdate,
                "week_end": edate,
                "schedule": schedule,
            })
        except Exception as e:
            return Response({"error": f"Не вдалося завантажити розклад: {str(e)}"}, status=500)

    return Response({"error": "Вкажіть параметр group= або teacher="}, status=400)


def _cache_room_data(schedule, group_name='', teacher_name=''):
    """Save lessons with room info to RoomLesson cache."""
    from .models import RoomLesson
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
                        'teacher': lesson.get('teacher', '') if not teacher_name else teacher_name,
                        'group_name': group_name,
                        'subgroup': lesson.get('subgroup'),
                    }
                )
                if not created:
                    existing_groups = set([g.strip() for g in rl.group_name.split(',') if g.strip()])
                    if group_name:
                        existing_groups.add(group_name.strip())
                    rl.group_name = ', '.join(sorted(existing_groups))
                    
                    if teacher_name and not rl.teacher:
                        rl.teacher = teacher_name
                    elif lesson.get('teacher') and not rl.teacher:
                        rl.teacher = lesson.get('teacher')
                    rl.save()
            except Exception:
                pass


@api_view(['GET'])
def get_room_timetable(request):
    """
    Get cached schedule for a specific room.
    ?room=314/Т&week_start=21.04.2026&week_end=26.04.2026
    """
    room_query = request.GET.get('room', '').strip()
    if not room_query:
        return Response({"error": "Вкажіть параметр room="}, status=400)

    week_offset = int(request.GET.get('week_offset', 0))
    from datetime import datetime, timedelta
    today = datetime.now()
    monday = today - timedelta(days=today.weekday()) + timedelta(weeks=week_offset)
    sunday = monday + timedelta(days=6)
    sdate = monday.strftime('%d.%m.%Y')
    edate = sunday.strftime('%d.%m.%Y')

    from .models import RoomLesson

    # Build list of dates in range
    dates = []
    for i in range(7):
        d = monday + timedelta(days=i)
        dates.append(d.strftime('%d.%m.%Y'))

    # Smart room search: strip punctuation/spaces and normalize eng/cyr
    import re
    def normalize_room(r):
        r = r.lower()
        r = re.sub(r'[^a-zа-яієїґ0-9]', '', r)
        r = r.replace('t', 'т').replace('i', 'і').replace('b', 'в').replace('a', 'а').replace('c', 'с').replace('p', 'р').replace('m', 'м').replace('x', 'х').replace('o', 'о')
        return r

    norm_query = normalize_room(room_query)
    
    # Get all unique rooms from DB to find matches
    all_rooms = list(RoomLesson.objects.values_list('room', flat=True).distinct())
    matched_rooms = []
    for r in all_rooms:
        if normalize_room(r).startswith(norm_query):
            matched_rooms.append(r)

    lessons = RoomLesson.objects.filter(
        room__in=matched_rooms,
        date__in=dates
    ).order_by('date', 'number')

    # Group by date
    day_names = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота', 'Неділя']
    schedule = []
    from itertools import groupby
    for date_str, group in groupby(lessons, key=lambda x: x.date):
        day_lessons = []
        for rl in group:
            day_lessons.append({
                'number': rl.number,
                'time': rl.time,
                'subject': rl.subject,
                'type': rl.lesson_type,
                'teacher': rl.teacher,
                'room': rl.room,
                'group': rl.group_name,
                'subgroup': rl.subgroup,
            })
        # Determine day name
        try:
            dt = datetime.strptime(date_str, '%d.%m.%Y')
            dn = day_names[dt.weekday()]
        except:
            dn = ''
        schedule.append({
            'date': date_str,
            'day_name': dn,
            'lessons': day_lessons,
        })

    return Response({
        "mode": "room",
        "room": room_query,
        "week_start": sdate,
        "week_end": edate,
        "schedule": schedule,
        "cached_count": RoomLesson.objects.filter(room__in=matched_rooms).count(),
    })

