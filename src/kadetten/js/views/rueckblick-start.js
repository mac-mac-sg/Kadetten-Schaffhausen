// Der Rückblick als Ereignis auf der Startseite: In der Winterpause und nach Saisonende leuchtet der Platz «Unsere Saison»
// (recapPlace), beim ersten Öffnen erscheint davor einmal der Auftakt (recapIntro). Bedienung: controllers/rueckblick-start.js.
import {html} from '../text.js';
import {href} from '../router.js';
import {SEASON} from '../season.js';
import {seasonModel, stripeArt} from './saison-streifen.js';

const name = event => (event.half ? 'Deine Halbzeit' : 'Deine Saison');
const occasion = event => (event.half ? 'Winterpause' : 'Saisonende');
const art = (games, now, visited) =>
  stripeArt(
    seasonModel({games, now}).list.filter(x => x.kind !== 'offen'),
    visited
  );

/** Platz 3 der Startseite, solange der Rückblick noch nicht angesehen ist; gleich hoch wie der Saisonstreifen. */
export function recapPlace({event, games, now, visited}) {
  return html`<section class="sec hs" aria-labelledby="j-saison"><a class="ev" href="${href.rueckblick()}">
    <span class="ev-h"><span class="ev-k">${occasion(event)}</span><span class="ev-n">Neu</span></span>
    <h2 class="ev-t" id="j-saison">${name(event)} ist da.</h2>
    <span class="ev-f">${art(games, now, visited)}<span class="ev-b"><i>Ansehen</i></span></span></a></section>`;
}

/** Auftakt über der ganzen Startseite; enter: Einblendung nur beim ersten Zeichnen. */
export function recapIntro({event, games, now, visited, enter = false}) {
  const strip = art(games, now, visited);
  const seen = seasonModel({games, now}).list.some(x => x.kind !== 'offen' && visited.includes(String(x.game.id)));
  return html`<div class="au${enter ? ' enter' : ''}" role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="au-t"><div class="au-in">
    <p class="au-k">${occasion(event)} · ${SEASON}</p>
    <h2 class="au-t" id="au-t">Deine<br>${event.half ? 'Halbzeit' : 'Saison'}<br>ist da.</h2>
    <p class="au-p">${event.half ? 'Deine Hinrunde' : 'Dein Jahr'} in der Halle, deine Tipps und deine Karten.</p>
    <div class="au-s">${strip}${
      seen ? html`<p class="au-l"><span><i class="me"></i>Du warst in der Halle</span><span><i class="ot"></i>Übrige Spiele</span></p>` : ''
    }</div>
    <a class="au-b" data-recap-go href="${href.rueckblick()}"><i>Rückblick ansehen</i></a>
    <button class="au-x" type="button" data-recap-later>Später</button></div></div>`;
}
