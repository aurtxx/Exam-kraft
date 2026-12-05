import os
from pathlib import Path
from datetime import timedelta
from corsheaders.defaults import default_headers

BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = os.environ.get('DEBUG', 'False') == 'True'

SECRET_KEY = os.environ.get('SECRET_KEY')
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError('SECRET_KEY is required when DEBUG=False')
    SECRET_KEY = 'django-insecure-exam-kraft-dev-secret-key-m1-2026'

def _build_host_and_cors_config(env=None, debug=False):
    """Build ALLOWED_HOSTS, CORS, and CSRF_TRUSTED_ORIGINS settings, supporting LAN_MODE=1."""
    environ = env if env is not None else os.environ
    lan_mode = environ.get('LAN_MODE') == '1'

    if lan_mode:
        allowed_hosts = ['*']
        cors_allow_all_origins = True
    else:
        raw_hosts = environ.get('ALLOWED_HOSTS') or ('*' if debug else 'localhost')
        allowed_hosts = [h.strip() for h in raw_hosts.split(',') if h.strip()]
        cors_allow_all_origins = False

    default_origins = (
        'http://localhost:5173,http://127.0.0.1:5173,'
        'http://localhost:3000,http://127.0.0.1:3000'
    )
    cors_allowed_origins = [
        origin.strip()
        for origin in (environ.get('CORS_ALLOWED_ORIGINS') or default_origins).split(',')
        if origin.strip()
    ]
    csrf_trusted_origins = [
        origin.strip()
        for origin in (environ.get('CSRF_TRUSTED_ORIGINS') or default_origins).split(',')
        if origin.strip()
    ]

    http_port = environ.get('HTTP_PORT', '').strip()
    extra_hosts = ['localhost', '127.0.0.1'] if lan_mode else []
    host_vars = ('PUBLIC_HOST', 'LAN_IP') if lan_mode else ('PUBLIC_HOST',)
    for var in host_vars:
        val = environ.get(var, '').strip()
        if val:
            for item in val.split(','):
                item = item.strip()
                if item and item not in extra_hosts:
                    extra_hosts.append(item)

    for host in extra_hosts:
        for scheme in ('http', 'https'):
            origin = f'{scheme}://{host}'
            if origin not in csrf_trusted_origins:
                csrf_trusted_origins.append(origin)
            if http_port and http_port not in ('80', '443'):
                port_origin = f'{scheme}://{host}:{http_port}'
                if port_origin not in csrf_trusted_origins:
                    csrf_trusted_origins.append(port_origin)

    return {
        'LAN_MODE': lan_mode,
        'ALLOWED_HOSTS': allowed_hosts,
        'CORS_ALLOW_ALL_ORIGINS': cors_allow_all_origins,
        'CORS_ALLOWED_ORIGINS': cors_allowed_origins,
        'CSRF_TRUSTED_ORIGINS': csrf_trusted_origins,
    }


_host_cors_cfg = _build_host_and_cors_config(os.environ, debug=DEBUG)
LAN_MODE = _host_cors_cfg['LAN_MODE']
ALLOWED_HOSTS = _host_cors_cfg['ALLOWED_HOSTS']
CSRF_TRUSTED_ORIGINS = _host_cors_cfg['CSRF_TRUSTED_ORIGINS']
HTTPS_ENABLED = os.environ.get('HTTPS_ENABLED') == '1'
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SESSION_COOKIE_SECURE = HTTPS_ENABLED
CSRF_COOKIE_SECURE = HTTPS_ENABLED

CELERY_BROKER_URL = os.environ.get('REDIS_URL', 'redis://localhost:6379/0')
CELERY_RESULT_BACKEND = os.environ.get('REDIS_URL', 'redis://localhost:6379/0')
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = 'UTC'
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 1800

# Optional Daphne / Channels support
try:
    import daphne  # noqa
    import channels  # noqa
    HAS_CHANNELS = True
except ImportError:
    HAS_CHANNELS = False

# Application definition
INSTALLED_APPS = [
    *(['daphne'] if HAS_CHANNELS else []),
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third-party
    *(['channels'] if HAS_CHANNELS else []),
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'drf_spectacular',
    # Project Apps
    'apps.accounts',
    'apps.core',
    'apps.organizations',
    'apps.question_bank',
    'apps.examinations',
    'apps.notices',
    'apps.engine',
    'apps.analytics',
]

AUTH_USER_MODEL = 'accounts.User'

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'apps.organizations.middleware.TenantMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

if not DEBUG:
    MIDDLEWARE.insert(2, 'whitenoise.middleware.WhiteNoiseMiddleware')

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

# Channel Layers Configuration for ASGI & WebSockets
if HAS_CHANNELS:
    if os.environ.get('REDIS_URL'):
        CHANNEL_LAYERS = {
            'default': {
                'BACKEND': 'channels_redis.core.RedisChannelLayer',
                'CONFIG': {
                    'hosts': [os.environ.get('REDIS_URL', 'redis://localhost:6379/0')],
                    'capacity': 1500,
                    'expiry': 10,
                },
            },
        }
    else:
        CHANNEL_LAYERS = {
            'default': {
                'BACKEND': 'channels.layers.InMemoryChannelLayer',
            },
        }

# Database Configuration with Connection Pooling
CONN_MAX_AGE = int(os.environ.get('CONN_MAX_AGE', 600))

if os.environ.get('USE_POSTGRES') == '1' or os.environ.get('DB_NAME'):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('DB_NAME', 'exam_kraft'),
            'USER': os.environ.get('DB_USER', 'postgres'),
            'PASSWORD': os.environ.get('DB_PASSWORD', 'postgres'),
            'HOST': os.environ.get('DB_HOST', 'localhost'),
            'PORT': os.environ.get('DB_PORT', '5432'),
            'CONN_MAX_AGE': CONN_MAX_AGE,
            'CONN_HEALTH_CHECKS': True,
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
            'CONN_MAX_AGE': CONN_MAX_AGE,
        }
    }

if not DEBUG and 'sqlite' in DATABASES['default']['ENGINE']:
    raise RuntimeError('SQLite is not allowed in production (DEBUG=False). Configure PostgreSQL.')


def _build_caches(redis_url=None):
    """Build Django CACHES configuration using RedisCache when REDIS_URL is set, else LocMemCache."""
    if redis_url:
        return {
            'default': {
                'BACKEND': 'django.core.cache.backends.redis.RedisCache',
                'LOCATION': redis_url,
            }
        }
    return {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'exam-kraft-local-cache',
        }
    }


CACHES = _build_caches(os.environ.get('REDIS_URL'))

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 6},
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Media files (for question diagrams, screenshots, uploads)
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# REST Framework Configuration
REST_FRAMEWORK = {
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'apps.accounts.authentication.SessionActivityJWTAuthentication',
        'rest_framework_simplejwt.authentication.JWTAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_RENDERER_CLASSES': (
        'rest_framework.renderers.JSONRenderer',
    ),
    'DEFAULT_THROTTLE_CLASSES': (
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ),
    'DEFAULT_THROTTLE_RATES': {
        'anon': '60/minute',
        'user': '600/minute',
        'login': '10/minute',
        'unlock_vault': '5/minute',
    },
}

# Session Inactivity Timeout (seconds, default 15 minutes)
SESSION_INACTIVITY_TIMEOUT_SECONDS = int(os.environ.get('SESSION_INACTIVITY_TIMEOUT_SECONDS', 900))

# SimpleJWT Configuration
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': SECRET_KEY,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_TOKEN_CLASSES': ('rest_framework_simplejwt.tokens.AccessToken',),
    'TOKEN_TYPE_CLAIM': 'token_type',
}

# CORS Configuration
CORS_ALLOW_ALL_ORIGINS = _host_cors_cfg['CORS_ALLOW_ALL_ORIGINS']
CORS_ALLOWED_ORIGINS = _host_cors_cfg['CORS_ALLOWED_ORIGINS']
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = list(default_headers) + [
    'x-tenant-id',
    'x-csrftoken',
]

# Email Delivery Configuration (SMTP with Console Fallback for Local/LAN)
EMAIL_HOST = os.environ.get('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', 587))
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'True') == 'True'
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', EMAIL_HOST_USER or 'noreply@exam-kraft.local')
EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.smtp.EmailBackend'
    if EMAIL_HOST_USER and EMAIL_HOST_PASSWORD
    else 'django.core.mail.backends.console.EmailBackend',
)
