import time
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase
from rest_framework import status
from apps.accounts.models import User, UserRole
from apps.organizations.models import Organization


class SessionSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.org = Organization.objects.create(name='Test Org', slug='test-org-sec')
        self.user = User.objects.create_user(
            username='sec_user',
            password='Password123!',
            role=UserRole.STUDENT,
            organization=self.org,
        )

    def _login(self):
        res = self.client.post(
            '/api/v1/auth/login/',
            {'username': 'sec_user', 'password': 'Password123!'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data['access'], res.data['refresh']

    def test_logout_revokes_current_and_other_tab_tokens(self):
        access_tab_a, refresh_tab_a = self._login()
        access_tab_b, _ = self._login()

        # Both tabs work initially
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_tab_b}')
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, status.HTTP_200_OK)

        # Tab A logs out
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_tab_a}')
        logout_res = self.client.post('/api/v1/auth/logout/', {'refresh': refresh_tab_a}, format='json')
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        # Tab A token is rejected
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Tab B token issued before logout is also rejected
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_tab_b}')
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Re-logging in immediately succeeds
        access_new, _ = self._login()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_new}')
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, status.HTTP_200_OK)

    @override_settings(SESSION_INACTIVITY_TIMEOUT_SECONDS=2)
    def test_inactive_session_auto_expires(self):
        access, _ = self._login()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        # Active request succeeds
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, status.HTTP_200_OK)

        # Simulate inactivity beyond timeout
        time.sleep(2.2)
        res = self.client.get('/api/v1/auth/me/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
