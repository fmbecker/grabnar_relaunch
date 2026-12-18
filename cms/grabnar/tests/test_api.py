# ruff: noqa: E501
"""Smoke tests against the seeded site (real legacy content + demo extras)."""

import pytest
from django.core.cache import cache
from django.core.management import call_command

pytestmark = pytest.mark.django_db


@pytest.fixture(scope="module", autouse=True)
def seeded(django_db_setup, django_db_blocker):
    with django_db_blocker.unblock():
        call_command("seed_dev", verbosity=0)
        cache.clear()  # site-root-path cache was primed before seeding


def test_navigation_has_categories_with_children(client):
    nav = client.get("/api/v2/navigation/").json()
    assert [i["href"] for i in nav["items"]] == [
        "/gebaeudereinigung/",
        "/gebaeudedienste/",
        "/handwerkerdienste/",
        "/services/",
        "/unternehmen/",
        "/karriere/",
        "/kontakt/",
    ]
    assert [len(i["children"]) for i in nav["items"][:4]] == [9, 3, 6, 4]


def test_home_shows_categories(client):
    page = client.get("/api/v2/pages/", {"type": "home.HomePage", "fields": "*"}).json()["items"][0]
    assert page["hero"][0]["value"]["motto"].startswith("Zusammenkommen")
    assert page["hero"][0]["value"]["headline"].startswith("Reinigung")
    assert page["body"][0]["type"] == "facts"
    assert "22 Leistungen" in page["body"][0]["value"]["items"]  # {anzahl} = live service pages
    ctas = [b["value"] for b in page["body"] if b["type"] == "cta"]
    assert [c["style"] for c in ctas] == ["career", "contact"]
    assert ctas[-1]["phone"]  # closing band shows the phone number from the settings
    # Image is optional; the closing band on the home page has none and runs full width.
    assert ctas[-1]["image"] is None
    assert ctas[-1]["image_position"] == "right"  # the default, also without an image
    grid = next(b for b in page["body"] if b["type"] == "service_grid")["value"]
    assert grid["kind"] == "categories" and len(grid["services"]) == 4
    assert grid["services"][0]["children"][0]["href"].startswith("/gebaeudereinigung/")


def test_service_page_content_and_list(client):
    data = client.get(
        "/api/v2/pages/", {"type": "services.ServicePage", "slug": "wachdienste", "fields": "*"}
    ).json()
    page = data["items"][0]
    assert page["meta"]["html_url"].endswith("/services/wachdienste/")
    assert "<li>Citystreifen</li>" in page["body"][0]["value"]["text"]
    assert page["teaser"] and len(page["related"]) == 2
    assert page["category"] == {"title": "Services", "href": "/services/"}


def test_category_grid_lists_its_services(client):
    data = client.get(
        "/api/v2/pages/",
        {"type": "services.ServiceIndexPage", "slug": "gebaeudedienste", "fields": "body"},
    ).json()
    grid = data["items"][0]["body"][0]["value"]
    assert grid["kind"] == "services"
    assert [s["title"] for s in grid["services"]] == [
        "Grau- und Grünanlagenpflege",
        "Hausmeisterdienste",
        "Winterdienst",
    ]


def test_settings_and_redirects(client):
    settings = client.get("/api/v2/settings/").json()
    contact = settings["contact"]
    assert settings["site"]["footer_pattern"] is False
    assert contact["street"] == "Julius-Hölder-Straße 4" and contact["postal_code"] == "70597"
    # Die Kurzform geht als schema.org/alternateName mit: ohne sie sehen die lange
    # Schreibweise in der JSON-LD und die kurze in den Seitentiteln wie zwei Firmen aus.
    assert contact["company_name"].endswith("GmbH") and contact["short_name"] == "M. B. Grabnar"
    items = client.get("/api/v2/redirects/").json()["items"]
    assert len(items) == 28
    assert {
        "from": "/Gebäudereinigung/Baureinigung",
        "to": "/gebaeudereinigung/baureinigung/",
        "status": 301,
    } in items


def test_karriere_embeds_job_portal(client):
    data = client.get("/api/v2/pages/", {"type": "jobs.JobIndexPage", "fields": "body"}).json()
    body = data["items"][0]["body"]
    assert [b["type"] for b in body] == ["job_embed", "contact_form"]
    embed = body[0]["value"]
    assert embed["host"] == "grabnar.recruit.zvoove.cloud"
    assert embed["url"].startswith("https://") and embed["height"] == 1700
    assert body[1]["value"]["variant"] == "application"


def test_job_embed_only_allowed_hosts():
    from wagtail.blocks import StructBlockValidationError

    from blocks.blocks import JobEmbedBlock

    block = JobEmbedBlock()
    ok = block.to_python({"url": "https://grabnar.recruit.zvoove.cloud/karriere/x", "height": 900})
    assert block.clean(ok)["height"] == 900
    # The third one is the old portal address: it only redirects to the allowed host, and a
    # redirect out of the allowlist is exactly what the page CSP refuses to frame.
    for url in (
        "http://grabnar.recruit.zvoove.cloud/karriere/x",
        "https://example.com/jobs",
        "https://grabnar.europersonal.com/karriere/x",
    ):
        with pytest.raises(StructBlockValidationError):
            block.clean(block.to_python({"url": url, "height": 900}))


def test_job_list_block_with_demo_jobs(client):

    from blocks.blocks import JobListBlock
    from jobs.models import JobPage

    call_command("seed_dev", "--demo-jobs", verbosity=0)
    jobs = JobListBlock().get_api_representation(JobListBlock().to_python({}))["jobs"]
    assert len(jobs) == 3 and jobs[0]["employment_type_label"]
    assert JobPage.objects.live().count() == 3


def test_contact_form_spam_and_success(client):
    base = {
        "name": "A",
        "email": "a@example.com",
        "message": "Hi",
        "consent": True,
        "started_at": 1,
    }
    assert (
        client.post("/api/forms/contact/", base, content_type="application/json").status_code == 201
    )
    bot = client.post(
        "/api/forms/contact/", {**base, "website": "x"}, content_type="application/json"
    )
    assert bot.status_code == 201  # looks like success to the bot
    bad = client.post(
        "/api/forms/contact/", {**base, "consent": False}, content_type="application/json"
    )
    assert bad.status_code == 400 and "consent" in bad.json()["errors"]
    from forms_api.models import ContactSubmission

    assert ContactSubmission.objects.count() == 1


def test_page_preview_returns_unsaved_draft(client):
    from services.models import ServicePage

    page = ServicePage.objects.get(slug="winterdienst")
    page.title = "Winterdienst (Entwurf)"
    page.teaser = "Geänderter Teaser nur in der Vorschau."
    preview = page.create_page_preview()

    res = client.get(
        "/api/v2/page_preview/", {"content_type": "services.servicepage", "token": preview.token}
    )
    assert res.status_code == 200
    data = res.json()
    assert data["title"] == "Winterdienst (Entwurf)"
    assert data["teaser"] == "Geänderter Teaser nur in der Vorschau."
    assert data["meta"]["type"] == "services.ServicePage"
    assert res["Cache-Control"] == "no-store"
    # live page is untouched
    assert ServicePage.objects.get(slug="winterdienst").title == "Winterdienst"


def test_page_preview_rejects_bad_tokens(client):
    bad = client.get(
        "/api/v2/page_preview/", {"content_type": "services.servicepage", "token": "id=1:forged"}
    )
    assert bad.status_code == 404
    wrong_type = client.get("/api/v2/page_preview/", {"content_type": "auth.user", "token": "x"})
    assert wrong_type.status_code == 404


def test_preview_settings_are_picked_up():
    from wagtail_headless_preview.settings import headless_preview_settings

    assert headless_preview_settings.CLIENT_URLS["default"].endswith("/preview/")


def test_all_pages_pass_admin_validation():
    """Every imported page must be saveable in the Wagtail admin (StreamField clean).

    Regression: CTA links pointed at a not-yet-saved page and were stored as null,
    which made the editor refuse to save or preview those pages.
    """
    from wagtail.fields import StreamField
    from wagtail.models import Page

    failures = []
    for page in Page.objects.filter(depth__gt=1).specific():
        for field in page._meta.get_fields():
            if isinstance(field, StreamField):
                value = getattr(page, field.name)
                try:
                    field.stream_block.clean(value)
                except Exception as exc:  # noqa: BLE001
                    failures.append(f"{page.url_path} {field.name}: {exc}")
    assert not failures, "\n".join(failures)


def test_service_teaser_not_repeated_in_body(client):
    data = client.get(
        "/api/v2/pages/", {"type": "services.ServicePage", "fields": "teaser,body", "limit": 50}
    ).json()
    assert len(data["items"]) == 22
    for page in data["items"]:
        body = page["body"][0]["value"]["text"] if page["body"] else ""
        assert page["teaser"], page["title"]
        assert page["teaser"] not in body, f"teaser repeated in body: {page['title']}"


def test_spelling_fix_and_category_intro(client):
    titles = [
        p["title"]
        for p in client.get("/api/v2/pages/", {"type": "services.ServicePage", "limit": 50}).json()[
            "items"
        ]
    ]
    assert "Desinfektion nach IfSG §17/3" in titles and not any("IFSG" in t for t in titles)
    cat = client.get(
        "/api/v2/pages/",
        {"type": "services.ServiceIndexPage", "slug": "gebaeudedienste", "fields": "intro"},
    ).json()["items"][0]
    # Editorial intro from docs/content-overrides.csv replaces the generated one.
    assert cat["intro"].startswith("Damit Ihr Objekt das ganze Jahr")


def test_content_overrides_applied(client):
    """Every row of docs/content-overrides.csv ends up on its page; SEO lengths stay sane."""
    import csv
    from pathlib import Path

    from django.conf import settings
    from wagtail.models import Page

    path = Path(settings.BASE_DIR).parent / "docs" / "content-overrides.csv"
    with path.open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f, delimiter=";"))
    assert len(rows) >= 30
    by_url = {p.url: p.specific for p in Page.objects.live() if p.url}
    for row in rows:
        page = by_url[row["pfad"]]
        assert page.seo_title == row["seo_titel"] and len(page.seo_title) <= 60, row["pfad"]
        assert page.search_description == row["meta_beschreibung"], row["pfad"]
        assert len(page.search_description) <= 160, row["pfad"]
        if row["kurztext"]:
            assert page.teaser == row["kurztext"], row["pfad"]


def test_unternehmen_page(client):
    page = client.get(
        "/api/v2/pages/", {"type": "home.StandardPage", "slug": "unternehmen", "fields": "body"}
    ).json()["items"][0]
    types = [b["type"] for b in page["body"]]
    assert types == ["rich_text", "feature_list", "certificate", "service_grid", "cta"]
    assert "Meisterbetrieb" in [f["title"] for f in page["body"][1]["value"]["features"]]


def test_rich_text_heading_order():
    """Body rich text starts at <h2> and never skips a level (WCAG 1.3.1, axe heading-order)."""
    import re

    from wagtail.fields import StreamField
    from wagtail.models import Page

    problems = []
    for page in Page.objects.live().filter(depth__gt=1).specific():
        for field in page._meta.get_fields():
            if not isinstance(field, StreamField):
                continue
            for block in getattr(page, field.name):
                if block.block_type != "rich_text":
                    continue
                levels = [int(n) for n in re.findall(r"<h([1-6])\b", block.value["text"].source)]
                previous = 1  # the page title
                for level in levels:
                    if level > previous + 1:
                        problems.append(f"{page.url_path}: h{previous} -> h{level}")
                        break
                    previous = level
    assert not problems, "\n".join(problems)


def _rewrites() -> dict[str, tuple[str, str]]:
    """docs/content-neu/*.md -> {new path: (file name, body markdown)}."""
    import re
    from pathlib import Path

    from django.conf import settings

    folder = Path(settings.BASE_DIR).parent / "docs" / "content-neu"
    result = {}
    for f in sorted(folder.glob("*.md")):
        if f.name == "README.md":
            continue
        head, _, body = f.read_text(encoding="utf-8").partition("\n---\n")
        result[re.search(r"^- Pfad: `([^`]+)`", head, re.M).group(1)] = (f.name, body)
    return result


def test_rewrites_replace_legacy_bodies():
    """Every file in docs/content-neu/ ends up as the body of its page."""
    import re

    from wagtail.models import Page

    rewrites = _rewrites()
    assert len(rewrites) == 24
    by_url = {p.url: p.specific for p in Page.objects.live() if p.url}
    for path, (name, body) in rewrites.items():
        page = by_url[path]
        html = "".join(str(b.value["text"]) for b in page.body if b.block_type == "rich_text")
        first_heading = re.search(r"^## (.+)$", body, re.M).group(1)
        assert f">{first_heading}</h2>" in html, name
    unterhalt = by_url["/gebaeudereinigung/unterhaltsreinigung/"]
    assert (
        str(unterhalt.body[0].value["text"]).count("Verkehrsmittel") == 1
    )  # legacy duplicate gone


def test_rewrite_links_point_to_live_pages():
    import re

    from wagtail.models import Page

    live = {p.url for p in Page.objects.live() if p.url}
    for _path, (name, body) in _rewrites().items():
        for target in re.findall(r"\]\((/[^)]*)\)", body):
            assert target in live, f"{name}: {target}"


def test_analytics_settings(client):
    """Tracking is off until script URL and website ID are set; then the Umami config is served."""
    from wagtail.models import Site

    from site_settings.models import SiteSettings

    assert client.get("/api/v2/settings/").json()["site"]["analytics"] is None
    ss = SiteSettings.for_site(Site.objects.get(is_default_site=True))
    ss.analytics_script_url = "https://statistik.grabnar.de/script.js"
    ss.analytics_website_id = " 94db1cb1-74f4-4a40-ad6c-962362670409 "
    ss.analytics_domains = "www.grabnar.de, grabnar.de,"
    ss.save()
    try:
        analytics = client.get("/api/v2/settings/").json()["site"]["analytics"]
        assert analytics == {
            "provider": "umami",
            "script_url": "https://statistik.grabnar.de/script.js",
            "website_id": "94db1cb1-74f4-4a40-ad6c-962362670409",
            "host_url": "",
            "domains": "www.grabnar.de,grabnar.de",
            "performance": True,
            "do_not_track": True,
        }
    finally:
        ss.analytics_script_url = ""
        ss.save()


def test_purge_commands_keep_the_retention_promise():
    """Both nightly purges: what is past its period goes, what is inside it stays. The privacy
    policy names 180 days for applications and 12 months for contact enquiries."""
    import io
    from datetime import timedelta

    from django.utils import timezone

    from forms_api.models import ApplicationSubmission, ContactSubmission

    def aged(model, days, **extra):
        obj = model.objects.create(name="Alt", email="alt@example.com", **extra)
        # created_at is auto_now_add, so the age has to be written past the field.
        model.objects.filter(pk=obj.pk).update(created_at=timezone.now() - timedelta(days=days))
        return obj.pk

    old_contact = aged(ContactSubmission, 400)
    young_contact = aged(ContactSubmission, 300)
    old_application = aged(ApplicationSubmission, 200)
    young_application = aged(ApplicationSubmission, 100)

    out = io.StringIO()
    call_command("purge_contacts", "--dry-run", stdout=out)
    assert "1 contact" in out.getvalue()
    assert ContactSubmission.objects.filter(pk=old_contact).exists()

    call_command("purge_contacts", stdout=io.StringIO())
    call_command("purge_applications", stdout=io.StringIO())

    assert not ContactSubmission.objects.filter(pk=old_contact).exists()
    assert ContactSubmission.objects.filter(pk=young_contact).exists()
    assert not ApplicationSubmission.objects.filter(pk=old_application).exists()
    assert ApplicationSubmission.objects.filter(pk=young_application).exists()

    # The two commands keep to their own table.
    call_command("purge_contacts", "--days", "1", stdout=io.StringIO())
    assert ApplicationSubmission.objects.filter(pk=young_application).exists()


def test_send_report_mail(monkeypatch):
    import io

    from django.core import mail
    from django.core.management import CommandError

    html = "<html><body><h1>Statistik Oktober</h1><p>Kontakte: 12</p></body></html>"
    monkeypatch.setattr("sys.stdin", io.StringIO(html))
    call_command(
        "send_report_mail",
        to="a@example.com, b@example.com",
        subject="Bericht",
        stdout=io.StringIO(),
    )
    sent = mail.outbox[-1]
    assert sent.to == ["a@example.com", "b@example.com"] and sent.subject == "Bericht"
    assert "Kontakte: 12" in sent.body and sent.alternatives[0][0] == html

    monkeypatch.setattr("sys.stdin", io.StringIO(""))
    with pytest.raises(CommandError):
        call_command("send_report_mail", to="a@example.com", subject="x")


def test_company_wording_rules():
    """Rules confirmed by the company (docs/02-konzept.md): no private customers, never mention
    the security licence; ISO 9001/14001 appear on the company page."""
    import re

    from wagtail.fields import StreamField
    from wagtail.models import Page

    forbidden = re.compile(r"privat|§\s*34a|34a\s*GewO|bewachungserlaubnis", re.I)
    problems = []
    for page in Page.objects.live().filter(depth__gt=1).specific():
        if page.slug in ("datenschutz", "impressum", "agb"):
            continue  # legal texts are reviewed separately
        texts = [
            page.title,
            getattr(page, "teaser", ""),
            getattr(page, "intro", ""),
            page.search_description,
        ]
        for field in page._meta.get_fields():
            if isinstance(field, StreamField):
                texts.append(str(getattr(page, field.name).get_prep_value()))
        for text in texts:
            if text and (m := forbidden.search(str(text))):
                problems.append(
                    f"{page.url_path}: …{str(text)[max(0, m.start() - 30) : m.end() + 30]}…"
                )
    assert not problems, "\n".join(problems)
    about = Page.objects.get(slug="unternehmen").specific
    body = str(about.body.get_prep_value())
    assert "ISO 9001" in body and "ISO 14001" in body


def test_certificate_seal(client):
    """No seal uploaded → nothing on the site; after upload → footer setting + block carry it."""
    from django.core.files.uploadedfile import SimpleUploadedFile
    from wagtail.images.models import Image
    from wagtail.models import Site

    from site_settings.models import SiteSettings

    def unternehmen_block():
        page = client.get(
            "/api/v2/pages/", {"type": "home.StandardPage", "slug": "unternehmen", "fields": "body"}
        ).json()["items"][0]
        return next(b for b in page["body"] if b["type"] == "certificate")["value"]

    assert client.get("/api/v2/settings/").json()["site"]["certificate"] is None
    assert unternehmen_block()["seal"] is None

    svg = b'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="90"/></svg>'
    image = Image(title="Siegel ISO 9001/14001")
    image.file.save("siegel.svg", SimpleUploadedFile("siegel.svg", svg), save=False)
    image._set_image_file_metadata()
    image.save()
    ss = SiteSettings.for_site(Site.objects.get(is_default_site=True))
    ss.certificate_seal = image
    ss.save()
    try:
        cert = client.get("/api/v2/settings/").json()["site"]["certificate"]
        assert cert["label"] == "Zertifiziert nach ISO 9001 und ISO 14001"
        assert cert["seal"]["height"] == 64 and cert["seal"]["url2x"]
        assert cert["seal"]["alt"] == cert["label"] and cert["document_url"] == ""
        assert cert["url"] == "https://www.certipedia.com/companies/184678?locale=de"
        block = unternehmen_block()
        assert block["seal"]["height"] == 160 and block["heading"].startswith("Zertifiziert")
        assert block["url"] == cert["url"]
    finally:
        ss.certificate_seal = None
        ss.save()
        image.delete()


def test_form_mail_sender_reply_to_and_host(client, settings):
    from django.core import mail

    settings.FORMS_NOTIFY_EMAILS = ["info@grabnar.de"]
    settings.DEFAULT_FROM_EMAIL = "Website Grabnar <website@aivii.de>"
    settings.FRONTEND_URL = "https://mbg.aivii.de"
    payload = {
        "name": "A",
        "email": "kunde@example.com",
        "message": "Hi",
        "consent": True,
        "started_at": 1,
    }
    assert (
        client.post("/api/forms/contact/", payload, content_type="application/json").status_code
        == 201
    )
    sent = mail.outbox[-1]
    assert sent.from_email == "Website Grabnar <website@aivii.de>"
    assert sent.to == ["info@grabnar.de"]
    assert sent.reply_to == ["kunde@example.com"]
    assert sent.subject == "Neue Kontaktanfrage über mbg.aivii.de"


def test_form_mail_goes_to_every_recipient(client, settings):
    """Mehrere Empfänger müssen als Liste beim Mailserver ankommen.

    FORMS_NOTIFY_EMAIL ist in cms.env kommagetrennt; die Einstellung zerlegt den Wert.
    Als ein String übergeben würde daraus eine einzige, kaputte Adresse – die
    Benachrichtigung ginge verloren, während die Einsendung gespeichert bleibt.
    """
    from django.core import mail

    settings.FORMS_NOTIFY_EMAILS = ["info@grabnar.de", "buero@grabnar.de"]
    payload = {
        "name": "A",
        "email": "kunde@example.com",
        "message": "Hi",
        "consent": True,
        "started_at": 1,
    }
    assert (
        client.post("/api/forms/contact/", payload, content_type="application/json").status_code
        == 201
    )
    assert mail.outbox[-1].to == ["info@grabnar.de", "buero@grabnar.de"]


def test_rendition_sets_have_one_aspect_ratio_each():
    """A srcset must never mix aspect ratios.

    The browser picks a candidate from the viewport and the device's pixel density, so with
    mixed ratios the same photo is cropped differently on a retina screen than on a plain
    one. docs/07-web-standards.md, finding 4.
    """
    from blocks.images import RENDITION_SETS

    for name, specs in RENDITION_SETS.items():
        sizes = [tuple(int(n) for n in spec.removeprefix("fill-").split("x")) for spec in specs]
        ratios = {round(w / h, 4) for w, h in sizes}
        widths = [w for w, _ in sizes]
        assert len(ratios) == 1, f"set {name!r} mixes aspect ratios: {ratios}"
        assert widths == sorted(set(widths)), (
            f"set {name!r} is not ordered small to large: {widths}"
        )


def test_image_api_serialises_both_sets(client):
    # A service page always carries a hero image; the home page hero may have none.
    page = client.get(
        "/api/v2/pages/", {"type": "services.ServicePage", "fields": "*", "limit": 1}
    ).json()["items"][0]
    image = page["hero_image"]
    assert image, "seeded service page has no hero image"
    assert sorted(image["renditions"]) == ["card", "full", "stage"]
    for name, expected in (("card", 4 / 3), ("stage", 2.0)):
        candidates = image["renditions"][name]
        assert len(candidates) == 4
        assert [c["width"] for c in candidates] == sorted(c["width"] for c in candidates)
        for c in candidates:
            assert round(c["width"] / c["height"], 2) == round(expected, 2), (name, c)
    assert isinstance(image["renditions"]["full"], dict)  # not a srcset candidate


def _application(cv_bytes: bytes, content_type: str = "application/pdf", filename: str = "cv.pdf"):
    from django.core.files.uploadedfile import SimpleUploadedFile

    return {
        "name": "Erika Muster",
        "email": "erika@example.com",
        "consent": "true",
        "started_at": "1",
        "cv": SimpleUploadedFile(filename, cv_bytes, content_type=content_type),
    }


def test_application_cv_checked_by_content_not_declared_type(client, settings, tmp_path):
    from forms_api.models import ApplicationSubmission

    settings.MEDIA_ROOT = str(tmp_path)
    fake = client.post(
        "/api/forms/application/",
        _application(b"<svg onload=alert(1)>", filename="cv.html"),
    )
    assert fake.status_code == 400 and "cv" in fake.json()["errors"]
    assert not ApplicationSubmission.objects.exists()

    ok = client.post(
        "/api/forms/application/", _application(b"%PDF-1.7 test", filename="evil.html")
    )
    assert ok.status_code == 201
    stored = ApplicationSubmission.objects.get().cv.name
    assert stored.startswith("applications/") and stored.endswith(".pdf")


def test_cv_download_needs_permission(client, settings, tmp_path, mailoutbox):
    from django.contrib.auth.models import Permission, User

    from forms_api.models import ApplicationSubmission

    settings.MEDIA_ROOT = str(tmp_path)
    settings.FORMS_NOTIFY_EMAILS = ["team@example.com"]
    client.post("/api/forms/application/", _application(b"%PDF-1.7 test"))
    sub = ApplicationSubmission.objects.get()
    url = f"/admin/forms/application/{sub.pk}/cv/"
    assert sub.cv_admin_url == url
    assert url in mailoutbox[0].body and "/media/" not in mailoutbox[0].body

    assert client.get(url)["Location"].startswith("/admin/login/")

    editor = User.objects.create_user("editor", password="x")
    editor.user_permissions.add(Permission.objects.get(codename="access_admin"))
    client.force_login(editor)
    denied = client.get(url)  # Wagtail turns PermissionDenied into a redirect to the dashboard
    assert denied.status_code == 302 and denied["Location"] == "/admin/"

    editor.user_permissions.add(Permission.objects.get(codename="view_applicationsubmission"))
    editor = User.objects.get(pk=editor.pk)  # drop the permission cache
    client.force_login(editor)
    res = client.get(url)
    assert res.status_code == 200
    assert res["Content-Disposition"].startswith("attachment;")
    assert "Lebenslauf-erika-muster.pdf" in res["Content-Disposition"]
    assert b"".join(res.streaming_content).startswith(b"%PDF-")


def test_application_mail_carries_the_cv(client, settings, tmp_path, mailoutbox):
    """Der Lebenslauf haengt an der Benachrichtigung.

    Ohne Anhang muss sich jemand ins Admin einloggen, um eine Bewerbung ueberhaupt lesen zu
    koennen. Der Link bleibt trotzdem in der Mail: er ist die dauerhafte Kopie, das Postfach
    nicht, und nur die Datei im Medienverzeichnis wird nach der Aufbewahrungsfrist geloescht.
    """
    from forms_api.models import ApplicationSubmission

    settings.MEDIA_ROOT = str(tmp_path)
    settings.FORMS_NOTIFY_EMAILS = ["team@example.com"]
    assert client.post("/api/forms/application/", _application(b"%PDF-1.7 test")).status_code == 201

    sub = ApplicationSubmission.objects.get()
    sent = mailoutbox[-1]
    assert len(sent.attachments) == 1
    name, content, mime = sent.attachments[0]
    assert name == "Lebenslauf-erika-muster.pdf"
    assert content == b"%PDF-1.7 test"
    assert mime == "application/pdf"
    assert "im Anhang (Lebenslauf-erika-muster.pdf)" in sent.body
    assert sub.cv_admin_url in sent.body and "/media/" not in sent.body


def test_large_cv_stays_out_of_the_mail(client, settings, tmp_path, mailoutbox):
    """Zu grosse Anhaenge weist der annehmende Mailserver ab - dann ginge die Mail verloren.

    Die Einsendung samt Datei bleibt gespeichert, die Mail nennt den Grund und verlinkt den
    Download.
    """
    from forms_api.models import ApplicationSubmission

    settings.MEDIA_ROOT = str(tmp_path)
    settings.FORMS_NOTIFY_EMAILS = ["team@example.com"]
    settings.FORMS_MAIL_ATTACH_MAX_BYTES = 64
    assert (
        client.post("/api/forms/application/", _application(b"%PDF-1.7 " + b"x" * 500)).status_code
        == 201
    )

    sub = ApplicationSubmission.objects.get()
    sent = mailoutbox[-1]
    assert sent.attachments == []
    assert "zu groß für den Mailanhang" in sent.body
    assert sub.cv_admin_url in sent.body
    assert sub.cv.size == 509  # die Datei selbst ist da


def test_contact_mail_has_no_attachment(client, settings, mailoutbox):
    settings.FORMS_NOTIFY_EMAILS = ["team@example.com"]
    payload = {"name": "A", "email": "k@example.com", "message": "Hi", "consent": True}
    assert (
        client.post("/api/forms/contact/", payload, content_type="application/json").status_code
        == 201
    )
    assert mailoutbox[-1].attachments == []


def test_admin_views_link_cv_download_not_media(admin_client, settings, tmp_path):
    from forms_api.models import ApplicationSubmission

    settings.MEDIA_ROOT = str(tmp_path)
    admin_client.post("/api/forms/application/", _application(b"%PDF-1.7 test"))
    sub = ApplicationSubmission.objects.get()
    for page in (
        f"/admin/snippets/forms_api/applicationsubmission/inspect/{sub.pk}/",
        f"/django-admin/forms_api/applicationsubmission/{sub.pk}/change/",
    ):
        html = admin_client.get(page).content.decode()
        assert sub.cv_admin_url in html and "/media/applications/" not in html, page
