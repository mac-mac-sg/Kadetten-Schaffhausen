// Teilen und Exportieren: Text teilen, Resultat als Bild, Spielplan als Kalenderdatei.
import {matchImage, matchImageModel, shareImage} from '../share-image.js';
import {elapsed, isHalftime} from '../gewinnscore.js';
import {outcome, shortTeam} from '../logic.js';
import {withFinished, findGame} from '../match.js';
import {crestSrc, playerPhoto} from '../views/parts.js';
import {loadReportFor} from '../views/bericht.js';
import {normalizeReport, fitsGame} from '../report.js';
import {shortCards} from '../kurz.js';
import {numberFor} from '../wahl.js';
import {shareText} from '../views/jetzt.js';
import {buildCalendar} from '../calendar.js';

// So lange wartet das Teilen höchstens auf den Spielbericht. Länger nicht: iOS erlaubt den Teilen-Dialog nur kurz nach dem Antippen.
const REPORT_WAIT_MS = 1200;

export function createSharing({ui, store, api, announce}) {
  /** Halbzeitstand und bester Werfer mit Bild, sobald der Spielbericht vorliegt; sonst leer (dann ohne Plakat). */
  async function reportFacts(game) {
    if (!['QHL', 'EHL'].includes(game.league) && !/cup/i.test(game.league || '')) return {};
    const until = Date.now() + REPORT_WAIT_MS;
    let entry = loadReportFor(store.load, api, game);
    while (entry?.status === 'loading' && Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 50));
      entry = loadReportFor(store.load, api, game);
    }
    if (entry?.status !== 'ready') return {};
    const report = game.league === 'EHL' ? normalizeReport(null, entry.value.archive) : normalizeReport(entry.value.shv, null);
    if (!fitsGame(report, game)) return {};
    const card = shortCards({game, report}).find(c => c.kicker === 'Bester Werfer'),
      number = card ? (card.player.number ?? numberFor(store.state.data, card.player.id)) : null,
      photo = number === null ? null : playerPhoto(number);
    return {half: report.half, scorer: photo ? {name: card.title, goals: card.player.goals, photo} : null};
  }

  async function shareLink(text) {
    const url = new URL('./', location.href).href;
    try {
      if (navigator.share) await navigator.share({title: 'Kadetten', text, url});
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        ui.pushMessage = '';
        announce('Resultat kopiert.');
      }
    } catch {}
  }

  async function shareModel(model, crestTeams, name, title) {
    if (!model) return;
    announce('Bild wird erstellt …');
    const blob = await matchImage(model, crestTeams.map(crestSrc));
    await shareImage(blob, name, title);
  }

  /** Endstand als Story-Bild. */
  async function shareResult(id) {
    const raw = store.state.data?.games.find(g => String(g.id) === id);
    const game = raw && withFinished(raw, store.state.live, Date.now());
    if (!game?.score) return;
    announce('Bild wird erstellt …');
    const facts = await reportFacts(game);
    const model = matchImageModel({
      kind: 'end',
      scorer: facts.scorer,
      game: {...game, half: game.half || facts.half, homeShort: shortTeam(game.home), awayShort: shortTeam(game.away)},
      outcome: outcome(game)
    });
    await shareModel(model, [game.home, game.away], `kadetten-${game.date}.png`, shareText(game));
  }

  /** Laufendes Spiel: in der Pause «Halbzeit», sonst «Spielstand» mit der Minute. */
  async function shareLive() {
    const match = store.state.live?.match;
    if (!match) return;
    const model = matchImageModel({
      kind: isHalftime(match) ? 'half' : 'live',
      game: {
        ...match,
        cupStage: findGame(store.state.data?.games || [], match, Date.now())?.cupStage,
        homeShort: shortTeam(match.home),
        awayShort: shortTeam(match.away),
        date: match.date || ''
      },
      minute: elapsed(match)
    });
    await shareModel(
      model,
      [match.home, match.away],
      `kadetten-live-${match.id}.png`,
      `${shortTeam(match.home)} – ${shortTeam(match.away)}`
    );
  }

  function downloadCalendar() {
    const {text, count} = buildCalendar(store.state.data?.games, Date.now());
    const url = URL.createObjectURL(new Blob([text], {type: 'text/calendar;charset=utf-8'}));
    const a = Object.assign(document.createElement('a'), {href: url, download: 'kadetten-spiele.ics'});
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    announce(`${count} Spiele als Kalenderdatei gespeichert.`);
  }

  return {
    actions: [
      ['data-share', el => shareLink(el.dataset.share)],
      ['data-share-image', el => shareResult(el.dataset.shareImage)],
      ['data-share-live', shareLive],
      ['data-calendar', downloadCalendar]
    ]
  };
}
