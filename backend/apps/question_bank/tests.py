import io
import json
import zipfile
from PIL import Image
from django.test import TestCase
from django.contrib.auth import get_user_model
from apps.organizations.models import Organization
from apps.accounts.models import UserRole
from apps.question_bank.models import QuestionBank, Question, Option, QuestionType
from apps.question_bank.importers import ingest_zip_package, process_and_save_image
from apps.question_bank.crypto import generate_admin_keypair, encrypt_answer_key, decrypt_answer_key_with_admin

User = get_user_model()

class BulkZipIngestTestCase(TestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="Test Institute", slug="test-inst")
        self.user = User.objects.create_user(
            username="faculty1",
            password="password123",
            organization=self.org,
            role=UserRole.FACULTY
        )
        self.paper = QuestionBank.objects.create(
            organization=self.org,
            name="JEE Mock 1",
            exam_type="JEE_MAIN"
        )

    def create_dummy_image_bytes(self, color='blue', size=(1600, 1200)):
        img = Image.new('RGB', size, color=color)
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        return buf.getvalue()

    def test_direct_screenshot_zip_ingest(self):
        zip_buf = io.BytesIO()
        with zipfile.ZipFile(zip_buf, 'w') as zf:
            zf.writestr('q1_diagram.png', self.create_dummy_image_bytes('red'))
            zf.writestr('q2_circuit.png', self.create_dummy_image_bytes('green'))
            zf.writestr('q10_formula.png', self.create_dummy_image_bytes('blue'))
        
        zip_buf.seek(0)
        res = ingest_zip_package(zip_buf, self.paper, user=self.user, reason="Captured via Windows Screenshot Agent")
        
        self.assertEqual(res['mode'], 'SCREENSHOT_IMAGES')
        self.assertEqual(res['questions_created'], 3)
        
        questions = Question.objects.filter(question_bank=self.paper).order_by('question_number')
        self.assertEqual(questions.count(), 3)
        
        q1 = questions[0]
        self.assertTrue(q1.image_url.endswith('.webp'))
        self.assertTrue(q1.raw_image_url.endswith('.png'))
        self.assertEqual(q1.upload_metadata['uploaded_by'], 'faculty1')
        self.assertEqual(q1.upload_metadata['reason'], "Captured via Windows Screenshot Agent")
        self.assertEqual(q1.options.count(), 4)

    def test_manifest_zip_ingest_stores_encrypted_answer_payload(self):
        public_pem, encrypted_priv_pem = generate_admin_keypair("SuperSecret#2026")
        encrypted_payload = encrypt_answer_key("B", "teacher-hash-1", public_pem)

        raw_bytes = self.create_dummy_image_bytes('purple', size=(1600, 1200))
        opt_img = Image.new('RGB', (1200, 900), color='purple')
        opt_buf = io.BytesIO()
        opt_img.save(opt_buf, format='WEBP', quality=80)
        opt_bytes = opt_buf.getvalue()

        manifest = {
            "version": 1,
            "questions": [
                {
                    "question_number": 1,
                    "question_type": QuestionType.MCQ_SINGLE,
                    "raw_image": "q001_raw.png",
                    "opt_image": "q001_opt.webp",
                    "teacher_identity_hash": "teacher-hash-1",
                    "encrypted_answer_payload": encrypted_payload,
                }
            ],
        }

        zip_buf = io.BytesIO()
        with zipfile.ZipFile(zip_buf, 'w') as zf:
            zf.writestr('q001_raw.png', raw_bytes)
            zf.writestr('q001_opt.webp', opt_bytes)
            zf.writestr('manifest.json', json.dumps(manifest))

        zip_buf.seek(0)
        res = ingest_zip_package(zip_buf, self.paper, user=self.user, reason="Teacher Capture Helper")

        self.assertEqual(res['mode'], 'CAPTURE_MANIFEST')
        self.assertEqual(res['questions_created'], 1)

        q = Question.objects.get(question_bank=self.paper)
        self.assertEqual(q.question_type, QuestionType.MCQ_SINGLE)
        self.assertTrue(q.image_url.endswith('_opt.webp'))
        self.assertTrue(q.raw_image_url.endswith('_raw.png'))
        self.assertEqual(q.key, '')
        self.assertEqual(q.encrypted_answer_payload['version'], 2)
        self.assertEqual(q.encrypted_answer_payload['algorithm'], 'ML-KEM-768+RSA-OAEP+AES-256-GCM')
        self.assertEqual(
            decrypt_answer_key_with_admin(q.encrypted_answer_payload, "SuperSecret#2026", encrypted_priv_pem),
            "B",
        )

    def test_manifest_zip_ingest_skips_missing_images_and_records_error(self):
        manifest = {
            "version": 1,
            "questions": [
                {
                    "question_number": 1,
                    "question_type": QuestionType.MCQ_SINGLE,
                    "raw_image": "missing_raw.png",
                    "opt_image": "missing_opt.webp",
                    "teacher_identity_hash": "teacher-hash-1",
                    "answer_key": "A",
                }
            ],
        }

        zip_buf = io.BytesIO()
        with zipfile.ZipFile(zip_buf, 'w') as zf:
            zf.writestr('manifest.json', json.dumps(manifest))

        zip_buf.seek(0)
        res = ingest_zip_package(zip_buf, self.paper, user=self.user, reason="Teacher Capture Helper")

        self.assertEqual(res['mode'], 'CAPTURE_MANIFEST')
        self.assertEqual(res['questions_created'], 0)
        self.assertEqual(len(res['errors']), 1)
        self.assertIn('missing_raw.png', res['errors'][0])
        self.assertEqual(Question.objects.filter(question_bank=self.paper).count(), 0)
