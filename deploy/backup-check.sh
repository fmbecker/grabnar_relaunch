#!/usr/bin/env bash
# Prüft, ob die nächtliche Sicherung wirklich stattgefunden hat – läuft aus
# grabnar-backup-check.timer, morgens, wenn der Backup-Timer durch sein müsste.
#
# OnFailure an der Backup-Unit meldet nur Läufe, die scheitern. Ein Timer, der gar nicht mehr
# feuert, meldet sich nie. Diese Prüfung ist die Antwort darauf: Sie schaut nicht auf den Lauf,
# sondern auf das Ergebnis.
#
# Gemeldet wird nicht von hier aus, sondern über OnFailure= an der Unit: ein Weg statt zwei, und
# was dieses Skript ausgibt, steht ohnehin im Journal, das die Meldung mitschickt.
set -euo pipefail

DEST=${BACKUP_DEST:-/srv/backup/grabnar}
MAX_AGE_HOURS=${BACKUP_MAX_AGE_HOURS:-36}

problems=()

for kind in grabnar umami media env; do
    newest=$(ls -t "$DEST/$kind-"*.gz 2>/dev/null | head -1 || true)
    if [[ -z "$newest" ]]; then
        problems+=("$kind: keine Sicherung vorhanden")
        continue
    fi
    age_min=$(( ( $(date +%s) - $(stat -c %Y "$newest") ) / 60 ))
    printf '%-34s %6s  %s h alt\n' "$(basename "$newest")" "$(du -h "$newest" | cut -f1)" \
        "$((age_min / 60))"
    if (( age_min > MAX_AGE_HOURS * 60 )); then
        problems+=("$kind: neueste Sicherung ist $((age_min / 60)) h alt, erlaubt sind $MAX_AGE_HOURS h")
    fi
    # Eine vorhandene, aber kaputte Datei ist schlimmer als eine fehlende: sie beruhigt.
    if ! gzip -t "$newest" 2>/dev/null; then
        problems+=("$kind: $(basename "$newest") ist beschädigt")
    fi
done

if (( ${#problems[@]} == 0 )); then
    echo "Sicherung in Ordnung (Ablage: $DEST)."
    exit 0
fi

printf 'FEHLER: %s\n' "${problems[@]}" >&2
exit 1
