import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import UserRole
from apps.examinations.models import Examination
from apps.organizations.models import Organization
from apps.question_bank.models import Question, QuestionBank, QuestionType

User = get_user_model()


def test_encrypt_and_unlock_with_admin_super_password():
    from apps.question_bank.crypto import (
        decrypt_answer_key_with_admin,
        encrypt_answer_key,
        generate_admin_keypair,
    )

    super_password = "AdminSuperSecret!2026"
    pub_pem, enc_priv_pem = generate_admin_keypair(super_password)

    assert b"BEGIN PUBLIC KEY" in pub_pem
    assert b"BEGIN ENCRYPTED PRIVATE KEY" in enc_priv_pem
    assert super_password.encode("utf-8") not in enc_priv_pem

    vault_record = encrypt_answer_key(
        plain_key="B",
        teacher_identity_hash="teacher-hash-abc123",
        admin_public_key_pem=pub_pem,
    )

    assert "ciphertext" in vault_record
    assert "teacher_wrapped_key" in vault_record
    assert "admin_wrapped_key" in vault_record
    assert vault_record["ciphertext"] != "B"

    decrypted = decrypt_answer_key_with_admin(
        vault_record=vault_record,
        admin_super_password=super_password,
        encrypted_admin_privkey=enc_priv_pem,
    )
    assert decrypted == "B"


def test_wrong_super_password_fails_closed():
    from apps.question_bank.crypto import (
        InvalidSuperPasswordError,
        decrypt_answer_key_with_admin,
        encrypt_answer_key,
        generate_admin_keypair,
    )

    pub_pem, enc_priv_pem = generate_admin_keypair("CorrectPassword#1")
    vault_record = encrypt_answer_key(
        plain_key="42.5",
        teacher_identity_hash="teacher-hash-xyz",
        admin_public_key_pem=pub_pem,
    )

    with pytest.raises(InvalidSuperPasswordError):
        decrypt_answer_key_with_admin(
            vault_record=vault_record,
            admin_super_password="WrongPassword!999",
            encrypted_admin_privkey=enc_priv_pem,
        )


@pytest.mark.django_db
def test_unlock_results_endpoint_returns_403_on_bad_super_password_and_200_on_valid():
    from apps.question_bank.crypto import encrypt_answer_key, generate_admin_keypair

    super_password = "VaultMasterPassword!2026"
    pub_pem, enc_priv_pem = generate_admin_keypair(super_password)

    org = Organization.objects.create(
        name="Crypto Test Org",
        slug="crypto-test-org",
        admin_public_key_pem=pub_pem.decode("utf-8"),
        admin_encrypted_private_key=enc_priv_pem.decode("utf-8"),
    )
    admin_user = User.objects.create_user(
        username="orgadmin_crypto",
        password="password123",
        organization=org,
        role=UserRole.ORG_ADMIN,
    )
    teacher_user = User.objects.create_user(
        username="faculty_crypto",
        password="password123",
        organization=org,
        role=UserRole.FACULTY,
    )

    paper = QuestionBank.all_objects.create(
        organization=org,
        name="Encrypted Paper",
        exam_type="JEE_MAIN",
        created_by=teacher_user,
    )
    vault_q1 = encrypt_answer_key("C", "teacher-id-hash-1", pub_pem)
    q1 = Question.objects.create(
        question_bank=paper,
        question_number=1,
        question_type=QuestionType.MCQ_SINGLE,
        content_text="What is 2+2?",
        key="",
        encrypted_answer_payload=vault_q1,
    )
    exam = Examination.all_objects.create(
        organization=org,
        name="Crypto Exam",
        question_paper=paper,
        created_by=admin_user,
    )

    client = APIClient()
    client.defaults["HTTP_X_TENANT_ID"] = str(org.id)

    # Non-admin (teacher) cannot unlock results
    client.force_authenticate(user=teacher_user)
    resp_teacher = client.post(
        f"/api/v1/examinations/{exam.id}/unlock-results/",
        {"super_password": super_password},
        format="json",
    )
    assert resp_teacher.status_code == 403

    # Admin with wrong super password gets 403 and vault payload remains intact
    client.force_authenticate(user=admin_user)
    resp_bad = client.post(
        f"/api/v1/examinations/{exam.id}/unlock-results/",
        {"super_password": "wrong-super-password"},
        format="json",
    )
    assert resp_bad.status_code == 403
    assert "C" not in str(resp_bad.data)
    q1.refresh_from_db()
    assert q1.encrypted_answer_payload == vault_q1

    # Admin with valid super password gets 200 and unlocked_count == 1
    resp_ok = client.post(
        f"/api/v1/examinations/{exam.id}/unlock-results/",
        {"super_password": super_password},
        format="json",
    )
    assert resp_ok.status_code == 200
    assert resp_ok.data["status"] == "ok"
    assert resp_ok.data["unlocked_count"] == 1


@pytest.mark.django_db
def test_setup_vault_public_key_and_encrypted_question_flow():
    from apps.question_bank.crypto import encrypt_answer_key

    org = Organization.objects.create(name="Vault Flow Org", slug="vault-flow-org")
    admin_user = User.objects.create_user(
        username="orgadmin_vault",
        password="password123",
        organization=org,
        role=UserRole.ORG_ADMIN,
    )
    teacher_user = User.objects.create_user(
        username="faculty_vault",
        password="password123",
        organization=org,
        role=UserRole.FACULTY,
    )
    paper = QuestionBank.all_objects.create(
        organization=org,
        name="Vault Paper",
        exam_type="JEE_MAIN",
        created_by=teacher_user,
    )

    client = APIClient()
    client.defaults["HTTP_X_TENANT_ID"] = str(org.id)

    # Before setup, admin-public-key returns 404
    client.force_authenticate(user=teacher_user)
    resp_pub_before = client.get("/api/v1/question-banks/admin-public-key/")
    assert resp_pub_before.status_code == 404

    # Non-admin cannot setup vault
    resp_setup_teacher = client.post(
        "/api/v1/organizations/setup-vault/",
        {"super_password": "TeacherCannotSetThis!"},
        format="json",
    )
    assert resp_setup_teacher.status_code == 403

    # Admin initializes vault
    super_password = "OrgVaultPassword!2026"
    client.force_authenticate(user=admin_user)
    resp_setup = client.post(
        "/api/v1/organizations/setup-vault/",
        {"super_password": super_password},
        format="json",
    )
    assert resp_setup.status_code == 201
    pub_pem = resp_setup.data["admin_public_key_pem"]
    assert "BEGIN PUBLIC KEY" in pub_pem

    # Re-initializing vault fails closed with 409
    resp_reinit = client.post(
        "/api/v1/organizations/setup-vault/",
        {"super_password": "DifferentPassword!"},
        format="json",
    )
    assert resp_reinit.status_code == 409

    # Teacher fetches admin public key and creates a question with encrypted_answer_payload
    client.force_authenticate(user=teacher_user)
    resp_pub = client.get("/api/v1/question-banks/admin-public-key/")
    assert resp_pub.status_code == 200
    assert resp_pub.data["admin_public_key_pem"] == pub_pem

    vault_payload = encrypt_answer_key("42", "teacher-vault-hash", pub_pem)
    resp_q = client.post(
        f"/api/v1/question-banks/{paper.id}/questions/",
        {
            "question_type": "NUMERICAL",
            "content_text": "What is the answer to life?",
            "key": "",
            "encrypted_answer_payload": vault_payload,
        },
        format="json",
    )
    assert resp_q.status_code == 201
    q_id = resp_q.data["id"]
    q_obj = Question.objects.get(id=q_id)
    assert q_obj.key == ""
    assert q_obj.encrypted_answer_payload == vault_payload


@pytest.mark.django_db
def test_unlock_results_evaluates_encrypted_only_questions():
    from datetime import timedelta
    from decimal import Decimal
    from django.utils import timezone

    from apps.analytics.models import QuestionResponseReview, Result
    from apps.engine.models import AttemptResponse, AttemptStatus, ExaminationAttempt
    from apps.question_bank.crypto import encrypt_answer_key, generate_admin_keypair
    from apps.question_bank.models import Option

    super_password = "EvalUnlockPassword!2026"
    pub_pem, enc_priv_pem = generate_admin_keypair(super_password)

    org = Organization.objects.create(
        name="Eval Crypto Org",
        slug="eval-crypto-org",
        admin_public_key_pem=pub_pem.decode("utf-8"),
        admin_encrypted_private_key=enc_priv_pem.decode("utf-8"),
    )
    admin_user = User.objects.create_user(
        username="orgadmin_eval",
        password="password123",
        organization=org,
        role=UserRole.ORG_ADMIN,
    )
    teacher_user = User.objects.create_user(
        username="faculty_eval",
        password="password123",
        organization=org,
        role=UserRole.FACULTY,
    )
    student_user = User.objects.create_user(
        username="student_eval",
        password="password123",
        organization=org,
        role=UserRole.STUDENT,
    )

    paper = QuestionBank.all_objects.create(
        organization=org,
        name="Encrypted Scoring Paper",
        exam_type="JEE_MAIN",
        created_by=teacher_user,
    )
    q_mcq = Question.objects.create(
        question_bank=paper,
        question_number=1,
        question_type=QuestionType.MCQ_SINGLE,
        content_text="Pick B",
        key="",
        positive_marks=Decimal("4.00"),
        negative_marks=Decimal("1.00"),
        encrypted_answer_payload=encrypt_answer_key('{"correct": ["B"]}', "teacher-hash", pub_pem),
    )
    for opt_key in ("A", "B", "C", "D"):
        Option.objects.create(
            question=q_mcq,
            option_key=opt_key,
            content_text=f"Option {opt_key}",
            is_correct=False,
        )

    q_num = Question.objects.create(
        question_bank=paper,
        question_number=2,
        question_type=QuestionType.NUMERICAL,
        content_text="Enter 42.5",
        key="",
        positive_marks=Decimal("4.00"),
        negative_marks=Decimal("0.00"),
        encrypted_answer_payload=encrypt_answer_key("42.5", "teacher-hash", pub_pem),
    )

    exam = Examination.all_objects.create(
        organization=org,
        name="Encrypted Scoring Exam",
        question_paper=paper,
        created_by=admin_user,
    )
    now = timezone.now()
    attempt = ExaminationAttempt.objects.create(
        examination=exam,
        user=student_user,
        server_deadline=now + timedelta(hours=1),
        submitted_at=now,
        status=AttemptStatus.SUBMITTED,
    )
    AttemptResponse.objects.create(
        attempt=attempt,
        question=q_mcq,
        selected_options=["B"],
    )
    AttemptResponse.objects.create(
        attempt=attempt,
        question=q_num,
        numerical_value="42.5",
    )

    client = APIClient()
    client.defaults["HTTP_X_TENANT_ID"] = str(org.id)
    client.force_authenticate(user=admin_user)

    resp = client.post(
        f"/api/v1/examinations/{exam.id}/unlock-results/",
        {"super_password": super_password},
        format="json",
    )
    assert resp.status_code == 200
    assert resp.data["status"] == "ok"
    assert resp.data["unlocked_count"] == 2
    assert resp.data["evaluated_count"] == 1

    result = Result.objects.get(attempt=attempt)
    assert result.total_score == Decimal("8.00")
    assert result.maximum_score == Decimal("8.00")
    outcomes = list(
        QuestionResponseReview.objects.filter(section__scorecard__result=result)
        .order_by("question__question_number")
        .values_list("outcome", flat=True)
    )
    assert outcomes == [
        QuestionResponseReview.Outcome.CORRECT,
        QuestionResponseReview.Outcome.CORRECT,
    ]
