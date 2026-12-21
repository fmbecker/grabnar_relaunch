# 04 – Aufgaben

Legende: 🤖 kann Claude Code weitgehend allein · 👤 braucht Felix (Zugänge, Entscheidungen, Inhalte) · 🤝 gemeinsam

## Phase 0 – Grundlagen (jetzt / am Handy begonnen)

- [x] Stack-Entscheidung: Headless Wagtail + Astro + Tailwind + React-Islands
- [x] Repo `fmbecker/grabnar_relaunch` angelegt, `CLAUDE.md` und `docs/` erstellt
- [x] Inhalte der Altseite erfasst: DB-Export → `docs/01-ist-analyse.md`, Texte in `docs/content-export/`, Redirect-Mapping `docs/redirects.csv`
- [x] Versionen der Altseite dokumentiert (Wagtail 2.14, Django 3.2, Python 3.8, MySQL)
- [ ] 👤 **Empfängeradresse des Kontaktformulars klären.** `FORMS_NOTIFY_EMAIL` in `/srv/grabnar/cms.env` zeigt auf die private Adresse von Felix, nicht auf die Firma (Stand 21.12.2026, früher `mail@aivii.de`). Die Anfrage vom 14.12.2026 und die drei Bewerbungen aus KW 51 sind deshalb nie bei Grabnar angekommen – sie liegen vollständig im CMS unter Formulare, gesehen hat sie dort aber niemand. Nach der Änderung Dienst neu starten
- [x] Seitenbaum v2 freigegeben (4 Kategorien auf oberster Ebene, `docs/02-konzept.md`)
- [x] 🤖 `ServiceIndexPage` = Leistungskategorie (Icon, Kurzbeschreibung, Titelbild), `ServiceGridBlock` mit Quelle Kategorien/Kategorie/manuell, Navigation mit Dropdown (Desktop) bzw. aufklappbar (Mobil)
- [x] 🤖 `manage.py import_legacy`: baut den kompletten Seitenbaum aus `docs/content-export/` (4 Kategorien, 22 Leistungen, Kontakt, Karriere, Impressum/Datenschutz/AGB), Kontaktdaten und 28 Redirects aus `docs/redirects.csv`. `seed_dev` = `import_legacy` + Platzhalterbilder (Beispiel-Stellen nur mit `--demo-jobs`)
- [x] Entscheidung Hosting: ~~alles auf dem bestehenden Linode-VPS, kein DNS-Wechsel~~ → **neuer VPS** (OS des Linode zu alt), Abnahme unter `mbg.aivii.de`, danach DNS-Umzug von `grabnar.de` (20.11.2026, `docs/03-technik.md`, `docs/09-domainumzug.md`)
- [x] 👤 nginx-Lücke CVE-2026-123007 (HTTP/2, aus der Ferne ausnutzbar, 18.11.2026): erledigt auf beiden Wegen. Auf dem neuen Server läuft 1.30.7 aus dem nginx.org-Repository, und `deploy/check-nginx.sh` bricht den Deploy auf älteren Versionen ab (geprüft am 21.12.2026). Der **Altserver**, der die veraltete Version fuhr, ist am 21.12.2026 abgeschaltet – damit ist dort nichts mehr zu aktualisieren und nichts mehr erreichbar
- [x] 👤 Neuen VPS bestellen (2 GB RAM reichen, aktuelles Ubuntu LTS), DNS `mbg.aivii.de` darauf (erledigt; der Server läuft, Einrichtung am 22.11.2026)
- [x] Logo (`docs/assets/logo-mbgrabnar.png`) und Markenfarben (`#2D78BC`, `#8BC1E5`) von der Altseite übernommen
- [ ] 👤 Eigene Fotos (Team, Objekte, Fahrzeuge) sammeln → Wagtail-Mediathek
- [ ] 👤 Logo als Vektor (SVG/PDF/EPS) bei der Firma oder Agentur anfragen

## Phase 1 – CMS-Grundgerüst (`cms/`) ✅ erledigt am 26.10.2026 (Wagtail 7.3, Django 5.2; am 30.10.2026 auf Wagtail 7.4 LTS aktualisiert)

- [x] 🤖 Wagtail-Projekt mit `uv` aufsetzen, Settings-Split, Postgres via `docker-compose.yml`
- [x] 🤖 `BasePage` (abstract) mit SEO-Feldern
- [x] 🤖 Blocks in `cms/blocks/` gemäß `docs/02-konzept.md` (Block-Vertrag)
- [x] 🤖 Seitentypen `HomePage`, `StandardPage`, `ServiceIndexPage`, `ServicePage`, `JobIndexPage`, `JobPage`
- [x] 🤖 `site_settings` (Contact, Footer, Tracking)
- [x] 🤖 API v2 konfigurieren: Pages/Images/Documents + Settings- und Redirects-Endpunkt
- [x] 🤖 `wagtail-headless-preview` einbinden
- [x] 🤖 Beispielinhalte für alle Blocks: Management-Command `manage.py seed_dev` (statt JSON-Fixture, wegen Seitenbaum/Bildern)
- [x] 🤖 `forms_api`: Contact + Application Endpunkte, Honeypot, Mailversand, Admin-Ansicht
- [x] 🤖 `signals.py`: Publish → Build-Hook mit Debounce
- [x] 🤖 Dockerfile, ruff-Konfiguration, GitHub-Workflow `cms.yml`

## Phase 2 – Frontend-Grundgerüst (`web/`) ✅ erledigt am 26.10.2026 (Astro 7, Tailwind 4, React 19)

- [x] 🤖 Astro + Tailwind + React-Integration initialisieren, `pnpm`
- [x] 🤖 `src/lib/types.ts` aus dem Block-Vertrag ableiten
- [x] 🤖 `src/lib/wagtail.ts` (Pages, Settings, Redirects, Renditions)
- [x] 🤖 Layouts + `[...slug].astro` mit `getStaticPaths()`
- [x] 🤖 Alle Block-Komponenten in `src/components/blocks/` (zunächst unstyled, dann Design)
- [x] 🤖 Islands: `ContactForm.tsx` (Kontakt + Bewerbung in einer Komponente, `variant`), `JobFilter.tsx`
- [x] 🤖 `Seo.astro`, Sitemap, JSON-LD (`LocalBusiness`, `JobPosting`)
- [x] 🤖 `/llms.txt` (llmstxt.org) beim Build aus dem CMS: Firma, Kontakt, Leistungen mit Kurztext, Unternehmensseiten; Footer-Seiten unter „Optional“; auf Staging nur ein Hinweis (`web/src/lib/llms.ts`)
- [x] 🤖 Markdown-Fassung jeder Seite für Agenten (18.12.2026, Befund aus einem sagbot-Scan): `Accept: text/markdown` bekommt unter der Adresse der Seite `text/markdown; charset=utf-8` mit `Vary: Accept`, HTML bleibt die Voreinstellung und `*/*` löst nichts aus. Erzeugung in `web/src/lib/markdown.ts`, Aushandlung in `deploy/nginx/site.conf`, Prüfung in CI mit `pnpm check:markdown`. Siehe `docs/03-technik.md`, Abschnitt „Markdown für Agenten“
- [x] 🤖 Fehler im Markdown-Umwandler behoben (18.12.2026, am selben Tag): Das Muster fasste `<ul>…</ul>` als Ganzes, die Schleife übersprang es als Hülle, und sämtliche Punkte darin fielen weg – 295 auf 25 Seiten, davon 82 in der Datenschutzerklärung. `pnpm check:markdown` prüft jetzt, dass eine Seite mit Aufzählungen im HTML auch welche im Markdown hat
- [x] 🤖 Startseite mit Fließtext ergänzt (18.12.2026, Befund aus einem sagbot-Scan): 231 → 409 Wörter in `<main>`. Drei Blöcke, zusammengestellt aus Text, der auf `/unternehmen/` und den vier Bereichsseiten bereits steht – keine neue Aussage über das Unternehmen, keine unbelegte Zahl, ohne die Wirkungsaussage zur Desinfektion (R8). Der Entwurf samt Quellenangabe je Absatz lag vor; eingepflegt auf ausdrückliche Weisung, **ohne Freigabe durch die Firma** – also beim nächsten Kontakt gegenlesen lassen
- [ ] 🤝 Dasselbe für die vier Bereichsseiten erwägen. Median über alle 33 Seiten: 183 Wörter in `<main>`, 30 Seiten unter 300. Der Scan-Befund betraf die Startseite, die Anlage betrifft alle
- [x] 🤖 `sameAs` und `@id` in der JSON-LD (18.12.2026, Befund aus einem sagbot-Scan): Die Liste wird aus den Social-Media-Links der Website-Einstellungen und dem Zertifikatslink gebaut (`web/src/lib/jsonld.ts`)
- [x] 🤖 `Link`-Kopfzeile nach RFC 8288 (18.12.2026, Befund aus einem sagbot-Scan): jede Seite nennt `/llms.txt` als `describedby` und ihre Markdown-Fassung als `alternate`, die Markdown-Fassung nennt die Seite zurück. Nur vorhandene Ressourcen – kein `api-catalog`, keine `service-desc`, weil es beides hier nicht gibt
- [x] 🤖 `Content-Signal` in der robots.txt (18.12.2026, Befund aus einem sagbot-Scan): `search=yes, ai-input=yes, ai-train=no`. Kein technischer Schutz, sondern ein maschinenlesbarer Nutzungsvorbehalt (§ 44b Abs. 3 UrhG)
- [x] 🤖 Einheitlicher Entitätsname (18.12.2026, Befund aus einem sagbot-Scan): `og:site_name` fehlte ganz und nennt jetzt den Firmennamen buchstabengleich zur JSON-LD; dazu `alternateName` aus dem neuen CMS-Feld „Kurzform des Namens“ und eine `WebSite`-Entität auf der Startseite
- [x] 🤖 Wettlauf beim Migrieren behoben (18.12.2026): Das CMS-Image migriert beim Start selbst, `deploy.sh` tat es gleich danach noch einmal. Bei Migration 0008 (AddField) legten beide dieselbe Spalte an, das zweite scheiterte mit DuplicateColumn und brach den Deploy ab. Jetzt wartet `deploy.sh` und stellt mit `migrate --check` fest, statt noch einmal zu migrieren
- [x] 🤖 Doppelte Zeilen in `django_migrations` aufgeräumt (18.12.2026, auf Ansage): 269 → 261 Zeilen, von jedem Paar blieb die zuerst eingetragene stehen, in einer Transaktion mit `ON_ERROR_STOP`. Vorher ein Abzug der Tabelle nach `/srv/backup/grabnar/django_migrations-*.sql.gz`. Danach geprüft: `migrate --check` endet mit 0, keine offene Migration, Website, API und Admin-Login antworten mit 200
- [x] 🤖 Wagtail 7.4.5 LTS statt 7.4.4 (21.12.2026, Upgrade-Hinweis im Admin): drei Sicherheitskorrekturen – unzureichende Rechteprüfung in Seiten-Workflows (GHSA-c5rv-9mj8-cg2c), gespeichertes XSS im `TableBlock` (GHSA-mmv3-g3fm-h5p5) und Preisgabe von Informationen beim rekursiven Kopieren von Seiten (GHSA-88jr-pf7x-vj57). Dazu ein Fehler weniger beim geplanten Veröffentlichen. Nur `cms/uv.lock` geändert, der Bereich in `pyproject.toml` (`>=7.4,<7.5`) ließ die Version schon zu. Keine neue Migration, keine Anpassung nötig: `PagePermissionTester` ist nirgends überschrieben, `TableBlock` wird nicht verwendet
- [x] 🤖 Content-Security-Policy nachgemessen und `frame-ancestors 'self'` als Kopfzeile ergänzt (21.12.2026): Die Richtlinie der Seiten steht als `<meta>` mit Hashes, ohne `'unsafe-inline'` und ohne `'unsafe-eval'`; headless Chromium über sieben Seiten – mit geladener Karte und geklicktem Portal-iframe – meldete **null Verstöße**. Vollständige Liste aller Direktiven in `docs/03-technik.md`, Abschnitt „Content-Security-Policy“
- [ ] 🤝 Eigene Richtlinie für den Wagtail-Admin. Er hat bisher nur `frame-ancestors` aus der Kopfzeile; eine Richtlinie mit `'unsafe-inline'` wäre machbar und würde fremde Skript-Hosts und den Abfluss an fremde Adressen ausschließen. Wagtail ist für eine strenge Fassung noch nicht bereit ([wagtail#1288](https://github.com/wagtail/wagtail/issues/1288) offen, Inline-Skripte ohne Nonce). Prüfen lässt sich das nur angemeldet. Zurückgestellt am 21.12.2026
- [ ] 🤝 Namenszusatz in den Seitentiteln vereinheitlichen. Über 33 Seiten stehen sechs Schreibweisen: 24× „M. B. Grabnar“, 3× „M. B. Grabnar GmbH“, 2× „M. B. Grabnar GmbH Stuttgart“, 2× „Grabnar“, je 1× „M. B. Grabnar Meisterbetrieb“ und „M. B. Grabnar GmbH, Meisterbetrieb Stuttgart“. Die Titel sind CMS-Inhalt (`seo_title` je Seite), also eine Inhaltsänderung an 9 Seiten – betrifft die Darstellung in Suchergebnissen
- [ ] 👤 Die drei Werte von der Firma bestätigen lassen. Es ist eine Erklärung des Rechteinhabers, keine Einstellung; gewählt wurden vorsichtige Werte, die zur erkennbaren Absicht der Website passen. Änderbar in einer Zeile: `CONTENT_SIGNAL` in `web/src/pages/robots.txt.ts`
- [x] 🤖 Google-Unternehmensprofil als zweite `sameAs`-URL eingetragen (18.12.2026). LinkedIn gibt es nicht. Die Adresse kommt vom Inhaber; die Koordinaten darin stimmen auf etwa drei Meter mit den Kontakteinstellungen überein, der Ort im Link ist also die Firmenanschrift. Der Abfrageteil `?entry=…&g_ep=…` ist entfernt, weil er mit jedem Aufruf wechselt
- [ ] 🤖 Beschriftung der Social-Media-Links in der Fußzeile. Dort steht der Plattform-Schlüssel („google“), nicht die Beschriftung der Auswahl („Google Unternehmensprofil“): `cms/site_settings/models.py` überträgt in `social_links` nur `platform`, und `web/src/components/Footer.astro` gibt das unverändert aus. Zurückgestellt am 18.12.2026, ausdrücklich zum späteren Erledigen vorgemerkt – die API müsste `get_platform_display()` mitsenden, dazu ein Feld im Typ `Settings`
- [ ] 🤝 Hinweis auf die Markdown-Fassungen in `/llms.txt`. Nicht falsch ohne ihn – die Datei zeigt weiter auf die Seiten –, aber ein Agent, der llms.txt liest, erführe dort von der Konvention
- [x] 🤖 Nginx-`map`-Generierung aus der Redirects-API (`web/scripts/redirects.mjs`)
- [x] 🤖 Live-Vorschau: `/preview/` als Astro-SSR-Route (`@astrojs/node`), API `/api/v2/page_preview/`, Dienst `grabnar-preview.service`, Nginx-Route; E2E-Test `e2e/preview_admin.py` (bestehende + neue Seite, Live-Update beim Tippen)
- [x] 🤖 GitHub-Workflow `web.yml`

## Phase 3 – Design & Inhalte

- [x] 🤖 Farb-Tokens aus dem Logo in `web/src/styles/global.css` (Kontraste geprüft), Logo im Header, Favicon/Touch-Icon aus den Logo-Türmen
- [x] 🤖 Drei Gestaltungsrichtungen als Entwürfe (`docs/design/entwuerfe/`), Felix wählt Aufbau B in Markenfarben – Briefing `docs/06-design.md`
- [x] 👤 Akzentfarbe `#005A96` und Überschriften-Schrift Manrope 800 bestätigt (31.10.2026)
- [x] 🤖/👤 Richtung B im Frontend umsetzen (`docs/06-design.md`, Branch `feat/design-rework`, Merge offen)
- [x] 🤖 Startseite, Leistungsseiten, Karriere, Kontakt ausgestalten (Nachher-Screenshots `docs/design/nachher/`)
- [ ] 👤 Eigene Fotos der Firma statt Stock-Fotos
- [x] 🤖 Texte der Altseite migriert (1:1 übernommen)
- [x] 🤖 Seiten aus den Alttexten aufgebaut: Kurztext im Kopf der Leistungsseiten wird nicht mehr im Fließtext wiederholt; Kategorieseiten mit Einleitung aus ihren Leistungen; „IFSG“ → „IfSG“; Leistungslisten als zweispaltige Häkchenlisten
- [x] 🤖 Redaktionelle Texte für 30 Seiten in `docs/content-overrides.csv`: Kurztexte der 22 Leistungen, Einleitungen der 4 Kategorien, SEO-Titel (≤ 60 Zeichen) und Meta-Beschreibungen (≤ 158 Zeichen); nur Aussagen aus den Alttexten, Quelle je Zeile in Spalte `quelle_hinweis`
- [ ] 👤 `docs/content-overrides.csv` mit der Firma durchgehen (Excel öffnet sie direkt), Spalte `status` von „Vorschlag“ auf „freigegeben“ setzen; Änderungen dort eintragen, `import_legacy` übernimmt sie
- [x] 🤖 Neutexte (Vorschläge) für 22 Leistungen, Startseite und „Unternehmen“ in `docs/content-neu/` – nur Aussagen der Altseite, offene Fragen je Datei unter „Hinweise“; `import_legacy` übernimmt sie (`--originaltexte` zeigt die Alttexte). Doppelter Eintrag „Verkehrsmittel“ dort bereits entfernt
- [x] 👤 Neutexte in `docs/content-neu/` von der Firma freigegeben (30.10.2026), Status in allen Dateien auf „freigegeben“
- [x] 🤖 Seite „Unternehmen“ (`/unternehmen/`): Leitgedanke + Firmentext, 6 Merkmale („Was uns auszeichnet“) ausschließlich aus Aussagen der Altseite (Quellen in `import_legacy.FEATURES`), Leistungsbereiche, CTA
- [x] 👤 Rückfragen der Firma beantwortet (30.10.2026): ISO 9001 + ISO 14001, AÜG-Erlaubnis, Bewachungserlaubnis (nicht nennen), Maurerarbeiten ergänzen, Versiegelung ohne Einschränkung, IfSG-Paragraf korrekt, keine Privatkunden – eingearbeitet, siehe `docs/02-konzept.md`
- [x] 🤖 Platz für das ISO-Siegel vorbereitet: Website-Einstellungen → „Zertifizierung“ (Siegel, Text, optional PDF), erscheint automatisch im Footer und im Block „Zertifikat“ auf „Unternehmen“
- [x] 🤖 Sicherheits-Header: HSTS, nosniff, X-Frame-Options, Referrer-, Permissions- und Cross-Origin-Opener-Policy für alle Antworten (`deploy/nginx/security-headers.conf`), eigene CSP für hochgeladene Dateien unter `/media/`, Content-Security-Policy mit Hashes in jeder Seite (`web/astro.config.ts`, `web/src/lib/csp.ts`), `server_tokens off`, Admin-Zugangsregel deckt `/django-admin/` mit ab, Deployment bricht auf nginx ohne Sicherheitskorrekturen ab (`deploy/check-nginx.sh`)
- [x] 🤖 Jedes Siegel verlinkt auf das Zertifikat: Feld „Link zum Zertifikat“ unter Website-Einstellungen → Zertifizierung (Vorgabe: Certipedia-Eintrag `https://www.certipedia.com/companies/184678?locale=de`; leer = PDF, sonst „Unternehmen“)
- [ ] 👤 Kombiniertes Siegel ISO 9001/14001 (SVG oder PNG, transparent) im Admin hochladen: Einstellungen → Website-Einstellungen → Zertifizierung; optional das Zertifikat als PDF
- [x] 👤 Alle 24 Neutexte inkl. Maurerarbeiten und geänderter Baureinigung von der Firma freigegeben (Vergleichsseite, 30.10.2026)
- [ ] 👤 Optional: Gründungsjahr, Mitarbeiterzahl, Team-Fotos für „Unternehmen“
- [ ] 👤 Bilder einpflegen (Wagtail-Admin)
- [x] 🤖 Stellenangebote wie auf der Altseite aus dem Bewerberportal Europersonal: Block „Stellenangebote (externes Portal)“ (`job_embed`) auf `/karriere/`, Zwei-Klick-Lösung (Rahmen lädt erst nach Klick, Hinweis mit Link zur Datenschutzerklärung), nur freigegebene Anbieter (`JOB_EMBED_ALLOWED_HOSTS`); Initiativbewerbung darunter bleibt (01.11.2026)
- [x] 🤖 Adresse des Bewerberportals korrigiert (23.11.2026): die von der Altseite übernommene `grabnar.europersonal.com/karriere/m-b-grabnar-…` liefert keine Inhalte mehr, sondern nur eine 308-Weiterleitung auf `grabnar.recruit.zvoove.cloud/…` – und eine Weiterleitung auf eine andere Herkunft lässt die `frame-src` der Seite nicht zu, der Rahmen blieb also leer. Eingetragen ist jetzt die Zieladresse
- [ ] 👤 beim Anbieter (zvoove) bestätigen, dass `grabnar.recruit.zvoove.cloud/karriere/m-b-grabnar-…` die dauerhafte Adresse des Portals ist – sie ist aus der Weiterleitung abgeleitet, nicht aus einer Mitteilung des Anbieters
- [ ] 👤 Karriereseite im Browser ansehen: lädt der Rahmen nach dem Klick, stehen die Stellen darin, und reicht die Höhe von 1700 px (sonst im Admin anpassen)
- [ ] 👤 Auftragsverarbeitung Hosting dokumentieren (Einzelheiten und Stolperstellen: `docs/03-technik.md`, „Auftragsverarbeitung Hosting"):
  - [ ] Kunden-AVV von Akamai herunterladen und mit Datum ablegen (keine Unterschrift nötig, gilt über die Nutzungsbedingungen)
  - [ ] im Dokument prüfen, ob die EU-Standardvertragsklauseln enthalten sind
  - [ ] Unterauftragsverarbeiter-Liste im Trust Center ablegen und Änderungsmitteilungen abonnieren
  - [ ] gebuchte Region im Linode-Kundenbereich bestätigen und mit der Angabe in der Datenschutzerklärung abgleichen
  - [ ] Eintrag im Verarbeitungsverzeichnis
- [ ] 👤 Impressum / Datenschutz / AGB rechtlich prüfen. Datenschutz muss neue Formulare (Bewerbung mit Upload, Speicherfrist 180 Tage), Umami und das eingebettete Bewerberportal (zvoove) abdecken; Impressum: Feld „Vertretungsberechtigt“ ist in der Altseite leer
- [ ] 👤 Audit vom 13.12.2026 (`docs/08-audit-recht-barrierefreiheit.md`): im Impressum fehlen Kammer, Berufsbezeichnung und Aufsichtsbehörde (§ 5 DDG). Gebraucht werden drei Angaben von der Firma: mit welchen Gewerken der Betrieb bei der Handwerkskammer Region Stuttgart geführt wird und welche Behörden die AÜG- und die Bewachungserlaubnis erteilt haben (steht auf den Urkunden). Beide Erlaubnisse liegen vor (bestätigt 30.10.2026). Datenschutzerklärung: Bewerbungsformular der Website, gespeicherter IP-Hash und Aufbewahrungsdauer für Kontaktanfragen fehlen
- [x] 🤖 Impressum berichtigt (16.12.2026): Hausnummer war beim Import an die Postleitzahl geraten („470597 Stuttgart“), „Register AG Stuttgart“ heißt jetzt „Amtsgericht Stuttgart“, Überschrift „Diensteanbieter“ ergänzt – live
- [ ] 👤 Kopie des Lebenslaufs im Postfach: In der Datenschutzerklärung wird sie nicht erwähnt (Satz am 18.12.2026 ergänzt und auf Weisung am selben Tag wieder entfernt). Die 180-Tage-Zusage gilt ausdrücklich nur für das eigene System, ist also nicht unwahr – Bewerber erfahren von der zweiten Kopie aber nichts. Zwei Wege: Benachrichtigung wieder auf den Download-Link umstellen, dann gibt es nur eine Kopie; oder Kopie und Frist in der Erklärung nennen
- [x] 🤖 Löschfrist für Kontaktanfragen ausgerollt (18.12.2026, PR #46): `purge_contacts` läuft mit `purge_applications` aus derselben Unit, nachts um 04:00. Unit installiert, `daemon-reload`, einmal von Hand gestartet – beide Befehle mit Erfolg (`Result=success`). Die Frist von 12 Monaten steht seit Revision 214 in der Datenschutzerklärung. Zur Probe: `purge_contacts --days 10 --dry-run` findet 2 von 3 Anfragen, bei 365 Tagen keine – die älteste ist vom 28.11.2026, gelöscht wird also erstmals Ende November 2027
- [ ] 👤 Löschfrist für Kontaktanfragen festlegen. `ContactSubmission` wird nie automatisch gelöscht, samt IP-Prüfwert; mit einer Frist ist der Befehl ein Zwilling von `purge_applications`
- [x] 🤖 Datenschutzerklärung an die Praxis angeglichen (18.12.2026): Bewerbungsformular dieser Website samt Feldern und IP-Prüfwert ergänzt, Kopie im Postfach benannt, „mobile Applikationen“/Social-Media/Pixel-Tags entfernt, Überschrift „Kontakt Datenschutzbeauftragter“ → „Kontakt in Datenschutzfragen“ – live
- [x] 🤖 Bildnachweise im Impressum gefüllt (04.12.2026, Platzhalter „Bildquellen“ aus dem Altbestand ersetzt): Hinweis, dass alle Abbildungen KI-erzeugt sind (Google Gemini, 64 von 67 Bildern der Mediathek), Logo und Prüfzeichen ausgenommen, dazu die Kartenquellen. Urheberrechtlich ist kein Nachweis nötig – KI-Bilder haben keinen Urheber –, die Angabe deckt die Transparenzpflicht aus Art. 50 KI-VO (gilt seit 02.08.2026) für fotorealistische Darstellungen
- [ ] 👤 Prüfzeichen der TÜV Rheinland Cert GmbH (`TR-Testmark_9108612656`, Mediathek-ID 3, steht in der Fußzeile jeder Seite): gültiges Zertifikat und Nutzungserlaubnis für das Zeichen belegen, sonst entfernen
- [ ] 👤 KI-Bilder einmal durchsehen auf fremde Marken, Logos und Gesichter, die realen Personen gleichen; die Bilder dürfen nicht als „unsere Objekte, unser Team, unsere Fahrzeuge“ zu lesen sein (§ 5 UWG). Entfällt mit eigenen Fotos
- [x] 🤖 Lighthouse (mobil) + axe-core (WCAG 2.1/2.2 AA) für 8 Seitentypen: überall 100/100/100/100, 0 axe-Verstöße (29.10.2026). Behoben: Touch-Ziele in Kategorie-Kacheln, Kontrast Kartenplatzhalter, Überschriften-Reihenfolge der Alttexte, fehlende Meta-Beschreibungen. Läuft als Job `audit` in `web.yml`, lokal: `web/scripts/audit.mjs` + `web/scripts/serve-prod.mjs`
- [x] 🤖 Karte in `Map.astro`: selbst gehostetes MapLibre mit eigenem Vektorstil im Markenblau (`web/src/lib/map-style.ts`, 7 Ebenen), Kacheln über den eigenen Proxy `/map-tiles/` (`deploy/nginx/site.conf`, Cache 30 Tage, erkennbarer User-Agent), Schriften aus `web/public/map-fonts/`; MapLibre wird mitgeliefert und erst beim Scrollen geladen, ohne JavaScript bleiben Adresse und OSM-Link. Ab `lg` liegt die Karte als Hintergrund hinter dem Textblock, den ein Verlauf freistellt (wie in `Cta.astro`). Koordinaten in den Kontakt-Einstellungen (Breiten-/Längengrad)
- [x] Schrift: Arial (Entscheidung Felix 30.10.2026), keine Webfonts nötig

- [x] 🤖 Tracking mit Umami vorbereitet: Einstellungen im CMS (Script-URL, Website-ID, Domains, Web Vitals, Do Not Track), 21 Ereignisse auf allen Seiten und Komponenten (inkl. `lead`, Kopieren von Kontaktdaten, Leistung per `?leistung=` bis ins Formular), Konzept in `docs/05-tracking.md`
- [x] 👤 Umami auf v3 aktualisieren (nur noch PostgreSQL – ggf. MySQL-Migration), Website anlegen, Website-ID im CMS eintragen (22.11.2026, Umami 3.5.0)
- [x] 🤖 Ziele, Funnels und Segmente als `deploy/umami/reports.json` + Skript `deploy/umami/setup-reports.mjs` (Umami-API ≥ 3.4)
- [x] 🤝 Nach dem Umami-Update: API-Schlüssel anlegen, `setup-reports.mjs` ausführen (27.11.2026: 5 Ziele, 8 Funnels, 4 Segmente)
- [x] 🤖 4 Journeys angelegt (Einstieg, Weg zur Kontaktseite, Weg zur Karriereseite, Wege mit Klicks) – geht doch per API, über `/api/reports`, und steckt jetzt in `reports.json` (27.11.2026)
- [x] 🤖 Bericht per E-Mail aus Umami: `deploy/umami/report.mjs` + `send-report.sh` + systemd-Timer
- [x] 🤖 Bericht auf **wöchentlich** umgestellt (montags 07:15, Woche Mo–So; `--month` bleibt für den Monatsrückblick, 28.11.2026)
- [x] 🤝 `/srv/grabnar/umami-report.env` angelegt, Timer aktiv, Testbericht für November verschickt (27.11.2026)
- [ ] 👤 Bei der Übergabe an die Firma entscheiden, wer den Wochenbericht bekommt. Bis dahin bewusst
  nur Felix (entschieden am 27.11.2026); eine Zeile in `/srv/grabnar/umami-report.env`
  (`REPORT_RECIPIENTS`, mehrere Adressen mit Komma)
- [x] 🤖 Frontend auf veraltete Muster und heutige Web-Standards geprüft: keine Altlasten, vier Befunde + vier Kleinigkeiten in `docs/07-web-standards.md`
- [x] 🤖 Befund 1: `scroll-padding-top` – Anker landeten hinter dem Sticky-Header („Jetzt bewerben" → `#formular`)
- [x] 🤖 Befund 3: mobiles Menü als `popover` statt `<details>` – Escape, Klick-daneben und Fokusrückgabe vom Browser, `dvh` statt `vh`
- [x] 🤖 Befund 2: Formularfehler mit `aria-invalid`/`aria-describedby` gemeldet, Fokus ins erste abgelehnte Feld und nach dem Senden auf die Erfolgsmeldung (WCAG 3.3.1/3.3.3/2.4.3)
- [x] 🤖 Befund 4: Bild-Renditions nach Seitenverhältnis getrennt (`card` 4:3, `stage` 2:1, `full` einzeln); `Picture.astro` nimmt `shape` statt `variant`
- [x] 🤖 Kleinigkeiten 1–4: `<meta charset>` zuerst, Stellenfilter mit `<search>`/Labels/URL-Status, FAQ als natives Exklusiv-Akkordeon, Reduced Motion je Stelle statt global (inkl. Leaflet)

## Phase 4 – Go-Live

- [x] 🤖 `deploy/`: `docker-compose.yml`, `nginx/grabnar.conf`, `rebuild-hook.py` + systemd-Unit, `build-web.sh`, `deploy.sh`, Backup-Skript
- [x] 🤖 CMS-Image wird von GitHub Actions gebaut und nach `ghcr.io/fmbecker/grabnar-cms` gepusht; `deploy.sh` lädt es nur noch (kein Build auf dem 2-GB-VPS)
- [x] 👤 Paket `grabnar-cms` auf GitHub einmalig auf „Public“ stellen (erledigt; am 21.12.2026 geprüft: das Manifest von `cms-d7b964cfe041` lässt sich ohne Anmeldung abrufen, auf dem Server liegen keine Registry-Zugangsdaten)
- [x] 🤖 Domain parametrisiert: Canonical, Sitemap, OG, JSON-LD, `robots.txt`, Weiterleitungsziele und Formular-Endpunkt aus `PUBLIC_SITE_URL`; `PUBLIC_ALLOW_INDEXING` (Vorgabe aus = `noindex` überall); Nginx-Configs für Phase 1 (`grabnar-staging.conf`, Basic-Auth) und Phase 2 (`grabnar.conf`)
- [x] 🤝 Neuen VPS nach `deploy/README.md` einrichten (nginx.org-Paket, Docker, Node/pnpm), Phase 1 unter `mbg.aivii.de` nach `docs/09-domainumzug.md` (22.11.2026)
- [x] 🤝 Vorschau-Dienst einrichten: `grabnar-preview.service`, sudoers-Eintrag, `FRONTEND_URL` in `cms.env` (erledigt; am 21.12.2026 geprüft: Dienst aktiv, `/etc/sudoers.d/grabnar` vorhanden, `FRONTEND_URL` gesetzt)
- [x] 🤖 Backup eingerichtet (18.12.2026): `deploy/backup.sh` nächtlich um 03:00 aus `grabnar-backup.timer`, beide Datenbanken, Medien ohne Ableitungen, die vier .env-Dateien, 30 Tage in `/srv/backup/grabnar`. Restore getestet: Dump in eine Wegwerf-Datenbank eingespielt, Zeilenzahlen stimmen (34 Seiten, 6 Bewerbungen, 3 Anfragen, 67 Bilder; Umami 2414 Ereignisse), ein Lebenslauf aus dem Archiv ist byteidentisch mit dem Original
- [ ] 👤 Offsite-Ziel für die Sicherung. Am 18.12.2026 vorerst zurückgestellt – die Sicherung liegt auf derselben Platte wie die Daten und schützt nicht gegen Verlust des Servers. Vorschlag war Uberspace, weil dort ein Vertrag besteht und es nicht derselbe Anbieter wie der VPS ist; was den Server verlässt, vorher mit `age` verschlüsseln
- [x] 🤖 Überwachung der Sicherung (18.12.2026): `OnFailure=grabnar-alert@%n.service` an den drei Units meldet gescheiterte Läufe mit Journalauszug, `grabnar-backup-check.timer` prüft täglich um 08:00 Vorhandensein, Alter (max. 36 h) und `gzip -t` der vier Dateiarten. Meldung über `deploy/notify.sh` an `ALERT_EMAIL` aus `cms.env`, getrennt von `FORMS_NOTIFY_EMAIL`. Testmail versendet, die drei Fehlerfälle geprüft
- [x] Redirect-Tabelle `docs/redirects.csv` erstellt; Import erfolgt über `import_legacy`
- [x] 👤 Mailversand: SMTP-Zugang eines Postfachs unter `aivii.de` (`EMAIL_URL`, `DEFAULT_FROM_EMAIL`), SPF/DKIM für den SMTP-Server prüfen, Testmail (Reply-To = Formularadresse) (25.11.2026, Postfach `info@aivii.de` bei Uberspace; `DEFAULT_FROM_EMAIL` muss dieses Postfach sein, sonst weist der Server die Mail ab)
- [ ] 👤 Domain-Verwalter vorab: TTL von `grabnar.de`/`www` auf 300 s, Termin für den Umzug
- [x] 🤝 Domainumzug nach `docs/09-domainumzug.md` (DNS, Zertifikat, `web.env`/`cms.env`, `grabnar.conf`, Rebuild, Prüfliste) (27.11.2026, live unter `https://www.grabnar.de`)
- [ ] 🤖 Nach Go-Live: 404-Check, Search Console Sitemap
- [x] 👤 ~~Mediathek der Altseite und MySQL-Dump offline sichern~~ – **nicht geschehen, der Altserver ist am 21.12.2026 abgeschaltet worden** (Auskunft von Felix). Was damit weg ist, am 21.12.2026 nachgesehen:
  - **135 Bilder** aus `/home/mbgsite/media/`, laut `docs/01-ist-analyse.md` überwiegend Unsplash-Stockfotos (Dateinamen wie `priscilla-du-preez-…-unsplash.jpg`). Die sind bei Unsplash wiederzubeschaffen; eigene Fotos der Firma waren ohnehin nicht dabei. Das Logo liegt gesichert im Repo (`docs/assets/logo-mbgrabnar.png`).
  - **Die Datenbank der Altseite** (Wagtail 2.14 + coderedcms 0.22). Die Texte sind als Markdown in `docs/content-export/` (36 Seiten) und im neuen CMS; verloren sind Revisionsverlauf, Formulareingänge und der nicht migrierte alte Seitenbaum „Home -alt“.
  - **Das alte Umami** lief ebenfalls dort (MySQL). Seine Zahlen sind nirgends übernommen – die Statistik des neuen Servers beginnt am 27.11.2026. Ein Vorjahresvergleich ist damit nicht mehr möglich.
  - Nicht nachprüfbar von hier: ob beim Anbieter noch ein Abbild der Instanz liegt. Das wäre die letzte Möglichkeit und verfällt je nach Tarif nach Tagen
- [x] 👤 Altserver nach 4 Wochen abschalten (am 21.12.2026 abgeschaltet, knapp vier Wochen nach dem DNS-Umzug). Damit entfällt der Rückfallweg über die alte IP, siehe `docs/09-domainumzug.md`, Abschnitt „Zurück“

## Später / Ideen

- Referenzen-Seite mit Logos
- News/Blog (`ArticlePage`)
- Stellenanzeigen automatisch an Google for Jobs via JSON-LD (für eigene `JobPage`s angelegt; entfällt, solange die Stellen bei Europersonal liegen – dort klären, ob das Portal Google for Jobs bedient)
