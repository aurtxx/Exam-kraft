import os
from unittest.mock import MagicMock, patch

from django.conf import settings
from django.core.cache import cache
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.core.views import _check_redis_ok
from apps.organizations.models import Organization
from config.settings import _build_caches, _build_host_and_cors_config


class SystemStatusAndCacheTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.org = Organization.objects.create(name="Core Test Org", slug="core-test-org")
        self.superadmin = User.objects.create_superuser(
            username="core_superadmin", password="password123"
        )
        self.org_admin = User.objects.create_user(
            username="core_orgadmin",
            password="password123",
            role=UserRole.ORG_ADMIN,
            organization=self.org,
        )
        self.faculty = User.objects.create_user(
            username="core_faculty",
            password="password123",
            role=UserRole.FACULTY,
            organization=self.org,
        )
        self.student = User.objects.create_user(
            username="core_student",
            password="password123",
            role=UserRole.STUDENT,
            organization=self.org,
        )

    def test_non_admin_cannot_access_system_status_or_flush_cache(self):
        # Unauthenticated users must be rejected
        self.assertEqual(
            self.client.get("/api/v1/core/system-status/").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post("/api/v1/core/cache/flush/").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # FACULTY and STUDENT must get 403 Forbidden
        for user in (self.faculty, self.student):
            self.client.force_authenticate(user=user)
            res_status = self.client.get("/api/v1/core/system-status/")
            self.assertEqual(res_status.status_code, status.HTTP_403_FORBIDDEN)

            res_flush = self.client.post("/api/v1/core/cache/flush/")
            self.assertEqual(res_flush.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_view_system_status_and_flush_cache(self):
        for admin_user in (self.org_admin, self.superadmin):
            self.client.force_authenticate(user=admin_user)

            res_status = self.client.get("/api/v1/core/system-status/")
            self.assertEqual(res_status.status_code, status.HTTP_200_OK)
            data = res_status.json()
            for key in ("db_engine", "db_ok", "cache_backend", "redis_ok"):
                self.assertIn(key, data)
            self.assertTrue(data["db_ok"])
            self.assertIsInstance(data["redis_ok"], bool)

            cache.set("core_test_key", "cached_value", timeout=60)
            self.assertEqual(cache.get("core_test_key"), "cached_value")

            res_flush = self.client.post("/api/v1/core/cache/flush/")
            self.assertEqual(res_flush.status_code, status.HTTP_200_OK)
            self.assertEqual(res_flush.json(), {"status": "ok"})
            self.assertIsNone(cache.get("core_test_key"))

    def test_cache_config_fallback_and_redis(self):
        locmem = _build_caches(None)
        self.assertEqual(
            locmem["default"]["BACKEND"],
            "django.core.cache.backends.locmem.LocMemCache",
        )

        redis_cfg = _build_caches("redis://localhost:6379/1")
        self.assertEqual(
            redis_cfg["default"]["BACKEND"],
            "django.core.cache.backends.redis.RedisCache",
        )
        self.assertEqual(redis_cfg["default"]["LOCATION"], "redis://localhost:6379/1")

        if not os.environ.get("REDIS_URL"):
            self.assertEqual(
                settings.CACHES["default"]["BACKEND"],
                "django.core.cache.backends.locmem.LocMemCache",
            )

    def test_check_redis_ok_reports_ping_result(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("REDIS_URL", None)
            self.assertFalse(
                _check_redis_ok(
                    {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
                )
            )

        mock_client = MagicMock()
        mock_client.ping.return_value = True
        mock_cm = MagicMock()
        mock_cm.__enter__.return_value = mock_client
        mock_cm.__exit__.return_value = False
        mock_redis_cls = MagicMock()
        mock_redis_cls.from_url.return_value = mock_cm

        with patch.dict("sys.modules", {"redis": MagicMock(Redis=mock_redis_cls)}):
            self.assertTrue(
                _check_redis_ok(
                    {
                        "BACKEND": "django.core.cache.backends.redis.RedisCache",
                        "LOCATION": "redis://localhost:6379/0",
                    }
                )
            )
            mock_redis_cls.from_url.assert_called_once_with(
                "redis://localhost:6379/0", socket_timeout=2, socket_connect_timeout=2
            )

    def test_cache_flush_returns_503_when_backend_fails(self):
        self.client.force_authenticate(user=self.org_admin)
        with patch("apps.core.views.cache.clear", side_effect=ConnectionError("Redis unreachable")):
            res = self.client.post("/api/v1/core/cache/flush/")
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        data = res.json()
        self.assertEqual(data["status"], "error")
        self.assertIn("Redis unreachable", data["detail"])


class HostAndCorsConfigTests(TestCase):
    def test_lan_mode_allows_all_hosts_and_cors_origins(self):
        cfg = _build_host_and_cors_config(
            env={
                "LAN_MODE": "1",
                "ALLOWED_HOSTS": "localhost",
                "PUBLIC_HOST": "192.168.1.50",
                "HTTP_PORT": "8080",
                "CSRF_TRUSTED_ORIGINS": "",
            },
            debug=False,
        )
        self.assertIn("*", cfg["ALLOWED_HOSTS"])
        self.assertTrue(cfg["CORS_ALLOW_ALL_ORIGINS"])
        self.assertIn("http://192.168.1.50", cfg["CSRF_TRUSTED_ORIGINS"])
        self.assertIn("https://192.168.1.50", cfg["CSRF_TRUSTED_ORIGINS"])
        self.assertIn("http://192.168.1.50:8080", cfg["CSRF_TRUSTED_ORIGINS"])
        self.assertIn("https://192.168.1.50:8080", cfg["CSRF_TRUSTED_ORIGINS"])

    def test_non_lan_mode_respects_allowed_hosts_and_disables_wildcard_cors(self):
        cfg = _build_host_and_cors_config(
            env={
                "LAN_MODE": "0",
                "ALLOWED_HOSTS": "exam.example.com,localhost",
                "PUBLIC_HOST": "exam.example.com",
                "CSRF_TRUSTED_ORIGINS": "",
            },
            debug=False,
        )
        self.assertEqual(cfg["ALLOWED_HOSTS"], ["exam.example.com", "localhost"])
        self.assertFalse(cfg["CORS_ALLOW_ALL_ORIGINS"])
        self.assertIn("https://exam.example.com", cfg["CSRF_TRUSTED_ORIGINS"])
        self.assertIn("http://localhost:5173", cfg["CSRF_TRUSTED_ORIGINS"])
