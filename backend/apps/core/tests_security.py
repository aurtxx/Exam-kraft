import uuid
import pytest
from django.core.cache import cache
from rest_framework.test import APIClient
from apps.accounts.models import User, UserRole
from apps.organizations.models import Organization


@pytest.mark.django_db
def test_openapi_schema_requires_authentication():
    client = APIClient()
    anon_resp = client.get('/api/v1/schema/')
    assert anon_resp.status_code in (401, 403)

    user = User.objects.create_user(
        username='sec_user@exam-kraft.local',
        password='StrongPassword123!',
        role=UserRole.STUDENT,
    )
    client.force_authenticate(user=user)
    auth_resp = client.get('/api/v1/schema/')
    assert auth_resp.status_code == 200


@pytest.mark.django_db
def test_login_endpoint_enforces_brute_force_rate_limit():
    cache.clear()
    client = APIClient()
    statuses = []
    for i in range(12):
        resp = client.post(
            '/api/v1/auth/login/',
            {'username': f'nope{i}@exam-kraft.local', 'password': 'wrong'},
            format='json',
            REMOTE_ADDR='10.99.0.1',
        )
        statuses.append(resp.status_code)
    assert 429 in statuses, f"Expected 429 throttle on login brute force, got {statuses}"
    cache.clear()


@pytest.mark.django_db
def test_unlock_vault_endpoint_enforces_strict_rate_limit():
    cache.clear()
    org = Organization.objects.create(name='Sec Org', slug='sec-org')
    admin = User.objects.create_user(
        username='sec_admin@exam-kraft.local',
        password='StrongPassword123!',
        role=UserRole.ORG_ADMIN,
        organization=org,
    )
    client = APIClient()
    client.force_authenticate(user=admin)
    fake_exam_id = str(uuid.uuid4())
    statuses = []
    for _ in range(7):
        resp = client.post(
            f'/api/v1/examinations/{fake_exam_id}/unlock-results/',
            {'super_password': 'wrong'},
            format='json',
            HTTP_X_TENANT_ID=str(org.id),
        )
        statuses.append(resp.status_code)
    assert 429 in statuses, f"Expected 429 throttle on vault unlock brute force, got {statuses}"
    cache.clear()
