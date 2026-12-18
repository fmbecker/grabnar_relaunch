"""Shared Django/Wagtail settings. Environment specifics live in dev.py / production.py."""

from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent.parent  # -> cms/

env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("SECRET_KEY", default="dev-only-insecure-key")
DEBUG = False
ALLOWED_HOSTS: list[str] = env.list("ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])
CSRF_TRUSTED_ORIGINS: list[str] = env.list("CSRF_TRUSTED_ORIGINS", default=[])

INSTALLED_APPS = [
    # project apps
    "grabnar",
    "home",
    "services",
    "jobs",
    "blocks",
    "site_settings",
    "forms_api",
    # wagtail
    "wagtail.contrib.forms",
    "wagtail.contrib.redirects",
    "wagtail.contrib.settings",
    "wagtail.embeds",
    "wagtail.sites",
    "wagtail.users",
    "wagtail.snippets",
    "wagtail.documents",
    "wagtail.images",
    "wagtail.search",
    "wagtail.admin",
    "wagtail.api.v2",
    "wagtail",
    "wagtail_headless_preview",
    "modelcluster",
    "taggit",
    "rest_framework",
    "corsheaders",
    # django
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.sitemaps",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "wagtail.contrib.redirects.middleware.RedirectMiddleware",
]

ROOT_URLCONF = "grabnar.urls"
WSGI_APPLICATION = "grabnar.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "grabnar" / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "wagtail.contrib.settings.context_processors.settings",
            ],
        },
    },
]

DATABASES = {
    "default": env.db("DATABASE_URL", default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}"),
}
if DATABASES["default"]["ENGINE"] == "django.db.backends.sqlite3":
    # Local development only. Wagtail 7.4 autosaves while the preview panel posts at the
    # same time; without WAL and a busy timeout SQLite answers "database is locked".
    DATABASES["default"].setdefault("OPTIONS", {}).update(
        {
            "timeout": 20,
            "transaction_mode": "IMMEDIATE",
            "init_command": "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;",
        }
    )

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Editors work in German; code stays English.
LANGUAGE_CODE = "de"
TIME_ZONE = "Europe/Berlin"
USE_I18N = True
USE_TZ = True

STATIC_ROOT = BASE_DIR / "collected-static"
STATIC_URL = "/django-static/"
MEDIA_ROOT = env("MEDIA_ROOT", default=str(BASE_DIR / "media"))
MEDIA_URL = "/media/"

STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- Wagtail -------------------------------------------------------------

WAGTAIL_SITE_NAME = "Grabnar Gebäudereinigung"
WAGTAILADMIN_BASE_URL = env("WAGTAILADMIN_BASE_URL", default="http://localhost:8000")
WAGTAIL_I18N_ENABLED = False
# Admin "new version" notice: only point to LTS releases (we stay on LTS lines).
WAGTAIL_ENABLE_UPDATE_CHECK = "lts"
WAGTAILIMAGES_EXTENSIONS = ["gif", "jpg", "jpeg", "png", "webp", "svg"]
WAGTAILDOCS_EXTENSIONS = ["pdf", "docx", "doc", "odt"]
WAGTAILIMAGES_FORMAT_CONVERSIONS = {"webp": "webp", "jpeg": "webp", "png": "webp"}

# The frontend renders; Wagtail never serves public pages.
WAGTAIL_SERVE_PAGES = False  # custom flag read in urls.py
WAGTAILAPI_LIMIT_MAX = 200
WAGTAILAPI_BASE_URL = WAGTAILADMIN_BASE_URL

WAGTAILSEARCH_BACKENDS = {
    "default": {"BACKEND": "wagtail.search.backends.database"},
}

# --- Headless frontend ----------------------------------------------------

FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:4321")

# Key must be WAGTAIL_HEADLESS_PREVIEW – wagtail-headless-preview ignores anything else.
WAGTAIL_HEADLESS_PREVIEW = {
    "CLIENT_URLS": {"default": f"{FRONTEND_URL}/preview/"},
    "SERVE_BASE_URL": FRONTEND_URL,
    "REDIRECT_ON_PREVIEW": False,
    "ENFORCE_TRAILING_SLASH": True,
}

FRONTEND_BUILD_HOOK_URL = env("FRONTEND_BUILD_HOOK_URL", default="")
FRONTEND_BUILD_HOOK_SECRET = env("FRONTEND_BUILD_HOOK_SECRET", default="")
FRONTEND_BUILD_DEBOUNCE_SECONDS = 60

CORS_ALLOWED_ORIGINS: list[str] = env.list("CORS_ALLOWED_ORIGINS", default=[FRONTEND_URL])
CORS_URLS_REGEX = r"^/api/.*$"

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "UNAUTHENTICATED_USER": None,
}

# --- Forms / mail ---------------------------------------------------------

EMAIL_CONFIG = env.email("EMAIL_URL", default="consolemail://")
vars().update(EMAIL_CONFIG)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="website@localhost")
# Django error mails to ADMINS use the same sender.
SERVER_EMAIL = env("SERVER_EMAIL", default=DEFAULT_FROM_EMAIL)
# Kommagetrennte Liste: jede Adresse darin bekommt die Benachrichtigung. Die Liste wird hier
# einmal zerlegt, damit die View sie unverändert an EmailMessage geben kann – ein einzelner
# String käme beim Mailserver als eine kaputte Adresse an und die Mail wäre verloren.
# env.list lässt die Leerzeichen um einen Eintrag stehen, deshalb das strip().
FORMS_NOTIFY_EMAILS: list[str] = [
    a.strip() for a in env.list("FORMS_NOTIFY_EMAIL", default=[]) if a.strip()
]
FORMS_MAX_UPLOAD_BYTES = 10 * 1024 * 1024
# Bis zu dieser Größe geht der Lebenslauf als Anhang mit der Benachrichtigung raus; darüber
# bleibt es beim Link ins Admin. Base64 bläht den Anhang um gut ein Drittel auf, 8 MB werden
# also zu rund 11 MB – damit bleibt Luft unter den üblichen Annahmegrenzen der Mailserver.
FORMS_MAIL_ATTACH_MAX_BYTES = env.int("FORMS_MAIL_ATTACH_MAX_BYTES", default=8 * 1024 * 1024)
FORMS_ALLOWED_UPLOAD_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
# Applications are personal data: purge after this many days (management command).
FORMS_APPLICATION_RETENTION_DAYS = 180
# Contact enquiries hold the same kind of data plus the IP check value. A year covers the usual
# warranty period of a finished job; an enquiry that never became an order carries no commercial
# or tax retention duty of its own.
FORMS_CONTACT_RETENTION_DAYS = 365

# --- Third-party job portal ---------------------------------------------------

# Hosts the block "Stellenangebote (externes Portal)" may embed (https only). The job ads and the
# application process live with the provider; the website loads the iframe only after a click.
#
# The old address grabnar.europersonal.com, taken over from the previous site, answers only with
# a 308 to the host below. That breaks the embed rather than following along: frame-src in the
# page CSP (web/src/lib/csp.ts) is built from the stored URL, so the redirect leads to an origin
# the page does not allow and the browser refuses the frame. Hence the target host, not the one
# that redirects. JOB_EMBED_ALLOWED_HOSTS can be overridden in cms.env if it moves again.
JOB_EMBED_ALLOWED_HOSTS = env.list(
    "JOB_EMBED_ALLOWED_HOSTS", default=["grabnar.recruit.zvoove.cloud"]
)
JOB_EMBED_DEFAULT_URL = (
    "https://grabnar.recruit.zvoove.cloud/karriere/"
    "m-b-grabnar-gebaeudereinigungs-und-handwerker-service-gmbh"
)
