import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate, target} from '../src/kadetten/js/simulator.js';
test('Zeitpunkt des Abwurfs entscheidet über den Kontakt am ausgestellten Fuss', () => {
  const aim = [1.4, 0.04];
  assert.equal(simulate(aim, 24, 0, 1).result, 'Tor');
  assert.equal(simulate(aim, 24, 2, 1).result, 'Parade');
});
test('Freies Zielen erreicht Rahmen und Aus', () => {
  assert.equal(simulate([1.54, 1], 20, 2, -1).result, 'Pfosten / Latte');
  assert.equal(simulate(target(120, 40, 300), 20, 2, -1).result, 'Daneben');
});
