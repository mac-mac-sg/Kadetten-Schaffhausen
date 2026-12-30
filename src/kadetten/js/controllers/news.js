// Newscenter: merkt den gewählten Bereich, öffnet die Suche und filtert beim Tippen ohne Neuzeichnen.
import {writeNewsFilter, matchesQuery} from '../news.js';
import {searchCount} from '../views/jetzt.js';

export function createNews({ui, render}) {
  // Zeilen direkt aus- und einblenden: Ein Neuzeichnen pro Taste würde das Eingabefeld ersetzen.
  document.addEventListener('input', event => {
    const field = event.target.closest?.('[data-news-query]');
    if (!field) return;
    ui.newsQuery = field.value;
    const rows = [...document.querySelectorAll('.news-search [data-q]')];
    let hits = 0;
    for (const row of rows) {
      const show = !field.value.trim() || matchesQuery(row.dataset.q, field.value);
      row.hidden = !show;
      if (show) hits++;
    }
    const count = document.querySelector('[data-news-count]');
    if (count) count.textContent = searchCount(hits, field.value);
  });
  return {
    focusAttrs: ['data-news-query', 'data-news-search'],
    onEnter(route) {
      if (route.view === 'news' && route.filter) writeNewsFilter(route.filter);
      // Die Suche bleibt nur offen, solange man zwischen Liste und Artikel wechselt.
      if (route.view !== 'news' && route.view !== 'artikel') {
        ui.newsSearch = false;
        ui.newsQuery = '';
      }
    },
    actions: [
      [
        'data-news-search',
        () => {
          ui.newsSearch = !ui.newsSearch;
          if (!ui.newsSearch) ui.newsQuery = '';
          render();
          if (ui.newsSearch) document.querySelector('[data-news-query]')?.focus();
        }
      ]
    ]
  };
}
