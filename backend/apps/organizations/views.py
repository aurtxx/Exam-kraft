from django.db import transaction
from django.db.models.functions import Trim
from rest_framework import status, generics, exceptions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from apps.accounts.permissions import (
    IsOrgAdmin,
    IsOrgAdminOrReadOnly,
    IsTenantMember,
    require_tenant,
)
from .models import Organization, ExaminationCenter, Batch
from .serializers import (
    OrganizationSerializer,
    OrganizationBrandingSerializer,
    ExaminationCenterSerializer,
    BatchSerializer,
)
from .context import get_current_tenant


class CurrentOrganizationView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def get_object(self):
        tenant = get_current_tenant()
        if not tenant and hasattr(self.request.user, 'organization'):
            tenant = self.request.user.organization
        return tenant

    def get(self, request):
        org = self.get_object()
        if not org:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'TENANT_NOT_FOUND',
                    'message': 'No active organization found in current context.',
                },
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = OrganizationSerializer(org)
        return Response(
            {
                'status': 'SUCCESS',
                'organization': serializer.data,
            },
            status=status.HTTP_200_OK
        )

    def patch(self, request):
        # Restricted to SuperAdmin or OrgAdmin
        if not (request.user.is_superadmin or request.user.is_orgadmin):
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'PERMISSION_DENIED',
                    'message': 'Only organization administrators can update branding.',
                },
                status=status.HTTP_403_FORBIDDEN
            )

        org = self.get_object()
        if not org:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'TENANT_NOT_FOUND',
                    'message': 'No active organization found to update.',
                },
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = OrganizationBrandingSerializer(org, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(
                {
                    'status': 'SUCCESS',
                    'organization': OrganizationSerializer(org).data,
                    'message': 'Organization branding updated successfully.',
                },
                status=status.HTTP_200_OK
            )
        return Response(
            {
                'status': 'ERROR',
                'code': 'VALIDATION_FAILED',
                'errors': serializer.errors,
            },
            status=status.HTTP_400_BAD_REQUEST
        )


class DuplicateCode(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = 'DUPLICATE_CODE'


class OrganizationCodeMixin:
    def check_permissions(self, request):
        super().check_permissions(request)
        if 'org_id' in self.kwargs:
            require_tenant(request, self.kwargs['org_id'])

    @transaction.atomic
    def save_with_unique_code(self, serializer, tenant):
        code = serializer.validated_data.get('code')
        if code is not None and tenant:
            Organization.objects.select_for_update().get(pk=tenant.pk)
            model = serializer.Meta.model
            matches = model.all_objects.filter(organization=tenant).alias(normalized_code=Trim('code'))
            if serializer.instance:
                matches = matches.exclude(pk=serializer.instance.pk)
            if matches.filter(normalized_code__iexact=code).exists():
                raise DuplicateCode({
                    'status': 'ERROR',
                    'code': 'DUPLICATE_CODE',
                    'message': f'{model._meta.verbose_name.capitalize()} with code {code} already exists in this organization.',
                })
        serializer.save(organization=tenant)

    def perform_create(self, serializer):
        tenant = get_current_tenant() or self.request.user.organization
        self.save_with_unique_code(serializer, tenant)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        # Lock before fetching the object so concurrent partial edits use current data.
        tenant = get_current_tenant() or request.user.organization
        if tenant is None:
            tenant = self.get_object().organization
        if tenant:
            Organization.objects.select_for_update().get(pk=tenant.pk)
        return super().update(request, *args, **kwargs)

    def perform_update(self, serializer):
        self.save_with_unique_code(serializer, serializer.instance.organization)


class ExaminationCenterListCreateView(OrganizationCodeMixin, generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdminOrReadOnly]
    serializer_class = ExaminationCenterSerializer

    def permission_denied(self, request, message=None, code=None):
        if request.authenticators and not request.successful_authenticator:
            raise exceptions.NotAuthenticated()
        raise exceptions.PermissionDenied(
            detail={
                'status': 'ERROR',
                'code': code or 'PERMISSION_DENIED',
                'message': message or 'Only organization administrators can create or modify examination centers.',
            },
            code=code or 'PERMISSION_DENIED'
        )

    def get_queryset(self):
        return ExaminationCenter.objects.all()

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'status': 'SUCCESS',
            'centers': serializer.data,
        })

    def create(self, request, *args, **kwargs):
        capacity = request.data.get('capacity')
        if capacity is not None:
            try:
                if int(capacity) <= 0:
                    return Response({
                        'status': 'ERROR',
                        'code': 'INVALID_CAPACITY',
                        'message': 'Examination center capacity must be greater than zero.'
                    }, status=status.HTTP_400_BAD_REQUEST)
            except (ValueError, TypeError):
                return Response({
                    'status': 'ERROR',
                    'code': 'INVALID_CAPACITY',
                    'message': 'Examination center capacity must be a valid integer.'
                }, status=status.HTTP_400_BAD_REQUEST)

        return super().create(request, *args, **kwargs)


class ExaminationCenterDetailView(OrganizationCodeMixin, generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdminOrReadOnly]
    serializer_class = ExaminationCenterSerializer
    lookup_field = 'id'

    def get_queryset(self):
        return ExaminationCenter.objects.all()

    def update(self, request, *args, **kwargs):
        capacity = request.data.get('capacity')
        if capacity is not None:
            try:
                if int(capacity) <= 0:
                    return Response({
                        'status': 'ERROR',
                        'code': 'INVALID_CAPACITY',
                        'message': 'Examination center capacity must be greater than zero.'
                    }, status=status.HTTP_400_BAD_REQUEST)
            except (ValueError, TypeError):
                return Response({
                    'status': 'ERROR',
                    'code': 'INVALID_CAPACITY',
                    'message': 'Examination center capacity must be a valid integer.'
                }, status=status.HTTP_400_BAD_REQUEST)

        return super().update(request, *args, **kwargs)


class BatchListCreateView(OrganizationCodeMixin, generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdminOrReadOnly]
    serializer_class = BatchSerializer

    def permission_denied(self, request, message=None, code=None):
        if request.authenticators and not request.successful_authenticator:
            raise exceptions.NotAuthenticated()
        raise exceptions.PermissionDenied(
            detail={
                'status': 'ERROR',
                'code': code or 'PERMISSION_DENIED',
                'message': message or 'Only organization administrators can create or modify batches.',
            },
            code=code or 'PERMISSION_DENIED'
        )

    def get_queryset(self):
        return Batch.objects.all()

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'status': 'SUCCESS',
            'batches': serializer.data,
        })


class BatchDetailView(OrganizationCodeMixin, generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdminOrReadOnly]
    serializer_class = BatchSerializer
    lookup_field = 'id'

    def get_queryset(self):
        return Batch.objects.all()


class SelectFieldsView(APIView):
    permission_classes = [IsAuthenticated, IsTenantMember]

    def get(self, request):
        batches = Batch.objects.filter(is_active=True).values('id', 'name', 'code', 'stream')
        centers = ExaminationCenter.objects.filter(is_active=True).values('id', 'name', 'code', 'capacity')

        return Response(
            {
                'status': 'SUCCESS',
                'classes': list(batches),
                'centres': list(centers),
            },
            status=status.HTTP_200_OK
        )


class SetupVaultView(APIView):
    """Admin-only endpoint to initialize the organization's RSA answer-key vault."""
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdmin]

    @transaction.atomic
    def post(self, request):
        tenant = require_tenant(request)
        org = Organization.objects.select_for_update().get(pk=tenant.pk)

        if org.admin_public_key_pem or org.admin_encrypted_private_key:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'VAULT_ALREADY_INITIALIZED',
                    'message': 'Organization answer-key vault is already initialized.',
                },
                status=status.HTTP_409_CONFLICT,
            )

        super_password = request.data.get('super_password')
        if not isinstance(super_password, str) or not super_password:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_SUPER_PASSWORD',
                    'message': 'A non-empty super_password is required.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        from apps.question_bank.crypto import generate_admin_keypair
        pub_pem, enc_priv_pem = generate_admin_keypair(super_password)
        org.admin_public_key_pem = pub_pem.decode('utf-8')
        org.admin_encrypted_private_key = enc_priv_pem.decode('utf-8')
        org.save(update_fields=['admin_public_key_pem', 'admin_encrypted_private_key', 'updated_at'])

        return Response(
            {
                'status': 'SUCCESS',
                'admin_public_key_pem': org.admin_public_key_pem,
            },
            status=status.HTTP_201_CREATED,
        )


class VaultRecoveryExportView(APIView):
    """Admin-only endpoint to export an encrypted vault recovery bundle after verifying super_password."""
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdmin]
    throttle_scope = 'unlock_vault'

    def post(self, request):
        from django.utils import timezone
        from apps.question_bank.crypto import load_admin_private_key

        tenant = require_tenant(request)
        if not tenant.admin_encrypted_private_key or not tenant.admin_public_key_pem:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'VAULT_NOT_INITIALIZED',
                    'message': 'Organization answer-key vault is not initialized yet.',
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        super_password = request.data.get('super_password')
        if not isinstance(super_password, str) or not super_password:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_SUPER_PASSWORD',
                    'message': 'A non-empty super_password is required.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            load_admin_private_key(super_password, tenant.admin_encrypted_private_key)
        except Exception:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_SUPER_PASSWORD',
                    'message': 'Incorrect super_password.',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        bundle = {
            'format': 'exam-kraft-vault-recovery-v1',
            'organization_id': str(tenant.id),
            'organization_name': tenant.name,
            'exported_at': timezone.now().isoformat(),
            'admin_public_key_pem': tenant.admin_public_key_pem,
            'admin_encrypted_private_key': tenant.admin_encrypted_private_key,
        }
        return Response({'status': 'SUCCESS', 'recovery_bundle': bundle}, status=status.HTTP_200_OK)


class VaultRecoveryRotatePasswordView(APIView):
    """Admin-only endpoint to rotate the vault super_password or restore from a recovery bundle."""
    permission_classes = [IsAuthenticated, IsTenantMember, IsOrgAdmin]
    throttle_scope = 'unlock_vault'

    @transaction.atomic
    def post(self, request):
        import json
        import base64
        import os
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from apps.question_bank.crypto import load_admin_private_key, _derive_key_from_secret

        tenant = require_tenant(request)
        org = Organization.objects.select_for_update().get(pk=tenant.pk)

        bundle = request.data.get('recovery_bundle')
        old_pw = request.data.get('old_super_password')
        new_pw = request.data.get('new_super_password')

        if not isinstance(old_pw, str) or not old_pw or not isinstance(new_pw, str) or not new_pw:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_PARAMETERS',
                    'message': 'Both old_super_password and new_super_password are required.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        enc_pem = (
            bundle.get('admin_encrypted_private_key')
            if isinstance(bundle, dict) and bundle.get('admin_encrypted_private_key')
            else org.admin_encrypted_private_key
        )
        pub_pem = (
            bundle.get('admin_public_key_pem')
            if isinstance(bundle, dict) and bundle.get('admin_public_key_pem')
            else org.admin_public_key_pem
        )

        if not enc_pem or not pub_pem:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'VAULT_NOT_INITIALIZED',
                    'message': 'No vault key or recovery bundle available.',
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            loaded = load_admin_private_key(old_pw, enc_pem)
        except Exception:
            return Response(
                {
                    'status': 'ERROR',
                    'code': 'INVALID_SUPER_PASSWORD',
                    'message': 'Incorrect old_super_password.',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if isinstance(loaded, dict) and loaded.get('version') == 2:
            rsa_enc_pem = loaded['rsa_priv'].private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.BestAvailableEncryption(new_pw.encode('utf-8')),
            ).decode('utf-8')
            dk_salt = os.urandom(16)
            dk_nonce = os.urandom(12)
            dk_kek = _derive_key_from_secret(new_pw, dk_salt)
            dk_ct = AESGCM(dk_kek).encrypt(dk_nonce, loaded['mlkem_dk'], b'exam-kraft-mlkem-dk')
            reencrypted_pem = json.dumps({
                'version': 2,
                'rsa_enc_pem': rsa_enc_pem,
                'mlkem_dk_salt_b64': base64.b64encode(dk_salt).decode('ascii'),
                'mlkem_dk_nonce_b64': base64.b64encode(dk_nonce).decode('ascii'),
                'mlkem_dk_ct_b64': base64.b64encode(dk_ct).decode('ascii'),
            })
        else:
            reencrypted_pem = loaded.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.BestAvailableEncryption(new_pw.encode('utf-8')),
            ).decode('utf-8')

        org.admin_public_key_pem = pub_pem
        org.admin_encrypted_private_key = reencrypted_pem
        org.save(update_fields=['admin_public_key_pem', 'admin_encrypted_private_key', 'updated_at'])

        return Response(
            {
                'status': 'SUCCESS',
                'message': 'Vault super_password rotated successfully.',
            },
            status=status.HTTP_200_OK,
        )
