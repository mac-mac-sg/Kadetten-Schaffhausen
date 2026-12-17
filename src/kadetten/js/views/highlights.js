// Highlights-Video eines gespielten Spiels vom YouTube-Kanal der Kadetten (Zuordnung im Datendienst, scripts/lib/youtube.mjs).
// Nur Vorschaubild und Link: YouTube lädt erst, wenn man das Video öffnet.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {hasScore, shortDate} from '../logic.js';
import {sectionHead} from './parts.js';

const VIDEO_ID = /^[\w-]{11}$/;

/** Highlight zum Spiel aus den App-Daten oder null. */
export function highlightFor(game, data) {
  const h = data?.youtube?.highlights?.[game?.id];
  return game && hasScore(game) && h && VIDEO_ID.test(h.id) ? h : null;
}

/** Kachel «Highlights»: Vorschaubild mit Abspielzeichen, öffnet das Video auf YouTube. '' ohne Video. */
export function highlightBlock(game, data) {
  const h = highlightFor(game, data);
  if (!h) return '';
  const day = String(h.published || '').slice(0, 10);
  return html`<section class="sec" aria-labelledby="g-highlights">${sectionHead('Highlights', '', '', 'g-highlights')}
    <a class="card hl" href="https://www.youtube.com/watch?v=${h.id}" target="_blank" rel="noopener noreferrer">
      <span class="hl-img"><img src="https://i.ytimg.com/vi/${h.id}/mqdefault.jpg" alt="" width="320" height="180" loading="lazy" decoding="async"><span class="hl-play">${icon('play', 28)}</span></span>
      <span class="hl-b"><span class="t">Video zum Spiel</span><span class="s">${day ? `YouTube · ${shortDate(day)}` : 'YouTube'}</span></span>${icon('ext')}
    </a></section>`;
}
