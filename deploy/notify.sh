#!/usr/bin/env bash
# Schickt eine Betriebsmeldung per E-Mail. Betreff als Argument, Text über stdin:
#
#     journalctl -u foo -n 30 | deploy/notify.sh "Fehlgeschlagen: foo"
#
# Versendet wird über dieselbe SMTP-Konfiguration wie die Formularmails
# (manage.py send_report_mail, EMAIL_URL aus cms.env) – ein zweiter Mailweg wäre ein zweiter
# Weg, der unbemerkt kaputtgehen kann.
set -euo pipefail

REPO=${REPO:-/srv/grabnar/repo}
ENV_FILE=${CMS_ENV:-/srv/grabnar/cms.env}
SUBJECT=${1:?Betreff fehlt}

# ALERT_EMAIL ist die Betriebsadresse. Fällt sie weg, geht die Meldung an die
# Formularadresse – besser als gar keine Meldung, aber dann landet sie beim Empfänger der
# Bewerbungen. Deshalb gehört ALERT_EMAIL in cms.env gesetzt.
#
# Gelesen wird mit sed, nicht mit `source`: cms.env ist eine Datei im Format von Docker Compose,
# keine Shell-Datei. Zeilen wie `DEFAULT_FROM_EMAIL=Website Grabnar <info@aivii.de>` wären für
# bash eine Umleitung und brechen das Einlesen ab.
read_env() {
    sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | tr -d '"'"'"'\r' | xargs
}
TO=$(read_env ALERT_EMAIL)
if [[ -z "$TO" ]]; then
    TO=$(read_env FORMS_NOTIFY_EMAIL)
fi
if [[ -z "$TO" ]]; then
    echo "notify: weder ALERT_EMAIL noch FORMS_NOTIFY_EMAIL in $ENV_FILE – keine Meldung möglich" >&2
    exit 1
fi

body=$(cat)
# send_report_mail erwartet ein HTML-Dokument und baut die Textfassung selbst daraus.
{
    printf '<html><body><h1>%s</h1><pre>' "$SUBJECT"
    printf '%s' "$body" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'
    printf '</pre><p>%s, %s</p></body></html>' "$(hostname)" "$(date '+%d.%m.%Y %H:%M %Z')"
} | docker compose -f "$REPO/deploy/docker-compose.yml" --env-file "$ENV_FILE" \
        exec -T cms python manage.py send_report_mail --to "$TO" --subject "$SUBJECT"
