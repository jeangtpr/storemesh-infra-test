"""URL configuration for the StoreMesh Django backend."""
import django
from django.contrib import admin
from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.urls import path


def health_check(_request):
    """Verify Django and PostgreSQL connectivity for healthchecks and UI."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT version();")
            pg_version = cursor.fetchone()[0]
    except DatabaseError as exc:
        return JsonResponse(
            {
                "status": "error",
                "service": "django-backend",
                "django_version": django.get_version(),
                "database": "disconnected",
                "error": str(exc),
            },
            status=503,
        )

    return JsonResponse(
        {
            "status": "ok",
            "service": "django-backend",
            "django_version": django.get_version(),
            "database": "connected",
            "postgres_version": pg_version,
        }
    )


def service_info(_request):
    """Return a lightweight summary of the deployed stack."""
    return JsonResponse(
        {
            "project": "StoreMesh IT Infrastructure Test",
            "stack": {
                "proxy": "Nginx 1.27 (Reverse Proxy)",
                "frontend": "React.js 18 SPA (:3000)",
                "backend": f"Django {django.get_version()} + Gunicorn (:8000)",
                "database": "PostgreSQL 15.2 (:5432, backend_net internal)",
            },
        }
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="api-health"),
    path("api/info/", service_info, name="api-info"),
]
