// Baut eine Testversion der Kadetten-App nach dist/<ziel>: «beta» (Branch beta, Worker kadetten-beta, cloudflare/beta/wrangler.toml)
// oder «beta2» (Branch beta2, Worker kadetten-beta2, cloudflare/beta2/wrangler.toml). Aufruf: node scripts/build-beta.mjs [beta|beta2]
// Gleicher Datendienst wie die echte App (nur lesend: Fan-Wahl und Push erlauben weiterhin nur die echte Adresse),
// aber ohne Zählung, mit eigenem Namen und ohne Suchmaschinen.
import {writeFileSync} from 'node:fs';
import {buildApp, TEST_TARGETS} from './build-app.mjs';

const target = process.argv[2] || 'beta';
if (!TEST_TARGETS[target]) throw Error(`Unbekannte Testversion: ${target}`);
const outDir = `dist/${target}`;
const result = await buildApp({outDir, target});
// Keine Suchmaschinen: robots.txt und Antwort-Header (Datei _headers, wird vom Worker für statische Dateien gelesen).
writeFileSync(`${outDir}/robots.txt`, 'User-agent: *\nDisallow: /\n');
writeFileSync(`${outDir}/_headers`, '/*\n  X-Robots-Tag: noindex, nofollow\n');
console.log(
  `Testversion gebaut: ${outDir} (Version ${result.appVersion}${result.commit ? ', Commit ' + result.commit : ''}, Datendienst ${result.apiOrigin})`
);
