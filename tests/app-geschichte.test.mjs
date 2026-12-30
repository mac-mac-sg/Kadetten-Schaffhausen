import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {HISTORY, EPOCHS, TROPHIES} from '../src/kadetten/data/club.js';
import {DECK} from '../src/kadetten/js/sammeln.js';
import {renderVerein, chapterTitles} from '../src/kadetten/js/views/verein.js';
import {currentChapter} from '../src/kadetten/js/controllers/history.js';

const page = () => parseHTML(`<html><body>${renderVerein({route: {tab: 'geschichte'}})}</body></html>`).document;

test('Geschichte: 18 Kapitel in fünf Epochen, zeitlich geordnet und mit Pflichtangaben', () => {
  assert.equal(HISTORY.length, 18);
  assert.equal(new Set(HISTORY.map(h => h.id)).size, 18);
  const epochs = EPOCHS.map(e => e.id);
  const order = HISTORY.map(h => epochs.indexOf(h.epoch));
  assert.ok(
    order.every((x, i) => x >= 0 && (i === 0 || x >= order[i - 1])),
    'Kapitel stehen in der Reihenfolge der Epochen'
  );
  const years = HISTORY.map(h => Number(/\d{4}/.exec(h.year)[0]));
  assert.ok(years.every((y, i) => i === 0 || y >= years[i - 1]));
  for (const h of HISTORY) {
    assert.ok(h.title && h.text, h.id);
    if (h.image) assert.ok(h.caption, `${h.id}: Bild braucht eine Legende`);
    if (h.trophy)
      assert.ok(TROPHIES.find(t => t.id === h.trophy).years.includes(h.trophyYear), `${h.id}: Titeljahr steht im Trophäenschrank`);
  }
});

test('Geschichte: Jahresstrahl führt zu jedem Jahr, 2011 nur einmal, orange ab dem ersten Titel', () => {
  const d = page();
  const buttons = [...d.querySelectorAll('.rail button')];
  assert.equal(buttons.length, 17);
  assert.equal(buttons.filter(b => b.textContent.trim() === '2011').length, 1);
  for (const b of buttons) assert.ok(d.querySelector(`[data-chapter-at="${b.dataset.chapter}"]`), b.dataset.chapter);
  assert.equal(buttons.find(b => b.classList.contains('hot')).textContent.trim(), '1999');
  assert.equal(d.querySelectorAll('.rail [aria-current]').length, 1);
  assert.match(buttons[1].getAttribute('aria-label'), /^nach 1945: /);
  assert.equal(d.querySelectorAll('.timeline > li').length, 18);
  assert.deepEqual(
    [...d.querySelectorAll('h2.ep')].map(h => h.firstChild.textContent.trim()),
    EPOCHS.map(e => e.title)
  );
});

test('Geschichte: Titelmarken stammen aus dem Trophäenschrank', () => {
  const titles = id => chapterTitles(HISTORY.find(h => h.id === id));
  assert.deepEqual(titles('1999'), ['Cup']);
  assert.deepEqual(titles('2016'), ['Meister', 'Cup']);
  assert.deepEqual(titles('2022'), ['4× Meister', 'Cup']);
  assert.deepEqual(titles('2011-arena'), []);
});

test('Geschichte: neue Kapitel bringen keine neuen Sammelkarten', () => {
  assert.deepEqual(
    DECK.filter(c => c.art === 'geschichte').map(c => c.id),
    ['g-roots', 'g-1974', 'g-1979', 'g-1988', 'g-1999', 'g-2005', 'g-2010', 'g-today']
  );
  assert.equal(DECK.length, 114);
});

test('Geschichte: aktuelles Kapitel ist das letzte über der Leselinie', () => {
  const tops = [
    {id: 'a', top: -400},
    {id: 'b', top: 120},
    {id: 'c', top: 600}
  ];
  assert.equal(currentChapter(tops, 250), 'b');
  assert.equal(currentChapter(tops, 50), 'a');
  assert.equal(currentChapter([{id: 'a', top: 300}], 250), 'a', 'vor dem ersten Kapitel gilt das erste');
  assert.equal(currentChapter([], 250), null);
});
