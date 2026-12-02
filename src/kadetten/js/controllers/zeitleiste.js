// Zeitleiste im Spielbericht: Der Regler wählt den Moment; Stand, Minute, Marke und die letzten drei Tore folgen direkt im DOM.
export function createZeitleiste({app}) {
  function update(range) {
    const root = range.closest('[data-zl]');
    if (!root) return;
    const total = Number(range.dataset.total) || 3600,
      min = Number(range.value),
      limit = min * 60;
    root.querySelector('[data-zl-min]').textContent = String(min);
    const x = +(8 + (Math.min(limit, total) / total) * 280).toFixed(1);
    // Die Marke ist bei der Ausgangslage am rechten Rand (x = 288) gezeichnet und wird nur verschoben.
    root.querySelector('[data-zl-cur]')?.setAttribute('transform', `translate(${(x - 288).toFixed(1)} 0)`);
    const items = [...root.querySelectorAll('.zl-list li')],
      done = items.filter(li => Number(li.dataset.sec) < limit || min * 60 >= total);
    root.querySelector('[data-zl-stand]').textContent = done.at(-1)?.dataset.stand || '0:0';
    const last = new Set(done.slice(-3));
    for (const li of items) li.hidden = !last.has(li);
  }
  app.addEventListener('input', e => {
    const range = e.target?.closest?.('[data-zeit]');
    if (range) update(range);
  });
  return {};
}
