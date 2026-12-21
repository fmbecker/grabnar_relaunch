# 05 – Tracking mit Umami

Stand: 30.10.2026. Umami bleibt das Statistik-Werkzeug (selbst gehostet, ohne Cookies). Das
Frontend ist vollständig vorbereitet; Daten fließen erst, wenn im CMS Script-URL und Website-ID
eingetragen sind.

## Betrieb auf dem Server

Umami läuft als eigener Dienst in `deploy/docker-compose.yml` (Image
`ghcr.io/umami-software/umami:3.5.0`; ab 3.x entfällt das `postgresql-`-Präfix im Tag) und lauscht
nur auf `127.0.0.1:3000`. Seine Datenbank liegt im selben Postgres-Container wie das CMS, als
eigene Rolle und Datenbank `umami`; Zugangsdaten in `/srv/grabnar/umami.env` (Vorlage
`deploy/umami.env.example`). Einrichtung: `deploy/README.md`, Schritt 9.

Nach außen gehen nur zwei Pfade, aus `deploy/nginx/site.conf` von der eigenen Domain:
`/stats/script.js` (Tracker) und `/stats/api/send` (Collect). Die Oberfläche ist absichtlich nicht
öffentlich – über `ssh -L 3000:127.0.0.1:3000 felix@<server>` auf `http://localhost:3000`.

Die Berichtsskripte in `deploy/umami/` sprechen die API mit einem Schlüssel an; Ziele, Funnels und
Segmente (`setup-reports.mjs`) brauchen Umami ≥ 3.4 – mit 3.5.0 ist das erfüllt.

## Einschalten

Wagtail-Admin → Einstellungen → **Website-Einstellungen** → Abschnitt **Statistik (Umami)**:

| Feld | Wert | Hinweis |
|---|---|---|
| Umami-Script-URL | z. B. `https://www.grabnar.de/stats/script.js` | leer = kein Tracking |
| Umami-Website-ID | UUID aus Umami → Einstellungen → Websites | |
| Umami-Host-URL | z. B. `https://www.grabnar.de/stats` | nur, wenn Daten an eine andere Adresse gehen als das Script |
| Nur auf diesen Domains zählen | `www.grabnar.de,grabnar.de` (Vorgabe) | Staging, Vorschau und lokale Builds zählen dadurch nicht mit |
| Ladezeiten (Web Vitals) erfassen | an | `data-performance`, ab Umami 3.1 |
| „Do Not Track“ respektieren | an | `data-do-not-track` |

Nach dem Speichern baut die Seite automatisch neu (Rebuild-Hook). Code: `cms/site_settings/models.py`
(`SiteSettings.analytics_api`), `web/src/components/Analytics.astro`, `web/src/layouts/Base.astro`.

Immer gesetzt: `data-exclude-hash="true"` (Sprungmarken wie `#formular` sind keine eigenen Seiten).

Content-Security-Policy: Die Adressen aus Script-URL und Host-URL trägt `Base.astro` beim Bauen in
`script-src` bzw. `connect-src` der Seiten ein (`web/src/lib/csp.ts`). Liegt Umami unter der eigenen
Domain (`/stats/`, Nginx-Proxy in `deploy/nginx/grabnar.conf`), ist nichts zusätzlich freizugeben.
Weil die CSP beim Bauen entsteht, gilt eine geänderte Umami-Adresse erst nach dem Rebuild – den löst
das Speichern der Einstellungen ohnehin aus.
Nie geladen wird das Script in der Redakteurs-Vorschau (`/preview/`).

## Seitenaufrufe

Zählt Umami automatisch für jede Seite, inklusive Herkunft (Referrer) und UTM-Parameter.

## Ereignisse

Zentral definiert in `web/src/lib/analytics.ts` (`EVENT`). Keine personenbezogenen Daten: nie
Namen, E-Mail-Adressen, Telefonnummern oder Formulartexte – nur Seiten-, Leistungs- und Stellentitel.

| Ereignis | Wann | Eigenschaften | Wo im Code |
|---|---|---|---|
| `lead` | **Jeder Kontakt** – ein Ziel für „Kontakte gesamt“ | `channel` (form, application, phone, email, phone-copy, email-copy), `service`, `placement` | `Analytics.astro`, `islands/ContactForm.tsx` |
| `cta-click` | Klick auf einen Aktions-Button | `block` (hero, cta, text-image), `label`, `target`, `service` (auf Leistungsseiten) | `ui/LinkButton.astro` |
| `phone-click` | Klick auf eine Telefonnummer | `placement` (header, mobile-menu, footer, job-sidebar, content) | automatisch, `Analytics.astro` |
| `email-click` | Klick auf eine E-Mail-Adresse | `placement` | automatisch |
| `contact-copy` | Telefonnummer oder E-Mail-Adresse der Firma kopiert (am Desktop wird oft abgetippt statt geklickt); je Typ einmal pro Seitenaufruf | `type` (phone, email), `placement` | automatisch |
| `category-click` | Kachel einer Leistungskategorie | `category`, `target` (overview, service), `service` | `blocks/ServiceGrid.astro` |
| `service-click` | Karte einer Leistung | `service`, `list` (category, related, manual) | `blocks/ServiceGrid.astro` |
| `nav-click` | Menüpunkt | `item`, `parent`, `level`, `menu` (desktop, mobile, footer, header) | `Header.astro`, `Footer.astro` |
| `mobile-menu-open` | Mobiles Menü geöffnet | – | `Header.astro` |
| `faq-open` | FAQ-Frage aufgeklappt | `question` | `blocks/Faq.astro` |
| `gallery-open` | Galeriebild geöffnet | `image` | `blocks/Gallery.astro` |
| `outbound-click` | Link auf eine andere Website (auch im Fließtext) | `url` (ohne Parameter), `placement` | automatisch |
| `download-click` | Dokument-Download (PDF, Word, Excel …) | `file`, `placement` | automatisch |
| `form-start` | Erste Eingabe in ein Formular | `form` (contact, application), `job` | `islands/ContactForm.tsx` |
| `inquiry-sent` | Kontaktanfrage erfolgreich gesendet | `service` (nur aus dem Link `?leistung=`, nie getippter Text) | `islands/ContactForm.tsx` |
| `application-sent` | Bewerbung erfolgreich gesendet | `job` | `islands/ContactForm.tsx` |
| `form-error` | Senden fehlgeschlagen | `form`, `job`, `reason` (invalid, error), `fields` (nur Namen fehlerhafter Felder) | `islands/ContactForm.tsx` |
| `job-filter` | Filter in der Stellenliste | `field`, `value` | `islands/JobFilter.tsx` |
| `job-open` | Stelle aus der Liste geöffnet | `job` | `blocks/JobList.astro`, `islands/JobFilter.tsx` |
| `job-apply-click` | „Jetzt bewerben“ auf einer Stellenseite | `job` | `PageContent.astro` |
| `job-portal-load` | Externes Stellenportal per Klick geladen (Zwei-Klick-Lösung) | `provider` | `blocks/JobEmbed.astro` |
| `page-not-found` | 404-Seite angezeigt | `path`, `referrer` (nur Hostname) | `pages/404.astro` |

**Leistung bis ins Formular:** Aktions-Buttons auf Leistungsseiten, die auf `/kontakt/` zeigen,
hängen `?leistung=<Leistung>` an (`withService()` in `lib/analytics.ts`, gesetzt in
`ui/LinkButton.astro`). Das Kontaktformular füllt damit „Gewünschte Leistung“ vor, und
`inquiry-sent`/`lead` tragen die Leistung. Gespeichert wird dafür nichts im Browser (kein
localStorage/sessionStorage – das bräuchte nach § 25 TDDDG eine Einwilligung).

Neue interaktive Elemente: Ereignis in `EVENT` ergänzen, an Links/Buttons `{...umami(EVENT.x, {...})}`
setzen, in Islands `track(EVENT.x, {...})` aufrufen, Tabelle oben ergänzen.

Geprüft am 30.10.2026 mit einem Test-Tracker im Browser (Playwright): alle Ereignisse oben außer
`faq-open`, `gallery-open` und `download-click` (auf der Seite derzeit kein FAQ, keine Galerie,
kein Dokument), `job-apply-click` (gleiche Technik wie `job-open`) und `application-sent`
(gleicher Code wie `inquiry-sent`).

## Auswertung in Umami (Vorschlag)

- **Ziele (Goal-Report):** `lead` (Kontakte gesamt), `inquiry-sent` (Anfragen), `application-sent` (Bewerbungen).
- **Funnel „Anfrage“:** Leistungsseite → `cta-click` → `/kontakt/` → `form-start` → `inquiry-sent`.
- **Funnel „Stellenportal“:** `/karriere/` → `job-portal-load`. Was im eingebetteten Portal passiert
  (Stelle ansehen, Bewerbung absenden), sieht Umami nicht – das liefert nur Europersonal.
- **Funnel „Initiativbewerbung“:** `/karriere/` → `form-start` → `application-sent`.
- **Journey-Report:** Ende = `lead` – welche Wege führen tatsächlich zu einem Kontakt.
- **Breakdown:** `lead` nach `channel` und `service`; `inquiry-sent` nach `service` (welche Leistung bringt Anfragen).
- **Filter:** Für Kundenkennzahlen `/karriere/` ausschließen, sonst zählen Bewerber mit.
- **Weiterleitungen prüfen (monatlich):** `page-not-found` nach `path` gruppieren und fehlende Redirects nachtragen.

Grenzen: Ohne Cookie gilt ein Weg nur innerhalb eines Besuchs (wer am nächsten Tag anfragt, erscheint
als neuer Besuch). Anrufe selbst sind nicht messbar, nur Klick oder Kopieren der Nummer. Suchbegriffe
liefert nur die Google Search Console.

## Ziele, Funnels und Segmente per Skript einspielen

Die Definitionen liegen versioniert in **`deploy/umami/reports.json`** und werden mit
**`deploy/umami/setup-reports.mjs`** über die Umami-API (ab 3.4) angelegt. Abgleich über den Namen:
Fehlendes wird angelegt, Vorhandenes aktualisiert, nichts gelöscht – in der Oberfläche ergänzte
Einträge bleiben erhalten. Nach Änderungen an `reports.json` einfach erneut ausführen.

Inhalt:
- **5 Ziele:** Kontakte gesamt (`lead`), Anfragen (`inquiry-sent`), Bewerbungen (`application-sent`),
  Anrufe (`phone-click`), Kontaktseite besucht (`/kontakt/`)
- **8 Funnels** (Zeitfenster 60 Minuten): Anfrage (Button → `/kontakt/` → `form-start` → `inquiry-sent`),
  Stellenportal (`/karriere/` → `job-portal-load`), Initiativbewerbung (`/karriere/` → `form-start` → `application-sent`),
  Startseite → Kategorie → Kontakt, und je Leistungskategorie `/<kategorie>/*` → `lead`
- **4 Segmente:** Kunden (ohne Karriere), Bewerber (Karriere), Mobil, Desktop
- **4 Journeys:** Einstieg von der Startseite weiter, Weg zur Kontaktseite, Weg zur Karriereseite,
  und einmal dasselbe mit Klick-Ereignissen als Schritten

Funnel und Journey beantworten verschiedene Fragen: der Funnel zählt einen **vorgegebenen** Weg
nach („wie viele kommen von A bis D?“), die Journey zeigt die **tatsächlich gelaufenen** Wege, auch
die, die niemand erwartet hat. Zwei Eigenheiten dabei:

- Ereignisse gelten als eigene Schritte. Ohne Einschränkung stehen `nav-click` oder
  `mobile-menu-open` zwischen den Seiten und verbrauchen die vier bis fünf Schritte. Drei der vier
  Journeys setzen deshalb `filters.eventType: 1` (nur Seitenaufrufe); die vierte lässt die
  Ereignisse ausdrücklich zu, weil dort interessiert, welcher Button den nächsten Aufruf ausgelöst hat.
- `endStep` meint den **letzten** Schritt des Besuchs, nicht „irgendwann enthalten“. Ein Ereignis
  wie `lead` ist selten das Letzte, was jemand tut – `endStep: "lead"` liefert fast keine Zeilen.
  Für „wie kommt es zum Kontakt?“ ist deshalb `/kontakt/` der Endpunkt, und der Rest steht im Funnel.

Ausführen (auf dem Server, Umami lauscht auf `127.0.0.1:3000`):

1. Umami → Einstellungen → **API-Schlüssel** → neuen Schlüssel anlegen (beginnt mit `umami_`).
2. Website-ID: Umami → Einstellungen → Websites → www.grabnar.de.
3. Probelauf, dann echt:

       cd /srv/grabnar/repo
       export UMAMI_URL=http://127.0.0.1:3000 UMAMI_API_KEY=umami_… UMAMI_WEBSITE_ID=<uuid>
       node deploy/umami/setup-reports.mjs --dry-run
       node deploy/umami/setup-reports.mjs

Journeys liegen nicht unter der Website, sondern unter `/api/reports` (`type: "journey"`, die
`websiteId` im Body) – dort liegen auch Ziele und Funnels, weshalb das Skript die Liste nach `type`
filtert, damit der Namensabgleich nicht einen Funnel trifft. Sie werden also mitgepflegt, nichts
davon ist Handarbeit.

**Retention**, **Attribution** und **UTM** brauchen gar keine Definition, nur den Zeitraum – die
öffnet man in der Oberfläche direkt.

`pnpm check:tracking` (in CI und im Pre-Push-Hook) prüft, dass jedes in `reports.json` verwendete
Ereignis in `web/src/lib/analytics.ts` existiert. Wer ein Ereignis umbenennt, muss also beide Stellen
anpassen.

Geprüft: `reports.json` gegen die Eingabe-Schemas aus dem Umami-Quellcode v3.4.0, das Skript gegen
eine nachgebaute API (Anlegen, Aktualisieren, Probelauf). Am 27.11.2026 gegen die echte Instanz
(Umami 3.5.0) ausgeführt: 5 Ziele, 8 Funnels, 4 Segmente, 4 Journeys angelegt; ein zweiter Lauf
erkennt alle 21 wieder und aktualisiert sie statt sie zu verdoppeln. Beim Nachsehen über die API
beachten: `/segments` verlangt `?type=segment`, ohne den Parameter antwortet Umami mit 400.

## Wochenbericht per E-Mail

Jeden Montag um 07:15 Uhr verschickt der Server einen Bericht über die abgeschlossene Woche
(Montag bis Sonntag, Vergleich mit der Woche davor) – über dieselbe SMTP-Konfiguration wie die
Formulare (`EMAIL_URL` in `cms.env`).

Der Bericht kennt beide Zeiträume: ohne Argument die letzte Woche, mit `--month` den Vormonat.
Jede Beschriftung kommt aus dem Zeitraum selbst (`targetPeriod()` in `report.mjs`), es gibt also
keine zweite Fassung des Berichts für Monate. Für einen Monatsrückblick von Hand genügt
`deploy/umami/send-report.sh --month`.

Inhalt: automatische Hinweise („Auf einen Blick“: starke Veränderungen bei Kontakten und Besuchern,
größter Absprung im Anfrage-Weg, neue 404-Adressen, häufigste Leistung), Besucherkennzahlen mit
Vorwoche, alle Ziele aus `reports.json` mit Anteil und Vorwoche, Kontakte nach Weg und nach Leistung,
Anfrage-Funnel Schritt für Schritt, meistbesuchte Seiten, Herkunft, Kanäle, Geräte, UTM-Kampagnen
und nicht gefundene Adressen. Nur Summen, keine Einzelbesuche.

### Herkunftsgruppen

Die Besucher werden in drei Gruppen geteilt, die zusammen alle ergeben:

| Gruppe | `--region` | Inhalt |
|---|---|---|
| Deutschland | `de` (Vorgabe) | `DE` |
| Übriges Europa | `europa` | Europa **ohne** Deutschland |
| Restliche Welt | `welt` | alles andere |

Die Tabelle „Besucher nach Herkunft“ zeigt immer alle drei mit Vorwochenvergleich. Alle übrigen
Zahlen des Berichts zählen nur **eine** Gruppe – voreingestellt Deutschland (`REPORT_REGION`,
für einen einzelnen Lauf `--region=welt`, `--region=alle` für den Gesamtstand).

Warum überhaupt beschränkt: In KW 51/2026 kamen 112 der 186 Besucher nicht aus Deutschland, fast
alle eine Seite tief und aus Rechenzentren – Council Bluffs, Ashburn, Boardman, Hongkong. Die
Gruppe „Restliche Welt“ wuchs von 58 auf 90 Besucher (+55 %) und hob die Gesamtzahl um 22 %,
während Deutschland von 77 auf 74 fiel. Die Absprungrate stand dadurch bei 66 statt 44 %, die
Besuchsdauer bei 0:32 statt 0:44 min, und drei Leistungsseiten standen unter den meistbesuchten,
ohne einen einzigen deutschen Aufruf. Da jede Veränderungsrate im Bericht zwei solche Wochen
vergleicht, zeigte sie ohne die Beschränkung vor allem, wie viel gecrawlt wurde.

Welche Länder zu Europa zählen, steht als Liste in `report.mjs` (`EUROPE`): Europa nach UN M49,
dazu `XK` für den Kosovo. Zypern und die Türkei gehören dort zu Westasien und sind deshalb nicht
dabei, Russland schon. Umami kennt keinen Erdteil-Filter, nur `country` – das nimmt aber eine
Liste mit Komma. Die Liste wird aus den tatsächlich gemessenen Ländern beider Zeiträume gebaut.

Eine Zeile unter „Auf einen Blick“ nennt, wie viele Besucher dadurch wegfallen, damit die
Beschränkung sichtbar bleibt. Ausgenommen ist außerdem die 404-Liste: Eine kaputte Adresse bleibt
kaputt, auch wenn sie ein Crawler findet – so kam `/sitemap.xml` überhaupt erst ans Licht.

| Datei | Aufgabe |
|---|---|
| `deploy/umami/report.mjs` | holt die Zahlen über die Umami-API und baut die HTML-Mail (`--week=JJJJ-WNN`, `--month`, `--month=JJJJ-MM`, `--region=de\|europa\|welt\|alle`, `--out=…`, `--demo` für eine Vorschau ohne Umami) |
| `deploy/umami/send-report.sh` | erzeugt den Bericht und verschickt ihn über `manage.py send_report_mail` im CMS-Container |
| `deploy/umami/umami-report.env.example` | Vorlage für `/srv/grabnar/umami-report.env` (Umami-URL, API-Schlüssel, Website-ID, Empfänger, Herkunftsgruppe) |
| `deploy/systemd/grabnar-umami-report.{service,timer}` | Zeitplan |

Einrichten (nach dem Umami-Update und `setup-reports.mjs`):

    cp deploy/umami/umami-report.env.example /srv/grabnar/umami-report.env && chmod 600 /srv/grabnar/umami-report.env
    # Werte eintragen, dann einmal von Hand testen:
    deploy/umami/send-report.sh
    sudo cp deploy/systemd/grabnar-umami-report.* /etc/systemd/system/
    sudo systemctl daemon-reload && sudo systemctl enable --now grabnar-umami-report.timer

Die Units werden **kopiert**, nicht verlinkt; nach einer Änderung im Repo also erneut kopieren
und `daemon-reload`. Die `OnCalendar`-Zeile nennt ausdrücklich `Europe/Berlin`, weil die
Serveruhr auf UTC läuft – sonst käme der Bericht im Winter um 08:15 und im Sommer um 09:15 Uhr.
`Persistent=true` holt einen Montag nach, an dem der Server aus war.

Vorschau des Layouts ohne Umami: `node deploy/umami/report.mjs --demo --out=/tmp/bericht.html`.

Geprüft: Monats- und Wochengrenzen in Europe/Berlin (inkl. Sommerzeitwechsel), Abruf aller 13
Endpunkte gegen eine nachgebaute Umami-API, Versand über `send_report_mail` (Test in
`cms/grabnar/tests/test_api.py`). Am 27.11.2026 erstmals gegen die echte Instanz gelaufen
(`--month=2026-11`) und per Mail verschickt; am 28.11.2026 die Wochenfassung (Woche 47 und 48).
Die Wochenrechnung ist nach ISO: der Montag der Woche 1 wird über den 4. Januar bestimmt, und
`isoWeekOf()` ist genau die Umkehrung davon – geprüft über den Jahreswechsel (Woche 1/2026 beginnt
am 29.12.2025, 2026 hat 53 Wochen).

## Kampagnen-Links (UTM)

Für Werbung außerhalb der Website immer diese Links verwenden; der UTM-Report in Umami zeigt dann,
was davon Besucher und Kontakte bringt:

| Wo | Link |
|---|---|
| Google-Unternehmensprofil | `https://www.grabnar.de/?utm_source=google&utm_medium=unternehmensprofil` |
| QR-Code Fahrzeuge | `https://www.grabnar.de/?utm_source=fahrzeug&utm_medium=qr` |
| QR-Code Flyer | `https://www.grabnar.de/?utm_source=flyer&utm_medium=qr&utm_campaign=<Aktion>` |
| E-Mail-Signatur | `https://www.grabnar.de/?utm_source=email&utm_medium=signatur` |
| Rechnungen/Angebote | `https://www.grabnar.de/?utm_source=dokument&utm_medium=qr` |

## Eigene Besuche nicht zählen

Auf Firmenrechnern und eigenen Handys einmal in der Browser-Konsole (F12 → Konsole) auf
www.grabnar.de eingeben: `localStorage.setItem("umami.disabled", 1)`. Rückgängig mit
`localStorage.removeItem("umami.disabled")`. Gilt pro Browser.

## Umami auf die neueste Version bringen

Neueste Version laut GitHub: **v3.4.0** (17.09.2026). Die Tracker-Attribute oben gibt es alle seit
spätestens 3.1; die Website selbst hängt also nicht an einer bestimmten Unterversion.

Vor dem Update auf v3 beachten:

1. **v3 unterstützt nur noch PostgreSQL.** Läuft die Instanz unter `/home/umami` mit MySQL, zuerst
   nach der offiziellen Anleitung „Migrate MySQL to PostgreSQL“ umziehen. Im Forum wird Postgres 15
   empfohlen (mit 18 schlug `check-db` bei einem Nutzer fehl).
2. **Docker-Tags ohne „v“:** z. B. `ghcr.io/umami-software/umami:3.4.0` bzw. `postgresql-3.4.0` –
   Tag vor dem Update in der Registry prüfen.
3. Vorher Backup der Datenbank; Migrationen laufen beim Start automatisch.
4. Seit 3.4: Der eingebaute `/mcp`-Endpunkt ist standardmäßig aus; Anmeldungen sind an das Passwort
   gebunden (nach dem Update ggf. neu anmelden).
5. Nach dem Update: Website-ID in Umami nachsehen und im CMS eintragen, optional die
   Nginx-Locations `/stats/…` in `deploy/nginx/grabnar.conf` einkommentieren.

## Datenschutz

Umami setzt keine Cookies und speichert keine IP-Adressen. Die Datenschutzerklärung muss Umami
trotzdem nennen (Zweck, selbst gehostet, keine Weitergabe) – Teil der rechtlichen Prüfung in
`docs/04-aufgaben.md`.

Quellen: [Umami Tracker-Konfiguration](https://docs.umami.is/docs/tracker-configuration),
[Ereignisse](https://docs.umami.is/docs/track-events),
[Tracker-Funktionen](https://docs.umami.is/docs/tracker-functions),
[Release v3.4.0](https://github.com/umami-software/umami/releases/tag/v3.4.0),
[v3.0.0 – Umstieg](https://github.com/umami-software/umami/discussions/3685).
