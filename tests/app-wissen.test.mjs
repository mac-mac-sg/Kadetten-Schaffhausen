import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {parseRoute, href} from '../src/kadetten/js/router.js';
import {ARTICLES, GROUPS, CHAPTERS, article, positionArticle} from '../src/kadetten/js/wissen/inhalt.js';
import {feldbild, arrowPath} from '../src/kadetten/js/wissen/feld.js';
import {RULES} from '../src/kadetten/js/rules.js';
import {renderWissen} from '../src/kadetten/js/views/wissen.js';
import {renderIch} from '../src/kadetten/js/views/ich.js';
import {renderJetzt} from '../src/kadetten/js/views/jetzt.js';
import {renderMein} from '../src/kadetten/js/views/sammlung.js';
import {decodeDeep} from '../src/kadetten/js/text.js';
import {setLogos} from '../src/kadetten/js/views/parts.js';

const data = decodeDeep(JSON.parse(readFileSync('server/seed.json', 'utf8')));
const now = Date.parse('2026-11-05T10:00:00Z');
const dom = fragment => parseHTML('<html><body>' + String(fragment) + '</body></html>').document;
function page(hash, ui = {}) {
  setLogos(data.clubLogos);
  const route = parseRoute(hash);
  return dom(renderWissen({route, ui}));
}

test('Routen: Wissen mit Kapitel und Artikel; alte Spielzug-Links führen zu den Positionen', () => {
  assert.deepEqual(parseRoute('#/wissen'), {area: null, view: 'wissen', chapter: 'regeln'});
  assert.deepEqual(parseRoute('#/wissen/aufstellungen'), {area: null, view: 'wissen', chapter: 'aufstellungen'});
  assert.deepEqual(parseRoute('#/wissen/aufstellungen/angriff'), {area: null, view: 'wissen', chapter: 'aufstellungen', id: 'angriff'});
  assert.deepEqual(parseRoute('#/wissen/regeln/7m'), {area: null, view: 'wissen', chapter: 'regeln', id: '7m'});
  assert.deepEqual(parseRoute('#/wissen/positionen/pos-kreis'), {area: null, view: 'wissen', chapter: 'positionen', id: 'pos-kreis'});
  assert.deepEqual(parseRoute('#/wissen/spielzuege/kreuzen/2'), {area: null, view: 'wissen', chapter: 'positionen'}, 'alte Spielzug-Links');
  assert.equal(parseRoute('#/wissen/quatsch/kreuzen').id, undefined);
  assert.equal(parseRoute('#/wissen/regeln/a b').id, undefined);
  assert.equal(href.wissen(), '#/wissen');
  assert.equal(href.wissen('regeln'), '#/wissen');
  assert.equal(href.wissen('aufstellungen'), '#/wissen/aufstellungen');
  assert.equal(href.wissen('aufstellungen', 'abwehr'), '#/wissen/aufstellungen', 'Abwehr ist die Standard-Übersicht');
  assert.equal(href.wissen('aufstellungen', 'angriff'), '#/wissen/aufstellungen/angriff');
  assert.equal(href.wissen('positionen', 'pos-tor'), '#/wissen/positionen/pos-tor');
});

test('Inhalte: eindeutige Kennungen, vollständige Texte, gültige Verweise', () => {
  const ids = ARTICLES.map(a => a.id);
  assert.equal(new Set(ids).size, ids.length, 'Kennungen sind eindeutig');
  assert.ok(ARTICLES.filter(a => a.chapter === 'regeln').length >= 20, 'rund 20 Regelartikel');
  for (const a of ARTICLES) {
    assert.ok(
      CHAPTERS.some(([c]) => c === a.chapter),
      a.id + ': Kapitel'
    );
    if (GROUPS[a.chapter])
      assert.ok(
        GROUPS[a.chapter].some(([g]) => g === a.group),
        a.id + ': Gruppe'
      );
    assert.ok(a.title && a.short && a.body.length, a.id + ': Titel, Kurzfassung und Text');
    assert.match(a.id, /^[A-Za-z0-9_-]{1,80}$/, a.id + ': gültige Adresse');
    for (const r of a.related || []) assert.ok(article(r), `${a.id}: Verweis auf ${r}`);
  }
  for (const [chapter] of CHAPTERS)
    for (const [group] of GROUPS[chapter] || [])
      assert.ok(
        ARTICLES.some(a => a.chapter === chapter && a.group === group),
        group + ' ist nicht leer'
      );
});

test('Regeln: die bisherigen Kurztexte bleiben die Quelle der «?»-Blätter', () => {
  for (const id of ['7m', '2min', 'gelb', 'rot', 'parade', 'wurfquote', 'tf', 'passiv', 'auszeit', 'tordifferenz', 'punkte'])
    assert.ok(RULES[id], id);
  assert.equal(RULES['7m'][0], 'Siebenmeter (7-m)');
  assert.ok(RULES.wurfzonen, 'neue Begriffe stehen ebenfalls im Blatt');
  assert.equal(RULES['abwehr-6-0'], undefined, 'nur Regeln, keine Formationen');
});

test('Feldbilder: Spieler liegen im Feld, keine Spielzüge mehr', () => {
  for (const a of ARTICLES.filter(x => x.field))
    for (const p of a.field.players) assert.ok(p.x >= 0 && p.x <= 220 && p.y >= 0 && p.y <= 150, `${a.id}: ${p.l} liegt im Feld`);
  assert.deepEqual([...new Set(ARTICLES.map(a => a.chapter))], ['regeln', 'positionen', 'aufstellungen']);
  const svg = dom(
    feldbild({
      label: 'Test',
      players: [
        {l: 'RM', x: 110, y: 100, team: 'a'},
        {l: '1', x: 90, y: 70, team: 'd'}
      ],
      moves: [{k: 'pass', from: [110, 100], to: [200, 100]}],
      ball: 'RM'
    })
  ).querySelector('svg');
  assert.equal(svg.getAttribute('role'), 'img');
  assert.equal(svg.getAttribute('aria-label'), 'Test');
  assert.equal(svg.querySelectorAll('.fb-p').length, 2);
  assert.equal(svg.querySelectorAll('.fb-ball').length, 1);
  assert.ok(!/style=/.test(svg.outerHTML), 'keine style-Attribute (CSP)');
  assert.equal(arrowPath([0, 0], [5, 0]), '', 'zu kurze Wege ergeben keinen Pfeil');
});

test('Übersicht: drei Kapitel als Reiter, Gruppen mit Verweisen, Zurück zu Mein Bereich', () => {
  const d = page('#/wissen');
  assert.equal(d.querySelectorAll('h1').length, 1);
  assert.equal(d.querySelector('h1').textContent, 'Wissen');
  assert.deepEqual(
    [...d.querySelectorAll('nav.seg a')].map(a => a.textContent.trim()),
    ['Regeln', 'Aufstellungen', 'Positionen']
  );
  assert.equal(d.querySelector('nav.seg a[aria-current="page"]').textContent.trim(), 'Regeln');
  assert.ok(d.querySelector('.band-sub a.back[href="#/ich"]'), 'Zurück zu Mein Bereich');
  assert.ok(d.querySelectorAll('.plain-list a').length >= 20);
  assert.ok(d.querySelector('a[href="#/wissen/regeln/7m"]'));
  assert.ok(page('#/wissen/aufstellungen').querySelector('a[href="#/wissen/aufstellungen/abwehr-6-0"]'));
  assert.ok(page('#/wissen/positionen').querySelector('a[href="#/wissen/positionen/pos-kreis"]'));
});

test('Artikel: Regel mit Text und Verweisen, Formation mit Feldbild und drei Karten, Position mit Feldbild', () => {
  const rule = page('#/wissen/regeln/7m');
  assert.equal(rule.querySelector('h1').textContent, 'Siebenmeter (7-m)');
  assert.match(rule.body.textContent, /vier Tore aus fünf Würfen/);
  assert.ok(rule.querySelector('a[href="#/wissen/regeln/spielfeld"]'), 'Verweis auf verwandten Artikel');
  const form = page('#/wissen/aufstellungen/abwehr-5-1');
  assert.equal(form.querySelector('h1').textContent, 'Abwehr 5-1');
  assert.equal(form.querySelector('.band-sub a.back').getAttribute('href'), '#/wissen/aufstellungen', 'zurück zur Übersicht Abwehr');
  assert.equal(form.querySelector('figure.fb svg').getAttribute('role'), 'img');
  assert.deepEqual(
    [...form.querySelectorAll('.wk-three .card h2')].map(h => h.textContent),
    ['Idee', 'Stärke', 'Schwäche']
  );
  assert.equal(
    page('#/wissen/aufstellungen/angriff-3-3').querySelector('.band-sub a.back').getAttribute('href'),
    '#/wissen/aufstellungen/angriff',
    'Angriff: zurück zur Übersicht Angriff'
  );
  const pos = page('#/wissen/positionen/pos-kreis');
  assert.equal(pos.querySelector('h1').textContent, 'Kreis');
  assert.equal(pos.querySelector('.band-sub a.back').getAttribute('href'), '#/wissen/positionen');
  assert.equal(pos.querySelectorAll('.fb-hl').length, 1, 'genau eine Position hervorgehoben');
  assert.equal(pos.querySelectorAll('.fb-ghost').length, 5);
  assert.equal(page('#/wissen/regeln/gibt-es-nicht').querySelector('h1').textContent, 'Wissen', 'unbekannt führt zur Übersicht');
});

test('Einstellungen ohne Regelliste; Mein Bereich führt ins Wissen, kein Buch-Symbol mehr', () => {
  const ich = dom(renderIch({theme: 'system', state: {data, live: null}, ui: {}, now}));
  assert.ok(!ich.querySelector('[data-rule]'), 'keine Regelliste mehr');
  assert.doesNotMatch(ich.body.textContent, /Regeln kurz erklärt/);
  setLogos(data.clubLogos);
  const home = dom(
    renderJetzt({
      route: parseRoute('#/'),
      state: {data, live: null},
      now,
      load: () => ({status: 'loading'}),
      api: {},
      ui: {},
      theme: 'system'
    })
  );
  assert.ok(!home.querySelector('a[href="#/wissen"].icb'), 'kein Buch-Symbol auf der Titelseite');
  const mein = dom(renderMein({state: {data, live: null}, now, ui: {}}));
  assert.deepEqual(
    [...mein.querySelectorAll('[aria-labelledby="m-wissen"] .rl')].map(a => a.getAttribute('href')),
    [href.wissen('regeln'), '#/wissen/aufstellungen', '#/wissen/positionen']
  );
  assert.ok(mein.querySelector('[aria-labelledby="m-wissen"] a.more[href="#/wissen"]'));
  const kreis = data.players?.find?.(p => p.position === 'Kreis');
  assert.equal(positionArticle('Kreis').id, 'pos-kreis');
  assert.equal(positionArticle('Rückraum mitte').id, 'pos-rueckraum-mitte');
  assert.equal(positionArticle('Flügel links').id, 'pos-fluegel-links');
  assert.equal(positionArticle('Tor').id, 'pos-tor');
  assert.equal(positionArticle('Trainer'), null);
  void kreis;
});

test('Quellcode: Wissen-Ansicht und Blatt «Mehr dazu» sind eingebunden, der Bereich wird nachgeladen', () => {
  const main = readFileSync('src/kadetten/js/main.js', 'utf8');
  const wissen = readFileSync('src/kadetten/js/controllers/wissen.js', 'utf8');
  assert.match(main, /\.\.\.wissen\.views/, 'die Ansicht kommt vom Wissen-Steuermodul');
  assert.match(wissen, /wissen: renderView/);
  assert.match(wissen, /import\('\.\.\/wissen\/modul\.js'\)/, 'Wissen wird nachgeladen');
  for (const file of ['main.js', 'shell.js', ...readdirSync('src/kadetten/js/controllers').map(f => 'controllers/' + f)])
    assert.doesNotMatch(
      readFileSync('src/kadetten/js/' + file, 'utf8'),
      /^import .*(\/wissen\/|views\/wissen|rules\.js)/m,
      'kein statischer Import des Wissensbereichs: ' + file
    );
  assert.match(wissen, /Mehr dazu/);
  assert.doesNotMatch(wissen, /steuerung|wk-scrub/, 'keine Spielzug-Wiedergabe mehr');
  const bericht = readFileSync('src/kadetten/js/views/bericht.js', 'utf8');
  assert.match(bericht, /ruleButton\('wurfzonen'\)/);
});

test('Aufstellungen: Abwehr und Angriff als Umschalter, darunter alle Formationen als Übersicht; Tipp öffnet das Detail', () => {
  const d = page('#/wissen/aufstellungen');
  assert.equal(d.querySelectorAll('h1').length, 1);
  assert.deepEqual(
    [...d.querySelectorAll('nav.chips[aria-label="Art"] a')].map(a => [a.textContent.trim(), a.getAttribute('href')]),
    [
      ['Abwehr', '#/wissen/aufstellungen'],
      ['Angriff', '#/wissen/aufstellungen/angriff']
    ]
  );
  assert.equal(d.querySelector('nav.chips[aria-label="Art"] a[aria-current]').textContent.trim(), 'Abwehr');
  assert.equal(d.querySelectorAll('nav.chips').length, 1, 'keine Wahlknöpfe je Formation mehr');
  assert.equal(d.querySelector('.wk-main'), null, 'kein grosses Feldbild auf der Übersicht');
  const minis = [...d.querySelectorAll('.wk-cmp .wk-mini')];
  assert.deepEqual(
    minis.map(a => a.querySelector('.wk-mt').textContent),
    ['6-0', '5-1', '3-2-1', '4-2', 'Mann']
  );
  assert.equal(minis[1].getAttribute('href'), '#/wissen/aufstellungen/abwehr-5-1');
  for (const svg of d.querySelectorAll('.wk-cmp svg'))
    assert.equal(svg.getAttribute('aria-hidden'), 'true', 'Mini-Bilder sind Zierde, der Titel steht im Link');
  assert.match(minis[0].textContent, /kompakt/i);
  const angriff = page('#/wissen/aufstellungen/angriff');
  assert.equal(angriff.querySelector('nav.chips[aria-label="Art"] a[aria-current]').textContent.trim(), 'Angriff');
  assert.deepEqual(
    [...angriff.querySelectorAll('.wk-cmp .wk-mt')].map(b => b.textContent),
    ['3-3', '2 Kreisläufer', '7 gegen 6']
  );
  assert.equal(
    page('#/wissen/aufstellungen/gibt-es-nicht').querySelectorAll('.wk-cmp .wk-mini').length,
    5,
    'unbekannt führt zur Übersicht'
  );
});

test('Positionen: eigener Reiter mit allen Positionen als Übersicht', () => {
  const d = page('#/wissen/positionen');
  assert.equal(d.querySelector('nav.seg a[aria-current="page"]').textContent.trim(), 'Positionen');
  const minis = [...d.querySelectorAll('.wk-cmp .wk-mini')];
  assert.equal(minis.length, 7);
  assert.ok(minis.every(a => /^#\/wissen\/positionen\/pos-/.test(a.getAttribute('href'))));
  assert.equal(page('#/wissen/spielzuege').querySelectorAll('.wk-cmp .wk-mini').length, 7, 'alte Spielzug-Links landen hier');
});

test('Zurück-Taste: Umschalten Abwehr/Angriff ersetzt den Verlaufseintrag, eine Detailseite ist ein eigener Schritt', async () => {
  const {replacesHistory, parentHash} = await import('../src/kadetten/js/router.js');
  assert.equal(replacesHistory('#/wissen/aufstellungen', '#/wissen/aufstellungen/angriff'), true);
  assert.equal(replacesHistory('#/wissen/aufstellungen/angriff', '#/wissen/aufstellungen'), true);
  assert.equal(replacesHistory('#/wissen/aufstellungen', '#/wissen/aufstellungen/abwehr-5-1'), false, 'Detail: Zurück führt zur Übersicht');
  assert.equal(replacesHistory('#/wissen/aufstellungen', '#/wissen/positionen'), false, 'Kapitelwechsel bleibt ein Schritt');
  assert.equal(replacesHistory('#/wissen', '#/wissen/regeln/7m'), false, 'Regel-Artikel: Zurück führt zur Liste');
  assert.equal(replacesHistory('#/team/10', '#/wissen/positionen/pos-kreis'), false, 'Einstieg von aussen bleibt ein Schritt');
  assert.equal(parentHash('#/wissen/aufstellungen/angriff-7-6'), '#/wissen/aufstellungen/angriff');
  assert.equal(parentHash('#/wissen/aufstellungen/abwehr-mann'), '#/wissen/aufstellungen');
  assert.equal(parentHash('#/wissen/aufstellungen/angriff'), '#/ich');
  assert.equal(parentHash('#/wissen/positionen/pos-tor'), '#/wissen/positionen');
});

test('Positionen: das kleine Modul kennt genau die Positions-Artikel, das Profil braucht den Wissensbereich nicht', async () => {
  const {POSITION_IDS, positionArticleId} = await import('../src/kadetten/js/wissen/positionen.js');
  assert.deepEqual(
    [...POSITION_IDS].sort(),
    ARTICLES.filter(a => a.chapter === 'positionen')
      .map(a => a.id)
      .sort()
  );
  assert.equal(positionArticleId('Rückraum mitte'), 'pos-rueckraum-mitte');
  assert.equal(positionArticleId('Trainer'), null);
  const team = readFileSync('src/kadetten/js/views/team.js', 'utf8');
  assert.doesNotMatch(team, /wissen\/inhalt/, 'Spielerprofil lädt keine Wissensinhalte');
});
