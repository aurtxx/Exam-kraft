"""
Teacher Floating Desktop Capture Helper for Exam-Kraft v2.

Provides:
- `CaptureSession`: dual-format region capture (`_raw.png` + `_opt.webp`),
  mandatory Question Type + Answer Key validation gate, envelope-encrypted
  `manifest.json` packaging, ZIP upload to `/api/v1/question-banks/<paper_id>/import-zip/`,
  and immediate local `tmp/` wipe upon confirmed `200`/`201` upload.
- `launch_floating_helper`: Tkinter always-on-top floating capture UI with
  fullscreen drag-to-select overlay (`Enter` confirms, `Esc` cancels) and
  mandatory Question Type + Answer Key gate.
"""

from __future__ import annotations

import base64
import json
import os
import shutil
import tempfile
import urllib.error
import urllib.request
import uuid
import zipfile
from pathlib import Path

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from PIL import Image

try:
    import requests
except ImportError:  # pragma: no cover - fallback when requests is absent
    requests = None

QUESTION_TYPES: tuple[str, ...] = (
    "MCQ_SINGLE",
    "MCQ_MULTI",
    "NUMERICAL",
    "SINGLE_DIGIT",
    "TRUE_FALSE",
    "ONE_WORD",
    "SUBJECTIVE",
    "CODING",
)


def _standalone_encrypt_answer_key(
    plain_key: str,
    teacher_identity_hash: str,
    admin_public_key_pem: bytes | str,
) -> dict:
    """Envelope-encrypt `plain_key` with Fernet + teacher PBKDF2 + Admin RSA-OAEP."""
    if isinstance(admin_public_key_pem, str):
        admin_public_key_pem = admin_public_key_pem.encode("utf-8")

    data_key = Fernet.generate_key()
    ciphertext = Fernet(data_key).encrypt(plain_key.encode("utf-8")).decode("utf-8")

    salt = os.urandom(16)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=100_000,
    )
    teacher_kek = base64.urlsafe_b64encode(
        kdf.derive(teacher_identity_hash.encode("utf-8"))
    )
    wrapped_for_teacher = Fernet(teacher_kek).encrypt(data_key).decode("utf-8")
    teacher_wrapped_key = (
        f"{base64.urlsafe_b64encode(salt).decode('utf-8')}:{wrapped_for_teacher}"
    )

    public_key = serialization.load_pem_public_key(admin_public_key_pem)
    admin_wrapped_bytes = public_key.encrypt(
        data_key,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None,
        ),
    )
    admin_wrapped_key = base64.b64encode(admin_wrapped_bytes).decode("utf-8")

    return {
        "version": 1,
        "ciphertext": ciphertext,
        "teacher_wrapped_key": teacher_wrapped_key,
        "admin_wrapped_key": admin_wrapped_key,
    }


try:
    from apps.question_bank.crypto import encrypt_answer_key  # type: ignore
except ImportError:
    encrypt_answer_key = _standalone_encrypt_answer_key


def _post_multipart_urllib(url: str, token: str, zip_path: Path, reason: str) -> int:
    """Fallback multipart/form-data POST using stdlib urllib when requests is unavailable."""
    boundary = f"----ExamKraftBoundary{uuid.uuid4().hex}"
    zip_bytes = zip_path.read_bytes()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="reason"\r\n\r\n'
        f"{reason}\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{zip_path.name}"\r\n'
        f"Content-Type: application/zip\r\n\r\n"
    ).encode("utf-8") + zip_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status
    except urllib.error.HTTPError as exc:
        return exc.code


def fetch_admin_public_key(server_url: str, token: str) -> str:
    """Fetch the organization's RSA public key PEM from `/api/v1/question-banks/admin-public-key/`."""
    url = f"{server_url.rstrip('/')}/api/v1/question-banks/admin-public-key/"
    headers = {"Authorization": f"Bearer {token}"}

    if requests is not None:
        resp = requests.get(url, headers=headers, timeout=30)
        status_code = resp.status_code
        if status_code != 200:
            raise RuntimeError(
                f"Organization answer-key vault is not configured or unreachable (HTTP {status_code})."
            )
        payload = resp.json()
    else:
        req = urllib.request.Request(url, method="GET", headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                status_code = resp.status
                raw_body = resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            raise RuntimeError(
                f"Organization answer-key vault is not configured or unreachable (HTTP {exc.code})."
            ) from exc
        if status_code != 200:
            raise RuntimeError(
                f"Organization answer-key vault is not configured or unreachable (HTTP {status_code})."
            )
        payload = json.loads(raw_body)

    pem = (payload or {}).get("admin_public_key_pem")
    if not pem or not str(pem).strip():
        raise RuntimeError("Server response did not include admin_public_key_pem.")
    return str(pem)


class CaptureSession:
    """Manages local region captures, mandatory gate validation, ZIP packaging, and tmp wipe."""

    def __init__(self, tmp_dir: str | Path | None = None):
        if tmp_dir is None:
            self.tmp_dir = Path(tempfile.mkdtemp(prefix="exam_kraft_capture_"))
        else:
            self.tmp_dir = Path(tmp_dir)
            self.tmp_dir.mkdir(parents=True, exist_ok=True)
        self.entries: list[dict] = []
        self.zip_path: Path | None = None

    def save_region_capture(self, img: Image.Image, index: int) -> tuple[Path, Path]:
        """Save lossless `_raw.png` and resized `_opt.webp` in `tmp_dir`."""
        self.tmp_dir.mkdir(parents=True, exist_ok=True)
        raw_path = self.tmp_dir / f"q{index:03d}_raw.png"
        webp_path = self.tmp_dir / f"q{index:03d}_opt.webp"

        img.save(raw_path, format="PNG")

        opt_img = img.copy()
        if opt_img.mode not in ("RGB", "RGBA", "LA"):
            opt_img = opt_img.convert("RGB")
        max_dim = 1200
        w, h = opt_img.size
        if max(w, h) > max_dim:
            scale = max_dim / float(max(w, h))
            opt_img = opt_img.resize(
                (max(1, int(w * scale)), max(1, int(h * scale))),
                Image.Resampling.LANCZOS,
            )
        opt_img.save(webp_path, format="WEBP", quality=80, method=6)
        return raw_path, webp_path

    def validate_question_gate(
        self,
        question_type: str | None,
        answer_key: str | None,
    ) -> bool:
        """Return True only when `question_type` is valid and `answer_key` is non-empty."""
        if not question_type or str(question_type).strip() not in QUESTION_TYPES:
            return False
        if answer_key is None or not str(answer_key).strip():
            return False
        return True

    def add_question_entry(
        self,
        raw_path: Path,
        webp_path: Path,
        question_type: str,
        answer_key: str,
        teacher_identity_hash: str,
        admin_public_key_pem: bytes | str | None = None,
        require_encryption: bool = True,
    ) -> dict:
        """Validate gate and record a question entry; requires admin public key to encrypt answer key."""
        if not self.validate_question_gate(question_type, answer_key):
            raise ValueError(
                "Both Question Type and Answer Key are required before saving or advancing."
            )

        if require_encryption and not admin_public_key_pem:
            raise ValueError("Admin public key is required to encrypt answer keys")

        q_type = str(question_type).strip()
        clean_key = str(answer_key).strip()
        entry: dict = {
            "question_number": len(self.entries) + 1,
            "question_type": q_type,
            "raw_image": Path(raw_path).name,
            "opt_image": Path(webp_path).name,
            "teacher_identity_hash": teacher_identity_hash,
        }

        if admin_public_key_pem:
            entry["encrypted_answer_payload"] = encrypt_answer_key(
                clean_key,
                teacher_identity_hash,
                admin_public_key_pem,
            )
        else:
            entry["answer_key"] = clean_key
            entry["encrypted_answer_payload"] = {}

        self.entries.append(entry)
        self.zip_path = None
        return entry

    def build_zip_package(self) -> Path:
        """Write `manifest.json` and package all `_raw.png` + `_opt.webp` captures into a ZIP."""
        if not self.entries:
            raise ValueError("No captured questions to package.")

        self.tmp_dir.mkdir(parents=True, exist_ok=True)
        manifest_path = self.tmp_dir / "manifest.json"
        manifest_path.write_text(
            json.dumps({"version": 1, "questions": self.entries}, indent=2),
            encoding="utf-8",
        )

        zip_path = self.tmp_dir / "capture_package.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.write(manifest_path, arcname="manifest.json")
            for entry in self.entries:
                for key in ("raw_image", "opt_image"):
                    fname = entry[key]
                    fpath = self.tmp_dir / fname
                    if fpath.exists():
                        zf.write(fpath, arcname=fname)

        self.zip_path = zip_path
        return zip_path

    def upload_and_wipe(self, server_url: str, token: str, paper_id: str) -> bool:
        """POST the ZIP to `/api/v1/question-banks/<paper_id>/import-zip/` and wipe `tmp_dir` on 200/201."""
        zip_path = self.zip_path if (self.zip_path and self.zip_path.exists()) else self.build_zip_package()
        url = f"{server_url.rstrip('/')}/api/v1/question-banks/{paper_id}/import-zip/"
        reason = "Teacher Floating Capture Helper"

        if requests is not None:
            headers = {"Authorization": f"Bearer {token}"}
            with open(zip_path, "rb") as f:
                resp = requests.post(
                    url,
                    headers=headers,
                    files={"file": (zip_path.name, f, "application/zip")},
                    data={"reason": reason},
                    timeout=60,
                )
            status_code = resp.status_code
        else:
            status_code = _post_multipart_urllib(url, token, zip_path, reason)

        if status_code in (200, 201):
            self.wipe_tmp()
            return True
        return False

    def wipe_tmp(self) -> None:
        """Recursively delete `tmp_dir` and reset session state for subsequent captures."""
        if self.tmp_dir.exists():
            shutil.rmtree(self.tmp_dir)
        self.entries.clear()
        self.zip_path = None


def launch_floating_helper(
    server_url: str,
    token: str,
    paper_id: str,
    teacher_identity_hash: str,
    admin_public_key_pem: bytes | str | None = None,
    tmp_dir: str | Path | None = None,
) -> None:  # pragma: no cover - GUI entrypoint
    """Launch the always-on-top Tkinter floating capture helper."""
    try:
        import tkinter as tk
        from tkinter import messagebox, ttk
    except ImportError as exc:
        raise RuntimeError(
            "Tkinter is required for the floating desktop capture UI."
        ) from exc

    from PIL import ImageGrab

    session = CaptureSession(tmp_dir=tmp_dir)
    state: dict = {"pending_paths": None}

    root = tk.Tk()
    if not admin_public_key_pem:
        try:
            admin_public_key_pem = fetch_admin_public_key(server_url, token)
        except Exception as exc:
            messagebox.showerror(
                "Vault Not Configured",
                f"Cannot start capture helper without admin public key:\n{exc}",
                parent=root,
            )
            root.destroy()
            raise RuntimeError(f"Failed to fetch admin public key: {exc}") from exc

    root.title("Exam-Kraft Capture Helper")
    root.attributes("-topmost", True)
    root.geometry("340x290+40+40")
    root.resizable(False, False)

    status_var = tk.StringVar(value="Ready. Click 'Capture Question' to select a region.")
    count_var = tk.StringVar(value="Captured & Validated: 0")
    qtype_var = tk.StringVar(value="")
    ans_var = tk.StringVar(value="")

    tk.Label(root, textvariable=count_var, font=("Helvetica", 11, "bold")).pack(pady=(10, 4))
    tk.Label(root, textvariable=status_var, wraplength=310, fg="#333333").pack(pady=(0, 8))

    form_frame = tk.Frame(root)
    form_frame.pack(fill="x", padx=16, pady=4)

    tk.Label(form_frame, text="Question Type *").grid(row=0, column=0, sticky="w")
    qtype_combo = ttk.Combobox(
        form_frame,
        textvariable=qtype_var,
        values=list(QUESTION_TYPES),
        state="readonly",
        width=24,
    )
    qtype_combo.grid(row=0, column=1, pady=4, sticky="ew")

    tk.Label(form_frame, text="Answer Key *").grid(row=1, column=0, sticky="w")
    ans_entry = tk.Entry(form_frame, textvariable=ans_var, width=26)
    ans_entry.grid(row=1, column=1, pady=4, sticky="ew")

    def open_region_overlay():
        if state["pending_paths"] is not None:
            messagebox.showwarning(
                "Pending Question",
                "Please select Question Type & Answer Key and click 'Save & Next' before capturing another question.",
                parent=root,
            )
            status_var.set("Blocked: Save the current capture before starting a new one.")
            return
        root.withdraw()
        overlay = tk.Toplevel(root)
        overlay.attributes("-fullscreen", True)
        overlay.attributes("-topmost", True)
        overlay.attributes("-alpha", 0.3)
        overlay.configure(bg="black", cursor="cross")

        canvas = tk.Canvas(overlay, bg="black", highlightthickness=0)
        canvas.pack(fill="both", expand=True)

        coords = {"x1": 0, "y1": 0, "x2": 0, "y2": 0, "rect": None}

        def on_press(event):
            coords["x1"], coords["y1"] = event.x, event.y
            coords["x2"], coords["y2"] = event.x, event.y
            if coords["rect"]:
                canvas.delete(coords["rect"])
            coords["rect"] = canvas.create_rectangle(
                event.x, event.y, event.x, event.y, outline="#00FF88", width=2
            )

        def on_drag(event):
            coords["x2"], coords["y2"] = event.x, event.y
            if coords["rect"]:
                canvas.coords(coords["rect"], coords["x1"], coords["y1"], event.x, event.y)

        def on_confirm(_event=None):
            x1, x2 = sorted((coords["x1"], coords["x2"]))
            y1, y2 = sorted((coords["y1"], coords["y2"]))
            if (x2 - x1) < 10 or (y2 - y1) < 10:
                status_var.set("Selection too small. Drag a region and press Enter.")
                return
            overlay.destroy()
            root.update()
            img = ImageGrab.grab(bbox=(x1, y1, x2, y2))
            idx = len(session.entries) + 1
            raw_path, webp_path = session.save_region_capture(img, idx)
            state["pending_paths"] = (raw_path, webp_path)
            root.deiconify()
            status_var.set(f"Captured Q{idx}. Select Question Type & Answer Key to continue.")
            qtype_combo.focus_set()

        def on_cancel(_event=None):
            overlay.destroy()
            root.deiconify()
            status_var.set("Capture cancelled.")

        canvas.bind("<ButtonPress-1>", on_press)
        canvas.bind("<B1-Motion>", on_drag)
        overlay.bind("<Return>", on_confirm)
        overlay.bind("<Escape>", on_cancel)
        overlay.focus_force()

    def _commit_pending_if_valid() -> bool:
        if state["pending_paths"] is None:
            return True
        q_type = qtype_var.get()
        ans_key = ans_var.get()
        if not session.validate_question_gate(q_type, ans_key):
            messagebox.showwarning(
                "Mandatory Gate",
                "Both Question Type and Answer Key are required before saving or advancing.",
                parent=root,
            )
            status_var.set("Blocked: Question Type and Answer Key are mandatory.")
            return False
        raw_path, webp_path = state["pending_paths"]
        session.add_question_entry(
            raw_path=raw_path,
            webp_path=webp_path,
            question_type=q_type,
            answer_key=ans_key,
            teacher_identity_hash=teacher_identity_hash,
            admin_public_key_pem=admin_public_key_pem,
        )
        state["pending_paths"] = None
        qtype_var.set("")
        ans_var.set("")
        count_var.set(f"Captured & Validated: {len(session.entries)}")
        status_var.set("Question saved. Ready for next capture or Upload All.")
        return True

    def on_save_and_next():
        if state["pending_paths"] is None:
            messagebox.showinfo("No Capture", "Capture a question region first.", parent=root)
            return
        _commit_pending_if_valid()

    def on_upload_all():
        if not _commit_pending_if_valid():
            return
        if not session.entries:
            messagebox.showwarning(
                "Nothing to Upload",
                "Capture and validate at least one question before uploading.",
                parent=root,
            )
            return
        try:
            session.build_zip_package()
            ok = session.upload_and_wipe(server_url, token, paper_id)
        except Exception as exc:
            status_var.set("Upload error. Local tmp/ preserved for retry.")
            messagebox.showerror("Upload Error", f"Upload failed: {exc}\ntmp/ preserved.", parent=root)
            return

        if ok:
            count_var.set("Captured & Validated: 0")
            status_var.set("Upload confirmed! Local tmp/ wiped.")
            messagebox.showinfo("Upload Complete", "Uploaded and wiped local tmp/.", parent=root)
        else:
            status_var.set("Upload failed. Local tmp/ preserved for retry.")
            messagebox.showerror("Upload Failed", "Server did not confirm upload. tmp/ preserved.", parent=root)

    btn_frame = tk.Frame(root)
    btn_frame.pack(pady=12)
    tk.Button(btn_frame, text="Capture Question", command=open_region_overlay, width=16).grid(row=0, column=0, padx=4, pady=4)
    tk.Button(btn_frame, text="Save & Next", command=on_save_and_next, width=16).grid(row=0, column=1, padx=4, pady=4)
    tk.Button(btn_frame, text="Upload All", command=on_upload_all, width=34).grid(row=1, column=0, columnspan=2, pady=4)

    root.mainloop()
