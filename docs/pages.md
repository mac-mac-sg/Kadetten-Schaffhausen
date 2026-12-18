# GitHub Pages

Öffentliche App: https://mac-mac-sg.github.io/Kadetten-Schaffhausen/

Seit dem 13. November 2026 liefert GitHub Pages nur noch die Kadetten-App aus `src/kadetten` aus, an zwei Orten mit demselben Stand:

| Pfad | Zweck |
|---|---|
| `/` | Gültige App. Gleiche Manifest-ID (`./`) und gleicher Scope wie die frühere App Matchday: Auf Geräten mit installiertem Matchday wird daraus die Kadetten-App. Android übernimmt Name und Symbol nach einiger Zeit, iOS behält Name und Symbol der Installation, zeigt aber die neue App. |
| `/v2/` | Kopie für bereits dort installierte Apps und ihre Push-Abos. Später auf `/` umleiten (eigener Auftrag). |

`npm run build:pages` (gleich `npm run build`) baut beide Orte nach `dist/client`; `scripts/check-preview.mjs` und `scripts/check-pages.mjs` prüfen Pfade, Manifest, Offline-Hülle und dass kein Rest von Matchday ausgeliefert wird. Der Workflow `.github/workflows/deploy.yml` veröffentlicht nach jedem Merge auf `main`.

## Übergang von Matchday

- Der Service Worker unter `/` hat dieselbe Adresse wie der von Matchday und ersetzt ihn beim nächsten Öffnen. Dabei löscht er die Caches von Matchday (`kadetten-offline-*`, `kadetten-articles-v2-*`). Im Browser geprüft: Beim ersten Öffnen nach der Umstellung erscheint noch einmal Matchday aus dem Speicher, ab dem zweiten Öffnen die Kadetten-App.
- Lieblingsspieler, Tipps und weitere Einstellungen liegen im Speicher der Domain und gelten an beiden Orten.
- Alte Adressen von Matchday führen zur passenden Ansicht: `#match/<id>` zum Spiel, `#season/games` zum Spielplan, `#season/table` zur Tabelle, `#season/squad` und `#player/<Name>` zum Kader, `#player/<Nummer>` zum Spieler, alles andere zur Titelseite.

## Testversion (Branch `beta`, seit 2. Dezember 2026)

Zum Ausprobieren von Neuem (zum Beispiel Entwürfen aus dem Design-Canvas) gibt es eine Testversion, die die echte App nicht berührt:

| | |
|---|---|
| Adresse | https://kadetten-beta.mac-mac-sg.workers.dev (Cloudflare-Worker `kadetten-beta`, `cloudflare/beta/wrangler.toml`; öffentlich erreichbar, aber nicht verlinkt, `robots.txt` und `X-Robots-Tag: noindex`) |
| Stand | Immer der Branch `beta`. Jeder Push auf `beta` stellt ihn über `.github/workflows/beta.yml` bereit (manuell: Workflow «Testversion bereitstellen», baut ebenfalls `beta`) |
| Build | `npm run build:beta` (`scripts/build-beta.mjs`, `target: 'beta'` in `scripts/build-app.mjs`) nach `dist/beta` |
| Trennung | Eigene Adresse, damit eigener Gerätespeicher, eigener Service Worker und eigene installierte App («Kadetten Beta (Testversion)»). Version in den Einstellungen mit «· Testversion», Titel «· Kadetten Beta» |
| Daten | Derselbe Datendienst, nur lesend: `server/cors.mjs` erlaubt der Testversion die öffentlichen Lesewege. Fan-Wahl und Push erlauben weiter nur die echte Adresse; in den Einstellungen steht dort, dass Mitteilungen ausgeschaltet sind |
| Zählung | Keine (kein Web-Analytics-Skript) |
| Tests | Der Workflow prüft Format und Syntax; rote Tests verhindern die Bereitstellung nicht, sie erscheinen als Warnung und in der Zusammenfassung |

Vorgehen: Änderung auf einem Branch entwickeln, in `beta` mergen oder pushen, Testversion auf dem Handy öffnen, danach per PR nach `main`. `beta` kann jederzeit auf `main` zurückgesetzt werden (`git checkout -B beta origin/main`, dann Push mit Überschreiben; nur für diesen Branch vereinbart).

### Zweite Testversion (Branch `beta2`, seit 18. Dezember 2026)

Für Versuche, die neben `beta` laufen sollen (zum Beispiel ein anderes Designsystem), gibt es eine zweite Testversion nach demselben Muster:

| | |
|---|---|
| Adresse | https://kadetten-beta2.mac-mac-sg.workers.dev (Cloudflare-Worker `kadetten-beta2`, `cloudflare/beta2/wrangler.toml`; nicht verlinkt, `noindex`) |
| Stand | Immer der Branch `beta2`, bereitgestellt bei jedem Push über `.github/workflows/beta2.yml` (manuell: Workflow «Testversion 2 bereitstellen») |
| Build | `npm run build:beta2` (`scripts/build-beta.mjs beta2`, `TEST_TARGETS` in `scripts/build-app.mjs`) nach `dist/beta2` |
| Trennung | Eigene Adresse, eigener Gerätespeicher und eigene installierte App («Kadetten Beta 2 (Testversion)») |
| Daten | Derselbe Datendienst, nur lesend (`server/cors.mjs`) |

Für `beta2` gelten dieselben Regeln wie für `beta`; der Branch kann jederzeit auf `main` zurückgesetzt werden.

Matchday selbst liegt mit Quellen, Build und Tests in `archive/matchday` (siehe dortiges README).
