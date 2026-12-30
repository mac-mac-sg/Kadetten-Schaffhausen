// Highlights-Video eines gespielten Spiels vom YouTube-Kanal der Kadetten (Zuordnung im Datendienst, scripts/lib/youtube.mjs).
// Zuerst nur das Vorschaubild; der Player (youtube-nocookie.com) lädt erst nach dem Antippen und spielt in der App.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {hasScore, shortDate} from '../logic.js';
import {sectionHead} from './parts.js';

const VIDEO_ID = /^[\w-]{11}$/;
export const EMBED_ORIGIN = 'https://www.youtube-nocookie.com';

/** Highlight zum Spiel aus den App-Daten oder null. */
export function highlightFor(game, data) {
  const h = data?.youtube?.highlights?.[game?.id];
  return game && hasScore(game) && h && VIDEO_ID.test(h.id) ? h : null;
}

/** Adresse des eingebetteten Players: startet sofort, inline auf dem iPhone, Vorschläge am Ende nur vom selben Kanal. */
export const embedUrl = id => `${EMBED_ORIGIN}/embed/${id}?autoplay=1&playsinline=1&rel=0`;

/**
 * Block «Highlights»: Vorschaubild mit Abspielknopf; nach dem Antippen (ui.hlPlaying) der Player an derselben Stelle.
 * Darunter Datum und der Link auf YouTube. '' ohne Video.
 */
export function highlightBlock(game, data, ui = {}) {
  const h = highlightFor(game, data);
  if (!h) return '';
  const day = String(h.published || '').slice(0, 10);
  const watch = `https://www.youtube.com/watch?v=${h.id}`;
  const media =
    ui.hlPlaying === h.id
      ? html`<span class="hl-img"><iframe data-hl-player="${h.id}" src="${embedUrl(h.id)}" title="Highlights-Video zum Spiel" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></span>`
      : html`<button type="button" class="hl-img hl-start" data-hl-play="${h.id}" aria-label="Highlights-Video abspielen"><img src="https://i.ytimg.com/vi/${h.id}/mqdefault.jpg" alt="" width="320" height="180" loading="lazy" decoding="async"><span class="hl-play">${icon('play', 28)}</span></button>`;
  return html`<section class="sec" aria-labelledby="g-highlights">${sectionHead('Highlights', '', '', 'g-highlights')}
    <div class="card hl">${media}
      <span class="hl-b"><span class="t">Video zum Spiel</span><span class="s">${day ? `YouTube · ${shortDate(day)}` : 'YouTube'}</span>
      <a class="hl-ext" href="${watch}" target="_blank" rel="noopener noreferrer">Auf YouTube ansehen${icon('ext', 14)}</a></span>
    </div></section>`;
}
