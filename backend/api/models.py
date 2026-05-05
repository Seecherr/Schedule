from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver


class Profile(models.Model):
    ROLE_CHOICES = [
        ('student', 'Студент'),
        ('teacher', 'Викладач'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE)
    university = models.CharField(max_length=200, blank=True)
    group = models.CharField(max_length=50, blank=True)
    faculty = models.CharField(max_length=255, blank=True)
    full_name = models.CharField(max_length=255, blank=True)
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='student')
    teacher_name = models.CharField(max_length=255, blank=True, help_text="Teacher's name for schedule lookup")

    def __str__(self):
        return f"{self.user.username} ({self.get_role_display()})"


class University(models.Model):
    edbo_id = models.IntegerField(unique=True)
    name = models.CharField(max_length=512)
    name_en = models.CharField(max_length=512, blank=True, null=True)
    short_name = models.CharField(max_length=255, blank=True, null=True)
    region = models.CharField(max_length=255, blank=True, null=True)
    city = models.CharField(max_length=255, blank=True, null=True)

    class Meta:
        verbose_name_plural = "Universities"

    def __str__(self):
        return self.name


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.create(user=instance)


@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    instance.profile.save()


class RoomLesson(models.Model):
    """Cache for room schedule data — populated from group/teacher timetable fetches."""
    room = models.CharField(max_length=50, db_index=True)
    date = models.CharField(max_length=20, db_index=True)
    day_name = models.CharField(max_length=20, blank=True)
    number = models.IntegerField(default=0)
    time = models.CharField(max_length=30, blank=True)
    subject = models.CharField(max_length=300)
    lesson_type = models.CharField(max_length=10)
    teacher = models.CharField(max_length=200, blank=True)
    group_name = models.CharField(max_length=100, blank=True)
    subgroup = models.IntegerField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['room', 'date']),
        ]

    def __str__(self):
        return f"ауд. {self.room} | {self.date} #{self.number} | {self.subject}"
