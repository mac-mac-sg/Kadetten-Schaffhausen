// 7-Meter-Duell: Spiellogik, Wischen, Rekorde, Ansicht und Route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, statSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {parseRoute, parentHash, href} from '../src/kadetten/js/router.js';
import {
  ZONES,
  DIVE,
  POSES,
  SHOTS,
  DUELL_KEY,
  poseSrc,
  keeperGuess,
  resolveShot,
  shoot,
  swipeShot,
  goals,
  verdict,
  duellStats,
  recordRound,
  quote
} from '../src/kadetten/js/duell.js';
import {renderDuell, shotText} from '../src/kadetten/js/views/duell.js';
import {renderIch} from '../src/kadetten/js/views/ich.js';
import {renderMein} from '../src/kadetten/js/views/sammlung.js';

const seq = values => {
  let i = 0;
  return () => values[i++ % values.length];
};
const memory = () => {
  const m = new Map();
  return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)};
};
const doc = view => parseHTML('<html><body>' + String(view) + '</body></html>').document;
const shot = (zone, result, guess = zone, power = 'platziert') => ({zone, result, guess, power});

test('Duell: Route #/duell unter den Einstellungen, Zurück führt dorthin', () => {
  assert.deepEqual(parseRoute('#/duell'), {area: null, view: 'duell'});
  assert.equal(href.duell(), '#/duell');
  assert.equal(parentHash('#/duell'), '#/ich/einstellungen');
});

test('Duell: Posen für jede Zone, Bilder liegen als eigene Kopien bei (klein, WebP)', () => {
  assert.deepEqual(
    Object.keys(DIVE),
    ZONES.map(([id]) => id)
  );
  assert.equal(POSES.length, 9);
  for (const pose of POSES) {
    const file = 'src/kadetten/' + poseSrc(pose);
    assert.ok(existsSync(file), file);
    assert.ok(statSync(file).size < 40_000, file + ' bleibt klein');
  }
});

test('Duell: Torhüter rät frei oder liest die bevorzugte Seite des Werfers', () => {
  assert.equal(
    keeperGuess([], () => 0),
    'ol'
  );
  assert.equal(
    keeperGuess([], () => 0.99),
    'ur'
  );
  const history = [shot('or', 'tor'), shot('ur', 'tor'), shot('ol', 'tor')];
  // Erste Zahl < 0,4: liest die Seite (rechts), zweite wählt die Höhe.
  assert.equal(keeperGuess(history, seq([0.1, 0.7])), 'ur');
  assert.equal(keeperGuess(history, seq([0.1, 0.2])), 'or');
});

test('Duell: Ergebnis hängt von Ecke, Seite und Härte ab', () => {
  assert.equal(
    resolveShot('ol', 'platziert', 'ol', () => 0.9),
    'gehalten',
    'richtige Ecke hält platziert'
  );
  assert.equal(resolveShot('ol', 'hart', 'ol', seq([0.5, 0.4])), 'tor', 'hart in die richtige Ecke: zur Hälfte drin');
  assert.equal(
    resolveShot('ol', 'hart', 'ur', () => 0.05),
    'daneben',
    'hart in die Ecke geht manchmal daneben'
  );
  assert.equal(
    resolveShot('om', 'hart', 'ol', () => 0.05),
    'tor',
    'in der Mitte nie daneben'
  );
  assert.equal(
    resolveShot('ul', 'platziert', 'ol', () => 0.3),
    'gehalten',
    'richtige Seite, falsche Höhe: manchmal gehalten'
  );
  assert.equal(
    resolveShot('ul', 'platziert', 'ol', () => 0.5),
    'tor'
  );
  assert.equal(
    resolveShot('ul', 'platziert', 'ur', () => 0),
    'tor',
    'falsche Seite: immer Tor'
  );
  const s = shoot([], 'or', 'hart', seq([0.99, 0.5, 0.9]));
  assert.deepEqual(s, {zone: 'or', power: 'hart', guess: 'ur', result: 'tor'});
});

test('Duell: Wischen bestimmt Ecke, Höhe und Härte; seitlich oder nach unten ist kein Wurf', () => {
  assert.deepEqual(swipeShot(-120, -300, 200, 400), {zone: 'ol', power: 'hart'});
  assert.deepEqual(swipeShot(10, -120, 400, 400), {zone: 'um', power: 'platziert'});
  assert.deepEqual(swipeShot(90, -150, 500, 400), {zone: 'ur', power: 'platziert'});
  assert.equal(swipeShot(200, -20, 100, 400), null);
  assert.equal(swipeShot(0, 120, 100, 400), null);
  assert.equal(swipeShot(300, -60, 100, 400), null, 'fast waagrecht');
});

test('Duell: Rekorde bleiben auf dem Gerät (Bestwert, längste Serie, Quote)', () => {
  const s = memory();
  assert.deepEqual(duellStats(s), {rounds: 0, goals: 0, shots: 0, best: 0, streak: 0, run: 0});
  const r1 = recordRound([shot('ol', 'tor'), shot('or', 'tor'), shot('ul', 'gehalten'), shot('ur', 'tor'), shot('um', 'tor')], s);
  assert.equal(r1.best, 4);
  assert.equal(r1.streak, 2);
  assert.equal(r1.run, 2);
  assert.ok(r1.newBest);
  const r2 = recordRound([shot('ol', 'tor'), shot('or', 'tor'), shot('ul', 'daneben'), shot('ur', 'gehalten'), shot('um', 'gehalten')], s);
  assert.equal(r2.streak, 4, 'die Serie läuft über die Runden weiter');
  assert.equal(r2.best, 4);
  assert.equal(r2.newBest, false);
  assert.equal(quote(duellStats(s)), 60);
  assert.ok(s.getItem(DUELL_KEY));
  assert.equal(goals([shot('ol', 'tor'), shot('or', 'daneben')]), 1);
  assert.deepEqual([0, 3, 5].map(verdict), ['Pech gehabt', 'Solide', 'Eiskalt']);
});

test('Duell-Ansicht: Tor mit sechs Zonen, Torhüter in Grundstellung, Ball, Hinweis zum Wischen', () => {
  const d = doc(renderDuell({ui: {duell: {shots: []}}}));
  assert.equal(d.querySelector('h1').textContent, '7-Meter-Duell');
  assert.equal(d.querySelector('.band-k').textContent, 'Wurf 1 von 5');
  const zones = [...d.querySelectorAll('button[data-duell-zone]')];
  assert.deepEqual(
    zones.map(z => z.getAttribute('aria-label')),
    ZONES.map(([, t]) => 'Wurf ' + t)
  );
  assert.ok(zones.every(z => !z.hasAttribute('disabled')));
  assert.equal(d.querySelectorAll('.duell-kp img.tw').length, 9, 'alle Posen vorgeladen');
  assert.equal(d.querySelectorAll('.duell-kp img.show').length, 1);
  assert.match(d.querySelector('.duell-kp img.show').getAttribute('src'), /tw-bereit\.webp$/);
  assert.match(d.querySelector('[role="status"]').textContent, /Wische vom Ball/);
  assert.ok(d.querySelector('[data-duell-pitch]'));
});

test('Duell-Ansicht: nach dem Wurf Sprung, Reaktion, Stempel und «Nächster Wurf»; Zonen gesperrt', () => {
  const current = shot('or', 'tor', 'ol', 'hart');
  const d = doc(renderDuell({ui: {duell: {shots: [current], current, anim: true}}}));
  assert.ok(d.querySelector('.duell-pitch.play'), 'Animation beim ersten Zeichnen');
  assert.match(d.querySelector('img.dive').getAttribute('src'), /tw-hoch-links/);
  assert.match(d.querySelector('img.react').getAttribute('src'), /tw-geschlagen/);
  assert.equal(d.querySelector('.duell-stamp').textContent, 'Tor!');
  assert.ok(d.querySelector('.duell-ball.z-or.tor'));
  assert.ok([...d.querySelectorAll('[data-duell-zone]')].every(z => z.hasAttribute('disabled')));
  assert.equal(d.querySelector('[role="status"]').textContent, 'Tor oben rechts, hart.');
  assert.equal(d.querySelector('[data-duell="weiter"]').textContent, 'Nächster Wurf');
  assert.equal(d.querySelector('.duell-goals').textContent, '1');
  const saved = shot('ul', 'gehalten', 'ul');
  const g = doc(renderDuell({ui: {duell: {shots: [saved], current: saved}}}));
  assert.equal(g.querySelector('.duell-pitch.play'), null, 'Neuzeichnen zeigt den Endstand');
  assert.match(g.querySelector('img.react').getAttribute('src'), /tw-parade/);
  assert.match(shotText(saved), /in der Ecke/);
  assert.match(shotText(shot('ol', 'daneben', 'ur', 'hart')), /Daneben/);
});

test('Duell-Ansicht: Ergebnis mit Zahl, Stempel, Wurfbild, Rekorden und Teilen', () => {
  const shots = [shot('ol', 'tor'), shot('or', 'tor'), shot('ul', 'gehalten'), shot('ur', 'tor'), shot('um', 'daneben', 'ol', 'hart')];
  const record = {rounds: 3, goals: 9, shots: 15, best: 4, streak: 5, run: 0, newBest: false};
  const d = doc(renderDuell({ui: {duell: {shots, done: true, record}}}));
  assert.equal(d.querySelector('.duell-score').textContent, '3/5');
  assert.equal(d.querySelector('.duell-verdict').textContent, 'Solide');
  assert.equal(d.querySelectorAll('.duell-mark').length, SHOTS);
  assert.equal(d.querySelectorAll('.duell-mark.tor').length, 3);
  assert.deepEqual(
    [...d.querySelectorAll('.duell-kn .v')].map(v => v.textContent),
    ['4/5', '5', '60 %']
  );
  assert.match(d.querySelector('[data-share]').dataset.share, /3 von 5 verwandelt/);
  assert.ok(d.querySelector('[data-duell="neu"]'));
  assert.match(d.body.textContent, /erfundene, KI-generierte Figur/);
});

test('Duell: nur über einen kleinen Knopf in den Einstellungen erreichbar, nicht in «Mein Bereich»', () => {
  const settings = doc(renderIch({theme: 'system', state: {data: null}, ui: {}, now: Date.now()}));
  const link = settings.querySelector('.duell-egg a');
  assert.equal(link.getAttribute('href'), '#/duell');
  assert.equal(link.textContent, '7-Meter-Duell');
  const mein = doc(renderMein({state: {data: null}, now: Date.now(), ui: {}}));
  assert.equal(mein.querySelector('a[href="#/duell"]'), null);
  assert.equal(
    doc(renderDuell({ui: {duell: {shots: []}}}))
      .querySelector('.band-sub a.back')
      .getAttribute('href'),
    '#/ich/einstellungen'
  );
});
