#!/usr/bin/env bash
# Full deployment after a git push: run ON the Linode (or via: ssh linode 'bash -s' < deploy/deploy.sh).
#
# The CMS image comes ready-built from GitHub Actions (ghcr.io/fmbecker/grabnar-cms). Its tag
# "cms-<hash>" is the git tree hash of cms/, so this script pulls exactly the image that matches
# the checked-out code and waits while CI is still building it.
#   BUILD_LOCAL=1 ./deploy.sh   build on the server instead (fallback, needs ~1 GB free RAM)
#   CMS_IMAGE=ghcr.io/fmbecker/grabnar-cms:cms-<hash> ./deploy.sh   pin a specific image (rollback)
set -euo pipefail
REPO=/srv/grabnar/repo
REGISTRY_IMAGE=${REGISTRY_IMAGE:-ghcr.io/fmbecker/grabnar-cms}
WAIT_MINUTES=${WAIT_MINUTES:-15}
compose() { docker compose -f deploy/docker-compose.yml --env-file /srv/grabnar/cms.env "$@"; }

cd "$REPO"
# `git pull` rewrites this script while bash is still reading it – bash continues at its old
# byte offset and silently skips or garbles the changed lines. So pull first, then run the
# fresh copy from the start; DEPLOY_REEXEC keeps that to exactly one round.
#
# The path is spelled out instead of "$0": called as ./deploy.sh from deploy/, as the README
# says to, $0 is relative and no longer resolves after the `cd` above – the re-exec then dies
# with "No such file or directory". Via sudo it happened to work, because sudo resolves the
# command and passes it on absolute.
if [[ "${DEPLOY_REEXEC:-0}" != "1" ]]; then
  git pull --ff-only
  DEPLOY_REEXEC=1 exec "$REPO/deploy/deploy.sh" "$@"
fi
"$REPO/deploy/check-nginx.sh"

if [[ "${BUILD_LOCAL:-0}" == "1" ]]; then
  export CMS_IMAGE="grabnar-cms:local-$(git rev-parse --short=12 HEAD:cms)"
  compose build cms
else
  export CMS_IMAGE="${CMS_IMAGE:-$REGISTRY_IMAGE:cms-$(git rev-parse --short=12 HEAD:cms)}"
  echo "CMS-Image: $CMS_IMAGE"
  deadline=$((SECONDS + WAIT_MINUTES * 60))
  until docker pull -q "$CMS_IMAGE"; do
    if (( SECONDS >= deadline )); then
      echo "Image nach ${WAIT_MINUTES} Minuten nicht verfügbar. GitHub Actions (Workflow 'cms') prüfen" >&2
      echo "oder mit BUILD_LOCAL=1 auf dem Server bauen." >&2
      exit 1
    fi
    echo "… noch nicht in der Registry (CI baut vermutlich noch), neuer Versuch in 20 s"
    sleep 20
  done
fi

compose up -d
# Migriert wird nicht hier, sondern vom Container selbst: sein CMD lautet
# "manage.py migrate --noinput && gunicorn ...". Ein zweites `migrate` an dieser Stelle lief mit
# dem ersten um die Wette - `compose up -d` kehrt zurück, sobald der Container läuft, nicht erst
# wenn er fertig migriert hat. Bei 0007 (AlterField) hinterließ das nur zwei Zeilen für dieselbe
# Migration in django_migrations, bei 0008 (AddField) haben beide dieselbe Spalte angelegt: das
# zweite scheiterte mit DuplicateColumn und brach den Deploy mittendrin ab (18.12.2026).
#
# Also warten, bis nichts mehr aussteht, und das dann feststellen statt es noch einmal zu tun.
# `migrate --check` endet mit einem Fehler, wenn doch etwas offen ist - scheitert die Migration
# im Container, fällt es hier auf und nicht erst beim ersten Seitenaufruf.
for _ in $(seq 1 60); do
  compose exec -T cms python manage.py migrate --check --noinput >/dev/null 2>&1 && break
  sleep 2
done
compose exec -T cms python manage.py migrate --check --noinput
compose exec -T cms python manage.py collectstatic --noinput
# ManifestStaticFilesStorage liest staticfiles.json beim Start des Workers – nach collectstatic
# muss gunicorn neu starten, sonst scheitert jede Admin-Seite mit
# "Missing staticfiles manifest entry".
compose restart cms
echo "$CMS_IMAGE" > /srv/grabnar/cms-image.txt   # what is running now (for rollbacks)
docker image prune -f --filter "until=168h" >/dev/null || true
sudo systemctl restart grabnar-rebuild.service
"$REPO/deploy/build-web.sh"
