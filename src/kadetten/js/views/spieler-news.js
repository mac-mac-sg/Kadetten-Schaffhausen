// News zum Spieler: Abschnitt «In den News» auf der Spielerseite und die Unterseite mit allen Treffern.
import {html} from '../text.js';
import {icon} from '../icons.js';
import {href} from '../router.js';
import {SQUAD} from '../../data/squad.js';
import {topicLabel} from '../news.js';
import {playerNews, countKinds, filterKind, firstName, PLAYER_NEWS_KINDS} from '../player-news.js';
import {backLink, subBand, sectionHead, notice, loading, listRow, chips, storyImage, LOGO} from './parts.js';

/** Zeile mit Wettbewerb, Datum, Titel und dem Satz aus dem Artikel. */
function mentionRow({story, k, s}) {
  const image = storyImage(story);
  const label = k === 'about' ? 'Über ihn' : topicLabel(story);
  return listRow({
    title: story.title,
    sub: html`${label ? html`<b class="topic">${label}</b>` : ''}${story.date}${s ? html`<span class="snip">${s}</span>` : ''}`,
    end: '',
    link: href.artikel(story.id),
    lead: image
      ? html`<img class="thumb" src="${image}" alt="" loading="lazy" decoding="async" width="72" height="56">`
      : html`<span class="thumb thumb-empty" aria-hidden="true"><img src="${LOGO}" alt="" width="30" height="35"></span>`
  });
}

/** Abschnitt auf der Spielerseite: Beitrag über ihn als Bild, dazu die zwei neuesten Erwähnungen. Ohne Treffer nichts. */
export function playerNewsSection(player, stories) {
  const items = playerNews(stories, player.number);
  if (!items.length) return '';
  const about = items.find(i => i.k === 'about');
  const rows = items.filter(i => i !== about).slice(0, 2);
  const image = about && storyImage(about.story);
  return html`<section class="sec sp-news" aria-labelledby="sp-news">
    ${sectionHead('In den News', String(items.length), href.spielerNews(player.number), 'sp-news')}
    ${
      about
        ? html`<a class="lead-story sm${image ? '' : ' no-photo'}" href="${href.artikel(about.story.id)}">${
            image ? html`<img src="${image}" alt="" width="800" height="520" loading="lazy" decoding="async">` : ''
          }<span class="lead-copy"><span class="story-date">Über ihn · ${about.story.date}</span><h3>${about.story.title}</h3></span></a>`
        : ''
    }
    ${rows.length ? html`<div class="plain-list news-rows sp-news-rows">${rows.map(mentionRow)}</div>` : ''}
    <div class="card list pad-top-s">${listRow({
      title: `Alle ${items.length} News zu ${firstName(player.name)}`,
      link: href.spielerNews(player.number)
    })}</div>
    </section>`;
}

export function renderSpielerNews({route, state, ui = {}}) {
  const p = SQUAD.find(x => String(x.number) === route.id);
  const back = backLink(p ? p.name : 'Kader', p ? href.spieler(p.number) : href.team());
  if (!p)
    return html`${subBand(back, 'News', 'Spieler')}<section class="sec">${notice('Diesen Spieler gibt es im aktuellen Kader nicht.', 'team')}</section>`;
  const items = playerNews(state.data?.stories, p.number);
  const counts = countKinds(items);
  const options = PLAYER_NEWS_KINDS.filter(([k]) => k === 'alle' || counts[k]).map(([k, t]) => [k, `${t} ${counts[k]}`]);
  const kind = options.some(([k]) => k === ui.spNews) ? ui.spNews : 'alle';
  const list = filterKind(items, kind);
  return html`${subBand(back, p.name, 'Aus den Vereinsnews')}
    ${items.length ? chips('spNews', options, kind, 'Art der Erwähnung') : ''}
    <section class="sec${items.length ? ' tight' : ''}">
      ${
        list.length
          ? html`<div class="plain-list news-rows">${list.map(mentionRow)}</div>`
          : state.data
            ? notice(`${firstName(p.name)} kommt in den Vereinsnews noch nicht vor.`, 'doc')
            : loading()
      }</section>
    <section class="sec">${listRow({title: 'Alle Vereinsnews auf kadettensh.ch', end: icon('ext'), link: 'https://kadettensh.ch/news/'})}</section>`;
}
