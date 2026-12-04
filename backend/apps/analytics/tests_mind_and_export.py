from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.analytics.models import QuestionResponseReview, Result, Scorecard, SectionScore
from apps.engine.models import AttemptStatus, ExaminationAttempt
from apps.engine.services import exam_delivery_cache_key, get_exam_delivery_payload
from apps.examinations.models import Examination, ExaminationStatus
from apps.organizations.models import Organization
from apps.question_bank.models import Option, Question, QuestionBank, QuestionType


class MindChunkResultsExportAndAddQuestionTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.org = Organization.objects.create(
            name="Mind & Export Institute",
            slug="mind-export-inst",
            domain="mind-export.exam-kraft.in",
        )
        self.other_org = Organization.objects.create(
            name="Other Institute",
            slug="other-inst",
            domain="other.exam-kraft.in",
        )
        self.tenant_headers = {"HTTP_X_TENANT_ID": str(self.org.id)}

        self.admin = User.objects.create_user(
            username="admin@mindexport.edu",
            email="admin@mindexport.edu",
            password="AdminPassword123!",
            role=UserRole.ORG_ADMIN,
            organization=self.org,
        )
        self.faculty = User.objects.create_user(
            username="faculty@mindexport.edu",
            email="faculty@mindexport.edu",
            password="FacultyPassword123!",
            role=UserRole.FACULTY,
            organization=self.org,
        )
        self.student1 = User.objects.create_user(
            username="student1@mindexport.edu",
            email="student1@mindexport.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.org,
        )
        self.student2 = User.objects.create_user(
            username="student2@mindexport.edu",
            email="student2@mindexport.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.org,
        )
        self.student3 = User.objects.create_user(
            username="student3@mindexport.edu",
            email="student3@mindexport.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.org,
        )
        self.other_student = User.objects.create_user(
            username="other@otherinst.edu",
            email="other@otherinst.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.other_org,
        )

        self.exam_bank = QuestionBank.objects.create(
            organization=self.org,
            name="Main Exam Paper",
            duration_minutes=60,
        )
        self.source_bank = QuestionBank.objects.create(
            organization=self.org,
            name="Shared Source Bank",
            duration_minutes=60,
        )

        self.q_strong = Question.objects.create(
            question_bank=self.exam_bank,
            section_name="Physics",
            question_number=1,
            question_type=QuestionType.MCQ_SINGLE,
            content_text="What is $F = ma$?",
            key="A",
            positive_marks=4.0,
            negative_marks=1.0,
        )
        self.q_anomaly = Question.objects.create(
            question_bank=self.exam_bank,
            section_name="Physics",
            question_number=2,
            question_type=QuestionType.MCQ_SINGLE,
            content_text="Mis-keyed tricky integral $\\int_0^1 x^2 dx$",
            key="D",
            positive_marks=4.0,
            negative_marks=1.0,
        )
        self.q_slow = Question.objects.create(
            question_bank=self.exam_bank,
            section_name="Physics",
            question_number=3,
            question_type=QuestionType.NUMERICAL,
            content_text="Calculate $\\lim_{x\\to 0} \\frac{\\sin x}{x}$",
            key="1",
            positive_marks=4.0,
            negative_marks=0.0,
        )

        self.source_question = Question.objects.create(
            question_bank=self.source_bank,
            section_name="Chemistry",
            question_number=10,
            question_type=QuestionType.MCQ_SINGLE,
            content_text="Atomic number of Carbon?",
            key="B",
            encrypted_answer_payload={
                "version": 1,
                "ciphertext": "enc-payload",
                "teacher_wrapped_key": "twk",
                "admin_wrapped_key": "awk",
            },
            positive_marks=4.0,
            negative_marks=1.0,
        )
        Option.objects.create(question=self.source_question, option_key="A", content_text="4", is_correct=False, order=1)
        Option.objects.create(question=self.source_question, option_key="B", content_text="6", is_correct=True, order=2)

        self.exam = Examination.objects.create(
            organization=self.org,
            name="JEE Mock Test 1",
            question_paper=self.exam_bank,
            duration_minutes=60,
            total_marks=12.0,
            status=ExaminationStatus.PUBLISHED,
        )

        now = timezone.now()
        self.submitted_time = now.replace(day=15, hour=10, minute=0, second=0, microsecond=0)

        # Create 3 submitted attempts + results so q_anomaly has >=3 attempts and 0% accuracy
        self.attempts = []
        students_and_scores = [
            (self.student1, Decimal("7.00"), Decimal("1.00")),  # top scorer
            (self.student2, Decimal("3.00"), Decimal("1.00")),
            (self.student3, Decimal("-1.00"), Decimal("2.00")),
        ]
        for idx, (student, total_score, penalty) in enumerate(students_and_scores):
            attempt = ExaminationAttempt.objects.create(
                user=student,
                examination=self.exam,
                started_at=self.submitted_time - timedelta(hours=1),
                server_deadline=self.submitted_time + timedelta(minutes=10),
                submitted_at=self.submitted_time,
                status=AttemptStatus.SUBMITTED,
            )
            self.attempts.append(attempt)
            res = Result.objects.create(
                attempt=attempt,
                total_score=total_score,
                maximum_score=Decimal("12.00"),
                penalty=penalty,
                rank=idx + 1,
                percentile=Decimal("100.000") if idx == 0 else Decimal("50.000"),
                is_published=True,
            )
            sc = Scorecard.objects.create(
                result=res,
                score_percentage=(total_score / Decimal("12.00")) * Decimal("100"),
                passed=total_score >= Decimal("4.00"),
            )
            sec = SectionScore.objects.create(
                scorecard=sc,
                title="Physics",
                order=1,
                score=total_score,
                maximum_score=Decimal("12.00"),
            )
            # q_strong: student1 & student2 correct ('strong'), student3 incorrect ('trap')
            QuestionResponseReview.objects.create(
                section=sec,
                question=self.q_strong,
                selected_options=["A"] if idx < 2 else ["B"],
                answer=["A"],
                outcome=(
                    QuestionResponseReview.Outcome.CORRECT
                    if idx < 2
                    else QuestionResponseReview.Outcome.INCORRECT
                ),
                marks=Decimal("4.00") if idx < 2 else Decimal("-1.00"),
                time_spent_seconds=35,
            )
            # q_anomaly: all 3 fail with negative marks ('trap') -> 0% accuracy & top-quartile fail
            QuestionResponseReview.objects.create(
                section=sec,
                question=self.q_anomaly,
                selected_options=["B"],
                answer=["D"],
                outcome=QuestionResponseReview.Outcome.INCORRECT,
                marks=Decimal("-1.00"),
                time_spent_seconds=90,
            )
            # q_slow: student1 unanswered after 150s ('slow')
            QuestionResponseReview.objects.create(
                section=sec,
                question=self.q_slow,
                selected_options=[],
                submitted_value="",
                answer=["1"],
                outcome=QuestionResponseReview.Outcome.UNANSWERED,
                marks=Decimal("0.00"),
                time_spent_seconds=150 if idx == 0 else 20,
            )

        # Stalled attempt (IN_PROGRESS past server_deadline)
        self.stalled_attempt = ExaminationAttempt.objects.create(
            user=self.other_student,  # will be filtered out unless same org; create one in same org below
            examination=self.exam,
            started_at=now - timedelta(hours=3),
            server_deadline=now - timedelta(hours=1),
            status=AttemptStatus.IN_PROGRESS,
        )
        # Re-point stalled attempt to a student in self.org
        stalled_student = User.objects.create_user(
            username="stalled@mindexport.edu",
            email="stalled@mindexport.edu",
            password="StudentPassword123!",
            role=UserRole.STUDENT,
            organization=self.org,
        )
        self.stalled_attempt.user = stalled_student
        self.stalled_attempt.save(update_fields=["user"])

        # Result in another org to verify tenant isolation
        other_exam = Examination.objects.create(
            organization=self.other_org,
            name="Other Org Exam",
            duration_minutes=60,
            total_marks=4.0,
            status=ExaminationStatus.PUBLISHED,
        )
        other_attempt = ExaminationAttempt.objects.create(
            user=self.other_student,
            examination=other_exam,
            started_at=self.submitted_time - timedelta(hours=1),
            server_deadline=self.submitted_time + timedelta(minutes=10),
            submitted_at=self.submitted_time,
            status=AttemptStatus.SUBMITTED,
        )
        Result.objects.create(
            attempt=other_attempt,
            total_score=Decimal("4.00"),
            maximum_score=Decimal("4.00"),
            penalty=Decimal("0.00"),
            is_published=True,
        )

    def test_mind_chunk_permissions_and_payload(self):
        # Student -> 403
        self.client.force_authenticate(user=self.student1)
        resp_student = self.client.get("/api/v1/analytics/mind-chunk/", **self.tenant_headers)
        self.assertEqual(resp_student.status_code, status.HTTP_403_FORBIDDEN)

        # Faculty -> 403 (Admin-only)
        self.client.force_authenticate(user=self.faculty)
        resp_faculty = self.client.get("/api/v1/analytics/mind-chunk/", **self.tenant_headers)
        self.assertEqual(resp_faculty.status_code, status.HTTP_403_FORBIDDEN)

        # ORG_ADMIN -> 200 with structured diagnostic packet
        self.client.force_authenticate(user=self.admin)
        resp_admin = self.client.get("/api/v1/analytics/mind-chunk/", **self.tenant_headers)
        self.assertEqual(resp_admin.status_code, status.HTTP_200_OK)

        data = resp_admin.json()
        for key in ("generated_at", "summary", "anomalies", "system_health", "agent_instructions", "markdown_prompt"):
            self.assertIn(key, data)

        anomaly_types = {a["type"] for a in data["anomalies"]}
        self.assertIn("QUESTION_ANOMALY", anomaly_types)
        self.assertIn("STALLED_ATTEMPT", anomaly_types)
        self.assertIn("VAULT_UNINITIALIZED", anomaly_types)

        q_anomalies = [a for a in data["anomalies"] if a["type"] == "QUESTION_ANOMALY"]
        self.assertTrue(any(a["question_id"] == str(self.q_anomaly.id) for a in q_anomalies))
        self.assertGreaterEqual(len(data["agent_instructions"]), 1)
        self.assertIn("ExamKraft Mind Chunk Diagnostic", data["markdown_prompt"])

    def test_results_export_scopes_and_analytic_tags(self):
        # Student cannot access staff results-export
        self.client.force_authenticate(user=self.student1)
        resp_forbidden = self.client.get("/api/v1/analytics/results-export/", **self.tenant_headers)
        self.assertEqual(resp_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Faculty can access org-scoped export
        self.client.force_authenticate(user=self.faculty)

        # 1. scope=student
        resp_student = self.client.get(
            f"/api/v1/analytics/results-export/?scope=student&student_id={self.student1.id}",
            **self.tenant_headers,
        )
        self.assertEqual(resp_student.status_code, status.HTTP_200_OK)
        student_data = resp_student.json()
        self.assertEqual(student_data["count"], 1)
        tags_by_q = {q["question_id"]: q["analytic_tag"] for q in student_data["results"][0]["questions"]}
        self.assertEqual(tags_by_q[str(self.q_strong.id)], "strong")
        self.assertEqual(tags_by_q[str(self.q_anomaly.id)], "trap")
        self.assertEqual(tags_by_q[str(self.q_slow.id)], "slow")

        # 2. scope=monthly
        month_str = self.submitted_time.strftime("%Y-%m")
        resp_monthly = self.client.get(
            f"/api/v1/analytics/results-export/?scope=monthly&month={month_str}",
            **self.tenant_headers,
        )
        self.assertEqual(resp_monthly.status_code, status.HTTP_200_OK)
        monthly_data = resp_monthly.json()
        # Only 3 results from self.org (other_org result excluded)
        self.assertEqual(monthly_data["count"], 3)

        # 3. scope=selected
        selected_ids = f"{self.attempts[0].id},{self.attempts[2].id}"
        resp_selected = self.client.get(
            f"/api/v1/analytics/results-export/?scope=selected&attempt_ids={selected_ids}",
            **self.tenant_headers,
        )
        self.assertEqual(resp_selected.status_code, status.HTTP_200_OK)
        selected_data = resp_selected.json()
        self.assertEqual(selected_data["count"], 2)
        returned_attempt_ids = {r["attempt_id"] for r in selected_data["results"]}
        self.assertEqual(returned_attempt_ids, {str(self.attempts[0].id), str(self.attempts[2].id)})

    def test_add_question_to_exam_clones_and_invalidates_cache(self):
        # Warm delivery cache
        get_exam_delivery_payload(self.exam)
        cache_key = exam_delivery_cache_key(self.exam.id)
        self.assertIsNotNone(cache.get(cache_key))

        self.client.force_authenticate(user=self.faculty)

        # Clone from source_bank -> 201 and cache invalidated
        resp_clone = self.client.post(
            f"/api/v1/examinations/{self.exam.id}/add-question/",
            {"question_id": str(self.source_question.id)},
            format="json",
            **self.tenant_headers,
        )
        self.assertEqual(resp_clone.status_code, status.HTTP_201_CREATED)
        clone_data = resp_clone.json()
        self.assertFalse(clone_data["already_present"])
        self.assertIsNone(cache.get(cache_key))

        cloned_id = clone_data["question"]["id"]
        self.assertNotEqual(cloned_id, str(self.source_question.id))
        cloned_q = Question.objects.get(id=cloned_id)
        self.assertEqual(cloned_q.question_bank_id, self.exam_bank.id)
        self.assertEqual(cloned_q.encrypted_answer_payload, self.source_question.encrypted_answer_payload)
        self.assertEqual(cloned_q.options.count(), 2)

        # Adding a question already in exam_bank -> 200
        resp_existing = self.client.post(
            f"/api/v1/examinations/{self.exam.id}/add-question/",
            {"question_id": str(self.q_strong.id)},
            format="json",
            **self.tenant_headers,
        )
        self.assertEqual(resp_existing.status_code, status.HTTP_200_OK)
        self.assertTrue(resp_existing.json()["already_present"])
