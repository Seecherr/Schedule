from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Profile, University


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'password')
        extra_kwargs = {'password': {'write_only': True}}

    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        return user


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ('id', 'university', 'faculty', 'group', 'full_name', 'role', 'teacher_name')


class UniversitySerializer(serializers.ModelSerializer):
    class Meta:
        model = University
        fields = ('id', 'edbo_id', 'name', 'name_en', 'short_name', 'region', 'city')
