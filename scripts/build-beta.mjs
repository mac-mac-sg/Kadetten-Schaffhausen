// Baut die Testversion der Kadetten-App nach dist/beta (Branch «beta», Worker kadetten-beta, cloudflare/beta/wrangler.toml).
// Gleicher Datendienst wie die echte App (nur lesend: Fan-Wahl und Push erlauben weiterhin nur die echte Adresse),
// aber ohne Zählung, mit eigenem Namen und ohne Suchmaschinen.
import {writeFileSync} from 'node:fs';
import {buildApp} from './build-app.mjs';

const result = await buildApp({outDir: 'dist/beta', target: 'beta'});
// Keine Suchmaschinen: robots.txt und Antwort-Header (Datei _headers, wird vom Worker für statische Dateien gelesen).
writeFileSync('dist/beta/robots.txt', 'User-agent: *\nDisallow: /\n');
writeFileSync('dist/beta/_headers', '/*\n  X-Robots-Tag: noindex, nofollow\n');
console.log(
  `Testversion gebaut: dist/beta (Version ${result.appVersion}${result.commit ? ', Commit ' + result.commit : ''}, Datendienst ${result.apiOrigin})`
);
