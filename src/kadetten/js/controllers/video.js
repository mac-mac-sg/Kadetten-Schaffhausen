// Highlights-Video im Spielbericht: Antippen des Vorschaubilds lädt den Player an derselben Stelle.
// Beim Wechsel der Ansicht ist er wieder weg; regelmässiges Neuzeichnen lässt ihn in Ruhe (siehe shell.js, data-hl-player).
export function createVideo({ui, render}) {
  return {
    actions: [
      [
        'data-hl-play',
        el => {
          ui.hlPlaying = el.dataset.hlPlay;
          render();
          document.querySelector('[data-hl-player]')?.focus();
        }
      ]
    ],
    onEnter: () => {
      ui.hlPlaying = '';
    }
  };
}
