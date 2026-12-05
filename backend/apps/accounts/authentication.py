import time
from django.conf import settings
from django.core.cache import cache
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed


class SessionActivityJWTAuthentication(JWTAuthentication):
    """
    Enforces two session-security invariants on every authenticated request:
    1. Revocation check: rejects tokens revoked by LogoutView (per-jti or user-wide logout timestamp).
    2. Inactivity timeout: rejects sessions idle longer than SESSION_INACTIVITY_TIMEOUT_SECONDS.
    """

    def get_validated_token(self, raw_token):
        token = super().get_validated_token(raw_token)
        now = time.time()

        jti = token.get('jti')
        user_id = token.get('user_id')
        iat = token.get('iat')

        if jti and cache.get(f'revoked_jti:{jti}'):
            raise AuthenticationFailed(
                'Session revoked. Please verify your identity.',
                code='session_revoked',
            )

        if user_id and iat is not None:
            logout_ts = cache.get(f'user_logout_ts:{user_id}')
            if logout_ts is not None:
                created_at = cache.get(f'session_created_at:{jti}') if jti else None
                token_ts = float(created_at) if created_at is not None else float(iat)
                if token_ts <= float(logout_ts):
                    raise AuthenticationFailed(
                        'Session logged out. Please verify your identity.',
                        code='session_logged_out',
                    )

        timeout_seconds = getattr(settings, 'SESSION_INACTIVITY_TIMEOUT_SECONDS', 900)
        if timeout_seconds > 0 and user_id:
            activity_key = f'session_last_active:{user_id}:{jti}' if jti else f'session_last_active:{user_id}'
            last_active = cache.get(activity_key)
            if last_active is not None and (now - float(last_active)) > timeout_seconds:
                if jti:
                    cache.set(f'revoked_jti:{jti}', True, timeout=86400)
                raise AuthenticationFailed(
                    'Session expired due to inactivity. Please verify your identity.',
                    code='session_inactive',
                )
            cache.set(activity_key, now, timeout=timeout_seconds + 3600)

        return token
