import json
import zipfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from PIL import Image

from scripts.teacher_capture_helper import CaptureSession, fetch_admin_public_key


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
    assert session.entries == []
    assert session.zip_path is None


def test_add_entry_invalidates_stale_zip_and_wipe_resets_session(tmp_path):
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    capture_dir = tmp_path / "capture_tmp"
    session = CaptureSession(tmp_dir=capture_dir)

    raw1, webp1 = session.save_region_capture(_make_dummy_image(), index=1)
    session.add_question_entry(
        raw_path=raw1,
        webp_path=webp1,
        question_type="MCQ_SINGLE",
        answer_key="A",
        teacher_identity_hash="teacher-hash-1",
        admin_public_key_pem=public_pem,
    )
    zip1 = session.build_zip_package()
    assert session.zip_path == zip1

    # Adding another entry must reset zip_path so upload_and_wipe never uses a stale ZIP
    raw2, webp2 = session.save_region_capture(_make_dummy_image(), index=2)
    session.add_question_entry(
        raw_path=raw2,
        webp_path=webp2,
        question_type="NUMERICAL",
        answer_key="42",
        teacher_identity_hash="teacher-hash-1",
        admin_public_key_pem=public_pem,
    )
    assert session.zip_path is None

    zip2 = session.build_zip_package()
    with zipfile.ZipFile(zip2, "r") as zf:
        manifest = json.loads(zf.read("manifest.json").decode("utf-8"))
        assert len(manifest["questions"]) == 2
        assert all("answer_key" not in q for q in manifest["questions"])

    session.wipe_tmp()
    assert not capture_dir.exists()
    assert session.entries == []
    assert session.zip_path is None


def test_add_question_entry_requires_admin_public_key(tmp_path):
    session = CaptureSession(tmp_dir=tmp_path / "capture_tmp")
    raw_path, webp_path = session.save_region_capture(_make_dummy_image(), index=1)

    with pytest.raises(ValueError, match="Admin public key is required"):
        session.add_question_entry(
            raw_path=raw_path,
            webp_path=webp_path,
            question_type="MCQ_SINGLE",
            answer_key="A",
            teacher_identity_hash="teacher-hash-1",
            admin_public_key_pem=None,
        )


def test_fetch_admin_public_key_success_and_vault_not_configured(monkeypatch):
    from scripts import teacher_capture_helper

    mock_get_ok = MagicMock(
        return_value=SimpleNamespace(
            status_code=200,
            json=lambda: {"status": "SUCCESS", "admin_public_key_pem": "-----BEGIN PUBLIC KEY-----\nABC\n-----END PUBLIC KEY-----"},
        )
    )
    monkeypatch.setattr(teacher_capture_helper, "requests", SimpleNamespace(get=mock_get_ok))

    pem = fetch_admin_public_key("http://localhost:8000/", "teacher-jwt")
    assert "BEGIN PUBLIC KEY" in pem
    mock_get_ok.assert_called_once_with(
        "http://localhost:8000/api/v1/question-banks/admin-public-key/",
        headers={"Authorization": "Bearer teacher-jwt"},
        timeout=30,
    )

    mock_get_404 = MagicMock(return_value=SimpleNamespace(status_code=404, json=lambda: {"code": "VAULT_NOT_INITIALIZED"}))
    monkeypatch.setattr(teacher_capture_helper, "requests", SimpleNamespace(get=mock_get_404))

    with pytest.raises(RuntimeError, match="HTTP 404"):
        fetch_admin_public_key("http://localhost:8000", "teacher-jwt")
