# 03 – Technik: Architektur, Entscheidungen, Migration

## Entscheidung

**Headless Wagtail (API v2) + Astro (SSG) + Tailwind CSS + React-Islands nur wo nötig.**

Geprüfte Alternativen:

| Option | Verworfen, weil |
|---|---|
| Wagtail + coderedcms upgraden | Zwei Jahre Rückstand bei beiden Paketen, Bootstrap-Frontend, hohe Upgrade-Kopplung an CodeRed |
| Wagtail monolithisch (Django-Templates, Tailwind, HTMX) | Weniger Infrastruktur, aber Frontend-Lebenszyklus bleibt an Wagtail-Upgrades gekoppelt; Felix' Stärken (React/TS) ungenutzt |
| Komplett statisch ohne CMS (Astro + Markdown) | Redakteure der Firma können nicht selbst pflegen |
| Next.js statt Astro | Für eine fast vollständig statische Seite zu viel Laufzeit-JS; Astro-Islands reichen |

## Komponenten

### CMS (`cms/`)

- Python ≥ 3.12, Wagtail aktuelle LTS, Django passend dazu, Postgres 16. Exakte Versionen beim Aufsetzen prüfen (`pip index versions wagtail`), Pins in `cms/pyproject.toml`.
- Paketverwaltung: `uv` (schnell, Lockfile). Alternativ pip-tools.
- Apps: `home`, `services`, `jobs`, `blocks`, `site_settings`, `forms_api`.
- API: `wagtail.api.v2` unter `/api/v2/`; eigener `PagesAPIViewSet` in `cms/grabnar/api.py`, der StreamField als JSON (`api_fields`) liefert, Bilder als Renditions (`ImageRenditionField` mit festen Größen `fill-800x450`, `width-1600` usw.).
- Site-Settings per API: eigener kleiner Endpunkt `/api/v2/settings/` (Wagtail liefert Settings nicht von Haus aus).
- Redirects per API: `/api/v2/redirects/` → Frontend erzeugt daraus `_redirects` (Cloudflare/Netlify) bzw. Nginx-Map beim Build.
- Preview: `wagtail-headless-preview` (Setting **`WAGTAIL_HEADLESS_PREVIEW`**, `CLIENT_URLS.default = FRONTEND_URL + "/preview/"`). Endpunkt `/api/v2/page_preview/?content_type=&token=` liefert den ungespeicherten Entwurf (Token ist signiert, Antwort `no-store`). Details im Abschnitt „Live-Vorschau“.
- Formulare: `cms/forms_api/` als Django-Views (DRF optional): `POST /api/forms/contact/`, `POST /api/forms/application/` (multipart, Lebenslauf max. 10 MB, erlaubte Typen PDF/DOCX). Speicherung als `FormSubmission`-Model im Admin + Mail an Firma; die Bewerbungsmail nimmt den Lebenslauf bis 8 MB als Anhang mit (`FORMS_MAIL_ATTACH_MAX_BYTES`), darüber nur den Download-Link ins Admin. Spam-Schutz: Honeypot + Zeitstempel, kein externes CAPTCHA.
- Publish-Hook: `cms/grabnar/signals.py` lauscht auf `page_published`/`page_unpublished` und ruft `FRONTEND_BUILD_HOOK_URL` (Deploy-Hook) auf, mit 60 s Debounce.
- Deployment: `cms/Dockerfile` (gunicorn), `docker-compose.yml` mit `cms`, `db`, optional `nginx`. Admin nur über VPN/IP-Allowlist oder Basic-Auth vor `/admin/`.

### Frontend (`web/`)

- Astro (aktuelle Major), `output: "static"`, Tailwind über `@astrojs/tailwind` bzw. Tailwind v4 Vite-Plugin (beim Aufsetzen prüfen, was aktuell empfohlen ist).
- React nur in `src/components/islands/*.tsx` mit `client:visible`/`client:idle`: `ContactForm`, `ApplicationForm`, `JobFilter`, `GalleryLightbox`.
- Datenzugriff zur Build-Zeit in `src/lib/wagtail.ts` (`fetch` gegen `WAGTAIL_API_URL`), Typen in `src/lib/types.ts`. Optional: Typen aus einem OpenAPI-Schema generieren, falls das CMS `drf-spectacular` bekommt.
- Routing: `src/pages/[...slug].astro` mit `getStaticPaths()` aus `/api/v2/pages/?type=…&fields=…`. Pro Seitentyp eine Layout-Komponente, Blocks per `switch(block.type)` auf die Komponenten gemappt.
- Bilder: Wagtail-Renditions, `<picture>` mit `srcset`, `loading="lazy"`.
- SEO: `src/components/Seo.astro` (Title, Description, OG, Canonical), Sitemap, JSON-LD `LocalBusiness` auf Home/Kontakt, `JobPosting` auf JobPage. Die `LocalBusiness` trägt `@id` (`…/#org`), `sameAs` und `alternateName`, die Startseite zusätzlich eine `WebSite` (`…/#website`) mit `publisher` auf die `@id` der Firma. `og:site_name` nennt den Firmennamen buchstabengleich zur JSON-LD; die Kurzform aus den Seitentiteln steht als `alternateName` daneben, damit lange und kurze Schreibweise erkennbar dasselbe Unternehmen meinen. Die Kurzform pflegt das CMS (Kontaktdaten → „Kurzform des Namens“). Die `sameAs`-Liste kommt aus dem CMS – die Social-Media-Links aus den Website-Einstellungen plus der Eintrag im Zertifikatsregister (`certificate_url`, derzeit Certipedia) –, nie aus dem Code. Trägt niemand ein Profil ein, fehlt `sameAs` ganz; ein erfundenes Profil wäre schlimmer als ein fehlendes.
- Sitemap: `src/pages/sitemap.xml.ts`, nicht `@astrojs/sitemap`. Die Integration kennt nur die
  gebauten Routen und schrieb deshalb jeden Eintrag ohne `lastmod`; ein Crawler konnte daran nicht
  erkennen, welche Seite sich geändert hat. Das Datum kommt aus Wagtails `last_published_at`, das
  die API ohnehin zu jeder Seite mitliefert – veröffentlichen bewegt es also. `hide_from_sitemap`
  wird dabei beachtet, was die Integration nicht tat. Die Adresse ist jetzt `/sitemap.xml`;
  `/sitemap-index.xml` und `/sitemap-0.xml` leiten dorthin um (`deploy/nginx/site.conf`), weil die
  Crawler sie in der Hand haben.
- Fonts selbst gehostet (`public/fonts/`), kein externes CDN.
- Hosting: siehe Abschnitt „Hosting auf neuem VPS“ – statisches Build-Verzeichnis `web/dist/` wird von Nginx ausgeliefert.

## Live-Vorschau für Redakteure

```
Wagtail-Editor (Vorschau-Panel)
  └─ iframe /admin/pages/<id>/edit/preview/      Wagtail speichert Entwurf als PagePreview (signierter Token)
       └─ iframe /preview/?content_type=…&token=…  Nginx → 127.0.0.1:4322 (grabnar-preview.service)
            └─ Astro SSR (web/src/pages/preview.astro, prerender = false)
                 └─ GET /api/v2/page_preview/…    Entwurf als JSON → PageContent.astro (gleiche Komponenten wie live)
```

- Das Frontend bleibt statisch; nur `/preview/` wird pro Anfrage gerendert (`@astrojs/node`, standalone). Build-Ausgabe: `web/dist/client/` (statisch) und `web/dist/server/` (Vorschau-Server).
- Kein Cache: `wagtail.ts` memoisiert API-Antworten nur im statischen Build; die Vorschau ruft mit `{ fresh: true }` ab.
- Wagtail aktualisiert das Panel beim Tippen automatisch (Intervall 500 ms) – auch für noch nie gespeicherte Seiten.
- Vorschau-Banner, `noindex`, `Cache-Control: no-store`; `/preview/` ist in `robots.txt` gesperrt und nicht in der Sitemap.
- Lokal: `pnpm dev` bedient `/preview/` auf Port 4321 (Standard-`FRONTEND_URL` des CMS). Gegen den gebauten Server: `node web/dist/server/entry.mjs` mit `PORT=4322` und CMS mit `FRONTEND_URL=http://127.0.0.1:4322`.
- E2E-Test aus Redakteurssicht: `e2e/preview_admin.py` (Playwright).

## Hosting auf neuem VPS (entschieden, 20.11.2026)

Der Relaunch läuft auf einem **frischen VPS**, nicht auf dem Linode der Altseite (dessen OS ist zu alt
für die nötigen Updates). `grabnar.de` wird extern verwaltet; deshalb zuerst Abnahme unter
**`mbg.aivii.de`** (Basic-Auth, `noindex`), danach DNS-Umzug auf `www.grabnar.de` –
`docs/09-domainumzug.md`. Domain und Indexierung des Frontends kommen beim Bauen aus
`/srv/grabnar/web.env` (`PUBLIC_SITE_URL`, `PUBLIC_ALLOW_INDEXING`, `web/src/lib/site.ts`);
CMS und Frontend laufen unter derselben Domain, getrennt nach Pfad.

```
Internet → Nginx (:443, mbg.aivii.de → später www.grabnar.de)
            ├── /                → /srv/grabnar/web/dist/        (statische Astro-Dateien)
            ├── /admin/, /api/   → proxy_pass http://127.0.0.1:8000  (Wagtail, Docker)
            ├── /media/          → /srv/grabnar/media/            (Wagtail-Uploads, Renditions)
            ├── /django-static/  → /srv/grabnar/cms-static/       (Admin-Assets)
            ├── /preview/        → proxy_pass http://127.0.0.1:4322  (Astro-SSR, Live-Vorschau)
            └── /_hooks/rebuild  → proxy_pass http://127.0.0.1:9000  (Build-Webhook)
```

- `/admin/` zusätzlich mit `allow <Firmen-IP>; allow <Felix-IP>; deny all;` oder Basic-Auth absichern (`auth_basic`). Die `/api/` bleibt offen, liefert aber nur veröffentlichte Inhalte.
- Verzeichnisse auf dem Server: `/srv/grabnar/repo/` (Git-Checkout), `/srv/grabnar/web/dist/` (Build-Ausgabe, atomar per `mv` getauscht), `/srv/grabnar/media/`, `/srv/grabnar/pg/` (Postgres-Volume).
- CMS: `docker compose -f /srv/grabnar/repo/docker-compose.yml up -d` mit Services `cms` (gunicorn, Port 8000 nur auf 127.0.0.1) und `db` (Postgres). Media als Bind-Mount.
- Frontend-Build **auf dem Server**: kleiner Webhook-Dienst (`deploy/rebuild-hook.py`, Python stdlib `http.server`, systemd-Unit `grabnar-rebuild.service`), der bei `POST /_hooks/rebuild` mit gültigem `X-Hook-Secret` das Skript `deploy/build-web.sh` ausführt: `git pull`, `pnpm install --frozen-lockfile`, `pnpm build` nach `dist.new/`, dann atomar `mv dist dist.old && mv dist.new dist`. Debounce 60 s, Lock-Datei gegen Parallelbuilds. Node/pnpm auf dem Host nötig (z. B. via `fnm`).
- Der Wagtail-Signal-Handler ruft `FRONTEND_BUILD_HOOK_URL=http://127.0.0.1:9000/rebuild` auf (intern, nicht über Nginx).
- Redirects: `web` erzeugt beim Build aus `/api/v2/redirects/` eine Nginx-`map`-Datei `/srv/grabnar/web/redirects.map`; Nginx lädt sie per `include` und wird nach dem Build mit `nginx -s reload` neu geladen (sudoers-Regel nur für diesen Befehl).
- TLS: Let's Encrypt per `certbot certonly --webroot -w /var/www/certbot`, Pfade fest in `deploy/nginx/grabnar*.conf` (certbot ändert die Configs nicht).
- Alte Wagtail/CodeRed-Installation: läuft auf dem Linode weiter, bis der DNS-Eintrag umgezogen ist; danach sichern und nach 4 Wochen abschalten.

### Deploy-Workflow

1. `git push` nach `main` → GitHub Actions (`cms.yml`, `web.yml`) prüft Lint/Tests/Build.
2. Deployment per `deploy/deploy.sh` (SSH auf den VPS): `git pull`, `docker compose build cms`, `docker compose up -d`, `manage.py migrate`, `collectstatic`, danach `build-web.sh`.
3. Inhaltsänderungen im CMS lösen nur den Frontend-Rebuild aus, kein Deployment.

### Markdown für Agenten

Jede Seite hat eine Markdown-Fassung neben ihrer `index.html`
(`web/src/pages/[...slug]/index.md.ts`). Fragt eine Anfrage mit `Accept: text/markdown` danach,
liefert Nginx sie unter der Adresse der Seite aus; alle anderen bekommen weiter HTML, das bleibt
die Voreinstellung. Beide Fassungen sagen dasselbe – unterschiedlicher Text je nach Header wäre
Cloaking, keine Inhaltsaushandlung.

```
curl -sI -H 'Accept: text/markdown' https://www.grabnar.de/
→ content-type: text/markdown; charset=utf-8
  vary: Accept
```

- **Erzeugt** wird die Fassung aus denselben API-Daten und in derselben Reihenfolge wie
  `components/PageContent.astro` (`web/src/lib/markdown.ts`). Der Umwandler wirft bei einem
  unbekannten Block oder einem unbekannten Tag im Rich Text, statt ihn stillschweigend
  wegzulassen: ein neuer Baustein bricht dann den Build, wo es billig auffällt.
- **Ausgehandelt** wird in `deploy/nginx/site.conf` (`location ~ index.md`) mit der Map
  `$grabnar_wants_markdown` aus `grabnar.conf`. `*/*` löst sie nicht aus, nur der ausdrücklich
  genannte Typ.
- **Geprüft** wird in CI mit `pnpm check:markdown`: eine Fassung je Seite, kein HTML darin, nicht
  leer.
- Direkt erreichbar bleibt jede Fassung unter `…/index.md`, was sich ohne Kopfzeilen testen lässt.
- Eine Norm ist das nicht. `Accept: text/markdown` ist eine Konvention, die Cloudflare im Februar
  2026 unter dem Namen „Markdown for Agents“ bekannt gemacht hat; diese Seite steht nicht hinter
  Cloudflare, die Aushandlung macht Nginx selbst. `/llms.txt` bleibt davon unberührt und zeigt
  weiter auf die Seiten.

### Content Signals in der robots.txt

```
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
```

Drei Signale nach [contentsignals.org](https://contentsignals.org), je `yes` oder `no`:
**search** (indexieren, verlinken, kurz zitieren), **ai-input** (Inhalt in ein Modell geben, etwa
zum Beantworten einer Frage) und **ai-train** (Modelle trainieren oder nachtrainieren).

Das ist **keine technische Sperre**. Niemand wird dadurch am Abruf gehindert, und das Befolgen ist
freiwillig. Was es leistet: Es bringt den Nutzungsvorbehalt in maschinenlesbare Form, und genau das
verlangt § 44b Abs. 3 UrhG für einen wirksamen Vorbehalt gegen Text- und Data-Mining.

**Die Werte sind eine Entscheidung der Firma, keine Einstellung.** Sie stehen deshalb sichtbar als
`CONTENT_SIGNAL` in `web/src/pages/robots.txt.ts` und nicht in einer Konfigurationsdatei. Gewählt
wurde am 18.12.2026:

- `search=yes` – gefunden werden ist der Zweck der Website.
- `ai-input=yes` – passt zu allem anderen hier: `/llms.txt`, die Markdown-Fassungen und die
  `Link`-Kopfzeile dienen genau dazu, zitierfähig zu sein. Ein `no` wäre ein Widerspruch dazu.
  Cloudflare lässt dieses Signal in seiner Vorlage bewusst offen, weil es die Absicht nicht raten
  will; hier ist die Absicht aus dem Rest der Website ablesbar.
- `ai-train=no` – kostet keine Sichtbarkeit, weil Suche und Antworten eigene Signale sind, und
  behält die Rechte am eigenen Text. Jederzeit umkehrbar, umgekehrt nicht so leicht.

Auf der Testumgebung entfällt die Zeile: Dort ist ohnehin alles gesperrt.

### Link-Kopfzeile

Jede Seite nennt in einer `Link`-Kopfzeile (RFC 8288), was es sonst noch zu ihr gibt:

```
Link: </llms.txt>; rel="describedby"; type="text/plain",
      <index.md>; rel="alternate"; type="text/markdown"
```

Die Markdown-Fassung nennt umgekehrt die Seite (`<./>; rel="alternate"; type="text/html"`).
Genannt wird nur, was es wirklich gibt – eine API-Beschreibung oder einen `api-catalog` gibt es
hier nicht, also steht nichts darüber drin, und `/llms.txt` wird als `text/plain` ausgeliefert,
also steht genau das da und nicht `text/markdown`.

Gebaut aus der Map `$grabnar_link` (`deploy/nginx/grabnar.conf`), gesetzt in `site.conf`. Zwei
Dinge daran sind leicht falsch zu machen:

- Das Muster prüft auf `.html`, nicht auf den Schrägstrich am Ende. Wenn die Kopfzeilen entstehen,
  hat `try_files` längst intern weitergeleitet, und `$uri` lautet `/kontakt/index.html` statt
  `/kontakt/`. Ein Muster auf `/$` trifft nie zu, und die Kopfzeile fehlt stillschweigend.
- Die Adressen stehen relativ und lösen sich gegen die vom Browser aufgerufene Adresse auf, nicht
  gegen die interne. So steht in der Nginx-Konfiguration keine Domain.

### Backup

`deploy/backup.sh`, nächtlich um 03:00 aus `grabnar-backup.timer`. Gesichert wird nach
`/srv/backup/grabnar` (Rechte 0700), 30 Tage lang:

| Datei | Inhalt |
|---|---|
| `grabnar-<Datum>.sql.gz` | Seitenbaum, Bewerbungen, Kontaktanfragen |
| `umami-<Datum>.sql.gz` | Besuchsstatistik (liegt im selben Postgres) |
| `media-<Datum>.tar.gz` | `media/` ohne `media/images` – Ableitungen rechnet Wagtail neu |
| `env-<Datum>.tar.gz` | `cms.env`, `web.env`, `umami.env`, `umami-report.env` (Rechte 0600) |

Nicht gesichert, weil wiederbeschaffbar: Repo (GitHub), `web/dist` und `cms-static` (Build),
CMS-Image (ghcr), Zertifikate (certbot).

Ein Lauf wiegt rund 102 MiB: die Medien 101 MiB, die beiden Datenbanken zusammen 550 KiB, die
.env-Dateien gut ein Kilobyte. 30 Tage sind also etwa 3 GB. Die Platte hat 49 GB, zuletzt 37 GB
frei.

**Kein Offsite.** Die Sicherung liegt auf derselben Platte wie die Daten und hilft gegen
Fehlgriffe und kaputte Deployments, nicht gegen den Verlust des Servers. Bewusst so entschieden
am 18.12.2026; ein zweites Ziel außer Haus bleibt offen.

**30 Tage, und nicht mehr.** Längere Aufbewahrung widerspräche den Löschfristen: Bewerbungen
gehen nach 180 Tagen, Kontaktanfragen nach 12 Monaten. Nach jeder Wiederherstellung deshalb
einmal `purge_applications` und `purge_contacts` laufen lassen, sonst lebt Gelöschtes wieder auf.

#### Überwachung

Zwei Dinge können schiefgehen, und sie brauchen verschiedene Antworten.

**Ein Lauf scheitert.** `OnFailure=grabnar-alert@%n.service` hängt an
`grabnar-backup.service`, `grabnar-purge-applications.service` und
`grabnar-backup-check.service`. Die Vorlagen-Unit schickt die letzten 30 Journalzeilen der
gescheiterten Unit per Mail.

**Der Timer feuert gar nicht mehr.** Dann meldet sich OnFailure nie, weil nichts scheitert.
Dagegen läuft `grabnar-backup-check.timer` täglich um 08:00 und prüft das Ergebnis statt des
Laufs: Gibt es zu jeder der vier Dateiarten eine Sicherung, ist die neueste jünger als 36 Stunden,
und hält sie `gzip -t` stand? Eine vorhandene, aber kaputte Datei ist schlimmer als eine
fehlende – sie beruhigt.

Gemeldet wird über `deploy/notify.sh` an `ALERT_EMAIL` aus `cms.env`, per
`manage.py send_report_mail`, also über dieselbe SMTP-Konfiguration wie die Formularmails. Ein
zweiter Mailweg wäre ein zweiter Weg, der unbemerkt kaputtgehen kann. `ALERT_EMAIL` ist bewusst
von `FORMS_NOTIFY_EMAIL` getrennt: Sobald die Formularadresse auf die Firma umgestellt wird,
sollen Betriebsmeldungen nicht dort landen. Fehlt `ALERT_EMAIL`, fällt `notify.sh` auf
`FORMS_NOTIFY_EMAIL` zurück – eine Meldung an die falsche Adresse ist immer noch besser als keine.

Meldeweg von Hand prüfen:

```
echo "Test" | /srv/grabnar/repo/deploy/notify.sh "Test: Meldeweg"
```

#### Wiederherstellung

```
cd /srv/backup/grabnar && ls          # Datum wählen, D= setzen
tar -xzf env-$D.tar.gz   -C /srv/grabnar
tar -xzf media-$D.tar.gz -C /srv/grabnar
cd /srv/grabnar/repo/deploy
docker compose --env-file /srv/grabnar/cms.env stop cms
for db in grabnar umami; do
  docker compose --env-file /srv/grabnar/cms.env exec -T db \
    psql -U grabnar -d postgres -c "drop database $db" -c "create database $db"
  gunzip -c /srv/backup/grabnar/$db-$D.sql.gz | \
    docker compose --env-file /srv/grabnar/cms.env exec -T db psql -U grabnar -d $db
done
./deploy.sh
docker compose --env-file /srv/grabnar/cms.env exec -T cms python manage.py purge_applications
docker compose --env-file /srv/grabnar/cms.env exec -T cms python manage.py purge_contacts
```

Auf einer leeren Maschine kommt davor: Repo klonen, Docker einrichten, dann `env-` und `media-`
auspacken und `deploy.sh` den Rest holen lassen.

### CI (`.github/workflows/`)

- `cms.yml`: ruff, `manage.py check`, Migrations-Check, Tests, Docker-Build.
- `web.yml`: `pnpm lint`, `astro check`, Build gegen Staging-API.

## Content-Security-Policy

Stand 21.12.2026, nachgemessen. Die Richtlinie der Seiten steht als `<meta http-equiv>` in jeder
Seite – Astro schreibt sie beim Bauen und hängt die Hashes seiner eigenen Inline-Skripte und
-Stile selbst an (`web/astro.config.ts` → `security.csp`, Hilfsfunktionen in `web/src/lib/csp.ts`).
Was von Einstellungen abhängt, kommt je Seite dazu (`web/src/layouts/Base.astro`), denn Astro
schreibt das `<meta>`, sobald `<head>` fertig ist: was ein Baustein im `<body>` später meldet, käme
zu spät.

| Direktive | Wert | Woher |
|---|---|---|
| `default-src` | `'self'` | Grundlage; deckt alles ab, was keine eigene Direktive hat (`media-src`, `worker-src`, `child-src`) |
| `script-src` | `'self'` + Umami-Script-Host + 9 SHA-256-Hashes | eigene Skripte aus `/_astro/`, das Umami-Script, Inline-Skripte mit Hash – **kein** `'unsafe-inline'`, **kein** `'unsafe-eval'` |
| `style-src` | `'self'` + 3 SHA-256-Hashes | eigenes Stylesheet, Astros Inline-Stile – kein `'unsafe-inline'`, weil nirgends ein `style`-Attribut gesetzt wird (0 Dateien im Build) |
| `img-src` | `'self' data:` | Bilder kommen als WebP-Renditions aus dem CMS, also von der eigenen Domain; `data:` für die Inline-SVGs. Ein eigener Medien-Host käme hier dazu (`MEDIA_ORIGIN`) |
| `connect-src` | `'self'` + Formular- und Umami-Host | `POST /api/forms/…` und die Zählpixel-Anfragen von Umami. Beides liegt heute auf derselben Domain, der Eintrag ist also doppelt gemoppelt und bleibt trotzdem stehen, weil beide Adressen aus Einstellungen kommen |
| `frame-src` | `'none'`, auf `/karriere/` der Portal-Host | nur dort steht ein `job_embed`-Block; `web/src/lib/csp.ts` → `frameOrigins()` sammelt die Hosts aus dem Seiteninhalt |
| `font-src` | `'self'` | Schriften liegen im Build, auch die Kartenschriften unter `/map-fonts/` – keine Google Fonts |
| `form-action` | `'self'` | das Kontakt- und das Bewerbungsformular senden an die eigene Domain |
| `object-src` | `'none'` | kein Flash, kein `<embed>` |
| `base-uri` | `'self'` | ein eingeschleustes `<base>` kann relative Adressen nicht umbiegen |
| `manifest-src` | `'self'` | Web-App-Manifest |
| `frame-ancestors` | `'self'` | **nicht** im `<meta>` möglich, deshalb als Kopfzeile von Nginx (`deploy/nginx/security-headers.conf`); `X-Frame-Options: SAMEORIGIN` bleibt für alte Browser daneben stehen. `'self'` statt `'none'`, weil der Wagtail-Admin die Live-Vorschau im iframe zeigt |

Die Kartenkacheln (`/map-tiles/`) und die Kartenschriften (`/map-fonts/`) laufen über den eigenen
Proxy, nicht über openfreemap – deshalb braucht MapLibre keine fremde Quelle in der Richtlinie.
Das Bewerberportal ist die einzige fremde Quelle überhaupt, und auch die lädt erst nach einem
Klick (Zwei-Klick-Lösung in `blocks/JobEmbed.astro`).

**Nachgemessen am 21.12.2026** mit headless Chromium (Playwright im Container), `securitypolicy-
violation`-Ereignisse, Konsolenfehler und fehlgeschlagene Anfragen mitgeschrieben: Startseite,
`/kontakt/` (durchgescrollt, bis die Karte lädt – Canvas und Vektorkacheln kommen), `/karriere/`
(Portal-Button geklickt, iframe lädt), `/unternehmen/`, eine Leistungsseite, `/datenschutz/` und
eine 404-Seite. **Null Verstöße.** Die Richtlinie listet also genau das, was die Seite benutzt.

Nicht abgedeckt: **der Wagtail-Admin hat keine eigene Richtlinie**, nur `frame-ancestors` aus der
Kopfzeile. Wagtail ist dafür noch nicht bereit – das Sammel-Issue
[wagtail#1288](https://github.com/wagtail/wagtail/issues/1288) ist offen, der Admin benutzt
weiterhin Inline-Skripte ohne Nonce. Eine Richtlinie mit `'unsafe-inline'` wäre machbar und würde
immerhin fremde Skript-Hosts und den Abfluss von Daten an fremde Adressen ausschließen; sie lässt
sich aber nur angemeldet prüfen, also erst nach Absprache.

Hochgeladene Dateien unter `/media/` haben eine eigene, schärfere Richtlinie
(`default-src 'none'; … sandbox`), damit ein SVG mit Skript beim direkten Aufruf nichts ausführt.
Dort gehen zwei `Content-Security-Policy`-Kopfzeilen raus; beide gelten, je Direktive zählt die
strengere.

## Versionen und Updates

- **Wagtail: nur LTS-Linien.** Aktuell 7.4 LTS (seit 30.10.2026, vorher 7.3). LTS-Versionen bekommen
  18 Monate Sicherheits- und Fehlerkorrekturen, Nicht-LTS-Versionen wie 8.0 nur bis zur nächsten
  Feature-Version (etwa drei Monate). Laut Release-Prozess folgt eine LTS alle vier Feature-Versionen;
  die nächste ist damit voraussichtlich 8.3 (rund Mai 2027) – dann umsteigen.
- Der Update-Hinweis im Admin zeigt nur LTS-Versionen (`WAGTAIL_ENABLE_UPDATE_CHECK = "lts"` in
  `cms/grabnar/settings/base.py`). Patch-Versionen innerhalb der Linie (7.4.x) kommen mit `uv lock --upgrade`.
- **Django: 5.2 LTS** (Support bis April 2028). Wagtail 7.4 unterstützt 5.2; ein Wechsel auf Django 6.x
  bringt keinen Vorteil, solange 5.2 Sicherheitsupdates bekommt.
- `wagtail-headless-preview` 0.9 ist für Wagtail 7 freigegeben – vor einem Wechsel auf 8.x prüfen.
- Wagtail 7.4 speichert Entwürfe beim Bearbeiten automatisch zwischen (auch neue Seiten). Lokal mit
  SQLite deshalb WAL-Modus und Wartezeit (`base.py`), sonst kollidiert das mit der Vorschau
  („database is locked“). In Produktion (Postgres) nicht relevant.

## Lokale Entwicklung

```
docker compose up db                 # Postgres
cd cms && uv run manage.py migrate && uv run manage.py runserver   # http://localhost:8000/admin/
cd web && pnpm dev                   # http://localhost:4321, WAGTAIL_API_URL=http://localhost:8000/api/v2
```

Seed: `cms/fixtures/dev.json` mit Beispielseiten für alle Blocks, damit das Frontend ohne echte Inhalte entwickelt werden kann.

## Migration von der Altseite

1. Inhalte exportieren (siehe `docs/01-ist-analyse.md`): Texte als Markdown nach `docs/content-export/`, Bilder nach `cms/fixtures/media/`.
2. Alte URL-Liste → Mapping-Tabelle `docs/redirects.csv` (`alt,neu,status`) → beim Go-Live als `wagtail.contrib.redirects` importieren (Management-Command `import_redirects`).
3. Go-Live-Reihenfolge: neuer VPS unter `mbg.aivii.de` einrichten → `import_legacy`, Inhalte prüfen und ergänzen → Abnahme durch die Firma (Basic-Auth) → DNS-Umzug von `grabnar.de`/`www.grabnar.de` durch den Domain-Verwalter, Zertifikat, Umschalten auf `deploy/nginx/grabnar.conf`, Rebuild mit `PUBLIC_SITE_URL=https://www.grabnar.de` (Checkliste `docs/09-domainumzug.md`) → Altserver sichern und nach 4 Wochen abschalten.
4. Google Search Console: Sitemap neu einreichen, 404-Report nach Go-Live wöchentlich prüfen.

## Datenschutz

- Keine externen Requests im Frontend (Fonts, Maps, Analytics) ohne Consent.
- Karte: selbst gehostetes MapLibre (`web/src/components/blocks/Map.astro`) mit einem eigenen
  Vektorstil (`web/src/lib/map-style.ts`). Kacheln über den eigenen Proxy `/map-tiles/` in
  `deploy/nginx/site.conf`, Schriften als eigene Dateien in `web/public/map-fonts/`. Dadurch kein
  Request des Besucher-Browsers an Dritte, die CSP bleibt bei `default-src 'self'`, und es braucht
  kein Consent-Overlay.
  Die Kacheln kommen von [OpenFreeMap](https://openfreemap.org/) (Schema OpenMapTiles, kein
  Schlüssel, keine Registrierung). Der Proxy holt zuerst den Kachelindex `/map-tiles/planet` und
  schreibt darin mit `sub_filter` die Adresse der Kacheln auf unsere eigene um – deren Pfad
  enthält den Datenstand (`20261122_124456_pt`), der sich bei jedem Import ändert und deshalb
  nicht fest eingetragen werden kann. Index 6 Stunden, Kacheln 30 Tage im Cache.
  **Kein SLA:** OpenFreeMaps Nutzungsbedingungen (Stand Februar 2025) sagen zu gewerblicher
  Nutzung nichts und sichern keine Verfügbarkeit zu. Fällt der Dienst aus, bleibt die Karte leer;
  Adresse und OSM-Link bleiben. Ausweichwege dann:
  1. ein anderer OpenMapTiles-Anbieter hinter demselben Proxy – nur die `proxy_pass`-Zeilen, der
     Stil passt weiter, weil das Schema dasselbe ist;
  2. ein selbst gehosteter Auszug als `.pmtiles` (Protomaps). Das macht uns ganz unabhängig,
     braucht aber einen **neuen Stil**: Protomaps hat ein eigenes Schema (`roads`/`kind_detail`
     statt `transportation`/`class`), unser Stil zeichnet darauf nichts.
  Der frühere Weg – Rasterkacheln von `tile.openstreetmap.org` hinter demselben Proxy – ist in der
  Git-Historie (`deploy/nginx/site.conf` vor dem Umbau). Die
  [OSMF-Tile-Policy](https://operations.osmfoundation.org/policies/tiles/) gilt für ihn weiter.
- Kartenschriften: `web/public/map-fonts/NotoSans/0-255.pbf` ist Noto Sans als Glyphen-Atlas,
  nur Latin-1 – genug für deutsche Straßennamen und 76 KB statt 200 KB. Lizenz (OFL 1.1) liegt
  als `web/public/map-fonts/OFL.txt` daneben, wie die Lizenz es verlangt.
- Formulardaten, Löschfristen: `purge_applications` löscht Bewerbungen samt Lebenslauf nach `FORMS_APPLICATION_RETENTION_DAYS` (180), `purge_contacts` Kontaktanfragen nach `FORMS_CONTACT_RETENTION_DAYS` (365). Beide laufen nachts um 04:00 aus derselben Unit `grabnar-purge-applications.service`; beide kennen `--days` und `--dry-run`.
- Analytics falls gewünscht: selbst gehostetes Plausible/Umami, cookielos.

### Auftragsverarbeitung Hosting (Akamai Connected Cloud / Linode)

Der Server ist ein Auftragsverarbeiter nach Art. 28 DSGVO, es braucht also einen Vertrag.
Eine **Unterschrift ist dafür nicht nötig**: Akamai bezieht seine Kunden-AVV über die
Nutzungsbedingungen ein („incorporated into and made a part of the most recent Terms
between Akamai and the customer"), und Art. 28 Abs. 9 lässt das elektronische Format
ausdrücklich zu. Zu tun ist deshalb nur: herunterladen, mit Datum ablegen, ins
Verarbeitungsverzeichnis eintragen.

- **Kunden-AVV:** <https://www.akamai.com/site/en/documents/corporate/akamai-data-protection-addendum.pdf>
- **Unterauftragsverarbeiter + Änderungsmitteilungen abonnieren:** <https://trust.akamai.com/>

**Achtung, verwechselbar:** die alte Adresse `linode.com/legal-dpa/` leitet inzwischen auf die
**Partner**-Fassung weiter (`partner-data-protection-agreement.pdf`). Die gilt für
Wiederverkäufer, die selbst Auftragsverarbeiter sind und Akamai als Unterauftragsverarbeiter
einsetzen – nicht für uns. Ebenso betrifft das Master Provider Agreement
(<https://www.akamai.com/legal/mpa>) nur das Provider-Programm.

Offen und nur im Dokument bzw. im Kundenbereich prüfbar (Akamais Edge weist automatisierte
Abrufe der PDFs mit „Access Denied" ab, daher hier ungeprüft): ob die
EU-Standardvertragsklauseln enthalten sind – Vertragspartner ist nach Drittquellen die
US-Gesellschaft Akamai Technologies, Inc., weshalb sie relevant wären –, und welche Region
tatsächlich gebucht ist. Die Angabe „Frankfurt am Main" in der Datenschutzerklärung stammt
aus der IP-Geolokalisierung, nicht aus dem Vertrag.

Eine gegengezeichnete Fassung ist nicht per Selbstbedienung vorgesehen; wer sie braucht, fragt
über den Account- oder Support-Kontakt im Kundenbereich. `support@linode.com` ist im MPA nur
als Adresse für formelle Mitteilungen genannt, nicht als AVV-Antragsstelle.

## Qualitätsprüfung (Lighthouse + Barrierefreiheit)

- `web/scripts/audit.mjs`: Lighthouse im Mobil-Profil und axe-core (WCAG 2.1/2.2 AA, bei 390 und 1280 px) für 8 repräsentative Seiten. Ziele: Barrierefreiheit, Best Practices, SEO ≥ 95, Performance ≥ 90 (CI: ≥ 80, geteilte Runner schwanken), 0 axe-Verstöße. Exit-Code 1 bei Verfehlung.
- `web/scripts/serve-prod.mjs` bildet `deploy/nginx/grabnar.conf` nach (gzip/Brotli, Cache-Header, Proxy für `/media/`, `/api/`, `/preview/`), damit lokal und in CI produktionsnah gemessen wird. Build dafür mit `WAGTAIL_MEDIA_URL=` und `PUBLIC_FORMS_API_URL=/api/forms` (alles unter einer Domain).
- CI: Job `audit` in `.github/workflows/web.yml`, Bericht als Artefakt `audit-report`.
- Stand 29.10.2026: alle 8 Seiten 100/100/100/100, LCP 0,8–1,0 s, CLS 0.
- Regeln, die daraus folgen: Links in dichten Listen mindestens 24 px hoch (`py-1`), Fließtext beginnt mit `<h2>` (Import normalisiert, Test `test_rich_text_heading_order`), jede Seite hat eine Meta-Beschreibung (Rückfall: Kurztext → Einleitung → Website-Text).
