from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.register_user, name='register'),
    path('login/', views.login_view, name='login'),
    path('profile/', views.get_profile, name='get_profile'),
    path('profile/update/', views.update_profile, name='update_profile'),
    path('universities/search/', views.search_universities, name='search_universities'),
    path('lnu/groups/', views.search_lnu_groups, name='search_lnu_groups'),
    path('lnu/faculties/', views.get_lnu_faculties, name='get_lnu_faculties'),
    path('lnu/teachers/', views.search_lnu_teachers, name='search_lnu_teachers'),
    path('timetable/', views.get_timetable, name='timetable'),
    path('timetable/room/', views.get_room_timetable, name='room_timetable'),
]
