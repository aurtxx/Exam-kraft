from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase
from apps.accounts.models import User, UserRole
from apps.organizations.models import Organization


class VaultRecoveryTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.org = Organization.objects.create(name='Vault Org', slug='vault-org')
        self.admin = User.objects.create_user(
            username='vault_admin',
            password='Password123!',
            role=UserRole.ORG_ADMIN,
            organization=self.org,
        )
        self.client.force_authenticate(user=self.admin)

    def test_export_and_rotate_vault_recovery_bundle(self):
        # 1. Setup vault
        setup_res = self.client.post(
            '/api/v1/organizations/setup-vault/',
            {'super_password': 'OldSuperPassword!'},
            format='json',
        )
        self.assertEqual(setup_res.status_code, status.HTTP_201_CREATED)
        self.admin.refresh_from_db()
        self.client.force_authenticate(user=self.admin)

        # 2. Wrong password rejected on export
        bad_export = self.client.post(
            '/api/v1/organizations/vault-recovery/export/',
            {'super_password': 'WrongPassword'},
            format='json',
        )
        self.assertEqual(bad_export.status_code, status.HTTP_403_FORBIDDEN)

        # 3. Valid password exports recovery bundle
        export_res = self.client.post(
            '/api/v1/organizations/vault-recovery/export/',
            {'super_password': 'OldSuperPassword!'},
            format='json',
        )
        self.assertEqual(export_res.status_code, status.HTTP_200_OK)
        bundle = export_res.data['recovery_bundle']
        self.assertEqual(bundle['format'], 'exam-kraft-vault-recovery-v1')
        self.assertIn('BEGIN ENCRYPTED PRIVATE KEY', bundle['admin_encrypted_private_key'])

        # 4. Rotate super_password using recovery bundle
        rotate_res = self.client.post(
            '/api/v1/organizations/vault-recovery/rotate/',
            {
                'recovery_bundle': bundle,
                'old_super_password': 'OldSuperPassword!',
                'new_super_password': 'NewSuperPassword!',
            },
            format='json',
        )
        self.assertEqual(rotate_res.status_code, status.HTTP_200_OK)
        self.admin.refresh_from_db()
        self.client.force_authenticate(user=self.admin)

        # 5. Old password no longer works, new password works
        old_export = self.client.post(
            '/api/v1/organizations/vault-recovery/export/',
            {'super_password': 'OldSuperPassword!'},
            format='json',
        )
        self.assertEqual(old_export.status_code, status.HTTP_403_FORBIDDEN)

        new_export = self.client.post(
            '/api/v1/organizations/vault-recovery/export/',
            {'super_password': 'NewSuperPassword!'},
            format='json',
        )
        self.assertEqual(new_export.status_code, status.HTTP_200_OK)
