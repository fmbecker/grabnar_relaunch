#!/usr/bin/env bash
# Nächtliche Sicherung nach /srv/backup/grabnar – läuft aus grabnar-backup.timer.
#
# Gesichert wird, was sich nicht wiederbeschaffen lässt: beide Datenbanken, die Medien und die
# .env-Dateien. Repo, Build, Static und Images kommen im Ernstfall aus GitHub bzw. ghcr zurück.
#
# Die Sicherung liegt auf derselben Maschine wie die Daten. Sie hilft gegen Fehlgriffe und
# kaputte Deployments, nicht gegen den Verlust des Servers – ein Offsite-Ziel ist bewusst noch
# nicht eingerichtet (docs/03-technik.md).
set -euo pipefail

REPO=${REPO:-/srv/grabnar/repo}
DEST=${BACKUP_DEST:-/srv/backup/grabnar}
# 30 Tage. Länger wäre ein Widerspruch zu den Löschfristen: was purge_applications nach 180 Tagen
# und purge_contacts nach 365 Tagen entfernt, soll nicht Monate später noch in einer Sicherung
# liegen. Nach einem Restore gehören deshalb beide Purge-Befehle einmal ausgeführt.
KEEP_DAYS=${BACKUP_KEEP_DAYS:-30}
DATE=$(date +%F)

compose() {
    docker compose -f "$REPO/deploy/docker-compose.yml" --env-file /srv/grabnar/cms.env "$@"
}

# 0700: hier liegen Lebensläufe, Kontaktdaten und die Passwörter aus den .env-Dateien.
mkdir -p "$DEST"
chmod 700 "$DEST"

# Jede Datei entsteht als .tmp und wird erst am Ende umbenannt. Ohne das bliebe ein abgebrochener
# Dump als scheinbar vollständige Datei liegen – der Fehler, der auffällt, wenn man sie braucht.
finish() {
    mv "$1.tmp" "$1"
}

dump_db() {
    local db=$1
    # Getrennte Zeile: local expandiert erst alle Argumente und weist dann zu, $db wäre oben
    # noch leer.
    local out="$DEST/$db-$DATE.sql.gz"
    compose exec -T db pg_dump -U grabnar "$db" | gzip >"$out.tmp"
    finish "$out"
}

dump_db grabnar
dump_db umami

# media/images sind Ableitungen, die Wagtail bei Bedarf neu rechnet; nur die Originale und die
# Lebensläufe sind unersetzlich.
media="$DEST/media-$DATE.tar.gz"
tar -czf "$media.tmp" -C /srv/grabnar --exclude=media/images media
finish "$media"

# Ohne cms.env ist die Wiederherstellung Handarbeit, und mit einem neuen SECRET_KEY passen die
# gespeicherten IP-Prüfwerte nicht mehr zu neu berechneten.
env_archive="$DEST/env-$DATE.tar.gz"
tar -czf "$env_archive.tmp" -C /srv/grabnar cms.env web.env umami.env umami-report.env
finish "$env_archive"
chmod 600 "$env_archive"

# Liegengebliebene .tmp aus einem abgebrochenen Lauf, dann die abgelaufenen Sicherungen.
find "$DEST" -type f -name '*.tmp' -mtime +1 -delete
find "$DEST" -type f -name '*.gz' -mtime +"$KEEP_DAYS" -delete

echo "Sicherung $DATE abgelegt in $DEST ($(du -sh "$DEST" | cut -f1) gesamt)"
