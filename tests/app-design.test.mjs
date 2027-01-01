// Designsprache «Schnitt»: Tokens, Kontraste, Kopfbänder, Tabs und Trennung von der bisherigen Matchday-Oberfläche.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {parseRoute} from '../src/kadetten/js/router.js';
import {competitionOf} from '../src/kadetten/js/logic.js';
import {decodeDeep} from '../src/kadetten/js/text.js';
import {setLogos, nav, venueShort, LOGO, tipCard} from '../src/kadetten/js/views/parts.js';
import {renderJetzt, renderNews} from '../src/kadetten/js/views/jetzt.js';
import {renderSpiel} from '../src/kadetten/js/views/spiel.js';
import {renderSaison} from '../src/kadetten/js/views/saison.js';
import {renderTeam, renderSpieler, renderVergleich} from '../src/kadetten/js/views/team.js';
import {renderVerein} from '../src/kadetten/js/views/verein.js';
import {renderIch} from '../src/kadetten/js/views/ich.js';
import {renderMein, renderSammlung, renderKarte, renderNeu} from '../src/kadetten/js/views/sammlung.js';

const read = path => readFileSync(path, 'utf8');
const tokens = read('src/kadetten/css/tokens.css');
const data = decodeDeep(JSON.parse(read('server/seed.json')));
const now = Date.parse('2026-11-05T10:00:00Z');
const VIEWS = {
  jetzt: renderJetzt,
  news: renderNews,
  spiel: renderSpiel,
  spielplan: renderSaison,
  tabellen: renderSaison,
  statistik: renderSaison,
  team: renderTeam,
  vergleich: renderVergleich,
  spieler: renderSpieler,
  verein: renderVerein,
  ich: renderIch,
  mein: renderMein,
  sammlung: renderSammlung,
  karte: renderKarte,
  neu: renderNeu
};
function render(hash, ui = {}, load = () => ({status: 'loading'})) {
  setLogos(data.clubLogos);
  const route = parseRoute(hash);
  const ctx = {route, state: {data, live: null}, now, load, api: {}, ui: {comp: 'Alle', table: 'QHL', ...ui}, theme: 'system'};
  return parseHTML('<html><body>' + String(VIEWS[route.view](ctx)) + '</body></html>').document;
}

// Werte eines Tokens in einem Block (Hell: :root, Dunkel: data-theme='dark').
function tokenValues(block) {
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
}
const light = tokenValues(tokens.slice(0, tokens.indexOf('@media (prefers-color-scheme: dark)')));
const dark = {...light, ...tokenValues(tokens.slice(tokens.indexOf(":root[data-theme='dark']")))};
function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('Tokens: Kadettenorange aus dem Wappen, Schnitt von 8° und passende Streifen', () => {
  assert.equal(light['c-accent'], '#ff5d00', 'Wappenorange');
  assert.equal(light.skew, '-8deg');
  assert.ok(Math.abs(Number(light.slope) - Math.tan((8 * Math.PI) / 180)) < 0.001, 'Steigung = tan(8°)');
  assert.match(light.stripes, /repeating-linear-gradient\(120deg/);
  const components = read('src/kadetten/css/components.css');
  assert.match(
    components,
    /\.band \{[^}]*clip-path: polygon\(0 0, 100% 0, 100% calc\(100% - var\(--cut\)\), 0 100%\)/,
    'Kopfband mit geschnittener Unterkante'
  );
  assert.match(components, /\.nav a\.on::before/, 'aktiver Tab: schräger Balken');
});

test('Kontraste (WCAG AA): Text, Orange als Schrift und Schrift auf Orange in Hell und Dunkel', () => {
  for (const [name, t] of [
    ['hell', light],
    ['dunkel', dark]
  ]) {
    for (const surface of ['c-bg', 'c-surface']) {
      assert.ok(contrast(t['c-text'], t[surface]) >= 7, `${name}: Text auf ${surface}`);
      assert.ok(contrast(t['c-text-muted'], t[surface]) >= 4.5, `${name}: Nebentext auf ${surface}`);
      assert.ok(contrast(t['c-accent-text'], t[surface]) >= 4.5, `${name}: Orange als Schrift auf ${surface}`);
    }
    assert.ok(contrast(t['c-on-accent'], t['c-accent']) >= 4.5, `${name}: Tinte auf Orange`);
    assert.ok(contrast(t['c-text'], t['c-chip']) >= 4.5, `${name}: Text auf Chip`);
  }
  assert.ok(contrast('#fafafa', light['c-ink']) >= 7, 'weisse Schrift auf Tinte');
});

test('Orangeschein: Schrift bleibt auf getönten Kacheln und Etiketten lesbar, Hinweis-Kacheln sind nicht mehr schwarz', () => {
  // Orange mit Deckkraft über einer Fläche
  const tint = (base, alpha) =>
    '#' +
    [1, 3, 5]
      .map(i => Math.round(parseInt('ff5d00'.slice(i - 1, i + 1), 16) * alpha + parseInt(base.slice(i, i + 2), 16) * (1 - alpha)))
      .map(v => v.toString(16).padStart(2, '0'))
      .join('');
  for (const [name, t] of [
    ['hell', light],
    ['dunkel', dark]
  ]) {
    const card = t['c-card']?.startsWith('#') ? t['c-card'] : t['c-surface'];
    for (const token of ['c-text', 'c-accent-text', 'c-text-muted'])
      assert.ok(contrast(t[token], tint(card, 0x33 / 255)) >= 4.5, `${name}: ${token} auf der stärksten Stelle von --tile-glow-soft`);
  }
  const css = ['views', 'shop'].map(f => readFileSync(new URL(`../src/kadetten/css/${f}.css`, import.meta.url), 'utf8')).join('');
  for (const cls of ['teaser', 'shop-tile', 'claim', 'shop-stop'])
    assert.match(css, new RegExp(`\\n\\.${cls} \\{[^}]*var\\(--tile-glow`), cls);
});

test('Kontraste: graue Schrift im dunklen Thema mindestens 7:1, Bilanz-Grau (Unentschieden, Niederlage) mindestens 3:1', () => {
  for (const surface of ['c-bg', 'c-surface'])
    assert.ok(contrast(dark['c-text-muted'], dark[surface]) >= 7, `dunkel: Nebentext auf ${surface}`);
  assert.ok(contrast(dark['c-text-muted'], dark['c-chip']) >= 6.5, 'dunkel: Nebentext auf Chip');
  for (const [name, t] of [
    ['hell', light],
    ['dunkel', dark]
  ]) {
    for (const token of ['c-graph-draw', 'c-graph-loss', 'c-accent'])
      assert.ok(contrast(t[token], t['c-surface']) >= 3, `${name}: ${token} auf der Karte`);
    assert.notEqual(t['c-graph-draw'], t['c-graph-loss'], `${name}: Unentschieden und Niederlage unterscheidbar`);
  }
  const views = read('src/kadetten/css/views.css');
  assert.match(views, /\.wld \.d \{ background: var\(--c-graph-draw\); \}/);
  assert.match(views, /\.wld \.l \{ background: var\(--c-graph-loss\); \}/);
  assert.doesNotMatch(views, /\.wld \.[dl] \{[^}]*opacity/, 'keine Abschwächung über Deckkraft');
});

test('Dunkle Karten: hellere Fläche mit feinem Rand, Listenkarten mit stärkerem Rand ohne Schatten; Hell unverändert', () => {
  assert.equal(dark['c-card'], '#232326');
  assert.ok(contrast(dark['c-card'], dark['c-bg']) >= 1.15, 'Karte hebt sich vom Grund ab');
  for (const token of ['c-text-muted', 'c-accent-text'])
    assert.ok(contrast(dark[token], dark['c-card']) >= 6.5, `dunkel: ${token} auf der Karte`);
  assert.ok(contrast(dark['c-graph-loss'], dark['c-card']) >= 3, 'dunkel: Bilanz-Niederlage auf der Karte');
  assert.ok(contrast(dark['c-surface-2'], dark['c-card']) >= 1.08, 'Kacheln auf Karten bleiben erkennbar');
  assert.equal(light['c-card'], 'var(--c-surface)', 'hell: Karte wie bisher');
  assert.equal(light['c-card-edge'], 'transparent', 'hell: kein Rand');
  assert.equal(dark['card-shadow-list'], 'none');
  const components = read('src/kadetten/css/components.css'),
    views = read('src/kadetten/css/views.css');
  assert.match(components, /\.card \{[^}]*background: var\(--c-card\); border: 1px solid var\(--c-card-edge\)/);
  assert.match(views, /\.card\.list \{[^}]*border-color: var\(--c-card-edge-strong\)[^}]*--c-line: var\(--c-line-list\)/);
  for (const [mode, t] of Object.entries({hell: light, dunkel: dark}))
    assert.match(t['c-line-list'] || '', /^#[0-9a-f]{8}$/i, mode + ': Trennlinie der Listenkarten ist definiert');
});

test('Foto-Aufmacher: Datum steht im schrägen Tintenchip und ist bei jedem Foto lesbar', () => {
  const views = read('src/kadetten/css/views.css');
  assert.match(views, /\.lead-story:has\(> img\) \.story-date \{[^}]*display: inline-block[^}]*color: var\(--c-on-ink\)/);
  assert.match(views, /\.lead-story:has\(> img\) \.story-date::before \{[^}]*background: var\(--c-ink\)[^}]*skewX\(var\(--skew\)\)/);
  assert.ok(contrast(light['c-on-ink'], light['c-ink']) >= 7, 'helle Schrift auf Tinte');
});

test('Jede Hauptseite hat ein Kopfband mit genau einer h1; Verein nur über den Kader, kein Wissen-Symbol', () => {
  for (const hash of ['#/saison', '#/statistik', '#/statistik/spieler', '#/team', '#/verein', '#/news']) {
    const d = render(hash);
    assert.equal(d.querySelectorAll('h1').length, 1, hash);
    assert.ok(d.querySelector('header.band .band-t'), hash + ': Kopfband mit Titel');
    const links = [...d.querySelectorAll('.band-acts a')].map(a => a.getAttribute('href'));
    assert.deepEqual(links, [], hash);
    for (const a of d.querySelectorAll('.band-acts a')) assert.ok(a.getAttribute('aria-label'), 'Symbolknopf braucht einen Namen');
  }
  assert.equal(render('#/saison').querySelector('.band-t').textContent, 'Spiele');
  assert.equal(render('#/statistik').querySelector('.band-t').textContent, 'Tabelle');
  assert.equal(render('#/team').querySelector('.band-t').textContent, 'Kader');
});

test('Kader: Zugang zum Verein als dunkle Hinweis-Kachel unter den Filtern, bei jedem Filter', () => {
  const d = render('#/team');
  const teaser = d.querySelector('a.teaser.club-teaser');
  assert.equal(teaser.getAttribute('href'), '#/verein');
  assert.equal(teaser.querySelector('.teaser-t').textContent, 'Der Verein');
  assert.match(teaser.textContent, /Geschichte, Titel, Heimhalle/);
  assert.equal(teaser.querySelector('img.teaser-crest').getAttribute('alt'), '');
  const markup = d.body.innerHTML;
  assert.ok(
    markup.indexOf('class="chips"') < markup.indexOf('club-teaser') && markup.indexOf('club-teaser') < markup.indexOf('id="k-spieler"'),
    'unter den Filtern, vor den Spielern'
  );
  assert.ok(render('#/team', {pos: 'Staff'}).querySelector('a.club-teaser'), 'auch beim Filter Staff');
  assert.equal(d.querySelectorAll('a[href="#/verein"]').length, 1, 'nur ein Weg zum Verein');
});

test('Unterseiten: schmales Kopfband mit Zurück; auf der Spielseite steht die Zahl gross im Titelbereich', () => {
  const player = render('#/team/10');
  assert.ok(player.querySelector('header.band-slim a.back[href="#/team"]'));
  assert.match(player.querySelector('.big-hero .no').textContent, /^10$/, 'Rückennummer gross');
  const game = render('#/spiel/508393');
  assert.equal(game.querySelector('header.band-stage .stage-n').textContent, '19:15', 'Anspielzeit im Titelbereich');
  assert.equal(game.querySelectorAll('header.band-stage .crest-chip').length, 2, 'beide Wappen auf der Schnittkante');
  assert.equal(game.querySelectorAll('h1').length, 1);
  assert.ok(game.querySelector('header.band-match a.back'));
});

test('Kader: Karten zeigen Porträt, grosse Nummer, Name und Position', () => {
  const card = render('#/team').querySelector('a.pc[href="#/team/10"]');
  assert.ok(card);
  assert.match(card.querySelector('img').getAttribute('src'), /assets\/players\/10\.webp/);
  assert.equal(card.querySelector('.no').textContent, '10');
  assert.match(card.textContent, /Perić/);
  assert.match(card.textContent, /Rückraum/);
});

test('Navigation: fünf Tabs mit Symbol und sichtbarer Beschriftung, kein Verein-Tab', () => {
  const d = parseHTML('<html><body>' + String(nav('saison')) + '</body></html>').document;
  assert.deepEqual(
    [...d.querySelectorAll('a')].map(a => a.textContent.trim()),
    ['Start', 'Spiele', 'Tabelle', 'Kader', 'Ich']
  );
  for (const hash of ['#/ich', '#/ich/einstellungen', '#/sammlung', '#/sammlung/k-10']) assert.equal(parseRoute(hash).area, 'ich', hash);
  const ich = parseHTML('<html><body>' + String(nav('ich')) + '</body></html>').document;
  assert.equal(ich.querySelector('a.on').getAttribute('href'), '#/ich');
  const mein = render('#/ich');
  assert.equal(mein.querySelector('header.band .band-t').textContent, 'Mein Bereich');
  assert.ok(!mein.querySelector('header.band a.back'), 'Hauptseite ohne Zurück');
  assert.ok(mein.querySelector('.band-acts a[href="#/ich/einstellungen"]'), 'Einstellungen über das Zahnrad');
  assert.equal(d.querySelectorAll('a.on').length, 1);
});

test('Content-Security-Policy: Ansichten setzen keine style-Attribute und keine style-Elemente', () => {
  for (const hash of ['#/', '#/saison', '#/statistik', '#/team', '#/team/10', '#/spiel/508393', '#/verein', '#/ich', '#/news']) {
    const d = render(hash);
    assert.equal(d.querySelectorAll('[style], style').length, 0, hash);
  }
  assert.match(read('src/kadetten/index.html'), /style-src 'self';/);
});

test('Die App ist reine Kadetten-App: keine Vereinsauswahl und kein Rest der Matchday-Oberfläche', () => {
  assert.ok(!existsSync('src/kadetten/matchday'), 'Matchday-Quellstand entfernt');
  const html = read('src/kadetten/index.html');
  assert.doesNotMatch(html, /club-switch|data-club-layout|FCSG|St\. Otmar/);
  const home = render('#/');
  assert.doesNotMatch(home.body.textContent, /FC St\. Gallen|Vereinsauswahl|Meine Vereine/);
  assert.match(home.querySelector('.band-tag').textContent, /Tradition seit 1791/, '1791 = Gründung des Kadettencorps');
});

test('Schriften: Barlow Condensed kursiv wird mit der App ausgeliefert, nichts von Drittservern', () => {
  const fonts = read('src/kadetten/css/fonts.css');
  assert.match(fonts, /font-family: 'Barlow Condensed'; font-style: italic; font-weight: 600/);
  assert.doesNotMatch(fonts + read('src/kadetten/css/components.css') + read('src/kadetten/css/views.css'), /https?:\/\//);
});

test('Kader: Filter Alle, Spieler, Staff; Spieler nach Nummern, Zwischentitel und feine Linie vor dem Staff', () => {
  const all = render('#/team');
  assert.deepEqual(
    [...all.querySelectorAll('.chips .chip')].map(c => c.textContent),
    ['Alle', 'Spieler', 'Staff'],
    'keine Positionsfilter mehr'
  );
  assert.equal(all.querySelector('.chip.on').textContent, 'Alle');
  assert.deepEqual(
    [...all.querySelectorAll('.sec h2')].map(h => h.textContent),
    ['Spieler', 'Staff']
  );
  assert.equal(all.querySelectorAll('.pgrid').length, 2, 'ein Raster für die Spieler, eines für den Staff');
  assert.ok(all.querySelector('hr.sep'), 'feine Trennlinie zwischen Spielern und Staff');
  const order = [...all.querySelectorAll('.sec h2, hr.sep')].map(n => n.tagName + (n.textContent || ''));
  assert.deepEqual(order, ['H2Spieler', 'HR', 'H2Staff'], 'Titel, Linie, Titel in dieser Reihenfolge');
  const numbers = [...all.querySelectorAll('a.pc .no')].map(n => Number(n.textContent));
  assert.deepEqual(
    numbers,
    [...numbers].sort((a, b) => a - b),
    'nach Rückennummer sortiert'
  );
  const staff = [...all.querySelectorAll('.pc.staff')];
  assert.equal(staff.length, 8);
  assert.match(staff[0].textContent, /Jonas\s*Wille\s*Trainer/);
  assert.match(staff.at(-1).textContent, /David\s*Graubner\s*Manager\/Geschäftsführer/);
  assert.ok(
    staff.every(c => c.querySelector('img').getAttribute('src').startsWith('assets/staff/')),
    'Fotos als eigene Kopien'
  );
  assert.ok(
    staff.every(c => c.tagName !== 'A'),
    'Staff ohne Profil, nicht anklickbar'
  );
  const players = render('#/team', {pos: 'Spieler'});
  assert.equal(players.querySelectorAll('.pc.staff').length, 0);
  assert.equal(players.querySelector('hr.sep'), null, 'ohne Staff keine Trennlinie');
  assert.equal(players.querySelectorAll('a.pc').length, numbers.length);
  const only = render('#/team', {pos: 'Staff'});
  assert.equal(only.querySelectorAll('a.pc').length, 0, 'Filter «Staff»: keine Spieler');
  assert.equal(only.querySelectorAll('.pc.staff').length, 8);
  assert.equal(only.querySelector('hr.sep'), null);
  assert.equal(only.querySelector('.chip.on').textContent, 'Staff');
  assert.equal(render('#/team', {pos: 'Tor'}).querySelector('.chip.on').textContent, 'Alle', 'alte Positionsfilter fallen auf «Alle»');
});

test('Verein nach Skizze: Titelzahlen, 1791-Karte, Hallenfoto und zwei Verweise; Details auf Unterseiten', () => {
  const d = render('#/verein');
  assert.deepEqual(
    [...d.querySelectorAll('.stats.big .k')].map(k => k.textContent),
    ['Meisterschaften', 'Cupsiege', 'Supercups']
  );
  assert.deepEqual(
    [...d.querySelectorAll('.stats.big .v')].map(v => v.textContent),
    ['15', '12', '16']
  );
  assert.equal(d.querySelector('.roots .yr').textContent, '1791');
  assert.match(d.querySelector('.roots p').textContent, /noch nicht die des Handballteams/);
  assert.match(d.querySelector('.club-photo img').getAttribute('alt'), /BBC Arena/);
  assert.deepEqual(
    [...d.querySelectorAll('.card.list a')].map(a => a.getAttribute('href')),
    ['#/verein/geschichte', '#/verein/titel']
  );
  assert.equal(d.querySelectorAll('.timeline').length, 0, 'Zeitreise liegt auf der Unterseite');
  const history = render('#/verein/geschichte');
  assert.ok(history.querySelector('.timeline li') && history.querySelector('a.back[href="#/verein"]'));
  assert.equal(history.querySelectorAll('h1').length, 1);
  const titles = render('#/verein/titel');
  assert.equal(titles.querySelectorAll('details').length, 3);
  assert.equal(titles.querySelectorAll('h1').length, 1);
  assert.equal(parseRoute('#/verein/titel').tab, 'titel');
  assert.equal(parseRoute('#/verein/unbekannt').tab, undefined);
});

test('Spiele: Datumsblock statt Gegnerwappen, wie in der Skizze; nächstes Spiel mit Streifenrand', () => {
  const d = render('#/saison');
  const row = d.querySelector('.card.list a.rl');
  assert.match(row.querySelector('.dt b').textContent, /^\d{1,2}$/, 'Tag als grosse Ziffer');
  assert.match(row.querySelector('.dt small').textContent, /^(Jan\.|Feb\.|März|Apr\.|Mai|Juni|Juli|Aug\.|Sept\.|Okt\.|Nov\.|Dez\.)$/);
  assert.ok(!row.querySelector('.crest'), 'kein Wappen in der Zeile');
  assert.doesNotMatch(row.querySelector('.s').textContent, /\d{2}\.\d{2}\./, 'Datum steht nur im Block');
  assert.equal(d.querySelectorAll('.next-wrap').length, 1);
});

test('News: Aufmacher und schlichte Zeilen; Tabelle behält den Titel «Tabelle» auch bei den Spielerwerten', () => {
  const d = render('#/news');
  assert.ok(d.querySelector('.lead-story h2'), 'Aufmacher');
  assert.ok(d.querySelectorAll('.plain-list.news-rows a.rl').length > 3);
  assert.equal(d.querySelectorAll('h1').length, 1);
  for (const hash of ['#/statistik', '#/statistik/spieler'])
    assert.equal(render(hash).querySelector('.band-t').textContent, 'Tabelle', hash);
  assert.ok(render('#/statistik/spieler').querySelector('.seg ~ .chips'), 'Auswahl unter dem Umschalter');
});

test('Spielerseite: Name und Position unter dem Porträt statt über dem Trikot', () => {
  const d = render('#/team/10');
  assert.equal(d.querySelector('.big-hero h1'), null);
  assert.match(d.querySelector('.pl-head h1').textContent, /Perić/);
  assert.match(d.querySelector('.pl-head p').textContent, /Rückraum/);
  assert.equal(d.querySelector('.big-hero .no').textContent, '10');
});

test('Unterseiten mit Titel im Kopfband: Einstellungen, Sammlung, Verein, Vergleich, Geschichte, Trophäenschrank', () => {
  for (const [hash, title, back] of [
    ['#/ich/einstellungen', 'Einstellungen', '#/ich'],
    ['#/sammlung', 'Sammlung', '#/ich'],
    ['#/verein', 'Verein', '#/team'],
    ['#/team/vergleich', 'Spielervergleich', '#/team'],
    ['#/verein/geschichte', 'Geschichte', '#/verein'],
    ['#/verein/titel', 'Trophäenschrank', '#/verein']
  ]) {
    const d = render(hash);
    assert.equal(d.querySelector('header.band-sub .band-t').textContent, title, hash);
    assert.equal(d.querySelector('header.band-sub a.back').getAttribute('href'), back, hash);
    assert.equal(d.querySelectorAll('h1').length, 1, hash);
  }
});

test('Wappen: eigener Zuschnitt ohne Sterne und Rahmen; Spielort kurz', () => {
  assert.equal(LOGO, 'assets/kadetten-wappen.png');
  assert.ok(existsSync('src/kadetten/assets/kadetten-wappen.png'));
  assert.match(read('src/kadetten/css/components.css'), /url\('assets\/kadetten-wappen\.png'\)/);
  assert.equal(venueShort('Schaffhausen BBC Arena A, Schaffhausen'), 'BBC Arena');
  assert.equal(venueShort('Sportska Dvorana Ljubuski, Ljubuski'), 'Sportska Dvorana Ljubuski');
  assert.equal(venueShort(undefined), '');
  const home = render('#/');
  assert.match(home.querySelector('.plate').textContent, /BBC Arena/);
  assert.doesNotMatch(home.querySelector('.plate').textContent, /Schaffhausen BBC/);
});

test('Statistik: Spielverlauf mit zwei Kurven, Legende mit Toren und Tordifferenz', () => {
  const shv = Object.values(JSON.parse(read('src/kadetten/data/game-reports.json')).reports).find(r => r.gameId === 508338);
  const d = render('#/spiel/508338/bericht', {}, () => ({
    status: 'ready',
    value: {
      shv,
      archive: {
        goals: [
          {t: '05:00', s: [0, 1], h: false, n: 'A'},
          {t: '12:00', s: [1, 1], h: true, n: 'B'},
          {t: '25:00', s: [5, 9], h: false, n: 'A'},
          {t: '40:00', s: [11, 18], h: false, n: 'A'},
          {t: '59:00', s: [20, 28], h: false, n: 'A'}
        ]
      }
    }
  }));
  const section = d.querySelector('[aria-labelledby="g-verlauf"]');
  assert.ok(section, 'Spielverlauf');
  assert.equal(section.querySelectorAll('svg.curve .cv-line').length, 2);
  assert.deepEqual(
    [...section.querySelectorAll('.cv-team b')].map(b => b.textContent),
    ['28', '20']
  );
  assert.match(section.querySelector('.cv-diff').textContent, /\+8/);
  assert.ok(section.querySelector('.card > .h4'), 'Tordifferenz als zweite Grafik');
});

// ---- Spielerwahl, Variante C, Stufe 1 ----
import {suggestions, numberFor, surname} from '../src/kadetten/js/wahl.js';
import {picks, pickFor, togglePick, PICKS_KEY} from '../src/kadetten/js/personal.js';
import {voteSection, liveVoteCard} from '../src/kadetten/js/views/bericht.js';
const mem = () => {
  const m = new Map();
  return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)};
};
const cands = [
  {id: '1', name: 'LIOI Alessio', goals: 2, saves: null},
  {id: '2', name: 'PERIC Josip', goals: 7, saves: null},
  {id: '3', name: 'SERAVALLI Mathieu', goals: null, saves: 11},
  {id: '4', name: 'KUETTEL Dimitrij', goals: 4, saves: null},
  {id: '5', name: 'MEIER Max', goals: 0, saves: null}
];
const dom2 = v => parseHTML('<html><body>' + String(v) + '</body></html>').document;

test('Vorschläge nach Spieldaten: meiste Tore, zweitmeiste Tore, meiste Paraden; Rest nach Beitrag', () => {
  const {picked, rest} = suggestions(cands);
  assert.deepEqual(
    picked.map(p => [p.candidate.id, p.reason]),
    [
      ['2', 'Meiste Tore'],
      ['4', 'Zweitmeiste Tore'],
      ['3', 'Meiste Paraden']
    ]
  );
  assert.deepEqual(
    rest.map(c => c.id),
    ['1', '5'],
    'übrige nach Tore und Paraden, dann Name'
  );
  assert.equal(
    suggestions([
      {id: '1', name: 'A', goals: 3},
      {id: '2', name: 'B', goals: 3}
    ]).picked[1].reason,
    'Gleich viele Tore'
  );
  assert.deepEqual(suggestions(null), {picked: [], rest: []});
  assert.deepEqual(suggestions([{id: '9', name: 'X', goals: 0}]).picked, [], 'ohne gemeldete Werte keine Begründung erfunden');
  assert.equal(numberFor({playerSeason: {players: {10: {shvPlayerId: 7}}}}, '7'), 10);
  assert.equal(numberFor({}, '7'), null);
  assert.equal(surname('Josip Perić'), 'Perić');
});

test('Favorit merken: nur lokal, je Spiel, nochmals tippen entfernt, ungültige Werte werden ignoriert', () => {
  const s = mem();
  assert.equal(pickFor('508393', s), null);
  assert.deepEqual(togglePick('508393', {id: 2, name: 'PERIC Josip'}, s), {id: '2', name: 'PERIC Josip'});
  assert.deepEqual(pickFor('508393', s), {id: '2', name: 'PERIC Josip'});
  assert.deepEqual(
    togglePick('508393', {id: 4, name: 'KUETTEL Dimitrij'}, s),
    {id: '4', name: 'KUETTEL Dimitrij'},
    'anderer Spieler ersetzt'
  );
  assert.equal(togglePick('508393', {id: 4, name: 'KUETTEL Dimitrij'}, s), null, 'gleicher Spieler entfernt');
  assert.equal(s.getItem(PICKS_KEY), null, 'leer: Schlüssel entfernt');
  assert.equal(togglePick('../x', {id: 1, name: 'A'}, s), null);
  assert.equal(togglePick('1', {id: '<b>', name: 'A'}, s), null);
  s.setItem(PICKS_KEY, '{"1":{"id":"5","name":"X"},"2":{"id":"<","name":"Y"},"3":7}');
  assert.deepEqual(Object.keys(picks(s)), ['1']);
  s.setItem(PICKS_KEY, 'kaputt');
  assert.deepEqual(picks(s), {});
});

test('Wahlliste: Vorschläge mit Begründung, weitere Spieler eingeklappt, Favorit vorgewählt, Bestätigung nennt den Namen', () => {
  const vote = {
    status: 'ready',
    value: {open: true, total: 0, counts: {}, closesAt: Date.parse('2026-11-09T20:45:00Z'), candidates: cands}
  };
  const data = {playerSeason: {players: {10: {shvPlayerId: 2}}}};
  const d = dom2(voteSection({vote, now: Date.parse('2026-11-08T21:00:00Z'), data, selected: '2', pickId: '2'}));
  const rows = [...d.querySelectorAll('.vote-rows > button.vote-player')];
  assert.deepEqual(
    rows.map(r => r.getAttribute('data-vote-select')),
    ['2', '4', '3']
  );
  assert.deepEqual(
    rows.map(r => r.querySelector('.why')?.textContent),
    ['Meiste Tore', 'Zweitmeiste Tore', 'Meiste Paraden']
  );
  assert.equal(rows[0].getAttribute('aria-pressed'), 'true');
  assert.match(rows[0].textContent, /Dein Favorit/);
  assert.match(rows[0].querySelector('.pk').textContent, /Gewählt/);
  assert.match(rows[1].querySelector('.pk').textContent, /Wählen/);
  assert.equal(d.querySelectorAll('details.vote-rest .vote-player').length, 2);
  assert.ok(!d.querySelector('details.vote-rest').hasAttribute('open'));
  const confirm = d.querySelector('[data-vote-confirm]');
  assert.ok(!confirm.hasAttribute('disabled'));
  assert.match(confirm.textContent, /Stimme für Peric abgeben/);
  assert.ok(
    dom2(voteSection({vote, now: 0, data}))
      .querySelector('[data-vote-confirm]')
      .hasAttribute('disabled'),
    'ohne Auswahl gesperrt'
  );
  assert.match(dom2(voteSection({vote, now: 0, data})).body.textContent, /Inoffizielle Fan-Wahl, keine Auszeichnung/);
  const noData = dom2(voteSection({vote: {...vote, value: {...vote.value, candidates: [{id: '9', name: 'X Y'}]}}, now: 0}));
  assert.ok(noData.querySelector('details.vote-rest').hasAttribute('open'), 'ohne Vorschläge sind alle Spieler sichtbar');
});

test('Live-Spiel: Hinweis auf die Fan-Wahl nur während der Wahl, ohne Zwischenstand', () => {
  const game = {id: 'x', home: 'Kadetten Schaffhausen', away: 'HSC Suhr Aarau', league: 'QHL'};
  const open = {status: 'ready', value: {open: true, opensAt: 1, closesAt: null, candidates: cands, counts: {2: 5}, total: 5}};
  let d = dom2(liveVoteCard({game, vote: open}));
  assert.equal(d.querySelector('a.vote-teaser').getAttribute('href'), '#/spiel/x/wahl');
  assert.match(d.body.textContent, /Wähle den Spieler des Matchs/);
  assert.match(d.body.textContent, /offen bis zum Schlusspfiff/);
  assert.doesNotMatch(d.body.textContent, /%/, 'kein Zwischenstand');
  d = dom2(liveVoteCard({game, vote: open, mine: '2'}));
  assert.match(d.body.textContent, /Deine Stimme ist gespeichert/);
  d = dom2(liveVoteCard({game, vote: {status: 'ready', value: {open: false, opensAt: 1, closesAt: null, candidates: []}}}));
  assert.match(d.body.textContent, /sobald die Quelle die Spieler der Kadetten meldet/);
  assert.equal(liveVoteCard({game, vote: {status: 'loading'}}), '');
  // Wahlseite: ohne Schlusszeit steht «bis zum Schlusspfiff».
  const page = dom2(voteSection({vote: {status: 'ready', value: {open: true, closesAt: null, candidates: cands}}, now: 0, data: {}}));
  assert.match(page.body.textContent, /offen bis zum Schlusspfiff/);
  const before = dom2(voteSection({vote: {status: 'ready', value: {open: false, opensAt: 1000, closesAt: null, candidates: []}}, now: 0}));
  assert.match(before.body.textContent, /öffnet mit dem Anpfiff und läuft bis zum Schlusspfiff/);
});

// ---- Schusseffizienz in der Saison-Torschützenliste ----
import {shotTotals, renderSaison as renderStat} from '../src/kadetten/js/views/saison.js';
import {normalizeReport, comparisonRows} from '../src/kadetten/js/report.js';

test('Schusseffizienz: Würfe und Quote je Spieler aus den Spielberichten, nur wo beide Werte gemeldet sind', () => {
  const shv = Object.values(JSON.parse(read('src/kadetten/data/game-reports.json')).reports).find(r => r.gameId === 508338);
  const report = normalizeReport(shv, null);
  // KÜTTEL 2/4, MAROS 4/8 aus dem Bericht; ein zweiter Bericht addiert sich; ein Torhüter und unbekannte IDs zählen nicht.
  const totals = shotTotals([report, report], {9: 261608, 20: 271116, 99: 1, 1: 999});
  assert.deepEqual(totals[9], {goals: 4, shots: 8, games: 2});
  assert.deepEqual(totals[20], {goals: 8, shots: 16, games: 2});
  assert.equal(totals[99], undefined);
  assert.equal(totals[1], undefined);
  const broken = {
    teams: [
      {
        players: [
          {id: 5, keeper: false, goals: 3, shots: null},
          {id: 6, keeper: false, goals: 5, shots: 2},
          {id: 7, keeper: true, goals: 0, shots: 0}
        ]
      }
    ]
  };
  assert.deepEqual(shotTotals([broken], {1: 5, 2: 6, 3: 7}), {}, 'fehlende oder unmögliche Würfe werden nicht gezählt');
  assert.deepEqual(shotTotals([], {1: 5}), {});
});

test('Torschützenliste QHL: Spalten Würfe und Quote; ohne Berichte «–», nichts geschätzt', () => {
  const shv = Object.values(JSON.parse(read('src/kadetten/data/game-reports.json')).reports).find(r => r.gameId === 508338);
  const season = {
    season: '2026/27',
    players: {
      9: {shvPlayerId: 261608, games: 8, goals: 10, sevenMeterGoals: 0, twoMinutes: 0},
      20: {shvPlayerId: 271116, games: 8, goals: 20, sevenMeterGoals: 0, twoMinutes: 1},
      21: {shvPlayerId: 5, games: 3, goals: 5, sevenMeterGoals: 0, twoMinutes: 0}
    }
  };
  const ctxFor = load => ({
    route: {view: 'statistik'},
    state: {data: {...data, playerSeason: season}, live: null},
    now,
    load,
    api: {},
    ui: {stat: 'qhl'}
  });
  const ready = dom2(renderStat(ctxFor(() => ({status: 'ready', value: {shv, archive: null}}))));
  const head = [...ready.querySelectorAll('.tbl-real thead th')].map(th => th.textContent);
  assert.deepEqual(head.slice(0, 5), ['Spieler', 'Sp', 'Tore', 'Würfe', 'Quote']);
  const rows = [...ready.querySelectorAll('.tbl-real tbody tr')];
  const cellsOf = nr =>
    [...rows.find(r => r.querySelector('a').getAttribute('href') === '#/team/' + nr).querySelectorAll('td')].map(td =>
      td.textContent.trim()
    );
  assert.deepEqual(
    cellsOf(20).slice(2, 5),
    ['20', '8', '50 %'],
    'Würfe und Quote stammen aus dem Bericht (4/8), Tore der Saison bleiben 20'
  );
  assert.deepEqual(cellsOf(21).slice(3, 5), ['–', '–'], 'kein Bericht: nichts geschätzt');
  assert.equal(ready.querySelector('.sec.tight p.fine'), null, 'keine Hinweise unter der Tabelle');
  const loading = dom2(renderStat(ctxFor(() => ({status: 'loading'}))));
  assert.ok([...loading.querySelectorAll('.tbl-real tbody td.muted')].some(td => td.textContent === '…'));
  const ehl = dom2(
    renderStat({
      ...ctxFor(() => ({status: 'loading'})),
      ui: {stat: 'ehl'},
      state: {
        data: {
          ...data,
          playerSeason: season,
          ehlPlayerSeason: {players: {9: {goals: 3}}, others: [{name: 'Nick Schüle', shirtNumber: 77, goals: 1, twoMinutes: 0}]}
        },
        live: null
      }
    })
  );
  assert.ok(
    ![...ehl.querySelectorAll('.tbl-real thead th')].some(th => th.textContent === 'Würfe'),
    'EHL liefert keine verlässlichen Würfe'
  );
  const ehlRows = [...ehl.querySelectorAll('.tbl-real tbody tr')];
  assert.equal(ehlRows.length, 2, 'Spieler ohne Kader-Profil zählen mit');
  const guest = ehlRows[1];
  assert.match(guest.textContent, /77\s+Nick Schüle/);
  assert.equal(guest.querySelector('a'), null, 'ohne Profil kein Link');
  assert.equal(guest.querySelectorAll('td')[1].textContent.trim(), '1');
});

// ---- Abgeschlossene QHL-Spiele: nur die Statistik, keine Textberichte ----
test('Abgeschlossenes QHL-Spiel (ebenso Cup und Test): eine Ansicht ohne Reiter, Statistik mit allen Zahlen, kein Textbericht', () => {
  const shv = Object.values(JSON.parse(read('src/kadetten/data/game-reports.json')).reports).find(r => r.gameId === 508338);
  const archive = {
    report: {
      headline: 'Kadetten schlagen Suhr Aarau',
      paragraphs: ['Die Kadetten gewinnen 28:20.', 'Der Sieg war nie gefährdet.'],
      generator: 'daten'
    },
    goals: [
      {t: '05:00', s: [0, 1], h: false, n: 'A'},
      {t: '59:00', s: [20, 28], h: false, n: 'A'}
    ]
  };
  const ready = () => ({status: 'ready', value: {shv, archive}});
  // Auch alte Adressen (Rückblick, Live, Vorschau) führen zur Statistik; es gibt keine Reiterleiste und keinen Text.
  for (const hash of [
    '#/spiel/508338',
    '#/spiel/508338/bericht',
    '#/spiel/508338/rueckblick',
    '#/spiel/508338/live',
    '#/spiel/508338/vorschau'
  ]) {
    const d = render(hash, {}, ready);
    assert.equal(d.querySelectorAll('.tabs a').length, 0, hash + ': keine Reiterleiste');
    assert.ok(
      d.querySelector('[aria-labelledby="g-verlauf"]') &&
        d.querySelector('[aria-labelledby="g-cmp"]') &&
        d.querySelector('[aria-labelledby="g-spieler"]'),
      hash + ': Spielverlauf, Teamvergleich, Spielerwerte'
    );
    assert.ok(d.querySelector('[aria-labelledby="g-cmp"] .cmp.skala .tr .fi'), hash + ': Skalenbalken im Teamvergleich');
    assert.equal(d.querySelector('[aria-labelledby="g-text"]'), null, hash + ': kein Textbericht');
    assert.doesNotMatch(d.body.textContent, /Die Kadetten gewinnen 28:20|Rückblick/, hash);
  }
  assert.equal(parseRoute('#/spiel/508338/rueckblick').tab, 'rueckblick', 'alte Adresse bleibt gültig');
});

test('Vor Anpfiff gibt es keine Reiterleiste, nur die Vorschau', () => {
  for (const hash of ['#/spiel/508393', '#/spiel/508393/live', '#/spiel/508393/bericht']) {
    const next = render(hash);
    assert.equal(next.querySelectorAll('.tabs a').length, 0, hash);
    assert.match(next.body.textContent, /Kadetten gegen Suhr Aarau/, hash);
    assert.match(next.body.textContent, /ab Anpfiff/, hash);
  }
});

test('Cup, Testspiele und European League: wie bei der QHL ohne Reiter und ohne Textbericht', () => {
  const find = c => data.games.find(g => competitionOf(g) === c && Array.isArray(g.score));
  const [test, cup, ehl] = ['Test', 'Cup', 'EHL'].map(find);
  assert.ok(test && cup && ehl, 'Beispielspiele der drei Wettbewerbe im Datenbestand');
  const tabs = d => d.querySelectorAll('nav.seg a').length;
  const text = {report: {headline: 'Test gewonnen', paragraphs: ['Ein deutlicher Sieg im Cup.'], generator: 'daten'}, goals: []};

  const t = render('#/spiel/' + test.id);
  assert.equal(tabs(t), 0, 'Testspiel');
  assert.match(t.body.textContent, /liefert die Quelle keine Spielwerte/, 'ehrlicher Hinweis statt Wartemeldung');
  assert.match(render('#/spiel/' + test.id + '/rueckblick').body.textContent, /liefert die Quelle keine Spielwerte/);

  const c = render('#/spiel/' + cup.id + '/rueckblick', {}, () => ({status: 'ready', value: {shv: null, archive: text}}));
  assert.equal(tabs(c), 0, 'Cup');
  assert.doesNotMatch(c.body.textContent, /Test gewonnen|Ein deutlicher Sieg im Cup/, 'kein Textbericht');

  assert.equal(tabs(render('#/spiel/' + ehl.id)), 0, 'EHL');
});

// ---- European League: alle Statistiken der Matchday-App ----
const ehlGame = data.games.find(g => g.league === 'EHL' && Array.isArray(g.score));
const ehlCounts = (shots, goals, saved, post, missed, blocked) => ({shots, goals, saved, post, missed, blocked});
const ehlArchive = () => {
  const [hs, as] = ehlGame.score;
  const zone = (z, shots, goals) => ({zone: z, shots, goals, saved: shots - goals, post: 0, missed: 0, blocked: 0});
  return {
    home: ehlGame.home,
    away: ehlGame.away,
    score: ehlGame.score,
    half: [Math.floor(hs / 2), Math.floor(as / 2)],
    report: {headline: 'Klarer Sieg in der European League', paragraphs: ['Ein deutlicher Heimsieg.'], generator: 'daten'},
    goals: [
      {t: '10:00', s: [1, 0], h: true, n: 'Josip Perić'},
      {t: '59:00', s: ehlGame.score, h: true, n: 'Odinn Rikhardsson'}
    ],
    teamStats: {
      home: {
        goals: hs,
        shots: 60,
        misses: 14,
        efficiency: 65,
        sevenGoals: 3,
        sevenShots: 4,
        twoMinutes: 2,
        warnings: 1,
        disqualifications: 1,
        technicalFaults: 9
      },
      guest: {
        goals: as,
        shots: 58,
        misses: 17,
        efficiency: 55,
        sevenGoals: 2,
        sevenShots: 3,
        twoMinutes: 4,
        warnings: 2,
        disqualifications: 0,
        technicalFaults: 12
      }
    },
    players: [
      {id: 11, number: 10, home: true, name: 'PERIC Josip', goals: 9, shots: 11, seven: 2, sevenShots: 2, twoMinutes: 0, yellow: 1, red: 1},
      {
        id: 12,
        number: 6,
        home: true,
        name: 'RIKHARDSSON Odinn',
        goals: 6,
        shots: 8,
        seven: 1,
        sevenShots: 2,
        twoMinutes: 1,
        yellow: 0,
        red: 0
      },
      {id: 13, number: 1, home: true, name: 'BERGMANN Leon', goalkeeper: true, saves: 12, savesFaced: 30},
      {id: 22, number: 12, home: false, name: 'TORWART Tom', goalkeeper: true, saves: 9, savesFaced: 28},
      {id: 21, number: 7, home: false, name: 'GEGNER Gerd', goals: 8, shots: 12, seven: 1, sevenShots: 1, twoMinutes: 2, yellow: 0, red: 0}
    ],
    shotStats: {
      home: {
        ...ehlCounts(60, hs, 14, 3, 14, 5),
        zones: [zone('LLD', 10, 5), zone('PTY', 4, 3), zone('XYZ', 2, 1)],
        halves: [
          {half: 'H1', shots: 30, goals: 18},
          {half: 'H2', shots: 30, goals: hs - 18}
        ],
        keepers: [
          {
            id: 13,
            name: 'BERGMANN Leon',
            shots: 30,
            saves: 12,
            sevenShots: 3,
            sevenSaves: 1,
            zones: [
              {zone: 'LLD', shots: 10, saved: 5},
              {zone: 'PTY', shots: 3, saved: 1}
            ]
          }
        ]
      },
      away: {...ehlCounts(58, as, 12, 4, 17, 3), zones: [zone('CLD', 8, 4)], halves: null, keepers: []}
    }
  };
};

test('European League: Statistik mit allen Werten der Matchday-App', () => {
  assert.ok(ehlGame, 'Beispielspiel der European League im Datenbestand');
  const d = render('#/spiel/' + ehlGame.id, {}, () => ({status: 'ready', value: {shv: null, archive: ehlArchive()}}));
  assert.equal(d.querySelectorAll('nav.seg a').length, 0, 'eine Ansicht ohne Reiter');
  // Teamvergleich: Würfe, Fehlwürfe, Disqualifikationen kommen neben den bisherigen Zeilen dazu.
  const labels = [...d.querySelectorAll('[aria-labelledby="g-cmp"] .cmp .bar > span')].map(n => n.textContent.replace('?', '').trim());
  for (const l of [
    'Tore',
    'Würfe',
    'Fehlwürfe',
    'Wurfquote',
    'Paraden',
    '7-m',
    'Zeitstrafen',
    'Verwarnungen',
    'Disqualifikationen',
    'Technische Fehler'
  ])
    assert.ok(labels.includes(l), 'Teamvergleich: ' + l + ' in ' + labels.join(', '));
  assert.ok(labels.indexOf('Würfe') < labels.indexOf('Fehlwürfe') && labels.indexOf('Fehlwürfe') < labels.indexOf('Wurfquote'));
  // Spieler: Rückennummer, Disqualifikationen, Toptorschützen
  const players = d.querySelector('[aria-labelledby="g-spieler"]');
  assert.deepEqual(
    [...players.querySelectorAll('thead th')].map(th => th.textContent),
    ['Spieler', 'Tore/W', 'Quote', '7-m', '2′', 'G', 'R']
  );
  assert.match(players.querySelector('tbody tr th').textContent, /^10\s/, 'Rückennummer vor dem Namen');
  assert.deepEqual(
    [...players.querySelectorAll('.scorers li')].map(li => li.textContent.replace(/\s+/g, ' ').trim().slice(0, 1)),
    ['9', '6']
  );
  // Wurfanalyse: wie die Würfe endeten, Zonen inkl. weitere, Halbzeitquoten, Paraden nach Zone
  const wurf = d.querySelector('[aria-labelledby="g-wurf"]');
  assert.ok(wurf);
  assert.deepEqual(
    [...wurf.querySelectorAll('.cmp .bar > span')].map(n => n.textContent.trim()),
    ['Tore', 'Vom Torhüter gehalten', 'Pfosten / Latte', 'Daneben', 'Geblockt']
  );
  assert.match(wurf.textContent, /Weitere Wurfzone/);
  assert.deepEqual(
    [...wurf.querySelectorAll('.halves > div span')].map(n => n.textContent),
    ['1. Halbzeit', '2. Halbzeit'],
    'Quote je Halbzeit nur dort, wo die Quelle sie liefert'
  );
  assert.equal(wurf.querySelectorAll('.halves').length, 1);
  const keeper = wurf.querySelector('details.keeper-zones');
  assert.ok(keeper);
  assert.match(keeper.textContent, /Paraden nach Wurfzone/);
  assert.match(keeper.textContent, /Siebenmeter gehalten: 1 \/ 3/);
  assert.equal(keeper.querySelectorAll('tbody tr').length, 2);
  assert.match(keeper.textContent, /Links · Distanz/);
  // Die alte Adresse des Rückblicks zeigt dieselbe Statistik, aber keinen Text
  const back = render('#/spiel/' + ehlGame.id + '/rueckblick', {}, () => ({status: 'ready', value: {shv: null, archive: ehlArchive()}}));
  assert.equal(back.querySelector('.prose'), null);
  assert.doesNotMatch(back.body.textContent, /Klarer Sieg in der European League/);
});

test('Teamvergleich: Zeilen nur mit Werten beider Teams, keine erfundenen Disqualifikationen bei QHL', () => {
  const shv = Object.values(JSON.parse(read('src/kadetten/data/game-reports.json')).reports).find(r => r.gameId === 508338);
  const rows = comparisonRows(normalizeReport(shv, null)).map(r => r.label);
  assert.ok(rows.includes('Würfe'));
  assert.ok(!rows.includes('Fehlwürfe') && !rows.includes('Disqualifikationen'), 'Quelle meldet sie nicht: keine Zeile');
});

test('Tabelle: Bilanz als farbiger Balken statt Spalte S-U-N', () => {
  const t = render('#/statistik');
  assert.doesNotMatch(t.body.textContent, /S-U-N/);
  const bars = [...t.querySelectorAll('.wld')];
  assert.ok(bars.length > 0, 'Balken vorhanden');
  assert.match(bars[0].getAttribute('aria-label'), /^\d+ Siege, \d+ Unentschieden, \d+ Niederlagen$/);
  assert.equal(bars[0].querySelectorAll('i').length, 3);
});

test('Startseite: Kachel «Tabelle QHL» nennt Rang, Punkte und Abstand und führt zur Tabelle', () => {
  const d = render('#/'),
    link = d.querySelector('a.tl-c[href="#/statistik"]');
  assert.ok(!link.hasAttribute('aria-label'), 'der sichtbare Text ist der Name (Sprachsteuerung)');
  assert.match(link.textContent, /^Tabelle QHL\d+\.\d+ Punkte, (einer|\d+|gleich viele) (hinter|vor|wie) /);
  assert.doesNotMatch(d.querySelector('[aria-labelledby="j-saison"]').textContent, /Platz/, 'der Rang steht nur einmal');
});

test('Tipp-Karte vor Anpfiff ohne erklärenden Text', () => {
  const card = tipCard({game: {id: 1, home: 'Kadetten Schaffhausen', away: 'HSC Suhr Aarau'}, tip: null, points: null, locked: false});
  assert.doesNotMatch(String(card), /Ohne Einsatz|richtige Differenz/);
  assert.match(
    String(tipCard({game: {id: 1, home: 'A', away: 'B'}, tip: [20, 18], points: 3, locked: true})),
    /Tipp abgegeben: A 20, B 18[\s\S]*20 : 18[\s\S]*3 Punkte · exakt getippt/
  );
});

test('Feinschliff: Verlauf im Band bleibt lesbar, keine harten Streifen an der Kante, Schein und Karten mit Schatten (hell ohne Rand)', () => {
  const stops = [...light['band-bg'].matchAll(/linear-gradient\(([^)]*)\)/g)].flatMap(m =>
    [...m[1].matchAll(/#[0-9a-f]{6}\b/g)].map(x => x[0])
  );
  assert.ok(stops.length >= 3 && stops.includes('#ff5d00'), 'Verlauf läuft durch das Wappenorange');
  for (const stop of stops) assert.ok(contrast(light['c-ink'], stop) >= 4.5, `Tinte auf ${stop}`);
  const components = read('src/kadetten/css/components.css');
  assert.match(
    components,
    /\.band \{[^}]*background: var\(--band-bg\), var\(--c-accent\)/,
    'Orange bleibt als Grundfarbe unter dem Verlauf'
  );
  assert.doesNotMatch(components, /\.band::after/, 'die Kante des Bands trägt keine Streifen mehr');
  for (const stop of light['stage-bg'].matchAll(/#[0-9a-f]{6}\b/g))
    assert.ok(contrast(light['c-ink'], stop[0]) >= 4.5, `Platte und Titelbereich: Tinte auf ${stop[0]}`);
  assert.match(components, /\.band \+ \*::before \{[^}]*var\(--band-glow\)[^}]*pointer-events: none/, 'Schein unter dem Schnitt');
  assert.match(
    components,
    /\.card \{[^}]*border: 1px solid var\(--c-card-edge\); box-shadow: var\(--card-shadow\)/,
    'Karten: Schatten, Rand nur im dunklen Thema'
  );
  assert.match(components, /var\(--fill, var\(--c-chip-soft\)\)/, 'nicht gewählte Knöpfe halbdurchsichtig');
  assert.match(light.stripes, /var\(--c-ink\) 0 6px/, 'Marker und Ränder behalten die harten Streifen');
  for (const key of ['band-glow', 'c-chip-soft', 'card-shadow', 'float-shadow', 'glass-float', 'glass-rim', 'glass-sheet']) {
    assert.ok(light[key], `hell: ${key}`);
    assert.notEqual(dark[key], light[key], `dunkel hat einen eigenen Wert für ${key}`);
    assert.equal(tokens.split(`--${key}:`).length - 1, 3, `${key}: hell, dunkel (System) und dunkel (gewählt)`);
  }
});

test('Milchglas: nur an fünf Stellen, nur mit Unterstützung, mit deckendem Rückfall', () => {
  const glass = read('src/kadetten/css/glass.css');
  assert.match(read('src/kadetten/css/app.css'), /@import '\.\/glass\.css' layer\(views\);/);
  const supports = glass.slice(glass.indexOf('@supports'), glass.indexOf('@media (prefers-reduced-transparency'));
  const fallback = glass.slice(glass.indexOf('@media (prefers-reduced-transparency'));
  const outside = glass.slice(0, glass.indexOf('@supports'));
  assert.doesNotMatch(outside, /backdrop-filter/, 'Unschärfe nur innerhalb von @supports');
  assert.match(supports, /^@supports \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\)/);
  const selectors = [...supports.matchAll(/^\s{2}([^{@]+)\{[^}]*backdrop-filter/gm)].map(m => m[1].trim());
  assert.deepEqual(selectors, [
    '.glassbar, .nav, .sec.ort:not(.plain) .ort-c',
    '.icb:not(.on), .back',
    '.lead-story:has(> img) .lead-copy::before',
    '.sheet',
    '.sheet::backdrop'
  ]);
  for (const css of [glass, read('src/kadetten/css/components.css'), read('src/kadetten/css/views.css')]) {
    for (const rule of css.matchAll(/([^{}]+)\{[^}]*backdrop-filter: blur/g))
      assert.doesNotMatch(
        rule[1],
        /tbl|\.rl\b|\.event|\.prose|\.fb\b|\.card\b|\.plain-list/,
        'kein Glas auf Listen, Tabellen, Ticker, Text, Feldbild: ' + rule[1].trim()
      );
  }
  for (const sel of selectors)
    assert.ok(fallback.includes((sel.endsWith('::before') ? sel.slice(0, -'::before'.length) : sel) + ' {'), 'Rückfall für ' + sel);
  assert.equal(
    (fallback.match(/backdrop-filter: none/g) || []).length,
    (selectors.length - 1) * 2,
    'jede Glasfläche wird bei «Transparenz reduzieren» deckend'
  );
  assert.match(fallback, /\.lead-story:has\(> img\) \.lead-copy::before \{ display: none; \}/, 'Aufmacher: Glasschicht entfällt');
  assert.match(
    supports,
    /\.lead-copy::before \{[^}]*mask-image: linear-gradient\(transparent, #000 70%\)/,
    'Glas im Aufmacher läuft zum Foto hin aus'
  );
  assert.ok(render('#/').querySelector('.plate-sec > .plate + .glassbar'), 'die Aktionsleiste liegt auf der Platte');
});

test('Drei Kachelarten: Zeile, Kennzahl und Fokus mit festen Massen aus Tokens', () => {
  const tokens = read('src/kadetten/css/tokens.css'),
    views = read('src/kadetten/css/views.css');
  for (const t of ['--tile-h: 76px', '--kn-h: 96px', '--tile-pad: var(--s-4)']) assert.ok(tokens.includes(t), t);
  assert.doesNotMatch(views, /min-height: 76px/, 'Zeilenhöhe nur über --tile-h');
  assert.doesNotMatch(views, /\.prog-row|\.prog-leg|\.stats\.q3/, 'alte Sonderkacheln sind entfernt');
  // Mein Bereich: ohne gespieltes Quiz eine Zeile statt drei leerer Kennzahlen, Sammelkarten als Zeile mit Balken
  const mein = render('#/ich');
  assert.equal(mein.querySelectorAll('.kn-row > .card.kn').length, 0, 'keine Kacheln mit Nullen');
  assert.match(mein.querySelector('a.card.rowcard.tile[href="#/quiz"]').textContent, /Noch kein Quiz gespielt/);
  const karten = mein.querySelector('a.card.rowcard.tile[href="#/sammlung"]');
  assert.ok(karten, 'Sammelkarten als Zeile');
  assert.match(karten.textContent, /von \d+ Karten/);
  assert.doesNotMatch(karten.querySelector('.t').textContent, /Sammelkarten/, 'Zahl und Titel wiederholen nicht dasselbe Wort');
  assert.ok(karten.querySelector('.sub-bar i'), 'dünner Fortschrittsbalken');
  assert.equal(mein.querySelector('.prog'), null);
  assert.equal(mein.querySelector('#m-dich'), null, '«Für dich» entfällt: Lieblingsspieler und Einstellungen stehen unter Einstellungen');
  assert.ok(mein.querySelector('.band-acts a[href="#/ich/einstellungen"]'), 'Einstellungen bleiben über das Zahnrad erreichbar');
  // Startseite: Zeilen haben dieselbe Klasse und damit dieselbe Mindesthöhe
  const start = render('#/');
  for (const el of start.querySelectorAll('a.rowcard.tile, a.quizcard.tile, .card.list.tile')) assert.ok(el.classList.contains('tile'));
});

test('Formzeile (S/U/N) wird von keiner anderen Ansicht überschrieben und bleibt einzeilig', () => {
  const css = readdirSync('src/kadetten/css')
    .filter(f => f.endsWith('.css'))
    .map(f => [f, read('src/kadetten/css/' + f)]);
  const owners = css.filter(([, text]) => /(^|[\s,}])\.form\s*[{,]/m.test(text)).map(([f]) => f);
  assert.deepEqual(owners, ['components.css'], 'die Kasse nutzt .kasse-form, nicht .form');
});

test('Elverum: Kurzname und mitgeliefertes Wappen, auch ohne Eintrag im Datenstand', async () => {
  const {shortTeam} = await import('../src/kadetten/js/logic.js');
  const {crestSrc} = await import('../src/kadetten/js/views/parts.js');
  assert.equal(shortTeam('Elverum Handball'), 'Elverum');
  assert.equal(shortTeam('Elverum Håndball'), 'Elverum');
  setLogos({});
  assert.equal(crestSrc('Elverum Handball'), 'assets/clubs/club-500404.webp');
  assert.equal(crestSrc('Elverum Håndball'), 'assets/clubs/club-500404.webp');
  assert.equal(crestSrc('Unbekannt HC'), null);
  assert.ok(existsSync(new URL('../src/kadetten/assets/clubs/club-500404.webp', import.meta.url)));
  setLogos(data.clubLogos);
});

test('Teamvergleich: rote Karte aus den Spielerwerten des SHV zählt als Disqualifikation', () => {
  const shv = structuredClone(
    Object.values(JSON.parse(read('src/kadetten/data/game-reports.json')).reports).find(r => r.gameId === 508338)
  );
  shv.teams[1].players[0].redCards = 1;
  const row = comparisonRows(normalizeReport(shv, null)).find(r => r.label === 'Disqualifikationen');
  assert.ok(row, 'Zeile erscheint, sobald eine rote Karte gemeldet ist');
  assert.deepEqual([row.home, row.away], [0, 1]);
});

test('Nächstes Spiel als erste oder letzte Zeile: Markierung folgt den runden Ecken der Karte', () => {
  const views = read('src/kadetten/css/views.css');
  assert.match(views, /\.next-wrap:first-child, \.next-wrap:last-child \{ overflow: hidden; \}/);
  for (const [zeile, ecken] of [
    ['first', ['top-left', 'top-right']],
    ['last', ['bottom-left', 'bottom-right']]
  ]) {
    const rule = views.match(new RegExp(`\\.next-wrap:${zeile}-child \\{ (border-[^}]+) \\}`))?.[1] || '';
    for (const ecke of ecken) assert.ok(rule.includes(`border-${ecke}-radius: calc(var(--r-card) - 1px)`), `${zeile}: ${ecke}`);
  }
});
