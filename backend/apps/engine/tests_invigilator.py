from datetime import timedelta
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from apps.accounts.models import User, UserRole
from apps.organizations.models import Organization
from apps.examinations.models import Examination, CandidateAssignment
from apps.engine.models import ExaminationAttempt, AttemptStatus


class InvigilatorMonitorTests(APITestCase):
    def setUp(self):
        self.org = Organization.objects.create(name='Invig Org', slug='invig-org')
        self.teacher = User.objects.create_user(
            username='invig_teacher',
            password='Password123!',
            role=UserRole.FACULTY,
            organization=self.org,
        )
        self.student = User.objects.create_user(
            username='invig_student',
            password='Password123!',
            role=UserRole.STUDENT,
            organization=self.org,
        )
        now = timezone.now()
        self.exam = Examination.objects.create(
            organization=self.org,
            name='Live Physics Test',
            duration_minutes=60,
            start_window=now - timedelta(minutes=10),
            end_window=now + timedelta(minutes=50),
            status='PUBLISHED',
        )
        CandidateAssignment.objects.create(exam=self.exam, student=self.student)
        self.attempt = ExaminationAttempt.objects.create(
            examination=self.exam,
            user=self.student,
            status=AttemptStatus.IN_PROGRESS,
            server_deadline=now + timedelta(minutes=30),
        )

    def test_live_status_and_emergency_extension(self):
        # Student cannot access invigilator endpoints
        self.client.force_authenticate(user=self.student)
        self.assertEqual(
            self.client.get(f'/api/v1/examinations/{self.exam.id}/live-status/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Teacher can view live status
        self.client.force_authenticate(user=self.teacher)
        res = self.client.get(f'/api/v1/examinations/{self.exam.id}/live-status/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['candidates']), 1)
        self.assertEqual(res.data['candidates'][0]['status'], AttemptStatus.IN_PROGRESS)

        old_deadline = self.attempt.server_deadline
        ext_res = self.client.patch(
            f'/api/v1/attempts/{self.attempt.id}/extend/',
            {'extra_minutes': 15},
            format='json',
        )
        self.assertEqual(ext_res.status_code, status.HTTP_200_OK)
        self.attempt.refresh_from_db()
        self.assertEqual(self.attempt.server_deadline, old_deadline + timedelta(minutes=15))
