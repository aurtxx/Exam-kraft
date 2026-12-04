from django.core.cache import cache
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.engine.services import exam_delivery_cache_key, get_exam_delivery_payload, start_attempt
from apps.examinations.models import Examination, ExaminationStatus
from apps.organizations.models import Organization
from apps.question_bank.models import Option, Question, QuestionBank, QuestionType


class ExamDeliveryCacheTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.org = Organization.objects.create(
            name="Cache Test Institute",
            slug="cache-test-inst",
            domain="cache-test.exam-kraft.in",
        )
        self.tenant_headers = {"HTTP_X_TENANT_ID": str(self.org.id)}
        self.admin = User.objects.create_user(
            username="admin@cachetest.edu",
            email="admin@cachetest.edu",
            password="AdminPassword123!",
            role=UserRole.ORG_ADMIN,
            organization=self.org,
        )
        self.student1 = User.objects.create_user(
            username="student1@cachetest.edu",
            email="student1@cachetest.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.org,
        )
        self.student2 = User.objects.create_user(
            username="student2@cachetest.edu",
            email="student2@cachetest.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.org,
        )

        self.paper = QuestionBank.objects.create(
            organization=self.org,
            name="Physics Mock Paper",
            duration_minutes=60,
        )
        self.question = Question.objects.create(
            question_bank=self.paper,
            section_name="Physics",
            question_number=1,
            question_type=QuestionType.MCQ_SINGLE,
            content_text="Initial question prompt",
            key="A",
            positive_marks=4.0,
            negative_marks=1.0,
        )
        Option.objects.create(question=self.question, option_key="A", content_text="Opt A", is_correct=True, order=1)
        Option.objects.create(question=self.question, option_key="B", content_text="Opt B", is_correct=False, order=2)

        self.exam = Examination.objects.create(
            organization=self.org,
            name="Physics Exam",
            question_paper=self.paper,
            duration_minutes=60,
            total_marks=4.0,
            status=ExaminationStatus.PUBLISHED,
        )

    def tearDown(self):
        cache.clear()

    def test_cache_hit_avoids_repeated_db_queries(self):
        key = exam_delivery_cache_key(self.exam.id)
        self.assertIsNone(cache.get(key))

        # Cold miss populates cache via start_attempt
        outcome1 = start_attempt(self.student1, self.exam.id, tenant=self.org)
        self.assertTrue(outcome1.ok)
        self.assertIsNotNone(cache.get(key))

        # Subsequent read-through call hits cache with zero DB queries
        with self.assertNumQueries(0):
            cached_payload = get_exam_delivery_payload(self.exam)
        self.assertEqual(cached_payload["exam"]["name"], "Physics Exam")
        self.assertEqual(cached_payload["total_q_count"], 1)

        # Second student starting the exam also hits cached delivery payload
        outcome2 = start_attempt(self.student2, self.exam.id, tenant=self.org)
        self.assertTrue(outcome2.ok)
        self.assertEqual(
            outcome2.data["sections"][0]["questions"][0]["content_text"],
            "Initial question prompt",
        )

    def test_exam_update_invalidates_delivery_cache(self):
        get_exam_delivery_payload(self.exam)
        key = exam_delivery_cache_key(self.exam.id)
        self.assertIsNotNone(cache.get(key))

        self.client.force_authenticate(user=self.admin)
        res = self.client.patch(
            f"/api/v1/examinations/{self.exam.id}/",
            {"name": "Updated Physics Exam"},
            format="json",
            **self.tenant_headers,
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIsNone(cache.get(key))

        self.exam.refresh_from_db()
        refreshed = get_exam_delivery_payload(self.exam)
        self.assertEqual(refreshed["exam"]["name"], "Updated Physics Exam")

    def test_question_update_invalidates_delivery_cache(self):
        get_exam_delivery_payload(self.exam)
        key = exam_delivery_cache_key(self.exam.id)
        self.assertIsNotNone(cache.get(key))

        self.client.force_authenticate(user=self.admin)
        res = self.client.patch(
            f"/api/v1/questions/{self.question.id}/",
            {"content_text": "Updated question prompt"},
            format="json",
            **self.tenant_headers,
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIsNone(cache.get(key))

        refreshed = get_exam_delivery_payload(self.exam)
        self.assertEqual(
            refreshed["sections"][0]["questions"][0]["content_text"],
            "Updated question prompt",
        )

    def test_question_bank_update_invalidates_delivery_cache(self):
        get_exam_delivery_payload(self.exam)
        key = exam_delivery_cache_key(self.exam.id)
        self.assertIsNotNone(cache.get(key))

        self.client.force_authenticate(user=self.admin)
        res = self.client.patch(
            f"/api/v1/question-banks/{self.paper.id}/",
            {"name": "Renamed Mock Paper"},
            format="json",
            **self.tenant_headers,
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIsNone(cache.get(key))
