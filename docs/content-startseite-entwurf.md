# Textentwurf für die Startseite

**Stand 18.12.2026: eingepflegt und live, von der Firma aber nicht freigegeben.**

Dieser Entwurf lag zur Vorlage bei M. B. Grabnar bereit; eingepflegt wurde er auf ausdrückliche
Weisung, bevor die Firma ihn gesehen hat. Deshalb bleibt er hier liegen: Er sagt zu jedem Absatz,
woher der Satz stammt, und ist damit die Vorlage zum Gegenlesen. Die Blöcke stehen auf der
Startseite in dieser Reihenfolge – A im vorhandenen Baustein „Gebäudemanagement aus einer Hand“,
B dahinter, C hinter der Merkmalsliste „Warum M. B. Grabnar“.

## Warum

Ein Scan (sagbot.app, `TiPwVQ8SKB`) bemängelt, die Startseite enthalte zu wenig Fließtext.
Nachgemessen stimmt die Größenordnung: **231 Wörter** in `<main>`. Nicht zutreffend ist der Rest
des Befundes – die Seite wird vollständig auf dem Server gerendert, kein Text hängt an
JavaScript, und `<h1>` sowie sieben `<h2>` sind vorhanden.

Zum Vergleich: Über alle 33 Seiten liegt der Median bei 183 Wörtern, 30 Seiten liegen unter 300.
Die Startseite ist also kein Ausreißer, sondern folgt der Anlage der Website.

## Regel für diesen Entwurf

**Keine neue Aussage über das Unternehmen.** Jeder Satz unten stammt aus Text, der auf dieser
Website bereits steht – überwiegend von `/unternehmen/` und den vier Bereichsseiten. Zusammen-
gestellt und umformuliert, inhaltlich nichts Neues. Die Spalte „Quelle" nennt zu jedem Absatz die
Seite, von der er kommt, damit sich das Satz für Satz nachprüfen lässt.

---

## A. Bestehenden Absatz „Gebäudemanagement aus einer Hand" ergänzen

Der vorhandene Absatz bleibt, danach kommen zwei Sätze dazu:

> Unser Firmensitz in Stuttgart ist zugleich unser logistisches und technisches Zentrum – mit dem
> Personal und der Ausstattung, die Ihre Aufträge brauchen. Von dort aus arbeiten wir für
> Auftraggeber in Stuttgart und der Region.

| Satz | Quelle |
|---|---|
| Firmensitz als logistisches und technisches Zentrum | `/unternehmen/`, Abschnitt „Zusammenkommen ist der Anfang" – wörtlich |
| Stuttgart und die Region als Einsatzgebiet | Kontakteinstellungen, Feld „Einsatzgebiet" („Stuttgart und Region"), steht auch im Seitenkopf |

## B. Neuer Abschnitt: „Vier Bereiche, ein Ansprechpartner"

> **Gebäudereinigung** – von der regelmäßigen Unterhaltsreinigung über Grund- und Glasreinigung
> bis zur Desinfektion, für Büros, Industrie- und Produktionshallen, Baustellen und sensible
> Bereiche.
>
> **Gebäudedienste** – Hausmeisterdienste, Pflege der Grau- und Grünanlagen und im Winter
> geräumte und gestreute Wege, mit leistungsstarken Geräten und umweltfreundlichen Streumitteln.
>
> **Handwerkerdienste** – Bauhilfsarbeiten, Maler- und Maurerarbeiten, Fliesen- und
> Bodenverlegerarbeiten, Bodenversiegelung und Trockenbau.
>
> **Services** – Entrümpelung mit umweltgerechter Entsorgung, Transporte und Umzüge, Wach- und
> Schließdienste sowie Personal, wenn Sie kurzfristig Verstärkung brauchen.
>
> Alle vier Bereiche kommen aus einem Haus: Für Reinigung, Pflege und Handwerk haben Sie denselben
> Ansprechpartner.

| Satz | Quelle |
|---|---|
| Gebäudereinigung | `/gebaeudereinigung/`, Einleitung – wörtlich übernommen |
| Gebäudedienste | `/gebaeudedienste/`, Einleitung – wörtlich übernommen |
| Handwerkerdienste | `/handwerkerdienste/`, Einleitung – wörtlich übernommen |
| Services | `/services/`, Einleitung – wörtlich, „Arbeitnehmerüberlassung" als „Personal, wenn Sie kurzfristig Verstärkung brauchen" umschrieben |
| „denselben Ansprechpartner" | **Umformulierung**, keine neue Aussage: „aus einer Hand" steht so im Seitentitel, in der Kurzbeschreibung und auf `/unternehmen/` |

## C. Neuer Abschnitt: „Was Sie von der Zusammenarbeit erwarten können"

> Unter der fachlichen Leitung eines Meisters des Gebäudereinigerhandwerks arbeiten fachgeschulte
> Mitarbeiter mit leistungsstarken Geräten. Unser Qualitätsmanagement ist nach ISO 9001
> zertifiziert, unser Umweltmanagement nach ISO 14001; entsorgt wird umweltgerecht über
> zertifizierte Entsorgungsunternehmen. Gemeinsam mit Ihnen entwickeln wir unser Angebot weiter,
> um den Qualitätsansprüchen unserer Kunden gerecht zu werden.

| Satz | Quelle |
|---|---|
| Meisterleitung, fachgeschulte Mitarbeiter, leistungsstarke Geräte | `/unternehmen/`, „Was uns auszeichnet" – wörtlich |
| ISO 9001, ISO 14001, Entsorgung über zertifizierte Unternehmen | `/unternehmen/`, „Was uns auszeichnet" und „Zertifiziert nach ISO 9001 und ISO 14001"; im Register des TÜV Rheinland unter Nr. 9108612656 eingetragen |
| Weiterentwicklung des Angebots | `/unternehmen/`, „Das erwartet Sie in der Zusammenarbeit" – wörtlich |

---

## Was ich bewusst weggelassen habe

- **Jede Zahl, die nicht belegt ist.** Keine Jahreszahl zur Firmengründung, keine Zahl von
  Mitarbeitern, Objekten oder Kunden, keine Angabe zur Dauer der Erfahrung. Die Website nennt
  solche Zahlen nirgends, also kann dieser Entwurf sie auch nicht nennen.
- **Die Wirkungsaussage zur Desinfektion.** Auf `/gebaeudereinigung/desinfektion/` steht, Erreger
  und Keime würden abgetötet. Das ist Befund R8 des Audits vom 13.12.2026 und noch ohne Beleg;
  hier wird die Desinfektion nur als Leistung genannt, ohne Wirkungsversprechen.
- **Privatkunden.** Die Firma hat am 30.10.2026 bestätigt, dass sie keine bedient
  (`docs/02-konzept.md`). Der Entwurf spricht durchgehend Auftraggeber an.
- **Die Bewachungserlaubnis.** Nach derselben Auskunft nicht zu erwähnen. Die Leistung
  „Wach- und Schließdienste" steht auf der Website und ist deshalb aufgeführt, die Erlaubnis nicht.
- **Bewertungen, Auszeichnungen, Referenzkunden.** Gibt es auf der Website nicht, und erfinden
  lassen sie sich nicht.

## Wirkung auf die Wortzahl

| | Wörter in `<main>` |
|---|---|
| Startseite heute | 231 |
| A, B und C zusammen | + 167 |
| Startseite danach | 398 |

Damit liegt die Startseite über der Marke von 300, an der sich der Scan orientiert – und, was mehr
zählt, ein Leser oder ein Sprachmodell findet zusammenhängende Sätze über das Angebot, statt nur
Überschriften und Links.

## Was daraus geworden ist

Eingepflegt am 18.12.2026 als Revision 215 der Startseite: A als Ergänzung des vorhandenen
`rich_text`-Bausteins, B und C als je ein neuer `rich_text`-Baustein mit Variante „plain“.
Nachgemessen am ausgelieferten HTML: **409 Wörter** in `<main>` statt 231, eine `<h1>` und neun
`<h2>`. Die Markdown-Fassung ist von 240 auf 418 Wörter gewachsen.

**Besser als dieser Entwurf wären eigene Sätze der Firma.** Dann steht Originaltext auf der Seite
statt einer Umstellung dessen, was ohnehin schon dasteht.
