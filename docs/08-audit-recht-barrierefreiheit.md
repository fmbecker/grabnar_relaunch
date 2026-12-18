# 08 – Audit: Recht, Datenschutz, Barrierefreiheit, Werbeaussagen

Stand: 13.12.2026. Geprüft wurde die ausgelieferte Website `www.grabnar.de` (33 Seiten), die
Formularstrecken, die eingebundenen Dienste und die Rechtstexte.

**Das ist kein Rechtsrat und keine Konformitätsbescheinigung.** Ein automatisiertes Audit kann
Verstöße finden, aber keine Rechtskonformität feststellen. Die Punkte unter
„Für Inhaberin/Inhaber und Rechtsberatung“ müssen Menschen entscheiden.

## Rechtsrahmen

Anbieter ist eine GmbH mit Sitz in Stuttgart, die Website richtet sich an Kunden in Deutschland.
Maßgeblich sind damit DSGVO und BDSG, DDG (früher TMG) für die Anbieterkennzeichnung, TDDDG § 25
für Zugriffe auf das Endgerät, UWG für Werbeaussagen, die KI-Verordnung für erzeugte Abbildungen
und – soweit anwendbar – das BFSG für die Barrierefreiheit. Ein Online-Vertragsschluss findet
nicht statt: es gibt keinen Shop, keine Preise, keine Abonnements, keine Zahlungsabwicklung.
Punkt 6 der Prüfliste (Zahlungen, Abos, Kündigung, Erstattung) ist damit gegenstandslos.

## Methode und Grenzen

Geprüft wurden der ausgelieferte HTML-Code aller Seiten, die CSS- und JavaScript-Bündel, die
Antwort-Header, das Analyseskript, der Inhaltsbestand im CMS und der Quelltext der Formulare.

Nicht geprüft werden konnte: eine Tastaturbedienung im echten Browser. Auf dem Server ist kein
Browser installiert, und ein Download wurde nicht ohne Rückfrage vorgenommen. Die Aussagen zur
Tastaturbedienung stammen aus der Code-Prüfung, nicht aus einer Sitzung mit echter Tastatur.
Die axe-Läufe (WCAG 2.1 und 2.2 AA) laufen in CI für acht Seitentypen und sind auf dem aktuellen
Stand grün – was axe nicht findet, steht unten.

## Befunde

### Schwer

**R1 – Löschversprechen wird nicht eingehalten.** Die Datenschutzerklärung sagt zu Bewerbungen:
„werden spätestens 180 Tage nach Eingang automatisch und vollständig gelöscht, einschließlich
übersandter Lebensläufe“. Seit dem 13.12.2026 geht der Lebenslauf zusätzlich als Anhang an die
Firma. Diese zweite Kopie liegt im Postfach und wird von `purge_applications` nicht erfasst. Die
Zusage ist damit unzutreffend. Betroffen: `/datenschutz/`, Abschnitt Bewerbungsverfahren.
Entweder im Postfach mitlöschen oder die Zusage auf das eigene System beschränken.

**R2 – Bewerbungen über die Website sind nicht beschrieben.** Dieselbe Erklärung sagt: „Eine
Bewerbung geben Sie dort [im Portal] ab, nicht auf dieser Website.“ Auf `/karriere/` steht aber
ein eigenes Formular mit Lebenslauf-Upload, das in unserem System speichert. Der Hauptweg fehlt
damit in der Information nach Art. 13 DSGVO.

**R3 – Pflichtangaben im Impressum fehlen.** Das Impressum nennt Anbieter, Vertretung, USt-ID und
Handelsregister, aber weder Kammer noch Berufsbezeichnung und berufsrechtliche Regelungen
(§ 5 Abs. 1 Nr. 5 DDG) noch eine Aufsichtsbehörde (§ 5 Abs. 1 Nr. 3 DDG). Betroffen:
`/impressum/`, sichtbar auf allen Seiten über die Fußzeile.

Zur Einordnung, nach Prüfung der Rechtsgrundlagen: Gebäudereiniger ist **kein** zulassungspflichtiges
Handwerk, sondern steht in Anlage B Abschnitt 1 Nr. 33 HwO – ein früherer Stand dieses Berichts hat
das falsch als Anlage A geführt. Eine Kammerangabe wird dadurch aber nicht gegenstandslos: Die
Handwerkerdienste umfassen mit Maler- und Maurerarbeiten, Fliesenlegerarbeiten und Trockenbau
Gewerke, die in Anlage A stehen (Maler und Lackierer, Maurer und Betonbauer, Fliesen-, Platten- und
Mosaikleger, je nach Leistungsumfang Stuckateur). Offen ist daher, mit welchen Gewerken der Betrieb
bei der Handwerkskammer Region Stuttgart geführt wird. Die beiden Erlaubnisse liegen dagegen vor –
Arbeitnehmerüberlassung nach § 1 AÜG und Bewachung nach § 34a GewO, bestätigt von der Firma am
30.10.2026 (`docs/02-konzept.md`). Die Erlaubnispflicht löst die Pflicht zur Angabe der
Aufsichtsbehörde aus; welche das ist, steht auf den Erlaubnisurkunden.

### Mittel

**R4 – Alternativtexte waren Dateinamen.** 16 Bilder trugen `Gemini_Generated_Image_…` als
Alternativtext (WCAG 1.1.1). axe meldet das nicht, weil ein `alt` vorhanden ist. **Behoben**, siehe
unten.

**R5 – Die Karte war für Screenreader schlecht benannt.** Der Kartencontainer trug ein
`aria-label` ohne Rolle, das viele Screenreader ignorieren, und MapLibre benennt seinen Canvas
mit dem englischen „Map“ mitten in einer deutschen Seite. **Behoben**, siehe unten.

**R6 – Gespeicherter IP-Hash ist nur halb genannt.** Zu jeder Einsendung wird ein SHA-256 aus
IP-Adresse und `SECRET_KEY` gespeichert (`forms_api/views.py`, `_ip_hash`). Das Feld `ip_hash`
sitzt auf `SubmissionBase`, gilt also für Kontaktanfragen **und** Bewerbungen. Im Abschnitt zum
Kontaktformular stand der „nicht umkehrbare Prüfwert“ bereits – ein früherer Stand dieses Berichts
hat das übersehen und den Befund zu scharf gefasst. Beim Bewerbungsformular fehlte er ganz.

**R7 – Keine Löschfrist für Kontaktanfragen.** `purge_applications` löscht nur Bewerbungen.
Kontaktanfragen samt IP-Hash bleiben unbegrenzt gespeichert. Wie lange Anfragen aufbewahrt werden
sollen, ist eine Geschäftsentscheidung; technisch wäre es derselbe Befehl.

**R8 – Wirkungsaussage zur Desinfektion.** Die Meta-Beschreibung von
`/gebaeudereinigung/desinfektion/` verspricht, Krankheitserreger und Keime „wirksam abtöten“ zu
können. Solche Wirkungsaussagen müssen belegbar sein (UWG), etwa über VAH- oder RKI-gelistete
Mittel und geschultes Personal.

### Leicht

**R9 – Textbausteine, die nicht zutreffen.** Die Datenschutzerklärung spricht von „mobilen
Applikationen“, „Social-Media-Profilen“, Pixel-Tags und Cookies von Drittanbietern. Nichts davon
existiert hier.

**R10 – „Kontakt Datenschutzbeauftragter“.** Die Überschrift legt nahe, dass eine beauftragte
Person bestellt ist; angegeben ist nur `info@grabnar.de`.

**R11 – Ziehen ohne Alternative (WCAG 2.5.7).** Die Karte lässt sich nur durch Ziehen
verschieben. Zoomen geht über die Schaltflächen, und die Anschrift steht als Text daneben, die
Information ist also auf anderem Weg erreichbar.

**R12 – Die Anschrift im Impressum war falsch.** Beim Import der alten Seite ist die Hausnummer an
die Postleitzahl geraten: Das Impressum nannte „Julius-Hölder-Straße“ und „470597 Stuttgart“. Die
Anschrift des Diensteanbieters ist eine Pflichtangabe nach § 5 Abs. 1 Nr. 1 DDG, und sie war damit
unrichtig. Behoben, siehe unten.

## Was geprüft wurde und in Ordnung ist

- **Keine erfundenen Bewertungen.** Weder Testimonials noch Sterne, Kundenzahlen oder
  Auszeichnungen. Die Blöcke `testimonial` und `stats` existieren im Code, werden aber auf keiner
  Seite verwendet. In den strukturierten Daten steht nur `LocalBusiness` mit Anschrift und
  Koordinaten – kein `aggregateRating`, kein `review`, kein `award`.
- **ISO-Aussage belegt.** „Zertifiziert nach ISO 9001 und ISO 14001“ ist über Certipedia, die
  Zertifikatsdatenbank des TÜV Rheinland, unter der Nummer 9108612656 auf die GmbH eingetragen
  (ISO 9001: 01 100 1400384, ISO 14001: 01 104 1400384). Die Übersichtsseiten zeigen keine
  Gültigkeitsdaten; das Ablaufdatum ist zu bestätigen.
- **„22 Leistungen“** wird aus den veröffentlichten Leistungsseiten berechnet, ist also immer wahr.
- **Keine Cookies, kein Banner nötig.** Keine Seite setzt ein Cookie. Umami läuft auf eigenem
  Server, schreibt nichts ins Endgerät und liest dort nur das Opt-out-Kennzeichen
  `umami.disabled`; „Do Not Track“ wird ausgewertet. Ein Einwilligungsbanner wäre hier ohne
  Funktion. Die strenge Lesart von TDDDG § 25 wertet auch das Lesen als Zugriff – das ist das
  verbleibende Restrisiko, mehr dazu unten.
- **Keine Drittanbieter beim Seitenaufruf.** Schriften, Symbole, Kartenbilder und das Prüfzeichen
  kommen vom eigenen Server. Externe Adressen stehen nur in Links (Certipedia, OpenStreetMap).
- **Zwei-Klick-Lösung des Bewerberportals trägt.** Das `<iframe>` zu zvoove steht in einem
  `<template>`; dessen Inhalt lädt der Browser nicht. Vor dem Klick geht keine Anfrage an den
  Anbieter.
- **Formulare.** Einwilligung ist Pflichtfeld, nicht vorausgewählt, zweckgebunden formuliert und
  verlinkt die Datenschutzerklärung. Eine Werbeeinwilligung gibt es nicht, es werden keine
  Newsletter oder SMS versendet – Punkt 4 der Prüfliste ist damit erfüllt, soweit er zutrifft.
- **Formular-Barrierefreiheit.** Fehlermeldungen sind über `aria-describedby` mit dem Feld
  verbunden, `aria-invalid` wird gepflegt, der Fokus springt nach dem Absenden auf die Meldung
  (`role="status"`), das Honeypot-Feld ist über `tabindex="-1"` aus der Tabfolge.
- **Grundgerüst.** Jede Seite hat `lang="de"`, genau eine `<h1>`, `<main>`, einen Skip-Link und
  `scroll-padding-top` gegen den klebenden Kopf. Das mobile Menü ist ein natives Popover: Escape,
  Klick daneben und Fokusrückgabe übernimmt der Browser.

## Umgesetzt

| Änderung | Wirkung |
|---|---|
| 16 Bildtitel im CMS durch beschreibende deutsche Texte ersetzt | behebt R4; die Texte sind live |
| `role="region"` am Kartencontainer | behebt die Hälfte von R5 |
| `locale: { "Map.Title": … }` aus dem `aria-label` des Elements | Canvas wird deutsch benannt, behebt R5 |
| Anschrift im Impressum berichtigt (Hausnummer von der Postleitzahl gelöst) | behebt R12; live |
| „Register AG Stuttgart“ → „Amtsgericht Stuttgart“ | benennt das Registergericht eindeutig; live |
| Überschrift „Diensteanbieter“ über dem Anbieterblock ergänzt | benennt die Angabe nach § 5 Abs. 1 Nr. 1 DDG; live |
| Bewerbungsverfahren beschreibt jetzt das Formular dieser Website, seine Felder und den IP-Prüfwert | behebt R2 und R6; live |
| Die 180-Tage-Zusage ist auf das eigene System bezogen („Unterlagen, die in unserem System gespeichert sind“) | nimmt R1 die Unwahrheit; die Kopie im Postfach bleibt aber unerwähnt |
| „mobile Applikationen“, „Social-Media-Profile“, Pixel-Tags und Drittanbieter-Cookies entfernt | behebt R9; live |
| „Kontakt Datenschutzbeauftragter“ → „Kontakt in Datenschutzfragen“ | behebt R10; behauptet keine bestellte Person mehr; live |

Die Bildtitel wurden gesetzt, weil `blocks/images.py` das `alt` aus `alt_text or title` bildet und
das Feld `alt_text` in dieser Wagtail-Version nicht existiert.

Am Impressum wurden nur Angaben berichtigt, die sich aus vorhandenen Unterlagen belegen lassen –
die Anschrift aus dem Export der alten Seite, das Registergericht aus der Abkürzung „AG“. Neue
Aussagen zu Kammer, Berufsbezeichnung oder Aufsichtsbehörde sind nicht ergänzt worden; sie setzen
Angaben voraus, die nur der Betrieb liefern kann. Formulierungen der Datenschutzerklärung sind
Rechtstexte; dort ist nur geändert worden, was sich am Code nachprüfen lässt – welche Felder die
Formulare erheben, dass der Prüfwert der IP-Adresse gespeichert wird, dass der Lebenslauf seit dem
13.12.2026 zusätzlich im Postfach liegt, und dass es weder App noch Social-Media-Profil noch
Zählpixel gibt. Keine Frist und keine Zusage ist neu erfunden worden. Der Hinweis auf die Kopie im
Postfach ist am selben Tag auf Weisung wieder entfernt worden, siehe unten.

## Verbleibende Risiken

- **TDDDG § 25 und das Opt-out-Kennzeichen.** Umami liest `localStorage`, um ein gesetztes
  Opt-out zu beachten. Nach der engen Auslegung ist jeder Lesezugriff einwilligungsbedürftig;
  nach der üblichen ist das Beachten eines Widerspruchs unbedingt erforderlich. Wer das
  ausschließen will, schaltet `data-do-not-track` und die Messung insgesamt ab oder holt eine
  Einwilligung ein.
- **Tastaturbedienung nur am Code geprüft** (siehe Methode).
- **WCAG 2.2 jenseits von axe.** Maschinell prüfbar ist davon fast nur die Zielgröße (2.5.8).
  Kriterien wie „Fokus nicht verdeckt“ (2.4.11) oder „Ziehbewegungen“ (2.5.7) brauchen einen
  Menschen an der Tastatur.
- **Die KI-Bilder** sind im Impressum benannt, aber noch nicht daraufhin durchgesehen, ob darauf
  fremde Marken oder Gesichter zu erkennen sind, die realen Personen gleichen.

## Für Inhaberin/Inhaber und Rechtsberatung

1. **R3:** Kammer, Berufsbezeichnung und Aufsichtsbehörde ins Impressum. Dafür werden drei Angaben
   gebraucht: mit welchen Gewerken der Betrieb bei der Handwerkskammer Region Stuttgart geführt
   wird, welche Behörde die AÜG-Erlaubnis erteilt hat und welche die Bewachungserlaubnis. Alle drei
   stehen auf den Urkunden. Dass die Bewachungserlaubnis nicht beworben werden soll, ändert nichts
   an der Pflicht, die Aufsichtsbehörde zu nennen – das ist abzuwägen.
2. **R1, Rest:** Die Kopie des Lebenslaufs im Postfach wird in der Erklärung nicht erwähnt. Sie
   war vom 18.12.2026 an für einige Stunden benannt; auf Weisung des Inhabers ist der Satz wieder
   entfernt worden. Die Zusage ist dadurch nicht mehr unwahr, weil sie ausdrücklich nur noch für
   das eigene System gilt – über die zweite Kopie erfahren Bewerber aber nichts, und Art. 13
   Abs. 2 lit. a DSGVO verlangt die Speicherdauer für jede Verarbeitung. Dass der Lebenslauf
   angehängt bleibt und nicht wieder nur verlinkt wird, ist am 18.12.2026 entschieden worden.
   Offen bleibt damit, wie lange die Kopie im Postfach aufbewahrt wird und ob die Erklärung sie
   nennt. Das gehört in die Rechtsprüfung.
3. **R7:** Aufbewahrungsdauer für Kontaktanfragen festlegen. `ContactSubmission` wird von keinem
   Auftrag gelöscht; `purge_applications` greift nur auf Bewerbungen. Steht die Frist fest, ist der
   Befehl dafür ein kleiner Zwilling des vorhandenen, samt Timer.
4. **R10:** Ist eine datenschutzbeauftragte Person bestellt (§ 38 BDSG ab 20 Personen)? Wenn nein,
   Überschrift ändern.
5. **R8:** Beleg für die Wirkungsaussage zur Desinfektion.
6. **AGB und Verbraucher.** Die AGB gelten nach ihrem eigenen Wortlaut nur gegenüber Unternehmern
   (§ 14 BGB). Leistungen wie Entrümpelung, Transport oder Winterdienst bestellen aber auch
   Privatleute. Zu klären: ob Verbraucherverträge geschlossen werden und ob dann eine
   Widerrufsbelehrung nach §§ 312g, 355 BGB auszuhändigen ist.
7. **VSBG § 36.** Ab mehr als zehn Beschäftigten und mit Verbraucherbezug ist anzugeben, ob an
   einem Streitbeilegungsverfahren teilgenommen wird. Die OS-Plattform der EU ist seit Juli 2025
   abgeschaltet, ein Link darauf gehört zu Recht nicht mehr ins Impressum.
8. **BFSG.** Ob das Barrierefreiheitsstärkungsgesetz greift, hängt daran, ob über die Website
   Verbraucherverträge im elektronischen Geschäftsverkehr geschlossen werden. Derzeit ist das
   nicht der Fall; die Prüfung nach WCAG bleibt davon unabhängig sinnvoll.
