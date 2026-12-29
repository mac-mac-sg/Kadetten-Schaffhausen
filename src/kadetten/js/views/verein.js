// «Verein»: Titel als grosse Zahlen, Wurzeln (1791), Heimhalle und Zugang zu Geschichte und Trophäenschrank.
// Keine Anreise- oder Türöffnungsangaben.
import {html} from '../text.js';
import {href} from '../router.js';
import {TROPHIES, HISTORY, EPOCHS} from '../../data/club.js';
import {topBar, backLink, subBand, sectionHead, listRow} from './parts.js';
import {SEASON} from '../season.js';

const ROOTS = HISTORY.find(h => h.year === '1791');
const mark = html`<span class="mk" aria-hidden="true"></span>`;

/** Titel eines Kapitels als Marken («Meister», «4× Meister», «Cup»), aus den Titeljahren des Trophäenschranks. */
export function chapterTitles(chapter) {
  if (!chapter.trophy) return [];
  const [from, to = from] = chapter.year.split('–').map(Number);
  return [
    ['master', 'Meister'],
    ['cup', 'Cup']
  ]
    .map(([id, label]) => [TROPHIES.find(t => t.id === id).years.filter(y => y >= from && y <= to).length, label])
    .filter(([n]) => n)
    .map(([n, label]) => (n > 1 ? `${n}× ${label}` : label));
}

/** Jahresstrahl: ein Knopf je Jahr (zwei Kapitel im selben Jahr teilen sich einen), ab dem ersten Titel orange. */
export function yearRail(history = HISTORY) {
  const firstTitle = history.findIndex(h => h.trophy);
  const years = [];
  history.forEach((h, i) => {
    const label = h.nav || h.year;
    if (years.at(-1)?.label !== label) years.push({label, id: h.id, title: h.title, year: h.year, hot: firstTitle >= 0 && i >= firstTitle});
  });
  return html`<nav class="rail" aria-label="Jahre"><ol>${years.map(
    (y, i) =>
      html`<li><button type="button" class="${y.hot ? 'hot' : ''}" data-chapter="${y.id}"${i === 0 ? html` aria-current="true"` : ''} aria-label="${`${y.year}: ${y.title}`}"><span class="num">${y.label}</span><i aria-hidden="true"></i></button></li>`
  )}</ol></nav>`;
}

function chapter(h) {
  const titles = chapterTitles(h);
  return html`<li class="card tl" id="${'kap-' + h.id}" data-chapter-at="${h.id}">
        ${
          h.image
            ? html`<figure>
          <img src="${h.image}" alt="" loading="lazy" decoding="async"${h.image.endsWith('.png') ? html` class="contain"` : ''}><figcaption>${h.caption}</figcaption>
          </figure>`
            : ''
        }
        <p class="tl-y"><span class="year num">${h.year}</span>${titles.map(t => html`<span class="tag-ink sm">${t}</span>`)}</p>
          <h3 class="h3" tabindex="-1" data-chapter-title="${h.id}">${h.title}</h3>
          <p>${h.text}</p>
          ${h.detail ? html`<p class="muted">${h.detail}</p>` : ''}</li>`;
}

function geschichte() {
  return html`${subBand(backLink('Verein', href.verein()), 'Geschichte', 'Kadetten Schaffhausen')}
    <section class="sec after-band" aria-label="Zeitreise">
      <div class="gesch">${yearRail()}
      <div class="epochs">${EPOCHS.map(
        e => html`<section aria-labelledby="${'ep-' + e.id}"><h2 class="ep" id="${'ep-' + e.id}">${e.title} <span class="num">${e.span}</span></h2>
        <ol class="timeline">${HISTORY.filter(h => h.epoch === e.id).map(chapter)}</ol></section>`
      )}</div></div>
      <p class="fine pad-top">Archivbilder: Vereinsarchiv Kadetten Schaffhausen über kadettensh.ch.</p>
    </section>
    <section class="sec" aria-labelledby="v-halle">${sectionHead('Heimhalle', '', '', 'v-halle')}
      <div class="card hall">
        <img src="assets/bbc-arena.webp" alt="" loading="lazy" decoding="async"><div>
        <h3 class="h3">BBC Arena</h3>
        <p class="muted">Schaffhausen · Heimhalle der Kadetten in QHL und European League</p>
        </div>
        </div>
    </section>`;
}

function titel() {
  return html`${subBand(backLink('Verein', href.verein()), 'Trophäenschrank', 'Kadetten Schaffhausen')}
    <section class="sec" aria-label="Titel">
      ${TROPHIES.map(
        t => html`<details class="card more-card" id="${'v-' + t.id}">
        <summary>${t.title}<span class="num muted">${t.years.length}</span></summary>
        <p class="years num">${t.years.join(' · ')}</p>
        </details>`
      )}
      <p class="fine pad-top">Quelle: offizielles Matchprogramm ${SEASON} der ersten Männermannschaft; Cupsieg 2027 (Saison 2026/27): Resultat des SHV vom 27. Dezember 2026.</p>
    </section>`;
}

export function renderVerein({route} = {}) {
  if (route?.tab === 'geschichte') return geschichte();
  if (route?.tab === 'titel') return titel();
  return html`${topBar('Verein', 'Kadetten Schaffhausen')}
    <section class="sec after-band" aria-label="Titel der ersten Männermannschaft">
      <div class="stats big">
      ${TROPHIES.map(t => html`<span class="stat"><span class="v num">${t.years.length}</span><span class="k">${t.short}</span></span>`)}</div>
      </section>
    ${
      ROOTS
        ? html`<section class="sec">
      <div class="card roots stripe-edge">
      <span class="yr num">${ROOTS.year}</span><p>${ROOTS.text}</p>
      </div>
      </section>`
        : ''
    }
    <section class="sec">
      <div class="club-photo">
      <img src="assets/bbc-arena.webp" alt="Die BBC Arena in Schaffhausen, Heimhalle der Kadetten" loading="lazy" decoding="async"></div>
      </section>
    <section class="sec"><div class="plain-list">
      ${listRow({title: 'Geschichte', sub: 'Zeitreise durch die Chronik', lead: mark, link: href.verein('geschichte')})}
      ${listRow({title: 'Trophäenschrank', sub: 'Titel und Jahre', lead: mark, link: href.verein('titel')})}
    </div></section>`;
}
