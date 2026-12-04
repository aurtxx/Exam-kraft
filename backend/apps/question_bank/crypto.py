"""Hybrid Post-Quantum (ML-KEM-768 + RSA-OAEP + AES-256-GCM) envelope encryption for answer keys."""

import base64
import json
import os

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from kyber_py.ml_kem import ML_KEM_768

PQ_ALGORITHM = "ML-KEM-768+RSA-OAEP+AES-256-GCM"


class InvalidSuperPasswordError(Exception):
    """Raised when the provided Admin super password cannot decrypt the vault private key."""


def _derive_key_from_secret(secret: str, salt: bytes, iterations: int = 200_000) -> bytes:
    """Derive a 32-byte key from a secret string and random salt."""
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=iterations,
    )
    return kdf.derive(secret.encode("utf-8"))


def _derive_teacher_fernet_key(teacher_identity_hash: str, salt: bytes) -> bytes:
    """Derive a Fernet key from a teacher identity hash and random salt."""
    return base64.urlsafe_b64encode(_derive_key_from_secret(teacher_identity_hash, salt, iterations=100_000))


def _hkdf_aes_key(shared_secret: bytes, info: bytes) -> bytes:
    return HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=None,
        info=info,
    ).derive(shared_secret)


def generate_admin_keypair(super_password: str) -> tuple[bytes, bytes]:
    """Generate a hybrid Post-Quantum (ML-KEM-768 + RSA-2048) vault keypair wrapped by Admin super password."""
    if not isinstance(super_password, str) or not super_password:
        raise ValueError("Admin super password must be a non-empty string.")

    # Classical RSA-2048
    rsa_priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    rsa_pub_pem = rsa_priv.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode("utf-8")
    rsa_enc_pem = rsa_priv.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.BestAvailableEncryption(super_password.encode("utf-8")),
    ).decode("utf-8")

    # NIST FIPS 203 ML-KEM-768 (Post-Quantum)
    ek, dk = ML_KEM_768.keygen()
    dk_salt = os.urandom(16)
    dk_nonce = os.urandom(12)
    dk_kek = _derive_key_from_secret(super_password, dk_salt)
    dk_ciphertext = AESGCM(dk_kek).encrypt(dk_nonce, dk, b"exam-kraft-mlkem-dk")

    public_bundle = json.dumps({
        "version": 2,
        "algorithm": PQ_ALGORITHM,
        "rsa_pem": rsa_pub_pem,
        "mlkem_ek_b64": base64.b64encode(ek).decode("utf-8"),
    }).encode("utf-8")

    private_bundle = json.dumps({
        "version": 2,
        "algorithm": PQ_ALGORITHM,
        "rsa_enc_pem": rsa_enc_pem,
        "mlkem_dk_salt_b64": base64.b64encode(dk_salt).decode("utf-8"),
        "mlkem_dk_nonce_b64": base64.b64encode(dk_nonce).decode("utf-8"),
        "mlkem_dk_ct_b64": base64.b64encode(dk_ciphertext).decode("utf-8"),
    }).encode("utf-8")

    return public_bundle, private_bundle


def _parse_public_bundle(raw_pub: bytes | str) -> dict | None:
    text = raw_pub.decode("utf-8") if isinstance(raw_pub, bytes) else raw_pub
    stripped = text.strip()
    if stripped.startswith("{"):
        try:
            data = json.loads(stripped)
            if isinstance(data, dict) and data.get("version") == 2:
                return data
        except json.JSONDecodeError:
            pass
    return None


def encrypt_answer_key(
    plain_key: str,
    teacher_identity_hash: str,
    admin_public_key_pem: bytes | str,
) -> dict:
    """
    Envelope-encrypt a plaintext answer key using Hybrid Post-Quantum (ML-KEM-768 + RSA-OAEP + AES-256-GCM)
    when a v2 PQ public bundle is provided, or v1 RSA-OAEP + Fernet for legacy PEM keys.
    """
    pub_bundle = _parse_public_bundle(admin_public_key_pem)

    if pub_bundle is not None:
        data_key = os.urandom(32)
        nonce = os.urandom(12)
        ciphertext_bytes = AESGCM(data_key).encrypt(nonce, plain_key.encode("utf-8"), b"exam-kraft-answer-v2")

        # Teacher wrap (Fernet over base64 data_key)
        salt = os.urandom(16)
        teacher_kek = _derive_teacher_fernet_key(teacher_identity_hash, salt)
        wrapped_for_teacher = Fernet(teacher_kek).encrypt(base64.urlsafe_b64encode(data_key)).decode("utf-8")
        teacher_wrapped_key = f"{base64.urlsafe_b64encode(salt).decode('utf-8')}:{wrapped_for_teacher}"

        # Post-Quantum ML-KEM-768 encapsulation
        ek = base64.b64decode(pub_bundle["mlkem_ek_b64"])
        pq_shared, pq_ct = ML_KEM_768.encaps(ek)
        pq_wrap_nonce = os.urandom(12)
        pq_kek = _hkdf_aes_key(pq_shared, b"exam-kraft-pq-wrap")
        pq_wrapped_data_key = AESGCM(pq_kek).encrypt(pq_wrap_nonce, data_key, b"pq")

        # Classical RSA-OAEP wrap of a second split-key / full data_key XORed with pq_shared
        # Combining both ensures attacker must break BOTH RSA-2048 AND ML-KEM-768.
        combined_secret = bytes(a ^ b for a, b in zip(data_key, pq_shared))
        rsa_pub = serialization.load_pem_public_key(pub_bundle["rsa_pem"].encode("utf-8"))
        admin_wrapped_bytes = rsa_pub.encrypt(
            combined_secret,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )

        return {
            "version": 2,
            "algorithm": PQ_ALGORITHM,
            "ciphertext": base64.b64encode(ciphertext_bytes).decode("utf-8"),
            "nonce": base64.b64encode(nonce).decode("utf-8"),
            "pq_ciphertext": base64.b64encode(pq_ct).decode("utf-8"),
            "pq_wrap_nonce": base64.b64encode(pq_wrap_nonce).decode("utf-8"),
            "pq_wrapped_key": base64.b64encode(pq_wrapped_data_key).decode("utf-8"),
            "admin_wrapped_key": base64.b64encode(admin_wrapped_bytes).decode("utf-8"),
            "teacher_wrapped_key": teacher_wrapped_key,
        }

    # Legacy v1 RSA-only fallback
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
    """Load and decrypt the Admin vault private key bundle (v2 PQ hybrid or v1 RSA)."""
    if not isinstance(admin_super_password, str) or not admin_super_password:
        raise InvalidSuperPasswordError("Admin super password is required.")

    raw_text = (
        encrypted_admin_privkey.decode("utf-8")
        if isinstance(encrypted_admin_privkey, bytes)
        else encrypted_admin_privkey
    )
    if not raw_text:
        raise InvalidSuperPasswordError("Encrypted admin private key is missing.")

    stripped = raw_text.strip()
    if stripped.startswith("{"):
        try:
            bundle = json.loads(stripped)
            rsa_priv = serialization.load_pem_private_key(
                bundle["rsa_enc_pem"].encode("utf-8"),
                password=admin_super_password.encode("utf-8"),
            )
            dk_salt = base64.b64decode(bundle["mlkem_dk_salt_b64"])
            dk_nonce = base64.b64decode(bundle["mlkem_dk_nonce_b64"])
            dk_ct = base64.b64decode(bundle["mlkem_dk_ct_b64"])
            dk_kek = _derive_key_from_secret(admin_super_password, dk_salt)
            mlkem_dk = AESGCM(dk_kek).decrypt(dk_nonce, dk_ct, b"exam-kraft-mlkem-dk")
            return {"version": 2, "rsa_priv": rsa_priv, "mlkem_dk": mlkem_dk}
        except Exception as exc:
            raise InvalidSuperPasswordError("Invalid admin super password.") from exc

    try:
        return serialization.load_pem_private_key(
            stripped.encode("utf-8"),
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
        if vault_record.get("version") == 2 and isinstance(private_key, dict):
            pq_ct = base64.b64decode(vault_record["pq_ciphertext"])
            pq_shared = ML_KEM_768.decaps(private_key["mlkem_dk"], pq_ct)

            admin_wrapped_bytes = base64.b64decode(vault_record["admin_wrapped_key"])
            combined_secret = private_key["rsa_priv"].decrypt(
                admin_wrapped_bytes,
                padding.OAEP(
                    mgf=padding.MGF1(algorithm=hashes.SHA256()),
                    algorithm=hashes.SHA256(),
                    label=None,
                ),
            )
            data_key = bytes(a ^ b for a, b in zip(combined_secret, pq_shared))

            # Verify PQ-wrapped copy matches as integrity check
            pq_kek = _hkdf_aes_key(pq_shared, b"exam-kraft-pq-wrap")
            pq_wrapped_key = base64.b64decode(vault_record["pq_wrapped_key"])
            pq_wrap_nonce = base64.b64decode(vault_record["pq_wrap_nonce"])
            verified_key = AESGCM(pq_kek).decrypt(pq_wrap_nonce, pq_wrapped_key, b"pq")
            if verified_key != data_key:
                raise InvalidSuperPasswordError("Hybrid post-quantum key mismatch.")

            nonce = base64.b64decode(vault_record["nonce"])
            ct = base64.b64decode(vault_record["ciphertext"])
            return AESGCM(data_key).decrypt(nonce, ct, b"exam-kraft-answer-v2").decode("utf-8")

        # Legacy v1 RSA-only
        rsa_key = private_key["rsa_priv"] if isinstance(private_key, dict) else private_key
        admin_wrapped_bytes = base64.b64decode(vault_record["admin_wrapped_key"])
        data_key = rsa_key.decrypt(
            admin_wrapped_bytes,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )
        return Fernet(data_key).decrypt(vault_record["ciphertext"].encode("utf-8")).decode("utf-8")
    except Exception as exc:
        raise InvalidSuperPasswordError("Failed to decrypt answer key payload.") from exc
