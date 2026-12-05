from django.conf import settings
from django.core.mail import send_mail


def send_exam_email_notification(exam, students, subject_prefix: str = "Exam Reminder") -> int:
    """
    Send email-only exam schedule notifications to assigned students
    using Django's configured SMTP / console email backend.
    """
    sent_count = 0
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@exam-kraft.local")
    exam_name = getattr(exam, "name", "Examination")

    for student in students:
        email = getattr(student, "email", None)
        if not email:
            continue
        send_mail(
            subject=f"[{subject_prefix}] {exam_name}",
            message=(
                f"Hello {getattr(student, 'username', 'Candidate')},\n\n"
                f"This is an update regarding your examination: {exam_name}.\n"
                f"Duration: {getattr(exam, 'duration_minutes', 60)} minutes.\n"
                f"Please log in to the Exam-Kraft portal on time.\n"
            ),
            from_email=from_email,
            recipient_list=[email],
            fail_silently=True,
        )
        sent_count += 1

    return sent_count
