import json
import zipfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from PIL import Image

from scripts.teacher_capture_helper import CaptureSession


def _make_dummy_image(size=(800, 600), color="navy") -> Image.Image:
    return Image.new("RGB", size, color=color)


def test_gate_blocks_missing_type_or_answer(tmp_path):
    session = CaptureSession(tmp_dir=tmp_path / "capture_tmp")
    raw_path, webp_path = session.save_region_capture(_make_dummy_image(), index=1)

    assert session.validate_question_gate(None, "A") is False
    assert session.validate_question_gate("", "A") is False
    assert session.validate_question_gate("INVALID_TYPE", "A") is False
    assert session.validate_question_gate("MCQ_SINGLE", None) is False
    assert session.validate_question_gate("MCQ_SINGLE", "   ") is False
    assert session.validate_question_gate("MCQ_SINGLE", "B") is True

    with pytest.raises(ValueError):
        session.add_question_entry(
            raw_path=raw_path,
            webp_path=webp_path,
            question_type="",
            answer_key="B",
            teacher_identity_hash="teacher-hash-123",
        )

    with pytest.raises(ValueError):
        session.add_question_entry(
            raw_path=raw_path,
            webp_path=webp_path,
            question_type="INVALID_TYPE",
            answer_key="B",
            teacher_identity_hash="teacher-hash-123",
        )

    with pytest.raises(ValueError):
        session.add_question_entry(
            raw_path=raw_path,
            webp_path=webp_path,
            question_type="MCQ_SINGLE",
            answer_key="",
            teacher_identity_hash="teacher-hash-123",
        )


def test_save_region_creates_raw_and_webp_and_wipe_removes_tmp(tmp_path):
    capture_dir = tmp_path / "capture_tmp"
    session = CaptureSession(tmp_dir=capture_dir)

    raw_path, webp_path = session.save_region_capture(_make_dummy_image(size=(1600, 1200)), index=1)

    assert raw_path.exists()
    assert webp_path.exists()
    assert raw_path.name.endswith("_raw.png")
    assert webp_path.name.endswith("_opt.webp")
    assert raw_path.parent == capture_dir
    assert webp_path.parent == capture_dir

    with Image.open(webp_path) as webp_img:
        assert webp_img.format == "WEBP"
        assert max(webp_img.size) <= 1200

    session.wipe_tmp()
    assert not capture_dir.exists()


def test_upload_and_wipe_only_wipes_on_success(tmp_path, monkeypatch):
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    from scripts import teacher_capture_helper

    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    capture_dir = tmp_path / "capture_tmp"
    session = CaptureSession(tmp_dir=capture_dir)
    raw_path, webp_path = session.save_region_capture(_make_dummy_image(), index=1)

    entry = session.add_question_entry(
        raw_path=raw_path,
        webp_path=webp_path,
        question_type="MCQ_SINGLE",
        answer_key="C",
        teacher_identity_hash="teacher-hash-abc",
        admin_public_key_pem=public_pem,
    )
    assert "answer_key" not in entry
    assert entry["encrypted_answer_payload"]["version"] == 1

    zip_path = session.build_zip_package()
    assert zip_path.exists()
    with zipfile.ZipFile(zip_path, "r") as zf:
        manifest = json.loads(zf.read("manifest.json").decode("utf-8"))
        assert len(manifest["questions"]) == 1
        assert "answer_key" not in manifest["questions"][0]

    # 500 -> tmp preserved
    mock_post = MagicMock(return_value=SimpleNamespace(status_code=500, text="Server Error"))
    monkeypatch.setattr(teacher_capture_helper, "requests", SimpleNamespace(post=mock_post))

    ok_fail = session.upload_and_wipe("http://localhost:8000", "jwt-token", "paper-123")
    assert ok_fail is False
    assert capture_dir.exists()
    assert zip_path.exists()
    mock_post.assert_called_once()
    assert mock_post.call_args.args[0] == "http://localhost:8000/api/v1/question-banks/paper-123/import-zip/"

    # 201 -> tmp wiped
    mock_post_ok = MagicMock(return_value=SimpleNamespace(status_code=201, text="Created"))
    monkeypatch.setattr(teacher_capture_helper, "requests", SimpleNamespace(post=mock_post_ok))

    ok_success = session.upload_and_wipe("http://localhost:8000", "jwt-token", "paper-123")
    assert ok_success is True
    assert not capture_dir.exists()
