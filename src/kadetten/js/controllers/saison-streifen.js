// Saisonstreifen auf der Startseite: Streichen, Tippen oder Pfeiltasten wählen ein Spiel. Marke und Zeile darunter folgen
// direkt im DOM, damit ein laufendes Streichen nicht durch Neuzeichnen abbricht. Senkrecht wischen scrollt weiter die Seite.
// Dazu: «Tippen» auf der Startseite öffnet das Spiel direkt bei «Mein Tipp».
import {seasonModel, seasonFoot, stripeAt, stripeText, markerX} from '../views/saison-streifen.js';
import {startModel} from '../views/jetzt.js';
import {recapEvent} from '../rueckblick.js';

const DRAG_MIN = 6; // Pixel, bis eine Berührung als Streichen zählt

export function createSaisonStreifen({app, ui, store}) {
  let drag = null,
    toTip = false;

  const model = () => {
    const now = Date.now(),
      start = startModel(store.state, now);
    return {now, season: seasonModel({games: start.games, now, liveId: start.liveId})};
  };

  function choose(root, index, {now, season} = model()) {
    const count = season.list.length;
    if (!count) return;
    const picked = index === null ? null : Math.min(count - 1, Math.max(0, index)),
      at = picked ?? season.current;
    ui.seasonPick = picked === null ? null : String(season.list[picked].game.id);
    root.setAttribute('aria-valuenow', String(at + 1));
    root.setAttribute('aria-valuetext', stripeText(season.list[at], now));
    root.querySelector('[data-season-mark]').setAttribute('transform', `translate(${markerX(at, count)} 0)`);
    root.parentElement.querySelector('[data-season-foot]').innerHTML = String(
      seasonFoot(season, picked, now, recapEvent(store.state.data?.games, now))
    );
  }

  function chooseAt(root, clientX) {
    const m = model(),
      box = root.getBoundingClientRect();
    choose(root, stripeAt((clientX - box.left) / box.width, m.season.list.length), m);
  }

  app.addEventListener('pointerdown', e => {
    const root = e.target.closest?.('[data-season]');
    if (root && e.button === 0) drag = {root, x: e.clientX, moved: false};
  });
  app.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < DRAG_MIN) return;
    if (!drag.moved) drag.root.setPointerCapture?.(e.pointerId);
    drag.moved = true;
    chooseAt(drag.root, e.clientX);
  });
  app.addEventListener('pointerup', e => {
    if (drag && !drag.moved) chooseAt(drag.root, e.clientX);
    drag = null;
  });
  app.addEventListener('pointercancel', () => (drag = null));
  app.addEventListener('keydown', e => {
    const root = e.target.closest?.('[data-season]');
    if (!root) return;
    const m = model(),
      at = Number(root.getAttribute('aria-valuenow')) - 1;
    const next = {
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      Home: 0,
      End: m.season.list.length - 1,
      Escape: null
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    choose(root, next, m);
  });
  app.addEventListener('click', e => {
    const link = e.target.closest?.('a[data-to-tip]');
    if (!link) return;
    // Auf der Spielseite selbst ändert sich die Adresse nicht: direkt zum Tipp rollen.
    if (link.getAttribute('href') !== location.hash) return void (toTip = true);
    e.preventDefault();
    document.querySelector('[id^="tip-"]')?.scrollIntoView({block: 'center', behavior: 'instant'});
  });

  return {
    focusAttrs: ['data-season'],
    onEnter: () => (ui.seasonPick = null),
    // Nach dem Zeichnen setzt die Hülle die Seite an den Anfang; der Sprung zum Tipp folgt danach.
    afterRender(route) {
      if (!toTip || route.view !== 'spiel') return;
      toTip = false;
      requestAnimationFrame(() => document.getElementById('tip-' + route.id)?.scrollIntoView({block: 'center', behavior: 'instant'}));
    }
  };
}
