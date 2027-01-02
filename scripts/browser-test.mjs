// Browser-Test der Bedienung (nach `npm run build:pages`): Navigation, Filter, Lieblingsspieler, Tipp, Quiz, Sammelkarten
// (abholen, Fächer, Umdrehen), Geschichten mit Zeitsteuerung, Pause und «Bewegung reduzieren», Tickets-Marke.
// Die App läuft aus dist/client in echtem Chromium. Der Datendienst wird mit server/seed.json nachgebildet, das Datum ist fest.
// Aufruf: npm run test:browser (Playwright-Browser einmalig mit `npx playwright install chromium`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright';

const root = path.resolve('dist/client');
const NOW = new Date('2026-11-19T07:00:00+01:00');
const CHAMBERY = 'extra-ehl-20261124-kadetten-chambery';
const TICKET = 'https://www.ticketmaster.ch/event/kadetten-vs-chambery-tickets/761426654';
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json'
};

const data = JSON.parse(fs.readFileSync('server/seed.json', 'utf8'));
data.games = data.games.map(g => (g.id === CHAMBERY ? {...g, tickets: TICKET} : g));
// Spielerwerte für das Profil von Nr. 10 (das Regel-Blatt hängt an den Strafen-Werten).
data.playerSeason = {
  players: {
    10: {
      shvPlayerId: 1,
      games: 8,
      goals: 31,
      fieldGoals: 22,
      sevenMeterGoals: 9,
      goalsPerGame: 3.9,
      yellowCards: 1,
      twoMinutes: 2,
      disqualifications: 0
    }
  }
};
// Fanshop-Katalog (Auszug aus der Store-API der Kadetten-Seite).
// Highlights-Video zum Heimspiel gegen Thun (YouTube selbst ist im Test gesperrt).
data.youtube = {ok: true, videos: [], highlights: {508342: {id: 'UffmrhL8d3s', title: 'Highlights', published: '2026-08-30T12:00:00Z'}}};
data.shop = JSON.parse(fs.readFileSync('tests/fixtures/shop.json', 'utf8'));
data.checkedAt = NOW.toISOString();
data.status = Object.fromEntries(['games', 'table', 'news', 'players'].map(k => [k, {ok: true, updatedAt: NOW.toISOString()}]));

const server = http.createServer((req, res) => {
  try {
    const pathname = new URL(req.url, 'http://local').pathname;
    const file = path.resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    assert.ok(file.startsWith(root + path.sep));
    res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream'});
    res.end(fs.readFileSync(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});

/** Neue Seite mit festem Datum, nachgebildetem Datendienst und gesperrtem Netz; storage füllt den Gerätespeicher. */
async function open(hash, {storage = {}, reduced = false, live = null, extraGames = [], games = null, now = NOW} = {}) {
  const context = await browser.newContext({
    viewport: {width: 390, height: 844},
    serviceWorkers: 'block',
    reducedMotion: reduced ? 'reduce' : 'no-preference'
  });
  await context.clock.setFixedTime(now);
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
  await context.route('**/api/**', route => {
    const json = route.request().url().includes('/api/data')
      ? games || extraGames.length
        ? {...data, games: [...(games || data.games), ...extraGames]}
        : data
      : {};
    return route.fulfill({json, headers: {'access-control-allow-origin': '*'}});
  });
  if (live) await context.route(/\/api\/live/, route => route.fulfill({json: live, headers: {'access-control-allow-origin': '*'}}));
  await context.addInitScript(values => {
    localStorage.setItem('v2:app-welcome', '1');
    for (const [k, v] of Object.entries(values)) localStorage.setItem(k, JSON.stringify(v));
  }, storage);
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(origin + '/#' + hash);
  await page.waitForSelector('#app main');
  page.close = () => context.close();
  return page;
}
const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const step = page => page.getAttribute('.rb', 'data-rb-step').then(Number);
const hash = page => page.evaluate(() => location.hash);

const tests = [];
// BROWSER_TEST=<Teil des Namens> führt nur passende Tests aus (zum Eingrenzen eines Fehlers).
const only = process.env.BROWSER_TEST;
const test = (name, fn) => (!only || name.includes(only)) && tests.push({name, fn});

test('Titelseite: fünf Tabs, Spieltagskarte mit Tickets-Marke als eigener Link', async () => {
  const page = await open('/');
  assert.deepEqual(await page.locator('nav.nav a').allTextContents(), ['Start', 'Spiele', 'Tabelle', 'Kader', 'Ich']);
  const marke = page.locator('.plate a.pill.tk');
  assert.equal(await marke.getAttribute('href'), TICKET);
  assert.equal(await marke.getAttribute('target'), '_blank');
  assert.equal(await page.locator('.plate a a').count(), 0, 'kein Link im Link');
  await page.locator('.plate-link').click();
  assert.equal(await hash(page), '#/spiel/' + CHAMBERY, 'die Karte führt zur Vorschau');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Schmale Handys (320 px): keine Seite lässt sich seitlich schieben', async () => {
  const page = await open('/');
  await page.setViewportSize({width: 320, height: 640});
  for (const route of [
    '',
    'news',
    'saison',
    'statistik',
    'statistik/spieler',
    'team',
    'team/10',
    'verein/geschichte',
    'ich',
    'ich/einstellungen',
    'sammlung',
    'shop'
  ]) {
    await page.evaluate(h => (location.hash = '#/' + h), route);
    await page.waitForTimeout(250);
    if (route === 'statistik/spieler') await page.waitForSelector('.tbl-scroll.edge table');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, `#/${route}: ${over} px zu breit`);
    if (route === 'ich/einstellungen') {
      const cut = await page.evaluate(() => {
        const title = document.querySelector('h1.band-t');
        return title.scrollWidth - title.clientWidth;
      });
      assert.ok(cut <= 0, `Titel «Einstellungen»: ${cut} px abgeschnitten`);
    }
  }
  await page.close();
});

test('Navigation: Tab «Ich» und Wissen in Mein Bereich', async () => {
  const page = await open('/');
  await page.click('nav.nav a[href="#/ich"]');
  await page.waitForSelector('h1:has-text("Mein Bereich")');
  assert.equal(await page.locator('nav.nav a.on').getAttribute('href'), '#/ich');
  await page.click('[aria-labelledby="m-wissen"] a[href="#/wissen/aufstellungen"]');
  assert.equal(await hash(page), '#/wissen/aufstellungen');
  await page.waitForSelector('nav.seg'); // Kapitel-Reiter: der Wissensbereich ist geladen
  assert.equal(await page.locator('.band-sub a.back').getAttribute('href'), '#/ich');
  assert.deepEqual(page.errors, []);
  await page.close();
});

// «Zurück» führt immer in die übergeordnete Menüstruktur, nicht durch die zuletzt besuchten Ansichten.
// Angekommen ist eine Ansicht erst, wenn die App ihren Verlaufseintrag übernommen hat: Die Adresse wechselt sofort,
// das hashchange-Ereignis folgt später. Wer vorher «Zurück» drückt, überholt die App.
const settled = (page, expected) =>
  page.waitForFunction(
    h => (location.hash === h || (h === '#/' && (location.hash === '' || location.hash === '#'))) && Boolean(history.state?.kadettenEntry),
    expected,
    {timeout: 5000}
  );
const back = async (page, expected) => {
  await page.goBack();
  await settled(page, expected);
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => location.hash || '#/'), expected);
};

test('Zurück: von jedem Hauptreiter zum Start, aus Unteransichten zur übergeordneten Ansicht', async () => {
  const page = await open('/');
  // Hauptreiter untereinander ersetzen den Eintrag: ein Zurück genügt bis zum Start.
  for (const tab of ['#/saison', '#/statistik', '#/team', '#/ich']) {
    await page.click(`nav.nav a[href="${tab}"]`);
    await settled(page, tab);
  }
  await back(page, '#/');
  // Kader → Spielerprofil → Zurück-Link im Profil → Zurück: nicht wieder ins Profil, sondern zum Start.
  await page.click('nav.nav a[href="#/team"]');
  await settled(page, '#/team');
  await page.locator('a[href^="#/team/"]').first().click();
  await page.waitForFunction(() => /^#\/team\/\d+$/.test(location.hash));
  await page.click('.band a.back');
  await settled(page, '#/team');
  await back(page, '#/');
  // Spielplan → Spiel: Zurück führt zum Spielplan.
  await page.click('nav.nav a[href="#/saison"]');
  await settled(page, '#/saison');
  await page.goto(origin + '/#/spiel/508363/bericht');
  await page.waitForSelector('.plate-sec');
  await back(page, '#/saison');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Zurück: Spiel von der Titelseite, dann Hauptreiter «Kader» führt zum Start, nicht zurück ins Spiel', async () => {
  const page = await open('/');
  await page.locator('.plate-link').click();
  await page.waitForFunction(() => location.hash.startsWith('#/spiel/'));
  await page.click('nav.nav a[href="#/team"]');
  await settled(page, '#/team');
  await back(page, '#/');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Zurück: Direktaufruf einer Unteransicht (Mitteilung) führt über die Menüstruktur statt aus der App', async () => {
  const page = await open('/spiel/508363/bericht');
  await page.waitForSelector('.plate-sec');
  await back(page, '#/saison');
  await back(page, '#/');
  const einstellungen = await open('/ich/einstellungen');
  await back(einstellungen, '#/ich');
  await back(einstellungen, '#/');
  assert.deepEqual(page.errors, []);
  await page.close();
  await einstellungen.close();
});

test('Startseite: Saisonstreifen mit Finger und Pfeiltasten, «Tippen» springt zum Tipp', async () => {
  const page = await open('/');
  const strip = page.locator('[data-season]'),
    foot = page.locator('[data-season-foot]'),
    value = () => strip.getAttribute('aria-valuenow').then(Number);
  assert.match(await foot.textContent(), /Siege/);
  // Der Streifen kann auf kleinen Bildschirmen unter der festen Navigation beginnen: zuerst in die Mitte rollen.
  await strip.evaluate(el => {
    el.scrollIntoView({block: 'center', behavior: 'instant'});
  });
  const start = await value(),
    box = await strip.boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 12, box.y + 34, {steps: 8});
  await page.mouse.up();
  assert.equal(await value(), 1, 'nach links gestrichen: erstes Spiel');
  const first = await foot.locator('a').getAttribute('href');
  await strip.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await value(), 2);
  assert.notEqual(await foot.locator('a').getAttribute('href'), first);
  assert.equal(await strip.evaluate(el => el === document.activeElement), true, 'Fokus bleibt auf dem Streifen');
  await page.keyboard.press('Escape');
  assert.equal(await value(), start);
  assert.match(await foot.textContent(), /Siege/);
  await page.click('[data-to-tip]');
  await page.waitForFunction(() => {
    const box = document.querySelector('[id^="tip-"]')?.getBoundingClientRect();
    return box && box.top > 0 && box.bottom < innerHeight - 84;
  });
  // Auf der Spielseite selbst rollt «Tippen» ohne Seitenwechsel zum Tipp.
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.glassbar a[data-to-tip]').click();
  const tip = await page.locator('[id^="tip-"]').first().boundingBox();
  assert.ok(tip.y > 0 && tip.y < 700, 'Tipp im Bild: ' + tip.y);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Geschichte: Jahresstrahl springt zum Kapitel, bleibt stehen und wandert beim Scrollen mit', async () => {
  for (const height of [844, 600]) {
    const page = await open('/verein/geschichte', {reduced: true});
    await page.setViewportSize({width: 390, height});
    const current = () => page.locator('.rail [aria-current]').textContent();
    assert.equal(await current(), '1791');
    await page.locator('.rail [data-chapter="2011-cl"]').click();
    await page.waitForFunction(() => document.querySelector('.rail [aria-current]').textContent === '2011');
    const box = await page.evaluate(() => {
      const top = s => Math.round(document.querySelector(s).getBoundingClientRect().top);
      return {chapter: top('[data-chapter-at="2011-cl"]'), rail: top('.rail'), focus: document.activeElement.dataset.chapterTitle};
    });
    assert.ok(box.chapter >= 0 && box.chapter < 40, `Kapitel oben: ${box.chapter}`);
    assert.ok(box.rail >= 0 && box.rail < 40, `Strahl bleibt stehen: ${box.rail}`);
    assert.equal(box.focus, '2011-cl');
    await page.evaluate(() => document.querySelector('[data-chapter-at="today"]').scrollIntoView());
    await page.waitForFunction(() => document.querySelector('.rail [aria-current]').textContent === '2027');
    const seen = await page.evaluate(() => {
      const b = document.querySelector('.rail [aria-current]').getBoundingClientRect();
      return b.top >= 0 && b.bottom <= document.querySelector('.nav').getBoundingClientRect().top;
    });
    assert.ok(seen, 'aktuelles Jahr ist im Strahl sichtbar');
    assert.deepEqual(page.errors, []);
    await page.close();
  }
});

test('Darstellung und Filter-Chips', async () => {
  const page = await open('/ich/einstellungen');
  await page.click('[data-theme-choice="dark"]');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  assert.equal(await page.evaluate(() => localStorage.getItem('v2:app-theme')), 'dark');
  await page.goto(origin + '/#/saison');
  await page.waitForSelector('[data-ui="comp:EHL"]');
  await page.click('[data-ui="comp:EHL"]');
  assert.equal(await page.getAttribute('[data-ui="comp:EHL"]', 'aria-pressed'), 'true');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Kleines Handy (320 px): Teamnamen ganz, Teamvergleich im Rand, Spielertabelle ohne Wischen', async () => {
  for (const name of [null, 'Pfadi Winterthur', 'SG BBM Bietigheim', 'HC Kriens-Luzern']) {
    const games = data.games.map(g => (name && g.id === '508342' ? {...g, away: name} : g));
    const page = await open('/spiel/508342', {games});
    await page.setViewportSize({width: 320, height: 700});
    await page.evaluate(() => document.fonts.ready);
    if (!name) await page.waitForSelector('.tbl-scroll'); // Der Spielbericht wird nachgeladen
    const found = await page.evaluate(() => {
      const box = node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      };
      const problems = [];
      for (const line of document.querySelectorAll('.plate-m'))
        if (
          box(line).right > document.querySelector('.plate').getBoundingClientRect().right - 8 ||
          getComputedStyle(line).hyphens === 'auto'
        )
          problems.push('Name ragt hinaus: ' + line.textContent.trim());
      for (const row of document.querySelectorAll('.cmp.skala')) {
        const label = row.querySelector('.bar > span'),
          mark = label.querySelector('.nb');
        if (box(row.lastElementChild).right > row.getBoundingClientRect().right + 1) problems.push('Zahl im Rand: ' + label.textContent);
        if (mark && mark.querySelector('.rule').getBoundingClientRect().top > box(mark.firstChild).bottom)
          problems.push('«?» allein: ' + label.textContent);
      }
      for (const table of document.querySelectorAll('.tbl-scroll'))
        if (table.scrollWidth > table.clientWidth) problems.push('Tabelle breiter als die Karte');
      return {problems, rows: document.querySelectorAll('.cmp.skala').length, tables: document.querySelectorAll('.tbl-scroll').length};
    });
    assert.deepEqual(found.problems, [], name || 'Wacker Thun');
    if (!name) assert.ok(found.rows > 5 && found.tables, 'Teamvergleich und Spielertabelle sind da');
    await page.close();
  }
});

test('Start und Spielseite: Seitentitel, Resultat als Wort, Balken in einer Flucht, Legende getrennt von den Spielinfos', async () => {
  let page = await open('/');
  assert.equal(await page.title(), 'Start · Kadetten');
  await page.setViewportSize({width: 320, height: 700});
  const cut = await page.locator('.hs-r small').evaluate(el => el.scrollWidth - el.clientWidth);
  assert.ok(cut <= 0, 'Letzter Match: Angaben bei 320 px nicht gekürzt');
  await page.close();

  page = await open('/spiel/' + CHAMBERY);
  const bars = await page
    .locator('.vg-bar')
    .evaluateAll(list => list.map(el => [Math.round(el.getBoundingClientRect().left), Math.round(el.getBoundingClientRect().right)]));
  assert.equal(bars.length, 2);
  assert.deepEqual(bars[0], bars[1], 'Kadetten gegen …: beide Balken gleich breit');
  await page.close();

  page = await open('/spiel/508342');
  assert.equal(await page.locator('.plate-k').first().textContent(), 'Sieg');
  await page.locator('.tbl-legend').waitFor(); // Der Spielbericht wird nachgeladen
  const notes = await page.locator('[aria-labelledby="g-spieler"] p.fine').allTextContents();
  assert.match(notes[0], /Tore\/W = Tore\/Würfe/);
  assert.doesNotMatch(notes[0], /Zuschauer|Schiedsrichter|Quelle/);
  assert.match(notes[1], /^618 Zuschauer · Schiedsrichter: /);
  assert.match(notes[2], /^Quelle: /);
  await page.close();

  // Gleichstand: überall «Unentschieden», und die Marke passt auch bei 320 px in die Karte
  const last = data.games.filter(g => g.score && g.date < '2026-11-19').sort((a, b) => b.date.localeCompare(a.date))[0];
  page = await open('/', {games: data.games.map(g => (g.id === last.id ? {...g, score: [30, 30]} : g))});
  await page.setViewportSize({width: 320, height: 700});
  const tag = page.locator('[aria-labelledby="j-last"] .tag-ink, .tag-ink.sm').first();
  assert.equal(await tag.textContent(), 'Unentschieden');
  assert.ok(await tag.evaluate(el => el.getBoundingClientRect().right <= el.closest('.card').getBoundingClientRect().right - 8));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.goto(origin + '/#/spiel/' + last.id);
  await page.waitForSelector('.plate-n');
  assert.equal(await page.locator('.plate-k').first().textContent(), 'Unentschieden');
  await page.close();
});

test('Spielerwahl: Ein Fehler beim Speichern bleibt sichtbar, danach Quittung mit Namen und Ergebnis mit Sieger', async () => {
  const names = ['Nikos Sarlos', 'Frederik Tilsted', 'Dimitrij Küttel', 'Patrik Martinovic', 'Luka Maros', 'Josip Perić', 'Lucas Meister'];
  const candidates = names.map((name, i) => ({id: String(i + 1), name, goals: 8 - i}));
  const status = {open: true, opensAt: NOW - 1e6, closesAt: NOW.getTime() + 3e6, candidates, total: 0, counts: {}};
  let answer = 'offline',
    posts = 0;
  const page = await open('/');
  await page.context().route('**/api/app/votes/**', route => {
    const headers = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'};
    if (route.request().method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    if (route.request().method() !== 'POST') return route.fulfill({json: status, headers});
    posts++;
    if (answer === 'offline') return route.abort();
    if (answer === 'voll') return route.fulfill({status: 503, json: {error: 'Die Fan-Wahl ist gerade nicht erreichbar.'}, headers});
    return route.fulfill({json: {ok: true, voted: '4'}, headers});
  });
  await page.setViewportSize({width: 320, height: 568});
  await page.goto(origin + '/#/spiel/508342/wahl');
  await page.locator('.vote-rest summary').click();
  const pick = page.locator('.vote-player', {hasText: 'Martinovic'});
  await pick.evaluate(el => el.scrollIntoView({block: 'center'}));
  await pick.click();
  const before = await page.evaluate(() => scrollY);
  assert.ok(before > 0);
  for (const [mode, text] of [
    ['offline', /^Keine Verbindung\. Deine Stimme ist noch nicht bestätigt/],
    ['voll', /^Die Fan-Wahl ist gerade nicht erreichbar/]
  ]) {
    answer = mode;
    await page.locator('[data-vote-confirm]').click();
    await page.locator('.vote-error', {hasText: text}).waitFor();
    await page.waitForTimeout(300); // Der Stand der Wahl wird im Hintergrund neu geladen
    const seen = await page.evaluate(() => {
      const box = document.querySelector('.vote-error').getBoundingClientRect(),
        nav = document.querySelector('.nav').getBoundingClientRect();
      return {inView: box.top >= 0 && box.bottom <= nav.top, open: document.querySelector('.vote-rest').open, y: scrollY};
    });
    assert.ok(seen.inView, mode + ': Meldung im sichtbaren Bereich');
    assert.ok(seen.open, mode + ': Liste bleibt offen');
    assert.ok(Math.abs(seen.y - before) <= 2, `${mode}: Seite springt nicht (${before} → ${seen.y})`);
    assert.equal(await page.locator('.vote-player.selected').count(), 1, mode + ': Auswahl bleibt');
  }
  answer = 'ok';
  await page.locator('[data-vote-confirm]').click();
  await page.locator('.vote-done').waitFor();
  assert.match(await page.locator('.vote-done').textContent(), /Deine Stimme ist gespeichert.*Martinovic/);
  assert.equal(await page.getByText('gespeichert').count(), 1, 'Bestätigung steht nur einmal da');
  assert.equal(posts, 3);
  assert.deepEqual(page.errors, []);

  Object.assign(status, {open: false, total: 10, counts: {1: 6, 4: 4}});
  await page.reload();
  await page.locator('.vote .won').waitFor();
  assert.equal(await page.locator('#g-vote').textContent(), 'Das Ergebnis');
  assert.match(await page.locator('.vote .won').textContent(), /Nikos Sarlos\s*Spieler des Matchs/);
  assert.match(await page.locator('.vote .mine').textContent(), /Martinovic\s*Deine Stimme/);
  const inset = await page.evaluate(
    () =>
      document.querySelector('.vote .won .t').getBoundingClientRect().left -
      document.querySelector('.card.vote').getBoundingClientRect().left
  );
  assert.ok(inset >= 16, 'Namen stehen nicht am Kartenrand');
  const gap = await page.evaluate(
    () =>
      document.querySelector('.card.vote').getBoundingClientRect().right -
      document.querySelector('.vote .mine').getBoundingClientRect().right
  );
  assert.ok(gap <= 2, 'Eigene Zeile reicht bis zum Kartenrand: ' + gap);
  await page.close();
});

test('Kader, Spielerwahl und Tabelle auf schmalen Handys: Namen ganz, Saisonkurve lesbar, Filter gross genug', async () => {
  // Wörter, die auf mehr als einer Zeile stehen (ohne Trennstelle am Bindestrich)
  const broken = (page, selector) =>
    page.locator(selector).evaluateAll(list =>
      list.flatMap(el => {
        const out = [],
          walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node; (node = walk.nextNode()); )
          for (const m of node.data.matchAll(/[\p{L}.']+/gu)) {
            const range = document.createRange();
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            if (new Set([...range.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top))).size > 1) out.push(m[0]);
          }
        return out;
      })
    );
  const names = [
    'Nikos Sarlos',
    'Frederik Tilsted',
    'Odinn Ríkharðsson',
    'Patrik Martinovic',
    'Mathieu Seravalli',
    'Ariel Pietrasik',
    'Zoran Markovic'
  ];
  const status = {
    open: true,
    closesAt: null,
    candidates: names.map((name, i) => ({id: String(i + 1), name, goals: 9 - i})),
    total: 0,
    counts: {}
  };
  const page = await open('/team');
  await page.context().route('**/api/app/votes/**', route => route.fulfill({json: status, headers: {'access-control-allow-origin': '*'}}));
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({width, height: 740});
    await page.goto(origin + '/#/team');
    await page.locator('.pc').first().waitFor();
    assert.deepEqual(await broken(page, '.pc .nm'), [], `Kader bei ${width} px`);
    await page.goto(origin + '/#/spiel/508342/wahl');
    await page.locator('.vote-player').first().waitFor();
    await page.locator('.vote-rest').evaluate(el => (el.open = true));
    assert.deepEqual(await broken(page, '.vote-player .t'), [], `Spielerwahl bei ${width} px`);
    await page.goto(origin + '/#/saison/tabellen');
    await page.locator('.season + .chart-axis').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const box = el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect();
        },
        [start, middle, end] = [...document.querySelectorAll('.season + .chart-axis > span')].map(box),
        apart = (a, b) => a.right + 4 <= b.left || b.right + 4 <= a.left || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
      return {
        axis: apart(start, middle) && apart(middle, end),
        gap:
          document.querySelector('.facts3 + .fine').getBoundingClientRect().top -
          document.querySelector('.facts3').getBoundingClientRect().bottom,
        chip: Math.min(...[...document.querySelectorAll('.chip')].map(c => c.getBoundingClientRect().height)),
        diff: [...document.querySelectorAll('.tbl-real td.d')].map(td => td.textContent).join(' ')
      };
    });
    assert.ok(r.axis, `Saisonkurve bei ${width} px: Beschriftungen getrennt`);
    assert.ok(r.gap >= 12, 'Abstand unter den Kennzahlen');
    assert.ok(r.chip >= 44, 'Filter mindestens 44 px');
    assert.match(r.diff, /−\d/);
    assert.doesNotMatch(r.diff, /-\d/);
  }
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Laute Momente: Sieg als Plakat, Niederlage ruhig, Startseite leuchtet nach dem Sieg, Karten auf dunkler Bühne', async () => {
  const last = data.games.filter(g => g.score && g.date < '2026-11-19').sort((a, b) => b.date.localeCompare(a.date))[0];
  const evening = new Date(Date.parse(last.date + 'T20:45:00+02:00'));
  let page = await open('/', {now: evening});
  assert.match(await page.locator('.ev.win').textContent(), /Eben beendet[\s\S]*Sieg!/);
  assert.equal(await page.locator('.ev').count(), 1, 'nur ein lauter Platz');
  await page.locator('.ev.win .ev-b').click();
  await page.waitForSelector('.rb-slide');
  assert.ok(await page.locator('.rb.rb-or').count(), 'Sieg beginnt orange');
  assert.deepEqual(page.errors, []);
  await page.close();

  page = await open('/spiel/508342/kurz', {games: data.games.map(g => (g.id === '508342' ? {...g, score: [28, 35]} : g))});
  await page.waitForSelector('.rb-slide');
  assert.ok(await page.locator('.rb.rb-bk').count(), 'Niederlage beginnt dunkel');
  assert.equal(await page.locator('.rb-burst, .rb-confetti, .rb-stamp, .rb-poster').count(), 0, 'ohne Schmuck');
  await page.close();

  page = await open('/ich');
  await page.getByText('Karten abholen').first().click();
  await page.locator('.fan.stage').waitFor();
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(20, 20, 21)', 'dunkle Bühne');
  const frames = await page
    .locator('.fan-c')
    .evaluateAll(list => list.map(el => ((el.className = el.className.replace(/r-\w+/, 'r-legende')), getComputedStyle(el).boxShadow)));
  assert.ok(
    frames.every(f => f === 'none'),
    'verdeckte Legenden verraten sich nicht'
  );
  await page.locator('a.btn.pri').click();
  await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor !== 'rgb(20, 20, 21)');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Resultat teilen: Sieg auf Orange, Niederlage ohne orange Fläche, Format 1080 × 1920', async () => {
  for (const [score, loud] of [
    [[42, 35], true],
    [[28, 35], false]
  ]) {
    const page = await open('/spiel/508342/bericht', {games: data.games.map(g => (g.id === '508342' ? {...g, score} : g))});
    const wait = page.waitForEvent('download');
    await page.locator('[data-share-image="508342"]').first().click();
    const file = fs.readFileSync(await (await wait).path()).toString('base64');
    const image = await page
      .evaluate(async base64 => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], {type: 'image/png'}));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height),
          ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        return {size: [bitmap.width, bitmap.height], top: [...ctx.getImageData(1000, 120, 1, 1).data]};
      }, file)
      .catch(error => assert.fail(String(error)));
    assert.deepEqual(image.size, [1080, 1920]);
    const [red, , blue] = image.top;
    assert.equal(red - blue > 150, loud, loud ? 'Sieg: oben orange' : 'Niederlage: oben dunkel');
    assert.deepEqual(page.errors, []);
    await page.close();
  }
});

test('Lieblingsspieler, Tipp und «Ich war in der Halle»', async () => {
  const page = await open('/team/10');
  await page.click('[data-favourite="10"]');
  assert.equal(await stored(page, 'v2:app-favourite'), 10);
  await page.goto(origin + '/#/spiel/' + CHAMBERY);
  await page.waitForSelector('[data-tip]');
  await page.locator('[data-tip]').first().click();
  assert.ok(Object.keys(await stored(page, 'v2:app-tips')).includes(CHAMBERY), 'Tipp gespeichert');
  await page.goto(origin + '/#/spiel/508363/bericht');
  await page.click('[data-my-game]');
  assert.deepEqual(await stored(page, 'v2:app-my-games'), ['508363']);
  assert.equal(await page.getAttribute('[data-my-game]', 'aria-pressed'), 'true');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Quiz der Woche: drei Fragen, Ergebnis, gespeichert', async () => {
  const page = await open('/quiz');
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector('[data-quiz]');
    await page.locator('[data-quiz]').first().click();
  }
  await page.waitForSelector('.quiz-card.result');
  const saved = Object.values(await stored(page, 'v2:app-quiz'));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].length, 3);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Sammelkarten: abholen, Fächer aufdecken und wischen, Kartenansicht', async () => {
  const page = await open('/ich');
  await page.click('[data-claim]');
  await page.waitForSelector('.fan-c');
  assert.equal(await hash(page), '#/sammlung/neu');
  const count = await page.locator('.fan-c').count();
  assert.ok(count >= 2);
  // Der Fächer steht mittig: Die Kartenzahl muss bei den Karten ankommen (früher verschob eine registrierte --n alles nach rechts).
  // Erst messen, wenn die Karten fertig ausgeteilt sind (Animation und Übergang je Karte, zeitversetzt).
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.fan-c')].every(c => c.getAnimations().every(a => a.playState === 'finished'))
  );
  const lage = await page.evaluate(() => {
    const fan = document.querySelector('.fan').getBoundingClientRect();
    const cards = [...document.querySelectorAll('.fan-c')].map(c => c.getBoundingClientRect());
    const links = Math.min(...cards.map(r => r.left)) - fan.left,
      rechts = fan.right - Math.max(...cards.map(r => r.right));
    return {links, rechts, n: getComputedStyle(document.querySelector('.fan-c')).getPropertyValue('--fan-n').trim()};
  });
  assert.equal(lage.n, String(count), 'Kartenzahl kommt bei den Karten an');
  assert.ok(
    Math.abs(lage.links - lage.rechts) < 40,
    `Fächer mittig (links ${Math.round(lage.links)} px, rechts ${Math.round(lage.rechts)} px)`
  );
  await page.click('[data-reveal-all]');
  await page.waitForFunction(n => document.querySelectorAll('.fan-c.is-open').length === n, count);
  const before = await page.locator('.fan-c.is-top').getAttribute('data-reveal');
  // In einem Schritt messen: boundingBox() liefert nichts, wenn die Seite dazwischen neu gezeichnet wird.
  const box = await page.evaluate(() => document.querySelector('.fan').getBoundingClientRect().toJSON());
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, {steps: 6});
  await page.mouse.up();
  await page.waitForFunction(b => document.querySelector('.fan-c.is-top')?.dataset.reveal !== b, before);
  const top = page.locator('.fan-c.is-top');
  const id = await top.getAttribute('data-reveal');
  await page.waitForTimeout(500); // ein Klick direkt nach dem Wischen wird absichtlich ignoriert
  await top.click();
  assert.equal(await hash(page), '#/sammlung/' + id, 'die vorderste Karte öffnet ihre Ansicht');
  assert.equal(await page.locator('.rb-big').count(), 0);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Karte umdrehen: Querkarte, Antippen, Enter-Taste', async () => {
  const page = await open('/sammlung/m-2005', {storage: {'v2:app-cards': {cards: {'m-2005': 1}, claimed: ['willkommen']}}});
  const karte = page.locator('[data-flipcard]');
  assert.ok((await karte.getAttribute('class')).includes('quer'), 'Titelkarten stehen quer');
  await karte.click();
  assert.ok((await karte.getAttribute('class')).includes('is-back'));
  assert.equal(await karte.getAttribute('aria-pressed'), 'true');
  await karte.focus();
  await page.keyboard.press('Enter');
  assert.ok(!(await karte.getAttribute('class')).includes('is-back'));
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Wissen: wird beim Öffnen nachgeladen, Aufstellungen als Übersicht mit Detail und Zurück, Regel-Blatt', async () => {
  const page = await open('/wissen/aufstellungen');
  await page.waitForSelector('.wk-cmp .wk-mini', {timeout: 8000});
  // Umschalten Abwehr/Angriff ersetzt den Eintrag; ein Tipp auf ein Mini-Bild öffnet das Detail, Zurück führt zur Übersicht.
  await page.click('nav.chips a[href="#/wissen/aufstellungen/angriff"]');
  await settled(page, '#/wissen/aufstellungen/angriff');
  await page.click('.wk-mini[href="#/wissen/aufstellungen/angriff-7-6"]');
  await settled(page, '#/wissen/aufstellungen/angriff-7-6');
  await page.waitForSelector('h1:has-text("Sieben gegen Sechs")');
  await back(page, '#/wissen/aufstellungen/angriff');
  await page.waitForSelector('.wk-mini[href="#/wissen/aufstellungen/angriff-7-6"]');
  await page.goto(origin + '/#/wissen/regeln/7m');
  await page.waitForSelector('h1:has-text("Siebenmeter")');
  // Regel-Blatt: «?» bei den Spielerwerten im Kader-Profil (laden das Wissen bei Bedarf nach)
  await page.goto(origin + '/#/team/10');
  const frage = page.locator('[data-rule]').first();
  await frage.waitFor();
  await frage.click();
  await page.waitForSelector('dialog#rule-dialog[open]');
  assert.ok(await page.locator('#rule-dialog h2').textContent());
  await page.click('#rule-dialog button[data-close]');
  assert.equal(await page.locator('dialog#rule-dialog[open]').count(), 0);
  assert.deepEqual(page.errors, []);
  await page.close();
});

const GESCHICHTE = {'v2:app-my-games': ['508363'], 'v2:app-tips': {508363: [33, 29]}};

test('Spiel-Story: 5 Sekunden je Karte, Pause per Knopf und Halten, von Hand weiter', async () => {
  const page = await open('/spiel/508363/kurz', {storage: GESCHICHTE});
  await page.waitForSelector('.rb');
  assert.equal(await step(page), 0);
  assert.equal(await page.getAttribute('.rb-slide', 'aria-live'), 'off', 'automatische Wechsel werden nicht vorgelesen');
  await page.waitForFunction(() => document.querySelector('.rb')?.dataset.rbStep === '1', null, {timeout: 8000});
  await page.click('[data-rb-pause]');
  assert.equal(await page.getAttribute('[data-rb-pause]', 'aria-label'), 'Weiter');
  await page.waitForTimeout(5600);
  assert.equal(await step(page), 1, 'Pause hält an');
  await page.click('[data-rb-pause]');
  await page.mouse.move(200, 420);
  await page.mouse.down();
  await page.waitForTimeout(5600);
  assert.equal(await step(page), 1, 'Halten pausiert');
  await page.mouse.up();
  await page.keyboard.press('ArrowRight');
  assert.equal(await step(page), 2);
  assert.equal(await page.getAttribute('.rb-slide', 'aria-live'), 'polite', 'Wechsel von Hand werden vorgelesen');
  await page.click('.rb-close');
  assert.equal(await hash(page), '#/spiel/508363/bericht');
  assert.deepEqual(page.errors, []);
  await page.close();
});

// Spielbericht zum Spiel gegen Pfadi mit Rückennummer des besten Werfers (für sein Foto auf der ersten Karte).
const BERICHT = Object.values(JSON.parse(fs.readFileSync('src/kadetten/data/game-reports.json', 'utf8')).reports).find(
  r => String(r.gameId) === '508363'
);
BERICHT.teams[0].players.find(p => p.name.startsWith('RÍKHARÐSSON')).number = 6;

test('Gestaltung aus einem Guss: breite Knöpfe bündig mit den Karten, Titel im Kopfband frei von Knöpfen', async () => {
  for (const [hash, area] of [
    ['/ich', 'Mein Bereich'],
    ['/verein', 'Verein'],
    ['/team/vergleich', 'Spielervergleich'],
    ['/team/6', null],
    ['/warenkorb', 'Warenkorb'],
    ['/quiz', 'Quiz der Woche']
  ]) {
    const page = await open(hash);
    for (const width of [320, 390]) {
      await page.setViewportSize({width, height: 844});
      const r = await page.evaluate(() => {
        const box = el => el.getBoundingClientRect();
        const wide = [...document.querySelectorAll('.btn.wide')].map(el => {
          const outer = box(el.parentElement.closest('.card, .sec') || el.parentElement),
            b = box(el),
            pad = parseFloat(getComputedStyle(el.parentElement.closest('.card, .sec')).paddingLeft);
          return [Math.round(b.left - outer.left - pad), Math.round(outer.right - pad - b.right)];
        });
        const title = document.querySelector('.band-t');
        let hit = false;
        if (title) {
          const range = document.createRange();
          range.selectNodeContents(title);
          const t = range.getBoundingClientRect(),
            cap = t.top + t.height * 0.24; // Oberkante der Grossbuchstaben
          hit = [...document.querySelectorAll('.band .icb, .band .back')].some(
            k => box(k).bottom > cap + 1 && box(k).right > t.left && box(k).left < t.right
          );
        }
        return {title: title?.textContent, wide, hit, over: document.documentElement.scrollWidth - innerWidth};
      });
      if (area) assert.equal(r.title, area, hash);
      assert.ok(!r.hit, `${hash} bei ${width} px: Titel stösst an einen Knopf`);
      assert.ok(r.over <= 0, `${hash} bei ${width} px: Seite zu breit`);
      for (const [left, right] of r.wide)
        assert.equal(left, right, `${hash} bei ${width} px: breiter Knopf links ${left}, rechts ${right}`);
    }
    await page.close();
  }
});

test('Grosse Zahlen stehen überall kursiv in Barlow', async () => {
  const page = await open('/quiz');
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector('[data-quiz]');
    await page.locator('[data-quiz]').first().click();
  }
  await page.waitForSelector('.quiz-card.result');
  const falsch = [];
  let geprueft = 0;
  for (const hash of [
    '/',
    '/saison',
    '/statistik',
    '/team',
    '/team/6',
    '/team/vergleich',
    '/verein',
    '/verein/titel',
    '/verein/geschichte',
    '/quiz',
    '/ich',
    '/sammlung',
    '/shop',
    '/warenkorb'
  ]) {
    await page.goto(page.url().split('#')[0] + '#' + hash);
    await page.waitForSelector('main, .rb');
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const walk = document.createTreeWalker(document.querySelector('#app') || document.body, NodeFilter.SHOW_TEXT),
        out = {n: 0, bad: []};
      while (walk.nextNode()) {
        const text = walk.currentNode.textContent.trim(),
          el = walk.currentNode.parentElement,
          css = getComputedStyle(el);
        if (!/^[+–-]?\d[\d.:/’' ]*%?$/.test(text) || parseFloat(css.fontSize) < 22 || !el.getClientRects().length) continue;
        out.n++;
        if (css.fontStyle !== 'italic' || !css.fontFamily.includes('Barlow'))
          out.bad.push(`${el.tagName.toLowerCase()}.${el.className} «${text}»`);
      }
      return out;
    });
    geprueft += r.n;
    falsch.push(...r.bad.map(b => `${hash} ${b}`));
  }
  assert.ok(geprueft >= 10, `nur ${geprueft} Zahlen gefunden`);
  assert.deepEqual(falsch, []);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Rückblick auf der Startseite: Auftakt einmal, «Später», leuchtender Platz gleich hoch, nach dem Ansehen kurzer Link', async () => {
  const spiel = (id, date, away, score) => ({
    id,
    date,
    time: '18:00',
    home: 'Kadetten Schaffhausen',
    away,
    league: 'QHL',
    ...(score && {score})
  });
  const page = await open('/', {
    now: new Date('2026-12-28T10:00:00+01:00'),
    games: [
      spiel('p1', '2026-12-12', 'BSV Bern', [33, 27]),
      spiel('p2', '2026-12-19', 'Pfadi Winterthur', [31, 32]),
      spiel('p3', '2027-02-06', 'Wacker Thun')
    ],
    storage: {'v2:app-my-games': ['p1']}
  });
  await page.waitForSelector('.au');
  assert.equal(await page.evaluate(() => document.querySelector('nav.nav').inert), true, 'dahinter ist gesperrt');
  await page.waitForFunction(() => document.activeElement?.matches('.au'));
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844]
  ]) {
    await page.setViewportSize({width, height});
    assert.ok(
      await page.locator('.au').evaluate(el => el.scrollHeight <= el.clientHeight),
      `Auftakt ohne Scrollen bei ${width} × ${height}`
    );
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.au').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('nav.nav').inert), false);
  const hoehe = async selector => {
    const list = [];
    for (const width of [320, 390, 430, 700]) {
      await page.setViewportSize({width, height: 844});
      if (selector !== '.ev')
        assert.ok(await page.locator('[data-season-foot]').evaluate(el => el.scrollWidth <= el.clientWidth), `Zeile passt bei ${width} px`);
      list.push(await page.locator(selector).evaluate(el => Math.round(el.getBoundingClientRect().height)));
      assert.ok(
        (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0,
        `${selector} bei ${width} px zu breit`
      );
    }
    await page.setViewportSize({width: 390, height: 844});
    return list;
  };
  const vorher = await hoehe('.ev');
  await page.click('nav.nav a >> nth=1');
  await page.click('nav.nav a >> nth=0');
  await page.waitForSelector('.ev');
  assert.equal(await page.locator('.au').count(), 0, 'der Auftakt kommt nur einmal');
  await page.click('.ev');
  await page.waitForSelector('.rb');
  await page.click('.rb-close');
  await page.waitForSelector('[data-season]');
  assert.equal(await hash(page), '#/', 'zurück zur Startseite');
  assert.equal(await page.locator('.ev').count(), 0);
  assert.match(await page.locator('[data-season-foot]').textContent(), /Rückblick/);
  const nachher = await hoehe('.hs-c:has([data-season])');
  vorher.forEach((h, i) => assert.ok(Math.abs(h - nachher[i]) <= 2, `gleiche Höhe: ${vorher} / ${nachher}`));
  assert.deepEqual(page.errors, []);
  await page.close();
});

// Zeichnet auf, welche Karten einer Geschichte nacheinander erscheinen und welche davon neu eingeblendet werden.
const recordCards = page =>
  page.evaluate(() => {
    window.karten = [];
    const note = () => {
      const box = document.querySelector('.rb');
      const slide = box?.querySelector('.rb-slide');
      if (!slide || slide === window.letzte) return;
      window.letzte = slide;
      window.karten.push({look: box.classList[1], bewegt: getComputedStyle(slide).animationName !== 'none'});
    };
    new MutationObserver(note).observe(document.getElementById('app'), {childList: true, subtree: true});
    note();
  });

test('Rückblick blitzt nicht auf: neue Daten ohne Änderung lassen die Karte stehen', async () => {
  const page = await open('/ich', {storage: GESCHICHTE});
  await recordCards(page);
  await page.evaluate(() => (location.hash = '#/rueckblick'));
  await page.waitForSelector('.rb-slide');
  for (let i = 0; i < 3; i++) {
    const antwort = page.waitForResponse('**/api/data');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await antwort;
    await page.waitForTimeout(150);
  }
  assert.equal((await page.evaluate(() => window.karten)).length, 1, 'die Karte erscheint genau einmal');
  await page.click('[data-rb-pause]');
  const danach = await page.evaluate(() => window.karten);
  assert.deepEqual(
    danach.slice(1).filter(k => k.bewegt),
    [],
    'Pause blendet die Karte nicht neu ein'
  );
  await page.keyboard.press('ArrowRight');
  assert.equal((await page.evaluate(() => window.karten)).at(-1).bewegt, true, 'eine neue Karte wird eingeblendet');
  assert.deepEqual(page.errors, []);
  await page.close();
});

for (const [name, wait] of [
  ['schneller Bericht', 700],
  ['langsamer Bericht', 4000]
])
  test(`Spiel-Story blitzt nicht auf (${name}): die erste Karte erscheint einmal und behält ihr Aussehen`, async () => {
    const page = await open('/', {storage: GESCHICHTE});
    await page.route(/\/api\/(match-)?reports\//, async route => {
      await new Promise(resolve => setTimeout(resolve, wait));
      await route.fulfill({json: {report: BERICHT}, headers: {'access-control-allow-origin': '*'}}).catch(() => {});
    });
    await recordCards(page);
    await page.evaluate(() => (location.hash = '#/spiel/508363/kurz'));
    await page.waitForSelector('.rb');
    if (wait < 1000) assert.equal(await page.locator('.rb-wait').count(), 1, 'ruhiger Ladebildschirm statt halber Karte');
    await page.waitForSelector('.rb-slide', {timeout: 3500});
    await page.waitForTimeout(wait > 1000 ? 2600 : 900);
    const erste = await page.evaluate(() => window.karten);
    assert.equal(erste.filter(k => k.bewegt).length, 1, 'einmal eingeblendet');
    assert.equal(new Set(erste.map(k => k.look)).size, 1, 'kein Wechsel des Hintergrunds: ' + JSON.stringify(erste));
    if (wait < 1000) assert.equal(await page.locator('.rb-poster.bottom img').count(), 1, 'Siegerkarte mit Spielerfoto');
    assert.deepEqual(page.errors, []);
    await page.close();
  });

test('Saisonrückblick bei «Bewegung reduzieren»: keine Automatik, kein Pause-Knopf, Wechsel von Hand', async () => {
  const page = await open('/rueckblick', {storage: GESCHICHTE, reduced: true});
  await page.waitForSelector('.rb');
  assert.equal(await page.locator('[data-rb-pause]').count(), 0);
  await page.waitForTimeout(5800);
  assert.equal(await step(page), 0, 'bleibt stehen');
  await page.click('[data-rb="next"]', {position: {x: 100, y: 300}});
  assert.equal(await step(page), 1);
  const n = await page.locator('.rb-bars i').count();
  for (let i = 1; i < n; i++) await page.keyboard.press('ArrowRight');
  assert.equal(await page.getAttribute('.rb-slide', 'data-rb-id'), 'fan', 'letzte Karte: Fan-Typ');
  const wait = page.waitForEvent('download');
  await page.click('[data-rb-share]');
  const png = fs.readFileSync(await (await wait).path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920], 'Teilen-Bild im Story-Format');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Saisonrückblick auf kleinen Handys (320 × 568): keine Karte läuft unten oder seitlich aus dem Bild', async () => {
  const page = await open('/rueckblick', {storage: GESCHICHTE, reduced: true});
  await page.setViewportSize({width: 320, height: 568});
  await page.waitForSelector('.rb');
  const n = await page.locator('.rb-bars i').count();
  for (let i = 0; i < n; i++) {
    const out = await page.evaluate(() =>
      [...document.querySelectorAll('.rb-body > *, .rb-low > *, .rb-share')]
        .map(e => [e.className || e.tagName, e.getBoundingClientRect()])
        .filter(([, r]) => r.width && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1))
        .map(([name]) => name)
    );
    assert.deepEqual(out, [], 'Karte ' + (i + 1));
    if (i < n - 1) await page.keyboard.press('ArrowRight');
  }
  await page.close();
});

test('Ausgefallene Bilder: Wappen im Fanshop, kein kaputtes Bildsymbol in der Geschichte', async () => {
  const page = await open('/verein/geschichte');
  await page.locator('.tl').nth(4).scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.tl figure .img-off'));
  assert.equal(await page.locator('.tl figure:has(.img-off)').first().isVisible(), false);
  await page.evaluate(() => (location.hash = '#/shop'));
  await page.waitForSelector('.pt-img img');
  await page.evaluate(() => (document.querySelector('.pt-img img').src = 'https://www.kadettensh.ch/fehlt.webp'));
  await page.waitForFunction(() => /kadetten-wappen/.test(document.querySelector('.pt-img .img-off')?.src || ''));
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Fanshop: Grösse wählen, in den Warenkorb, Menge ändern, Kasse bis vor die Zahlung', async () => {
  const page = await open('/ich');
  await page.click('a[href="#/shop"] >> nth=0');
  await page.waitForSelector('.pt');
  await page.click('.chip[data-ui="shopKind:trikot"]');
  await page.click('.pt:has-text("Trikot Auswärts")');
  const add = page.locator('[data-shop-add]');
  assert.equal(await add.isDisabled(), true, 'ohne Grösse gesperrt');
  assert.equal(await page.locator('[data-shop-opt="Grösse|L"]').getAttribute('aria-label'), 'L, ausverkauft');
  await page.click('[data-shop-opt="Grösse|M"]');
  assert.match(await add.textContent(), /In den Warenkorb · CHF 74\.–/);
  await add.click();
  await page.waitForSelector('.buy-ok');
  assert.equal(await page.locator('.shop-cart i').textContent(), '1');
  await page.click('.buy-ok a[href="#/warenkorb"]');
  await page.waitForSelector('.cl');
  await page.click('[data-shop-qty="0:1"]');
  assert.match(await page.locator('.sum .tot').textContent(), /CHF 148\.–/);
  assert.match(await page.locator('.free-t').textContent(), /Gratisversand erreicht/);
  await page.click('a[href="#/kasse"]');
  await page.click('[data-shop-delivery="abholung"]');
  assert.equal(await page.getAttribute('[data-shop-delivery="abholung"]', 'aria-pressed'), 'true');
  await page.click('a[href="#/kasse/adresse"]');
  await page.click('[data-shop-address-next]');
  assert.equal(await page.locator('[aria-invalid="true"]').count(), 3, 'Abholung: Name und E-Mail');
  await page.fill('[data-shop-field="first"]', 'Kim');
  await page.fill('[data-shop-field="last"]', 'Muster');
  await page.fill('[data-shop-field="email"]', 'kim@example.ch');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.shop-stop');
  assert.equal(await hash(page), '#/kasse/uebersicht');
  assert.equal(await page.locator('.buy button').isDisabled(), true, 'Zahlung gesperrt');
  assert.deepEqual(await stored(page, 'v2:shop-checkout'), {
    delivery: 'abholung',
    address: {first: 'Kim', last: 'Muster', email: 'kim@example.ch'}
  });
  await page.click('[data-shop-forget]');
  assert.equal(await stored(page, 'v2:shop-checkout'), null);
  assert.deepEqual(page.errors, []);
  await page.close();
});

const failures = [];
test('Liveticker im Cup: Teams mit Liga-Zusatz «(QHL)» werden erkannt, Live-Kachel, Ticker und Spielstand', async () => {
  // Die SHV nennt im Mobiliar-Cup die Liga hinter den Teams. Der Datendienst bereinigt die Namen; die App tut es zusätzlich.
  const match = {
    id: 517411,
    home: 'HC Kriens-Luzern (QHL)',
    away: 'Kadetten Schaffhausen (QHL)',
    score: [3, 2],
    league: 'Mobiliar-Cup M',
    clock: '05:12',
    phase: '1. Halbzeit',
    url: 'https://www.handball.ch/de/matchcenter/spiele/517411',
    details: {
      ok: true,
      events: [
        {id: 2, seconds: 300, time: '05:00', score: [3, 2], action: 'Tor', homePlayer: 'MAURER Jan', awayPlayer: null},
        {id: 1, seconds: 120, time: '02:00', score: [1, 2], action: 'Tor', homePlayer: null, awayPlayer: 'OLSEN Mikkel'},
        {id: 3, seconds: 60, time: '01:00', score: [0, 0], action: 'Parade', homePlayer: 'MAURER Jan', awayPlayer: null}
      ],
      players: []
    }
  };
  const live = {ok: true, checkedAt: NOW.toISOString(), degraded: false, sources: {SHV: {ok: true}}, match, finished: null};
  const game = {
    id: 'cup-live',
    date: '2026-11-19',
    time: '07:10',
    home: 'HC Kriens-Luzern',
    away: 'Kadetten Schaffhausen',
    league: 'Mobiliar-Cup M',
    venue: 'Kriens Pilatus Arena, Kriens'
  };
  {
    const kachel = await open('/saison', {live, extraGames: [game]});
    await kachel.waitForSelector('.live-tile');
    assert.match(await kachel.locator('.live-tile .sr').textContent(), /Live: HC Kriens-Luzern gegen Kadetten Schaffhausen, 3 zu 2/);
    assert.equal(await kachel.locator('.live-tile').getAttribute('href'), '#/spiel/cup-live/live');
    await kachel.close();
    const seite = await open('/spiel/cup-live', {live, extraGames: [game]});
    await seite.waitForSelector('.ticker-section .event-list');
    const tabs = await seite.locator('.tabs a[aria-current="page"]').allTextContents();
    assert.deepEqual(tabs, ['Live']);
    assert.doesNotMatch(await seite.locator('.ticker-section').textContent(), /Olsen/i, 'live ohne Torschützen');
    assert.match(await seite.locator('.ticker-section .event-list').textContent(), /3:2/);
    assert.ok(await seite.locator('.gs-open').count(), 'Gewinnscore live im Cup (beide Teams in der QHL)');
    assert.match(await seite.locator('.gs-open').textContent(), /Weiterkommen/);
    const place = await seite.evaluate(() => {
      const top = sel => document.querySelector(sel).getBoundingClientRect().top;
      const left = sel => document.querySelector(sel).getBoundingClientRect().left;
      return {
        latest: top('.ticker-section .event'),
        nav: top('nav.nav'),
        score: top('.gs-open'),
        stand: top('.plate-n'),
        title: left('.ticker-section h2'),
        list: left('.ticker-section .event-list')
      };
    });
    assert.ok(
      place.stand < place.latest && place.latest < place.nav && place.latest < place.score,
      'neustes Ereignis ohne Blättern sichtbar: ' + JSON.stringify(place)
    );
    assert.ok(Math.abs(place.title - place.list) < 1, 'Titel bündig mit der Liste');
    assert.deepEqual(seite.errors, []);
    await seite.close();
    const down = {...live, sources: {SHV: {ok: false, stale: true, since: NOW.toISOString()}}};
    const ausfall = await open('/spiel/cup-live', {live: down, extraGames: [game]});
    await ausfall.waitForSelector('.plate .pill.q');
    assert.match(await ausfall.locator('.plate .pill.q').textContent(), /^Stand \d\d:\d\d$/);
    assert.equal(await ausfall.locator('.plate .dot, .tabs .dot').count(), 0, 'kein Live-Punkt bei Ausfall');
    await ausfall.close();
  }
});

test('Spielvorschau im Cup auswärts: Aufmacher, Weiter oder Aus, Anreise, Gewinnscore «Weiterkommen»', async () => {
  const game = {
    id: 'cup-away',
    date: '2026-11-21',
    time: '20:00',
    home: 'HC Kriens-Luzern',
    away: 'Kadetten Schaffhausen',
    league: 'Mobiliar-Cup M',
    venue: 'Kriens Pilatus Arena, Kriens'
  };
  const page = await open('/spiel/cup-away', {extraGames: [game]});
  await page.waitForSelector('.lead-h');
  assert.equal(await page.locator('.lead-h').textContent(), 'Wer gewinnt, steht in der nächsten Runde.');
  assert.ok((await page.locator('.lead-fact').allTextContents()).some(t => /^Heim: Kriens-Luzern$/.test(t.trim())));
  assert.deepEqual(await page.locator('section[aria-labelledby="g-stake"] .kz-t .v').allTextContents(), ['Weiter', 'Aus']);
  assert.equal(await page.locator('#g-ort, #g-anreise').count(), 0, 'Spielort und Anreise stehen in der Kachel «Die Reise»');
  assert.match(await page.locator('.card.reise .rz-t').textContent(), /Pilatus Arena/);
  const links = page.locator('.card.reise .rz-act a');
  assert.equal(await links.count(), 2);
  assert.match(await links.nth(0).getAttribute('href'), /travelmode=driving$/);
  assert.match(await links.nth(1).getAttribute('href'), /travelmode=transit$/);
  await page.waitForSelector('.gscore');
  assert.match(await page.locator('.gscore').textContent(), /Weiterkommen/);
  assert.deepEqual(page.errors, []);
  await page.close();
  // Heimspiel in der QHL: Aufmacher aus den Daten, keine Anreise, kein Cup-Einsatz
  const league = await open('/spiel/508403');
  await league.waitForSelector('.lead-h');
  assert.equal(await league.locator('#g-anreise, #g-reise').count(), 0);
  assert.equal(await league.locator('#g-stake').count(), 0);
  await league.close();
});

test('Highlights: Antippen spielt das Video in der App, Neuzeichnen startet es nicht neu, Ansichtswechsel nimmt es weg', async () => {
  const page = await open('/spiel/508342/bericht');
  // Statt des echten Players eine leere Seite (sonst landet der Rahmen auf einer Fehlerseite ohne Speicherzugriff).
  await page.route(/^https:\/\/www\.youtube-nocookie\.com\//, route =>
    route.fulfill({contentType: 'text/html', body: '<!doctype html><title>Player</title>'})
  );
  const start = page.locator('button.hl-start[data-hl-play="UffmrhL8d3s"]');
  await start.waitFor();
  assert.equal(await page.locator('iframe').count(), 0, 'vor dem Antippen kein Player');
  assert.equal(await page.locator('a.hl-ext').getAttribute('href'), 'https://www.youtube.com/watch?v=UffmrhL8d3s');
  await start.click();
  const frame = page.locator('iframe[data-hl-player]');
  await frame.waitFor({state: 'attached'});
  assert.equal(await frame.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/UffmrhL8d3s?autoplay=1&playsinline=1&rel=0');
  // Datenabgleich (wie beim Zurückkehren in die App): Der Player bleibt dasselbe Element und lädt nicht neu.
  await frame.evaluate(el => (el.dataset.mark = '1'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(600);
  assert.equal(await page.locator('iframe[data-hl-player][data-mark="1"]').count(), 1);
  await page.evaluate(() => (location.hash = '#/spielplan'));
  await page.waitForFunction(() => !document.querySelector('iframe'));
  await page.evaluate(() => (location.hash = '#/spiel/508342/bericht'));
  await page.locator('button.hl-start').waitFor();
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('Teilbilder: Endstand und Live-Stand als Story-Bild 1080 × 1920 (Download ohne Teilen-Dialog)', async () => {
  const size = async download => {
    const file = await download.path();
    const head = fs.readFileSync(file).subarray(0, 24);
    assert.equal(head.toString('latin1', 1, 4), 'PNG');
    return [head.readUInt32BE(16), head.readUInt32BE(20)];
  };
  const page = await open('/spiel/508363');
  const finished = page.waitForEvent('download');
  await page.locator('[data-share-image]').first().click();
  const end = await finished;
  assert.match(end.suggestedFilename(), /^kadetten-2026-09-23\.png$/);
  assert.deepEqual(await size(end), [1080, 1920]);
  assert.deepEqual(page.errors, []);
  await page.close();
  const game = {
    id: 'cup-teil',
    date: '2026-11-19',
    time: '07:10',
    home: 'HC Kriens-Luzern',
    away: 'Kadetten Schaffhausen',
    league: 'Mobiliar-Cup M',
    venue: 'Kriens Pilatus Arena, Kriens'
  };
  const match = {
    id: 517411,
    home: 'HC Kriens-Luzern (QHL)',
    away: 'Kadetten Schaffhausen (QHL)',
    score: [12, 24],
    league: 'Mobiliar-Cup M',
    clock: '36:12',
    phase: '2. Halbzeit',
    details: {ok: true, events: []}
  };
  const live = {ok: true, checkedAt: NOW.toISOString(), degraded: false, sources: {SHV: {ok: true}}, match, finished: null};
  const stand = await open('/spiel/cup-teil', {live, extraGames: [game]});
  await stand.waitForSelector('[data-share-live]');
  assert.equal(await stand.locator('[data-share-live]').getAttribute('aria-label'), 'Spielstand teilen');
  const shot = stand.waitForEvent('download');
  await stand.click('[data-share-live]');
  const d = await shot;
  assert.equal(d.suggestedFilename(), 'kadetten-live-517411.png');
  assert.deepEqual(await size(d), [1080, 1920]);
  assert.deepEqual(stand.errors, []);
  await stand.close();
});

// Die langen Geschichten-Tests laufen parallel zu den kurzen.
await Promise.all(
  tests.map(async ({name, fn}) => {
    const start = Date.now();
    try {
      await fn();
      console.log(`ok   ${name} (${Math.round((Date.now() - start) / 100) / 10} s)`);
    } catch (error) {
      failures.push(name);
      console.log(`FAIL ${name}\n     ${String(error.message).split('\n').slice(0, 6).join('\n     ')}`);
    }
  })
);
await browser.close();
server.close();
console.log(
  failures.length
    ? `\n${failures.length} von ${tests.length} Browser-Tests fehlgeschlagen.`
    : `\nAlle ${tests.length} Browser-Tests bestanden.`
);
process.exit(failures.length ? 1 : 0);
