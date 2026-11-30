// Steuerung des 7-Meter-Duells (#/duell): Wurf per Wischen (vom Ball nach oben) oder Antippen einer Zone, nach jedem
// Wurf geht es nach kurzer Zeit von selbst weiter. Zustand in ui.duell: {shots, current, anim, done, record}.
import {SHOTS, shoot, swipeShot, recordRound, isZone} from '../duell.js';

import {mountSimulator, newSimulation} from '../simulator-scene.js';

const NEXT_MS = 2200;
const fresh = () => ({shots: [], current: null, anim: false, done: false, record: null});

export function createDuell({app, ui, render}, gestures) {
  let unmount;
  let timer = null,
    start = null;
  const here = () => /^#\/duell\/?$/.test(location.hash);

  function advance() {
    clearTimeout(timer);
    const d = ui.duell;
    if (!d?.current) return;
    d.current = null;
    d.anim = false;
    if (d.shots.length >= SHOTS) {
      d.done = true;
      d.record = recordRound(d.shots);
    }
    if (here()) render();
  }

  function throwAt(zone, power) {
    const d = (ui.duell ||= fresh());
    if (d.current || d.done || !isZone(zone)) return;
    const shot = shoot(d.shots, zone, power);
    d.shots.push(shot);
    d.current = shot;
    d.anim = true;
    render();
    timer = setTimeout(advance, NEXT_MS);
  }

  // Wischen: Start auf der Spielfläche, Ende irgendwo; nur eine deutliche Bewegung nach oben zählt als Wurf.
  app.addEventListener('pointerdown', event => {
    const pitch = event.target.closest?.('[data-duell-pitch]');
    start = pitch && !ui.duell?.current ? {x: event.clientX, y: event.clientY, at: performance.now(), h: pitch.offsetHeight} : null;
  });
  app.addEventListener('pointerup', event => {
    if (!start) return;
    const s = start;
    start = null;
    const shot = swipeShot(event.clientX - s.x, event.clientY - s.y, performance.now() - s.at, s.h);
    if (!shot) return;
    gestures.suppressClick();
    throwAt(shot.zone, shot.power);
  });
  app.addEventListener('pointercancel', () => (start = null));

  return {
    actions: [
      [
        'data-simulator',
        el => {
          ui.simulator = el.dataset.simulator === 'start' ? newSimulation() : null;
          render();
        }
      ],
      ['data-duell-zone', el => throwAt(el.dataset.duellZone, 'platziert'), {ignoreAfterSwipe: true}],
      [
        'data-duell',
        el => {
          if (el.dataset.duell === 'weiter') advance();
          else if (el.dataset.duell === 'neu') {
            clearTimeout(timer);
            ui.duell = fresh();
            render();
          }
        }
      ]
    ],
    focusAttrs: ['data-duell'],
    // Eine abgeschlossene oder fremde Runde beginnt beim Öffnen neu; eine laufende bleibt erhalten.
    onEnter(route) {
      if (route.view === 'duell' && (!ui.duell || ui.duell.done)) ui.duell = fresh();
    },
    // Die Wurf-Animation läuft nur beim ersten Zeichnen; spätere Neuzeichnungen zeigen den Endstand.
    afterRender(route) {
      unmount?.();
      const canvas = route.view === 'duell' && app.querySelector('[data-simulator-court]');
      if (canvas) unmount = mountSimulator(canvas, ui.simulator, render);
      if (route.view === 'duell' && ui.duell?.anim) ui.duell.anim = false;
    },
    beforeNavigate() {
      unmount?.();
      ui.simulator = null;
      if (ui.duell?.current) advance();
    }
  };
}
