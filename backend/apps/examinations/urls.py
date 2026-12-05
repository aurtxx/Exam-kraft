from django.urls import path
from apps.engine.views import LiveInvigilatorView
from .views import (
    ExaminationListCreateView,
    ExaminationDetailView,
    AssignCandidatesView,
    PublishExaminationView,
    StaffPreviewView,
    UnlockResultsView,
    AddQuestionToExamView,
    PracticeExamView,
)
from apps.engine.views import StartAttemptView
from apps.analytics.views import EvaluateExaminationView, ExaminationResultsView

urlpatterns = [
    path('', ExaminationListCreateView.as_view(), name='examinations-list-create'),
    path('<uuid:id>/', ExaminationDetailView.as_view(), name='examinations-detail'),
    path('<uuid:id>/start/', StartAttemptView.as_view(), name='examinations-start'),
    path('<uuid:id>/assign-candidates/', AssignCandidatesView.as_view(), name='examinations-assign-candidates'),
    path('<uuid:id>/publish/', PublishExaminationView.as_view(), name='examinations-publish'),
    path('<uuid:id>/preview/', StaffPreviewView.as_view(), name='examinations-preview'),
    path('<uuid:id>/unlock-results/', UnlockResultsView.as_view(), name='examinations-unlock-results'),
    path('<uuid:id>/add-question/', AddQuestionToExamView.as_view(), name='examinations-add-question'),
    path('<uuid:exam_id>/evaluate/', EvaluateExaminationView.as_view(), name='examinations-evaluate'),
    path('<uuid:exam_id>/results/', ExaminationResultsView.as_view(), name='examinations-results'),
    path('<uuid:exam_id>/live-status/', LiveInvigilatorView.as_view(), name='examinations-live-status'),
    path('<uuid:exam_id>/practice/', PracticeExamView.as_view(), name='examinations-practice'),
]
