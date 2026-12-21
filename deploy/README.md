# deploy/ – neuer VPS

Der Relaunch läuft auf einem **frischen VPS** (aktuelles Ubuntu LTS), nicht auf dem Linode der
Altseite. Erst unter `mbg.aivii.de` (Basic-Auth, nicht indexiert), nach dem DNS-Umzug unter
`www.grabnar.de` – Ablauf und Checkliste: `docs/09-domainumzug.md`.

Verzeichnisse auf dem Server: `/srv/grabnar/{repo,web,media,cms-static,pg,logs}`,
`/srv/grabnar/cms.env` (aus `cms/.env.example`, plus `POSTGRES_PASSWORD`),
`/srv/grabnar/web.env` (aus `deploy/web.env.example`: Domain und Indexierung des Frontends).

Einmalige Einrichtung (Details: `docs/03-technik.md`):

1. Grundsystem: Benutzer `felix` mit SSH-Key, Passwort-Login aus, Firewall (`ufw allow OpenSSH`,
   `ufw allow 80,443/tcp`), automatische Sicherheitsupdates (`unattended-upgrades`).
   Docker + Compose, Node 22 + pnpm (via fnm), `apache2-utils` (für `htpasswd`), certbot installieren.
   Node/pnpm gehören in den PATH von **Login-Shells** (`~/.profile`, nicht `~/.bashrc`: die kehrt für
   nicht-interaktive Shells vorzeitig zurück, und `deploy.sh` läuft per `runuser -l felix -c …`):
   `export PATH="$HOME/.local/share/fnm/aliases/default/bin:/usr/sbin:$PATH"`.
   Der fnm-Installer braucht `unzip`.
   **nginx aus dem nginx.org-Repository**, mindestens 1.30.7 (stable) bzw. 1.31.9 (mainline) –
   ältere Versionen haben aus der Ferne ausnutzbare Lücken (CVE-2026-123007 u. a., 18.11.2026).
   `deploy.sh` bricht auf älteren Versionen ab (`check-nginx.sh`); nur wenn ein Distributionspaket
   die Korrektur nachweislich enthält: `NGINX_PATCHED=1 ./deploy.sh`. Das nginx.org-Paket kennt
   `sites-enabled/` nicht: `sudo mkdir /etc/nginx/sites-enabled` und `include /etc/nginx/sites-enabled/*;`
   im `http`-Block von `/etc/nginx/nginx.conf` ergänzen (die Proxy-Header liefert `nginx/proxy-params.conf`).
   Zuletzt die Logfile-Aufbewahrung auf 30 Tage stellen – die Datenschutzerklärung nennt diese
   Frist, das nginx.org-Paket liefert aber `rotate 52` (bei `daily` also 52 Tage):
   `sudo sed -i 's/rotate 52/rotate 30/' /etc/logrotate.d/nginx`.
   Für die Kartenkacheln braucht derselbe `http`-Block noch den Cache – `proxy_cache_path` ist
   dort nur gültig, nicht im Server-Block, den `site.conf` füllt:

   ```
   proxy_cache_path /var/cache/nginx/tiles levels=1:2 keys_zone=grabnar_tiles:10m max_size=512m inactive=60d use_temp_path=off;
   ```

   Dazu `sudo install -d -o nginx -g nginx -m 700 /var/cache/nginx/tiles`. Ohne beides
   verweigert `nginx -t` den Dienst, weil `site.conf` die Zone `grabnar_tiles` benutzt.
2. `git clone` nach `/srv/grabnar/repo`, `cms.env` und `web.env` anlegen (Phase-1-Werte mit `mbg.aivii.de`).
3. **Vorschau-Dienst:** `systemd/grabnar-preview.service` nach `/etc/systemd/system/`, `systemctl enable --now grabnar-preview` (Astro-SSR auf `127.0.0.1:4322`, Nginx leitet `/preview/` dorthin). `FRONTEND_URL` in `cms.env` = Adresse der Seite.
   sudoers-Eintrag (`visudo -f /etc/sudoers.d/grabnar`), damit `build-web.sh` nach jedem Build neu laden darf:
   `felix ALL=(root) NOPASSWD: /usr/sbin/nginx -t, /usr/sbin/nginx -s reload, /usr/bin/systemctl restart grabnar-preview, /usr/bin/systemctl restart grabnar-rebuild.service`
3b. `systemd/grabnar-rebuild.service` nach `/etc/systemd/system/`, `HOOK_SECRET` setzen (= `FRONTEND_BUILD_HOOK_SECRET` in `cms.env`; `FRONTEND_BUILD_HOOK_URL=http://host.docker.internal:9000/rebuild`),
   `systemctl enable --now grabnar-rebuild`. Der Dienst lauscht auf allen Adressen, weil der
   Container das `127.0.0.1` des Hosts nicht erreicht. ufw verwirft Pakete von der Docker-Bridge
   aber auch dann noch, deshalb zusätzlich:

   ```
   ufw allow from 172.16.0.0/12 to any port 9000 proto tcp comment 'CMS-Container -> Rebuild-Hook'
   ```

   Das ist der private Adressbereich, aus dem Docker seine Bridge-Netze vergibt – nicht an
   `docker0` gebunden, weil der Container im Compose-Netz `deploy_default` (eigenes `br-…`)
   hängt und dessen Name sich beim Neuanlegen ändert. Nach außen bleibt Port 9000 zu
   (Default-Policy DROP, offen sind nur 22/80/443), und jede Anfrage braucht weiterhin
   `X-Hook-Secret`.
4. Purge-Timer: beide `grabnar-purge-applications.*` nach `/etc/systemd/system/`, `systemctl enable --now grabnar-purge-applications.timer`. Die Unit ruft nacheinander `purge_applications` und `purge_contacts` auf – wird sie geändert, genügt Kopieren und `systemctl daemon-reload`, der Timer bleibt wie er ist.
5. **Nginx** – die Configs werden direkt aus dem Repo verlinkt, Änderungen kommen mit jedem Deployment
   (`build-web.sh` prüft mit `nginx -t` und lädt neu). Genau **eine** davon ist aktiv:
   - `nginx/grabnar-staging.conf` – Phase 1, `mbg.aivii.de`, ganze Seite hinter Basic-Auth, `X-Robots-Tag: noindex`.
   - `nginx/grabnar.conf` – Phase 2, `www.grabnar.de`; `grabnar.de` und `mbg.aivii.de` leiten dorthin.
   - Gemeinsam: `nginx/site.conf` (alle Locations), `nginx/security-headers.conf`, `nginx/cms-proxy.conf`, `nginx/proxy-params.conf`.
   Einrichtung Phase 1 (Zertifikat, Basic-Auth, Symlink): `docs/09-domainumzug.md`.
   - HTTP/2 ist aus. Nach Prüfung der nginx-Version `http2 on;` in allen 443-Server-Blöcken ergänzen (`check-nginx.sh` weist darauf hin).
   - Zusätzliche Zugangsbeschränkung für die Redaktion (IP-Allowlist) in `location ~ ^/(admin|django-admin)/` in `site.conf` einkommentieren – gilt für Wagtail- und Django-Admin.
5b. **Mail:** SMTP-Zugang eines Postfachs unter `aivii.de` in `cms.env` (`EMAIL_URL`, `DEFAULT_FROM_EMAIL`); SPF/DKIM für `aivii.de` müssen den SMTP-Server abdecken. Formular-Mails setzen `Reply-To` auf die Adresse aus dem Formular.
6. **CMS-Image:** wird bei jedem Push auf `main` von GitHub Actions gebaut (`.github/workflows/cms.yml`, Job `image`) und als `ghcr.io/fmbecker/grabnar-cms` veröffentlicht. Einmalig auf GitHub unter *Packages → grabnar-cms → Package settings* die Sichtbarkeit auf **Public** stellen (das Image enthält nur den öffentlichen Code, keine Zugangsdaten). Alternativ privat lassen und auf dem Server `docker login ghcr.io -u fmbecker` mit einem Token (Recht `read:packages`).
   `./deploy.sh` ausführen. Danach `docker compose … exec cms python manage.py createsuperuser`.
7. **Einmalig** die Inhalte der Altseite importieren (ersetzt den Seitenbaum!):
   `docker compose -f deploy/docker-compose.yml --env-file /srv/grabnar/cms.env run --rm -v /srv/grabnar/repo/docs:/docs:ro cms python manage.py import_legacy --source /docs`
8. Backup: beide `systemd/grabnar-backup.*` nach `/etc/systemd/system/`, `systemctl enable --now grabnar-backup.timer`. Läuft als root, nächtlich um 03:00, legt 30 Tage nach `/srv/backup/grabnar` ab. Wiederherstellung: `docs/03-technik.md`, Abschnitt Backup.
8b. Überwachung: `systemd/grabnar-backup-check.*` und `systemd/grabnar-alert@.service` nach `/etc/systemd/system/`, `systemctl enable --now grabnar-backup-check.timer`. `ALERT_EMAIL` in `cms.env` setzen, sonst gehen Betriebsmeldungen an `FORMS_NOTIFY_EMAIL`.
9. **Umami** (Statistik, selbst gehostet, cookielos – `docs/05-tracking.md`): eigene Datenbank im
   schon laufenden Postgres anlegen, damit kein zweiter Datenbankdienst nötig ist:
   `docker compose -f deploy/docker-compose.yml --env-file /srv/grabnar/cms.env exec -T db psql -U grabnar -c "CREATE ROLE umami LOGIN PASSWORD '<pw>';"`
   und `… -c "CREATE DATABASE umami OWNER umami;"`. Dann `/srv/grabnar/umami.env` aus
   `deploy/umami.env.example` (Modus 600, `APP_SECRET` mit `openssl rand -hex 32`),
   `./deploy.sh` startet den Dienst mit. Umami legt sein Schema beim ersten Start selbst an und
   beginnt mit `admin` / `umami` – **Passwort sofort ändern**. Oberfläche nur über den SSH-Tunnel:
   `ssh -L 3000:127.0.0.1:3000 felix@<server>`, dann `http://localhost:3000`. Website dort anlegen,
   Script-URL (`https://<domain>/stats/script.js`) und Website-ID im Wagtail-Admin eintragen,
   danach Frontend neu bauen (die CSP entsteht beim Bauen).
10. Optional: Wochenbericht aus Umami per E-Mail – `systemd/grabnar-umami-report.{service,timer}`, Einrichtung in `docs/05-tracking.md` („Wochenbericht per E-Mail“). `felix` muss dafür in der Gruppe `docker` sein.

Jedes weitere Deployment: `./deploy.sh`. Es lädt das Image passend zum ausgecheckten Code (Tag `cms-<Tree-Hash von cms/>`) und wartet bis zu 15 Minuten, falls GitHub Actions noch baut. Auf dem Server wird nichts kompiliert.

- Als `root` ausführen: `runuser -l felix -c 'cd /srv/grabnar/repo && deploy/deploy.sh'`. Ein einfaches
  `sudo -u felix deploy/deploy.sh` reicht nicht – das ist keine Login-Shell, also fehlen Node und pnpm aus
  fnm im PATH. Der CMS-Teil läuft dann durch, der Frontend-Build am Ende bricht mit `pnpm: command not
  found` ab (zuletzt am 21.12.2026 passiert). Gleiches gilt für `build-web.sh` einzeln.
- Zurückrollen: `CMS_IMAGE=ghcr.io/fmbecker/grabnar-cms:cms-<hash> ./deploy.sh` (der zuletzt laufende Tag steht in `/srv/grabnar/cms-image.txt`, alle Tags unter *Packages* auf GitHub).
- Notfall ohne GitHub: `BUILD_LOCAL=1 ./deploy.sh` baut auf dem Server (braucht ca. 1 GB freien RAM). Inhaltsänderungen im CMS bauen das Frontend automatisch neu (Webhook, 60 s Debounce).
