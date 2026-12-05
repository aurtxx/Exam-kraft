import copy
import uuid
from django.conf import settings
from django.utils.dateparse import parse_datetime
from django.db import transaction
from django.db.models import Max, Q, Sum
from django.utils import timezone
from .candidates import candidate_examinations
from rest_framework import status, generics, exceptions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import (
    Examination,
    ExaminationSection,
    ExaminationQuestion,
    CandidateAssignment,
    ExaminationStatus,
)
from .serializers import (
    ExaminationSerializer,
)
from apps.question_bank.models import Option, Question, QuestionBank
from apps.question_bank.serializers import QuestionSerializer
from apps.organizations.models import Batch, ExaminationCenter
from apps.accounts.models import User, UserRole
from apps.accounts.permissions import (
    IsActiveTenantMember,
    IsOrgAdmin,
    IsStudent,
    IsOrgAdminOrFaculty,
    IsOrgAdminOrReadOnly,
    require_tenant,
)
from apps.analytics.services import evaluate_examination
from apps.engine.services import invalidate_exam_delivery_cache
from apps.question_bank.crypto import (
    InvalidSuperPasswordError,
    decrypt_answer_key_with_admin,
    load_admin_private_key,
)


class ExaminationListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdminOrReadOnly]

    def get(self, request):
        tenant = require_tenant(request)
        qs = Examination.objects.filter(organization=tenant)

        serializer = ExaminationSerializer(qs, many=True)
        return Response({
            'status': 'SUCCESS',
            'examinations': serializer.data,
        }, status=status.HTTP_200_OK)

    @transaction.atomic
    def post(self, request):
        tenant = require_tenant(request)
        data = request.data

        # 1. Validate duration
        duration_raw = data.get('duration_minutes', 60)
        try:
            duration = int(duration_raw)
        except (ValueError, TypeError):
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_DURATION',
                'message': 'Duration must be an integer.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if duration <= 0:
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_DURATION',
                'message': 'Examination duration must be greater than zero.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if duration > 1440:
            return Response({
                'status': 'ERROR',
                'code': 'DURATION_OVERFLOW',
                'message': 'Examination duration cannot exceed 1440 minutes (24 hours).'
            }, status=status.HTTP_400_BAD_REQUEST)

        # 2. Validate start and end windows
        start_raw = data.get('start_window')
        end_raw = data.get('end_window')
        start_dt = parse_datetime(start_raw) if start_raw else None
        end_dt = parse_datetime(end_raw) if end_raw else None

        if start_dt and end_dt and start_dt >= end_dt:
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_WINDOW',
                'message': 'start_window must be chronologically before end_window.'
            }, status=status.HTTP_400_BAD_REQUEST)

        name = data.get('name') or data.get('title') or 'Untitled Examination'
        code = data.get('code') or f"EX_{uuid.uuid4().hex[:6].upper()}"
        slug = data.get('slug') or f"exam-{uuid.uuid4().hex[:6]}"

        qpid = data.get('question_paper_id')
        paper = None
        if qpid:
            paper = QuestionBank.all_objects.filter(id=qpid, organization=tenant).first() if is_valid_uuid(qpid) else None
            if paper is None:
                raise exceptions.ValidationError({'question_paper_id': 'Unknown question paper.'})

        batches = Batch.all_objects.filter(organization=tenant)
        batch_ids = set(data.get('batch_ids') or [])
        if any(not is_valid_uuid(bid) for bid in batch_ids):
            raise exceptions.ValidationError({'batch_ids': 'Invalid batch ID.'})
        selected_batches = list(batches.filter(id__in=batch_ids))
        if len(selected_batches) != len(batch_ids):
            raise exceptions.ValidationError({'batch_ids': 'Unknown batch.'})

        total_marks = data.get('total_marks')
        if total_marks is None:
            total_marks = paper.questions.aggregate(total=Sum('positive_marks'))['total'] if paper else 0
        exam = Examination.all_objects.create(
            organization=tenant,
            name=name,
            code=code,
            slug=slug,
            question_paper=paper,
            instructions=data.get('instructions', ''),
            duration_minutes=duration,
            total_marks=total_marks or 0,
            passing_marks=data.get('passing_marks'),
            status=ExaminationStatus.DRAFT,
            start_window=start_dt,
            end_window=end_dt,
            shuffle_questions=bool(data.get('shuffle_questions', data.get('shuf', False))),
            shuffle_options=bool(data.get('shuffle_options', False)),
            camera_proctoring=bool(data.get('camera_proctoring', data.get('cam', False))),
            max_window_switches=int(data.get('max_window_switches', data.get('num_swics', 5))),
            allow_section_skip=bool(data.get('allow_section_skip', data.get('sec_skip', True))),
            practice_mode=bool(data.get('practice_mode', False)),
            pc_only=bool(data.get('pc_only', False)),
            hide_results=bool(data.get('hide_results', False)),
            hide_rank=bool(data.get('hide_rank', False)),
            hide_analytics=bool(data.get('hide_analytics', False)),
            short_url=f"{getattr(settings, 'SHORT_URL_BASE', 'https://examkraft.in')}/{slug}",
            created_by=request.user if request.user.is_authenticated else None,
        )

        for batch in selected_batches:
            CandidateAssignment.objects.create(exam=exam, batch=batch)

        serializer = ExaminationSerializer(exam)
        return Response({
            'status': 'SUCCESS',
            'id': str(exam.id),
            'short_url': exam.short_url,
            'examination': serializer.data,
            'message': 'Examination created successfully.',
        }, status=status.HTTP_201_CREATED)


class ExaminationDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdminOrReadOnly]
    serializer_class = ExaminationSerializer
    lookup_field = 'id'

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        invalidate_exam_delivery_cache(self.kwargs.get('id'))
        return response

    def perform_destroy(self, instance):
        exam_id = instance.id
        super().perform_destroy(instance)
        invalidate_exam_delivery_cache(exam_id)

    def get_queryset(self):
        queryset = Examination.objects.filter(organization=require_tenant(self.request))
        if self.request.method in ('PUT', 'PATCH'):
            return queryset.select_for_update()
        return queryset


def is_valid_uuid(val):
    try:
        uuid.UUID(str(val))
        return True
    except (ValueError, TypeError, AttributeError):
        return False


class AssignCandidatesView(APIView):
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdminOrReadOnly]

    @transaction.atomic
    def post(self, request, id):
        tenant = require_tenant(request)
        if not is_valid_uuid(id):
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.'
            }, status=status.HTTP_404_NOT_FOUND)

        exam = Examination.all_objects.select_for_update().filter(id=id, organization=tenant).first()
        if not exam:
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.'
            }, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        student_ids = data.get('student_ids', [])
        batch_ids = data.get('batch_ids', [])
        center_ids = data.get('centre_ids', data.get('center_ids', []))

        students = User.objects.filter(organization=tenant, role=UserRole.STUDENT)
        batches = Batch.all_objects.filter(organization=tenant)
        centers = ExaminationCenter.all_objects.filter(organization=tenant)
        assigned_count = 0
        for field, identifiers, queryset, alternate in (
            ('student', student_ids, students, 'username'),
            ('batch', batch_ids, batches, 'code'),
            ('center', center_ids, centers, 'code'),
        ):
            for identifier in identifiers:
                target = queryset.filter(pk=identifier).first() if is_valid_uuid(identifier) else None
                if target is None:
                    target = queryset.filter(**{alternate: identifier}).first()
                if target is not None:
                    _, created = CandidateAssignment.objects.get_or_create(exam=exam, **{field: target})
                    assigned_count += int(created)

        return Response({
            'status': 'SUCCESS',
            'assigned_count': assigned_count,
            'message': f'{assigned_count} candidates assigned to examination.',
        }, status=status.HTTP_200_OK)


class PublishExaminationView(APIView):
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdminOrReadOnly]

    @transaction.atomic
    def post(self, request, id):
        tenant = require_tenant(request)
        if not is_valid_uuid(id):
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.'
            }, status=status.HTTP_404_NOT_FOUND)

        exam = Examination.objects.select_for_update().filter(id=id, organization=tenant).first()
        if not exam:
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.'
            }, status=status.HTTP_404_NOT_FOUND)

        if exam.status != ExaminationStatus.DRAFT:
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_STATUS',
                'message': 'Only draft examinations can be published.',
            }, status=status.HTTP_400_BAD_REQUEST)

        if exam.start_window and exam.end_window and exam.start_window >= exam.end_window:
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_WINDOW',
                'message': 'The examination end window must be after the start window.',
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check question count
        q_count = 0
        paper = None
        if exam.question_paper_id:
            paper = QuestionBank.all_objects.select_for_update().filter(pk=exam.question_paper_id, organization=tenant).first()
            if paper is None:
                raise exceptions.ValidationError({'question_paper_id': 'Unknown question paper.'})
            q_count = paper.questions.count()
        if q_count == 0:
            q_count = ExaminationQuestion.objects.filter(exam_section__exam=exam).count()

        if q_count == 0:
            return Response({
                'status': 'ERROR',
                'code': 'EMPTY_EXAM',
                'message': 'Cannot publish an examination with zero questions. Please add questions first.'
            }, status=status.HTTP_400_BAD_REQUEST)

        exam.status = ExaminationStatus.PUBLISHED
        exam.save(update_fields=['status'])

        if paper:
            paper.is_locked = True
            paper.save(update_fields=['is_locked'])

        invalidate_exam_delivery_cache(exam.id)

        return Response({
            'status': 'PUBLISHED',
            'message': 'Examination published successfully.',
        }, status=status.HTTP_200_OK)


class StaffPreviewView(APIView):
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdminOrFaculty]

    def get(self, request, id):
        tenant = require_tenant(request)
        if not is_valid_uuid(id):
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.'
            }, status=status.HTTP_404_NOT_FOUND)

        exam = Examination.all_objects.filter(id=id, organization=tenant).first()
        if not exam:
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.'
            }, status=status.HTTP_404_NOT_FOUND)

        questions_data = []
        paper = QuestionBank.all_objects.filter(pk=exam.question_paper_id, organization=tenant).first()
        if paper:
            qs = paper.questions.all().order_by('question_number')
            questions_data = QuestionSerializer(qs, many=True).data

        return Response({
            'status': 'SUCCESS',
            'exam': ExaminationSerializer(exam).data,
            'questions': questions_data,
        }, status=status.HTTP_200_OK)


class CandidateExaminationView(APIView):
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsStudent]

    def get(self, request, id=None):
        exams = candidate_examinations(request.user)
        if id is not None:
            exam = generics.get_object_or_404(exams, pk=id)
            return Response({'exam': self.metadata(exam)})

        now = timezone.now()
        exams = exams.filter(
            Q(end_window__isnull=True) | Q(end_window__gt=now)
        )
        return Response({'examinations': [self.metadata(exam) for exam in exams]})

    @staticmethod
    def metadata(exam):
        return {
            'id': exam.id,
            'name': exam.name,
            'instructions': exam.instructions,
            'duration_minutes': exam.duration_minutes,
            'total_marks': exam.total_marks,
            'start_window': exam.start_window,
            'end_window': exam.end_window,
            'camera_proctoring': exam.camera_proctoring,
            'max_window_switches': exam.max_window_switches,
        }


class UnlockResultsView(APIView):
    """Admin-only endpoint to unlock encrypted answer keys in memory for result evaluation."""
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdmin]
    throttle_scope = 'unlock_vault'

    def post(self, request, id):
        tenant = require_tenant(request)
        if not is_valid_uuid(id):
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.',
            }, status=status.HTTP_404_NOT_FOUND)

        exam = Examination.all_objects.filter(id=id, organization=tenant).first()
        if not exam:
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.',
            }, status=status.HTTP_404_NOT_FOUND)

        if not tenant.admin_encrypted_private_key:
            return Response({
                'status': 'ERROR',
                'code': 'VAULT_NOT_INITIALIZED',
                'message': 'Organization answer-key vault is not initialized.',
            }, status=status.HTTP_400_BAD_REQUEST)

        super_password = request.data.get('super_password', '')
        try:
            private_key = load_admin_private_key(
                super_password,
                tenant.admin_encrypted_private_key,
            )
        except InvalidSuperPasswordError:
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_SUPER_PASSWORD',
                'message': 'Invalid admin super password.',
            }, status=status.HTTP_403_FORBIDDEN)

        questions_by_id = {}
        if exam.question_paper_id:
            paper = QuestionBank.all_objects.filter(pk=exam.question_paper_id, organization=tenant).first()
            if paper:
                for q in paper.questions.all():
                    questions_by_id[q.id] = q
        for eq in ExaminationQuestion.objects.filter(exam_section__exam=exam).select_related('question'):
            questions_by_id[eq.question_id] = eq.question

        unlocked_keys = {}
        for q_id, question in questions_by_id.items():
            payload = question.encrypted_answer_payload
            if isinstance(payload, dict) and payload.get('ciphertext') and payload.get('admin_wrapped_key'):
                try:
                    unlocked_keys[str(q_id)] = decrypt_answer_key_with_admin(
                        payload,
                        super_password,
                        tenant.admin_encrypted_private_key,
                        private_key=private_key,
                    )
                except InvalidSuperPasswordError:
                    return Response({
                        'status': 'ERROR',
                        'code': 'INVALID_SUPER_PASSWORD',
                        'message': 'Failed to decrypt one or more answer keys.',
                    }, status=status.HTTP_403_FORBIDDEN)

        evaluated_count = evaluate_examination(exam.pk, override_keys=unlocked_keys)

        return Response({
            'status': 'ok',
            'unlocked_count': len(unlocked_keys),
            'evaluated_count': evaluated_count,
        }, status=status.HTTP_200_OK)


class AddQuestionToExamView(APIView):
    """Attach or clone a question into an examination's question_paper bank."""
    permission_classes = [IsAuthenticated, IsActiveTenantMember, IsOrgAdminOrFaculty]

    @transaction.atomic
    def post(self, request, id):
        tenant = require_tenant(request)
        if not is_valid_uuid(id):
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.',
            }, status=status.HTTP_404_NOT_FOUND)

        exam = Examination.all_objects.select_for_update().filter(id=id, organization=tenant).first()
        if not exam:
            return Response({
                'status': 'ERROR',
                'code': 'NOT_FOUND',
                'message': f'Examination {id} not found.',
            }, status=status.HTTP_404_NOT_FOUND)

        question_id = request.data.get('question_id')
        if not question_id or not is_valid_uuid(question_id):
            return Response({
                'status': 'ERROR',
                'code': 'INVALID_QUESTION_ID',
                'message': 'A valid question_id UUID is required.',
            }, status=status.HTTP_400_BAD_REQUEST)

        source_question = (
            Question.objects.select_related('question_bank')
            .prefetch_related('options', 'tags')
            .filter(id=question_id, question_bank__organization=tenant)
            .first()
        )
        if not source_question:
            return Response({
                'status': 'ERROR',
                'code': 'QUESTION_NOT_FOUND',
                'message': f'Question {question_id} not found.',
            }, status=status.HTTP_404_NOT_FOUND)

        paper = exam.question_paper
        if paper is None:
            paper = QuestionBank.objects.create(
                organization=tenant,
                name=f'{exam.name} Paper',
                created_by=request.user if request.user.is_authenticated else None,
            )
            exam.question_paper = paper
            exam.save(update_fields=['question_paper', 'updated_at'])

        if source_question.question_bank_id == paper.id:
            invalidate_exam_delivery_cache(exam.id)
            return Response({
                'status': 'SUCCESS',
                'already_present': True,
                'exam_id': str(exam.id),
                'question_bank_id': str(paper.id),
                'question': QuestionSerializer(source_question).data,
            }, status=status.HTTP_200_OK)

        next_number = (paper.questions.aggregate(max_num=Max('question_number'))['max_num'] or 0) + 1
        cloned_question = Question.objects.create(
            question_bank=paper,
            section_name=source_question.section_name,
            question_number=next_number,
            question_type=source_question.question_type,
            content_text=source_question.content_text,
            content_html=source_question.content_html,
            image_url=source_question.image_url,
            raw_image_url=source_question.raw_image_url,
            explanation=source_question.explanation,
            difficulty=source_question.difficulty,
            key=source_question.key,
            encrypted_answer_payload=copy.deepcopy(source_question.encrypted_answer_payload),
            positive_marks=source_question.positive_marks,
            negative_marks=source_question.negative_marks,
            partial_marks=source_question.partial_marks,
            is_cancelled=source_question.is_cancelled,
            numerical_min=source_question.numerical_min,
            numerical_max=source_question.numerical_max,
            coding_language=source_question.coding_language,
            code_boilerplate=source_question.code_boilerplate,
            test_cases=copy.deepcopy(source_question.test_cases),
            upload_metadata=copy.deepcopy(source_question.upload_metadata),
        )
        Option.objects.bulk_create([
            Option(
                question=cloned_question,
                option_key=opt.option_key,
                content_text=opt.content_text,
                content_html=opt.content_html,
                is_correct=opt.is_correct,
                order=opt.order,
            )
            for opt in source_question.options.all()
        ])
        if source_question.tags.exists():
            cloned_question.tags.set(source_question.tags.all())

        invalidate_exam_delivery_cache(exam.id)

        return Response({
            'status': 'SUCCESS',
            'already_present': False,
            'exam_id': str(exam.id),
            'question_bank_id': str(paper.id),
            'question': QuestionSerializer(cloned_question).data,
        }, status=status.HTTP_201_CREATED)


class PracticeExamView(APIView):
    """Post-exam untimed practice mode for students on EVALUATED examinations."""
    permission_classes = [IsAuthenticated, IsActiveTenantMember]

    def get(self, request, exam_id):
        tenant = require_tenant(request)
        exam_qs = Examination.all_objects.filter(id=exam_id)
        if tenant:
            exam_qs = exam_qs.filter(organization=tenant)
        exam = exam_qs.first()
        if not exam:
            return Response({'status': 'ERROR', 'message': 'Examination not found.'}, status=status.HTTP_404_NOT_FOUND)
        if exam.status != 'EVALUATED':
            return Response(
                {'status': 'ERROR', 'message': 'Practice mode is available only after results are evaluated.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        questions = []
        for eq in exam.exam_questions.select_related('question').order_by('order'):
            q = eq.question
            questions.append({
                'id': str(q.id),
                'section': q.section,
                'question_type': q.question_type,
                'content_text': q.content_text,
                'options': q.options,
                'key': q.key,
                'explanation': q.explanation,
            })

        return Response(
            {
                'status': 'SUCCESS',
                'mode': 'PRACTICE',
                'exam': {'id': str(exam.id), 'name': exam.name},
                'questions': questions,
            },
            status=status.HTTP_200_OK,
        )
