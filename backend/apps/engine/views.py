from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from . import services
from .services import build_attempt_payload
from apps.accounts.permissions import IsTenantMember


class StartAttemptView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def post(self, request, id=None):
        if not isinstance(request.data, dict):
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_PAYLOAD',
                    'message': 'Request payload must be a JSON object.',
                },
                status=400,
            )
        exam_id = id or request.data.get('exam_id')
        outcome = services.start_attempt(
            request.user,
            exam_id,
            tenant=getattr(request, 'tenant', None),
        )
        return Response(outcome.data, status=outcome.http_status)


class HeartbeatView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def post(self, request, id):
        if not isinstance(request.data, dict):
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_PAYLOAD',
                    'message': 'Request payload must be a JSON object.',
                },
                status=400,
            )
        blur_count = request.data.get('window_blur_count', 0)
        outcome = services.heartbeat_attempt(
            id,
            request.user,
            blur_count_raw=blur_count,
            tenant=getattr(request, 'tenant', None),
        )
        return Response(outcome.data, status=outcome.http_status)


class SaveResponseView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def post(self, request, id):
        qid_raw = request.data.get('question_id') if isinstance(request.data, dict) else None
        outcome = services.save_response(
            id,
            request.user,
            qid_raw,
            request.data,
            tenant=getattr(request, 'tenant', None),
        )
        return Response(outcome.data, status=outcome.http_status)


class SubmitAttemptView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def post(self, request, id):
        data = request.data if isinstance(request.data, dict) else {}
        outcome = services.submit_attempt(
            id,
            request.user,
            reason=data.get('submission_reason', 'MANUAL_SUBMIT'),
            pending_responses=data.get('pending_responses'),
            tenant=getattr(request, 'tenant', None),
        )
        return Response(outcome.data, status=outcome.http_status)


class ResumeAttemptView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def get(self, request, id):
        outcome = services.resume_attempt(
            id,
            request.user,
            tenant=getattr(request, 'tenant', None),
        )
        return Response(outcome.data, status=outcome.http_status)


class ProctoringEventView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def post(self, request, id):
        outcome = services.record_proctoring_event(
            id,
            request.user,
            request.data,
            tenant=getattr(request, 'tenant', None),
        )
        return Response(outcome.data, status=outcome.http_status)


class LiveInvigilatorView(APIView):
    """Staff-only live monitor snapshot for an examination's attempts and assignments."""
    permission_classes = [IsAuthenticated, IsTenantMember]

    def get(self, request, exam_id):
        from rest_framework import status
        from apps.accounts.permissions import require_tenant
        from apps.engine.models import ExaminationAttempt
        from apps.examinations.models import Examination, CandidateAssignment
        from apps.accounts.models import UserRole

        if request.user.role not in (UserRole.SUPERADMIN, UserRole.ORG_ADMIN, UserRole.FACULTY):
            return Response({'status': 'ERROR', 'message': 'Staff access required.'}, status=status.HTTP_403_FORBIDDEN)

        tenant = require_tenant(request)
        exam_qs = Examination.all_objects.filter(id=exam_id)
        if tenant:
            exam_qs = exam_qs.filter(organization=tenant)
        exam = exam_qs.first()
        if not exam:
            return Response({'status': 'ERROR', 'message': 'Examination not found.'}, status=status.HTTP_404_NOT_FOUND)

        assignments = CandidateAssignment.objects.filter(exam=exam).select_related('student', 'student__profile')
        attempts = {
            a.user_id: a
            for a in ExaminationAttempt.objects.filter(examination=exam).select_related('user', 'user__profile')
        }
        total_questions = exam.exam_questions.count() if hasattr(exam, 'exam_questions') else 0

        rows = []
        seen_students = set()
        for assign in assignments:
            stu = assign.student
            seen_students.add(stu.id)
            att = attempts.get(stu.id)
            rows.append({
                'student_id': str(stu.id),
                'student_name': getattr(getattr(stu, 'profile', None), 'full_name', '') or stu.username,
                'username': stu.username,
                'attempt_id': str(att.id) if att else None,
                'status': att.status if att else 'NOT_STARTED',
                'remaining_seconds': att.remaining_seconds if att else None,
                'server_deadline': att.server_deadline.isoformat() if att and att.server_deadline else None,
                'answered_count': att.responses.count() if att else 0,
                'total_questions': total_questions,
            })

        for stu_id, att in attempts.items():
            if stu_id in seen_students:
                continue
            stu = att.user
            rows.append({
                'student_id': str(stu.id),
                'student_name': getattr(getattr(stu, 'profile', None), 'full_name', '') or stu.username,
                'username': stu.username,
                'attempt_id': str(att.id),
                'status': att.status,
                'remaining_seconds': att.remaining_seconds,
                'server_deadline': att.server_deadline.isoformat() if att.server_deadline else None,
                'answered_count': att.responses.count(),
                'total_questions': total_questions,
            })

        return Response(
            {
                'status': 'SUCCESS',
                'exam': {'id': str(exam.id), 'name': getattr(exam, 'title', getattr(exam, 'name', 'Exam')), 'status': exam.status},
                'candidates': rows,
            },
            status=status.HTTP_200_OK,
        )


class ExtendAttemptDeadlineView(APIView):
    """Staff-only endpoint to extend an active attempt's server_deadline by extra_minutes."""
    permission_classes = [IsAuthenticated, IsTenantMember]

    def patch(self, request, id):
        from datetime import timedelta
        from rest_framework import status
        from apps.accounts.permissions import require_tenant
        from apps.engine.models import ExaminationAttempt
        from apps.accounts.models import UserRole

        if request.user.role not in (UserRole.SUPERADMIN, UserRole.ORG_ADMIN, UserRole.FACULTY):
            return Response({'status': 'ERROR', 'message': 'Staff access required.'}, status=status.HTTP_403_FORBIDDEN)

        try:
            extra_minutes = int(request.data.get('extra_minutes', 0))
        except (TypeError, ValueError):
            extra_minutes = 0

        if extra_minutes < 1 or extra_minutes > 180:
            return Response(
                {'status': 'ERROR', 'message': 'extra_minutes must be between 1 and 180.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tenant = require_tenant(request)
        qs = ExaminationAttempt.objects.select_for_update().filter(id=id)
        if tenant:
            qs = qs.filter(examination__organization=tenant)
        attempt = qs.first()
        if not attempt:
            return Response({'status': 'ERROR', 'message': 'Attempt not found.'}, status=status.HTTP_404_NOT_FOUND)

        attempt.server_deadline = attempt.server_deadline + timedelta(minutes=extra_minutes)
        attempt.save(update_fields=['server_deadline'])

        return Response(
            {
                'status': 'SUCCESS',
                'attempt_id': str(attempt.id),
                'extra_minutes': extra_minutes,
                'server_deadline': attempt.server_deadline.isoformat(),
                'remaining_seconds': attempt.remaining_seconds,
            },
            status=status.HTTP_200_OK,
        )
