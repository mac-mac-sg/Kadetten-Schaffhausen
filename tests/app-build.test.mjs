import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildApp, API_ORIGIN_PAGES, BETA_ORIGIN, BETA2_ORIGIN} from '../scripts/build-app.mjs';
import {READ_ORIGINS, publicReadCors} from '../server/cors.mjs';
import * as configModule from '../src/kadetten/js/config.js';

const OUT = 'dist/app-test';

function sources(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : [p];
  });
}

test('Eigene Codebasis: keine Datei der Kadetten-App greift auf das Archiv von Matchday zu', () => {
  for (const file of sources('src/kadetten').filter(f => /\.(js|css|html)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /src\/client|archive\/matchday|\.\.\/\.\.\/client|from ['"]\.\.\/\.\.\/\.\./, file);
  }
});

test('Build: Hülle vollständig, Service Worker ohne Platzhalter, Datendienst nur lesend erlaubt', async () => {
  // Ohne Zählung gebaut; die Variante mit Cloudflare Web Analytics prüft der eigene Test unten.
  const {version, shell} = await buildApp({outDir: OUT, target: 'pages', analyticsToken: ''});
  for (const file of shell.filter(f => f !== './')) assert.ok(existsSync(join(OUT, file)), 'fehlt: ' + file);
  const sw = readFileSync(join(OUT, 'sw.js'), 'utf8');
  assert.doesNotMatch(sw, /__[A-Z_]+__/);
  assert.match(sw, new RegExp(`const VERSION = "${version}"`));
  assert.match(sw, /NEVER_CACHE = \/\^\\\/api\\\/\(live\|ehf-live\\\/\|push/);
  const html = readFileSync(join(OUT, 'index.html'), 'utf8');
  assert.match(html, new RegExp(`connect-src 'self' ${API_ORIGIN_PAGES.replace(/[.]/g, '\\.')};`));
  assert.match(html, /script-src 'self';/);
  assert.doesNotMatch(html, /<script>(?!<)/, 'keine Inline-Skripte');
  assert.match(html, new RegExp(`app\\.js\\?v=${version}`));
  for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g))
    assert.ok(existsSync(join(OUT, match[1].split('?')[0])), 'fehlt: ' + match[1]);
  // Schriften und Bilder kommen vom eigenen Host, nicht von Drittservern.
  const css = readFileSync(join(OUT, 'app.css'), 'utf8');
  assert.doesNotMatch(css + html, /fonts\.googleapis|fonts\.gstatic/);
  for (const match of css.matchAll(/url\(["']?([^"')]+)/g)) assert.ok(existsSync(join(OUT, match[1])), 'fehlt: ' + match[1]);
  assert.ok(existsSync(join(OUT, 'fonts/LICENSE-inter')) && existsSync(join(OUT, 'fonts/LICENSE-barlow-condensed')));
  const js = readFileSync(join(OUT, 'app.js'), 'utf8');
  assert.ok(js.includes(API_ORIGIN_PAGES));
  // Wissensbereich als eigene, nachgeladene Datei; offline in der Hülle; gemeinsamer Teil wird vorgeladen.
  const chunks = shell.filter(f => f.startsWith('chunks/'));
  assert.ok(
    chunks.some(f => /^chunks\/modul-[A-Z0-9]+\.js$/.test(f)),
    'Wissen als eigene Datei in der Hülle'
  );
  assert.ok(!js.includes('Spielfeld und Torraum'), 'Wissensinhalte nicht im Start-Bündel');
  assert.match(js, /import\("\.\/chunks\/modul-[A-Z0-9]+\.js"\)/);
  for (const [, c] of js.matchAll(/from\s*"\.\/(chunks\/[^"]+)"/g))
    assert.match(html, new RegExp(`<link rel="modulepreload" href="${c.replace(/[.]/g, '\\.')}">`), 'Vorladen: ' + c);
  // Installierte V2-Apps laufen weiter: gleiche ID und gleicher Scope.
  const manifest = JSON.parse(readFileSync(join(OUT, 'manifest.webmanifest'), 'utf8'));
  assert.deepEqual([manifest.id, manifest.scope, manifest.start_url], ['./', './', './']);
  assert.equal(manifest.short_name, 'Kadetten');
});

test('Build ohne Ziel liest vom eigenen Host (lokale Vorschau)', async () => {
  await buildApp({outDir: OUT, target: ''});
  assert.match(readFileSync(join(OUT, 'index.html'), 'utf8'), /connect-src 'self';/);
  assert.ok(!readFileSync(join(OUT, 'app.js'), 'utf8').includes(API_ORIGIN_PAGES));
});

test('Versionsnummer: aus package.json und Git-Commit, sichtbar in Einstellungen', async () => {
  const {buildInfo} = await import('../scripts/build-app.mjs');
  const {versionLabel} = await import('../src/kadetten/js/config.js');
  const info = buildInfo();
  assert.match(info.version, /^\d+\.\d+\.\d+$/);
  assert.match(info.commit, /^([0-9a-f]{7})?$/);
  assert.equal(versionLabel('1.2.3', 'abc1234'), 'Version 1.2.3 (abc1234)');
  assert.equal(versionLabel('1.2.3', ''), 'Version 1.2.3');
  assert.equal(versionLabel('', 'abc1234'), '', 'ohne Build keine Angabe');
  const app = readFileSync(join(OUT, 'app.js'), 'utf8');
  assert.ok(app.includes(JSON.stringify(info.version)), 'Version im ausgelieferten Code');
});

test('Cloudflare Web Analytics: nur mit Site-Token, dann Skript und CSP genau für Cloudflare', async () => {
  const {ANALYTICS_SCRIPT, ANALYTICS_ENDPOINT} = await import('../scripts/build-app.mjs');
  const token = '0123456789abcdef0123456789abcdef';
  const on = await buildApp({outDir: OUT + '-wa', target: 'pages', analyticsToken: token});
  const html = readFileSync(join(OUT + '-wa', 'index.html'), 'utf8');
  assert.equal(on.analytics, true);
  assert.match(html, new RegExp(`script-src 'self' ${ANALYTICS_SCRIPT.replace(/[./]/g, '\\$&')};`));
  assert.match(
    html,
    new RegExp(`connect-src 'self' ${API_ORIGIN_PAGES.replace(/[./]/g, '\\$&')} ${ANALYTICS_ENDPOINT.replace(/[./]/g, '\\$&')};`)
  );
  assert.ok(html.includes(`<script defer src="${ANALYTICS_SCRIPT}" data-cf-beacon='{"token": "${token}"}'></script>`));
  const {renderDatenschutz} = await import('../src/kadetten/js/views/datenschutz.js');
  assert.match(String(renderDatenschutz({analytics: true})), /Cloudflare Web Analytics anonym/);
  assert.match(String(renderDatenschutz({analytics: false})), /keine Cookies und kein Tracking/);
  for (const [target, analyticsToken] of [
    ['pages', ''],
    ['pages', 'kein-token'],
    ['', token]
  ]) {
    const off = await buildApp({outDir: OUT + '-wa', target, analyticsToken});
    const plain = readFileSync(join(OUT + '-wa', 'index.html'), 'utf8');
    assert.equal(off.analytics, false, target + '/' + analyticsToken);
    assert.doesNotMatch(plain, /cloudflareinsights/);
  }
});

test('Cloudflare Web Analytics: Token im Pages-Build gesetzt', async () => {
  const {ANALYTICS_TOKEN} = await import('../scripts/build-app.mjs');
  assert.match(ANALYTICS_TOKEN, /^[0-9a-f]{32}$/);
});

test('Testversion (Branch beta): eigener Name, gleicher Datendienst, ohne Zählung und ohne Suchmaschinen', async () => {
  const result = await buildApp({outDir: OUT + '-beta', target: 'beta'});
  assert.equal(result.beta, true);
  assert.equal(result.analytics, false);
  assert.equal(result.apiOrigin, API_ORIGIN_PAGES);
  const html = readFileSync(join(OUT + '-beta', 'index.html'), 'utf8');
  assert.match(html, new RegExp(`connect-src 'self' ${API_ORIGIN_PAGES.replace(/[.]/g, '\\.')};`));
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(html, /cloudflareinsights|beacon/);
  const manifest = JSON.parse(readFileSync(join(OUT + '-beta', 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'Kadetten Beta (Testversion)');
  assert.equal(manifest.id, './', 'gleiche relative ID: auf einer eigenen Adresse ist das eine eigene App');
  // Die echte App bleibt unverändert.
  const real = await buildApp({outDir: OUT + '-real', target: 'pages', analyticsToken: ''});
  assert.equal(real.beta, false);
  assert.doesNotMatch(readFileSync(join(OUT + '-real', 'index.html'), 'utf8'), /robots/);
  assert.equal(JSON.parse(readFileSync(join(OUT + '-real', 'manifest.webmanifest'), 'utf8')).name, 'Kadetten Fan-App');
});

test('Testversion: Versionsangabe nennt «Testversion», build-beta.mjs erzeugt robots.txt und _headers, der Worker liefert dist/beta', () => {
  const {versionLabel} = configModule;
  assert.equal(versionLabel('1.2.3', 'abc1234', true), 'Version 1.2.3 (abc1234) · Testversion');
  assert.equal(versionLabel('1.2.3', 'abc1234', false), 'Version 1.2.3 (abc1234)');
  execFileSync('node', ['scripts/build-beta.mjs'], {stdio: 'ignore'});
  assert.match(readFileSync('dist/beta/robots.txt', 'utf8'), /Disallow: \//);
  assert.match(readFileSync('dist/beta/_headers', 'utf8'), /X-Robots-Tag: noindex, nofollow/);
  assert.ok(existsSync('dist/beta/index.html') && existsSync('dist/beta/sw.js'));
  const toml = readFileSync('cloudflare/beta/wrangler.toml', 'utf8');
  assert.match(toml, /^name = "kadetten-beta"$/m);
  assert.match(toml, /directory = "\.\.\/\.\.\/dist\/beta"/);
  assert.doesNotMatch(toml, /kv_namespaces|\[vars\]|secret/i, 'keine Datenbindungen und keine Geheimnisse');
});

test('Zweite Testversion: eigener Name, eigener Worker und eigener Workflow für den Branch beta2', () => {
  execFileSync('node', ['scripts/build-beta.mjs', 'beta2'], {stdio: 'ignore'});
  const manifest = JSON.parse(readFileSync('dist/beta2/manifest.webmanifest', 'utf8'));
  assert.deepEqual([manifest.name, manifest.short_name], ['Kadetten Beta 2 (Testversion)', 'Kadetten Beta 2']);
  assert.match(readFileSync('dist/beta2/robots.txt', 'utf8'), /Disallow: \//);
  assert.match(readFileSync('dist/beta2/index.html', 'utf8'), /noindex/);
  const toml = readFileSync('cloudflare/beta2/wrangler.toml', 'utf8');
  assert.match(toml, /^name = "kadetten-beta2"$/m);
  assert.match(toml, /directory = "\.\.\/\.\.\/dist\/beta2"/);
  assert.doesNotMatch(toml, /kv_namespaces|\[vars\]|secret/i);
  const flow = readFileSync('.github/workflows/beta2.yml', 'utf8');
  assert.match(flow, /branches: \[beta2\]/);
  assert.match(flow, /ref: beta2\n/);
  assert.match(flow, /build-beta\.mjs beta2/);
  assert.match(flow, /cloudflare\/beta2\/wrangler\.toml/);
  assert.equal(new URL(BETA2_ORIGIN).hostname.split('.')[0], 'kadetten-beta2');
});

test('Datendienst: Die Testversion darf öffentliche Daten lesen (Adresse stimmt mit dem Build überein), andere Herkunft bekommt die echte Adresse', () => {
  assert.deepEqual(READ_ORIGINS, ['https://mac-mac-sg.github.io', BETA_ORIGIN, BETA2_ORIGIN]);
  const get = origin =>
    publicReadCors(Response.json({ok: true}), new Request('https://service.test/api/data', origin ? {headers: {Origin: origin}} : {}));
  assert.equal(get(BETA_ORIGIN).headers.get('Access-Control-Allow-Origin'), BETA_ORIGIN);
  assert.equal(get(BETA2_ORIGIN).headers.get('Access-Control-Allow-Origin'), BETA2_ORIGIN);
  assert.equal(get('https://mac-mac-sg.github.io').headers.get('Access-Control-Allow-Origin'), 'https://mac-mac-sg.github.io');
  assert.equal(get('https://boese.example').headers.get('Access-Control-Allow-Origin'), 'https://mac-mac-sg.github.io');
  assert.equal(get(null).headers.get('Access-Control-Allow-Origin'), 'https://mac-mac-sg.github.io');
  assert.match(get(BETA_ORIGIN).headers.get('Vary'), /Origin/);
  // Schreibende Wege (Fan-Wahl, Push) erlauben weiter nur die echte Adresse.
  assert.equal(
    publicReadCors(
      Response.json({}),
      new Request('https://service.test/api/data', {method: 'POST', headers: {Origin: BETA_ORIGIN}})
    ).headers.get('Access-Control-Allow-Origin'),
    null
  );
});

test('Push-Mitteilungen: eigenes Statusleisten-Symbol mit Transparenz, App-Symbol in der Meldung', () => {
  const sw = readFileSync('src/kadetten/sw.js', 'utf8');
  assert.match(sw, /icon: new URL\('assets\/icon-192\.png', scope\)/);
  assert.match(sw, /badge: new URL\('assets\/badge-96\.png', scope\)/);
  const png = readFileSync('src/kadetten/assets/badge-96.png');
  assert.equal(png.readUInt32BE(16), 96, 'Breite 96 px');
  assert.equal(png.readUInt32BE(20), 96, 'Höhe 96 px');
  assert.equal(png[25], 6, 'RGBA: Android nutzt nur den Alphakanal, ein deckendes Bild wäre ein weisses Quadrat');
});
