// Rückblick als Ereignis auf der Startseite: Der Auftakt erscheint je Rückblick einmal. «Später» oder Escape schliessen ihn,
// der leuchtende Platz bleibt bis zum Ansehen. Beides merkt sich nur dieses Gerät.
import {recapEvent} from '../rueckblick.js';
import {recapMarks, markRecap} from '../personal.js';

export function createRueckblickStart({app, ui, store, render}) {
  let view = null; // Ansicht des vorherigen Eintrags: Von der Startseite geöffnet, führt Schliessen dorthin zurück.
  const event = () => recapEvent(store.state.data?.games, Date.now());

  const later = () => {
    ui.recapIntro = null;
    render();
    app.querySelector('.ev')?.focus({preventScroll: true});
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && app.querySelector('.au')) later();
  });

  return {
    actions: [['data-recap-later', later]],
    focusAttrs: ['data-recap-go', 'data-recap-later'],
    onEnter(route) {
      ui.recapIntro = null;
      if (route.view === 'rueckblick' && view !== 'rueckblick') ui.recapFromStart = view === 'jetzt';
      view = route.view;
    },
    beforeRender(route) {
      if (route.view !== 'jetzt' && route.view !== 'rueckblick') return;
      const current = event();
      if (!current) {
        ui.recapIntro = null;
        return;
      }
      const marks = recapMarks();
      if (route.view === 'rueckblick') {
        if (marks.seen !== current.key) markRecap({intro: current.key, seen: current.key});
      } else if (marks.intro !== current.key && marks.seen !== current.key) {
        markRecap({intro: current.key});
        ui.recapIntro = 'neu';
      }
    },
    // Solange der Auftakt offen ist, sind Startseite und Navigation dahinter gesperrt (auch für Tastatur und Screenreader).
    afterRender() {
      const box = app.querySelector('.au');
      document.documentElement.classList.toggle('has-intro', Boolean(box));
      if (!box) return;
      for (const el of [...box.parentElement.children, ...app.children]) if (el !== box && !el.contains(box)) el.inert = true;
      if (ui.recapIntro === 'neu') requestAnimationFrame(() => app.querySelector('.au')?.focus({preventScroll: true}));
      ui.recapIntro = 'offen';
    }
  };
}
