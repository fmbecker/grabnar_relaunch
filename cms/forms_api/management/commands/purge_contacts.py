"""Delete contact enquiries older than FORMS_CONTACT_RETENTION_DAYS.

Twin of purge_applications; both run from the same nightly timer – see deploy/.
"""

from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from forms_api.models import ContactSubmission


class Command(BaseCommand):
    help = "Purge old contact submissions (GDPR retention)."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=settings.FORMS_CONTACT_RETENTION_DAYS)
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, days: int, dry_run: bool, **options):
        cutoff = timezone.now() - timedelta(days=days)
        qs = ContactSubmission.objects.filter(created_at__lt=cutoff)
        count = qs.count()
        if dry_run:
            self.stdout.write(f"Would delete {count} contact enquir(y/ies) older than {days} days.")
            return
        # No files hang off a contact enquiry, so unlike the applications this is a plain delete.
        qs.delete()
        self.stdout.write(
            self.style.SUCCESS(f"Deleted {count} contact enquir(y/ies) older than {days} days.")
        )
