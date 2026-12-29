// Geschichte: Der Jahresstrahl springt zum Kapitel und zeigt beim Scrollen, welches Kapitel gerade zu lesen ist.

/** Aktuelles Kapitel: das letzte, dessen Oberkante über der Leselinie liegt. tops: [{id, top}] in Reihenfolge. */
export function currentChapter(tops, line) {
  let current = tops[0]?.id ?? null;
  for (const {id, top} of tops) if (top <= line) current = id;
  return current;
}

export function createHistory({app}) {
  let queued = false;

  function mark() {
    queued = false;
    const rail = app.querySelector('.rail');
    if (!rail) return;
    const chapters = [...app.querySelectorAll('[data-chapter-at]')];
    const id = currentChapter(
      chapters.map(el => ({id: el.dataset.chapterAt, top: el.getBoundingClientRect().top})),
      innerHeight * 0.3
    );
    // Teilen sich zwei Kapitel ein Jahr, gilt der letzte Knopf davor.
    const buttons = [...rail.querySelectorAll('[data-chapter]')];
    const order = chapters.map(el => el.dataset.chapterAt);
    const active = buttons.filter(b => order.indexOf(b.dataset.chapter) <= order.indexOf(id)).at(-1);
    if (!active) return;
    for (const b of buttons) {
      if (b === active) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
    // Auf niedrigen Bildschirmen rollt der Strahl in sich mit; die Seite bleibt, wo sie ist.
    if (rail.scrollHeight > rail.clientHeight) rail.scrollTop = active.offsetTop - rail.clientHeight / 2;
  }
  function queue() {
    if (queued || !app.querySelector('.rail')) return;
    queued = true;
    requestAnimationFrame(mark);
  }
  addEventListener('scroll', queue, {passive: true});
  addEventListener('resize', queue);

  return {
    focusAttrs: ['data-chapter', 'data-chapter-title'],
    afterRender: queue,
    actions: [
      [
        'data-chapter',
        el => {
          const id = CSS.escape(el.dataset.chapter);
          const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
          app.querySelector(`[data-chapter-at="${id}"]`)?.scrollIntoView({block: 'start', behavior: reduced ? 'instant' : 'smooth'});
          app.querySelector(`[data-chapter-title="${id}"]`)?.focus({preventScroll: true});
        }
      ]
    ]
  };
}
