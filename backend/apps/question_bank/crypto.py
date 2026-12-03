"""Envelope encryption utilities for teacher answer keys and Admin super-password vault."""

import base64
import os

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC


class InvalidSuperPasswordError(Exception):
    """Raised when the provided Admin super password cannot decrypt the vault private key."""


def _derive_teacher_fernet_key(teacher_identity_hash: str, salt: bytes) -> bytes:
    """Derive a Fernet key from a teacher identity hash and random salt."""
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=100_000,
    )
    return base64.urlsafe_b64encode(kdf.derive(teacher_identity_hash.encode("utf-8")))


def generate_admin_keypair(super_password: str) -> tuple[bytes, bytes]:
    """Generate an RSA-2048 keypair with the private key encrypted by the Admin super password."""
    if not isinstance(super_password, str) or not super_password:
        raise ValueError("Admin super password must be a non-empty string.")

    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
    )
    public_key_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    encrypted_private_key_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.BestAvailableEncryption(
            super_password.encode("utf-8")
        ),
    )
    return public_key_pem, encrypted_private_key_pem


def encrypt_answer_key(
    plain_key: str,
    teacher_identity_hash: str,
    admin_public_key_pem: bytes | str,
) -> dict:
    """
    Envelope-encrypt a plaintext answer key:
    - Generates a random Fernet data key to encrypt `plain_key` -> `ciphertext`.
    - Wraps the data key with `teacher_identity_hash` (PBKDF2 + Fernet) -> `teacher_wrapped_key`.
    - Wraps the data key with `admin_public_key_pem` (RSA-OAEP SHA-256) -> `admin_wrapped_key`.
    """
    if isinstance(admin_public_key_pem, str):
        admin_public_key_pem = admin_public_key_pem.encode("utf-8")

    data_key = Fernet.generate_key()
    ciphertext = Fernet(data_key).encrypt(plain_key.encode("utf-8")).decode("utf-8")

    salt = os.urandom(16)
    teacher_kek = _derive_teacher_fernet_key(teacher_identity_hash, salt)
    wrapped_for_teacher = Fernet(teacher_kek).encrypt(data_key).decode("utf-8")
    teacher_wrapped_key = f"{base64.urlsafe_b64encode(salt).decode('utf-8')}:{wrapped_for_teacher}"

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


def load_admin_private_key(
    admin_super_password: str,
    encrypted_admin_privkey: bytes | str,
):
    """Load and decrypt the Admin RSA private key, raising InvalidSuperPasswordError on failure."""
    if not isinstance(admin_super_password, str) or not admin_super_password:
        raise InvalidSuperPasswordError("Admin super password is required.")

    if isinstance(encrypted_admin_privkey, str):
        encrypted_admin_privkey = encrypted_admin_privkey.encode("utf-8")

    if not encrypted_admin_privkey:
        raise InvalidSuperPasswordError("Encrypted admin private key is missing.")

    try:
        return serialization.load_pem_private_key(
            encrypted_admin_privkey,
            password=admin_super_password.encode("utf-8"),
        )
    except (ValueError, TypeError) as exc:
        raise InvalidSuperPasswordError("Invalid admin super password.") from exc


def decrypt_answer_key_with_admin(
    vault_record: dict,
    admin_super_password: str,
    encrypted_admin_privkey: bytes | str,
    *,
    private_key=None,
) -> str:
    """Decrypt an envelope-encrypted answer key using the Admin super password."""
    if private_key is None:
        private_key = load_admin_private_key(admin_super_password, encrypted_admin_privkey)

    try:
        admin_wrapped_bytes = base64.b64decode(vault_record["admin_wrapped_key"])
        data_key = private_key.decrypt(
            admin_wrapped_bytes,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )
        return Fernet(data_key).decrypt(vault_record["ciphertext"].encode("utf-8")).decode("utf-8")
    except (KeyError, ValueError, TypeError, InvalidToken) as exc:
        raise InvalidSuperPasswordError("Failed to decrypt answer key payload.") from exc
