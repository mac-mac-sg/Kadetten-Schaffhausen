// Aktualisierung des Datenstands in GitHub Actions (Phase 2 des Cloudflare-Umzugs, docs/cloudflare-umzug.md).
// Ruft die Quellen selbst ab (kadettensh.ch, SHV, EHF), rechnet mit dem Code des Datendienstes und schreibt das Ergebnis in den
// KV-Namespace. Quellenfehler behalten den letzten gültigen Stand.
//   node scripts/cloudflare-update.mjs              Trockenlauf: ruft die Quellen ab, schreibt nichts
//   node scripts/cloudflare-update.mjs --schreiben  schreibt in den KV-Speicher
// Braucht CLOUDFLARE_API_TOKEN und CLOUDFLARE_ACCOUNT_ID.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import seed from '../server/seed.json' with {type: 'json'};
import {runRefresh} from '../server/refresh-run.mjs';
import {kvRestStore} from './lib/kv-rest-store.mjs';
import {syncProgrammes} from './lib/programmes-source.mjs';
import {syncPreviews} from './lib/preview-sync.mjs';
import {syncEhfArchive, syncQhlReports} from './lib/ehf-archive.mjs';
import {getHeadToHead, getRecentGames} from '../server/live.mjs';
import {refreshEhlResults} from './lib/ehl-results.mjs';
import {refreshEhlPlayerSeason} from './lib/ehl-player-season.mjs';
import {refreshTopScorers} from './lib/top-scorers.mjs';
import {refreshYoutube} from './lib/youtube.mjs';

const write = text => {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
};
const statusRows = status =>
  Object.entries(status || {}).map(
    ([k, v]) => `| ${k} | ${v.ok ? '✅' : '❌'} | ${v.updatedAt || ''} | ${v.error ? String(v.error).slice(0, 120) : ''} |`
  );
const table = (title, status) =>
  [`\n**${title}**\n`, '| Quelle | Ergebnis | Stand | Fehler |', '|---|---|---|---|', ...statusRows(status)].join('\n');

const programmeHttp = {
  async text(url) {
    const r = await fetch(url, {
      headers: {'User-Agent': 'Mozilla/5.0 (compatible; kadetten-app-programmes)'},
      signal: AbortSignal.timeout(30000)
    });
    return {status: r.status, text: await r.text()};
  },
  async bytes(url) {
    const r = await fetch(url, {
      headers: {'User-Agent': 'Mozilla/5.0 (compatible; kadetten-app-programmes)'},
      signal: AbortSignal.timeout(60000)
    });
    return {status: r.status, bytes: new Uint8Array(await r.arrayBuffer()), type: r.headers.get('content-type') || ''};
  }
};

export async function main({
  schreiben = false,
  env = process.env,
  fetchFn = fetch,
  supplied = {},
  programmeFetch = programmeHttp,
  previewDuels = getHeadToHead,
  previewRecent = getRecentGames,
  ehfFetch = fetch
} = {}) {
  const {CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: accountId} = env;
  if (!token || !accountId) throw Error('CLOUDFLARE_API_TOKEN und CLOUDFLARE_ACCOUNT_ID fehlen.');
  const namespaceId = fs
    .readFileSync(new URL('../cloudflare/api/wrangler.toml', import.meta.url), 'utf8')
    .match(/^id = "([a-f0-9]{32})"/m)?.[1];
  if (!namespaceId) throw Error('KV-Namespace-ID nicht in cloudflare/api/wrangler.toml gefunden.');
  const bucket = kvRestStore({accountId, namespaceId, token, fetchFn});

  const savedObject = await bucket.get('kadetten/current.json');
  const previous = savedObject ? await savedObject.json() : seed;
  write(
    `### Aktualisierung (${schreiben ? 'geschrieben' : 'Trockenlauf'})\n\nAusgangsstand: ${savedObject ? 'aus dem KV-Speicher' : 'mitgelieferter Startstand (Speicher leer)'}, ${previous.games.length} Spiele, ${previous.stories.length} Meldungen.`
  );

  const result = await runRefresh(bucket, {previous, hadPrevious: !!savedObject, supplied, write: schreiben});
  write(table('Kadetten', result.next.status));
  write(`\nNach der Aktualisierung: ${result.next.games.length} Spiele, ${result.next.stories.length} Meldungen.`);
  if (!result.ok) throw Error('Alle Quellen der Kadetten sind fehlgeschlagen; es wurde nichts geschrieben.');

  result.next.ehlRecentGames = await refreshEhlResults(result.next, {fetchFn: ehfFetch});
  result.next.ehlPlayerSeason = await refreshEhlPlayerSeason(result.next, {fetchFn: ehfFetch});
  // «Im Fokus»: bester Werfer der nächsten Gegner und der Kadetten (SHV bzw. EHF); Fehler behalten den letzten Eintrag je Team.
  result.next.topScorers = await refreshTopScorers(result.next, {fetchFn: ehfFetch});
  write(
    `\nIm Fokus (Topskorer): ${
      Object.values(result.next.topScorers)
        .map(o => `${o.team} ${o.name} ${o.goals}${o.ok === false ? ' (alt)' : ''}`)
        .join(', ') || 'keine'
    }.`
  );
  // YouTube-Kanal der Kadetten: Highlights je Spiel; ein Fehler behält den letzten Stand.
  result.next.youtube = await refreshYoutube(result.next, {fetchFn: ehfFetch});
  write(
    `\nYouTube: ${result.next.youtube.ok ? 'ok' : 'Fehler (' + result.next.youtube.error + ')'}, ${result.next.youtube.videos?.length || 0} Videos, ${Object.keys(result.next.youtube.highlights || {}).length} Highlights zugeordnet.`
  );
  write(table('EHL-Spielerwerte', {players: {...result.next.ehlPlayerSeason, updatedAt: result.next.ehlPlayerSeason.checkedAt}}));
  write(
    table(
      'EHL-Saisonresultate',
      Object.fromEntries(Object.entries(result.next.ehlRecentGames).map(([team, value]) => [team, {...value, updatedAt: value.checkedAt}]))
    )
  );
  if (schreiben) await bucket.put('kadetten/current.json', JSON.stringify(result.next));

  if (schreiben) {
    write(`\nSpielberichte: ${result.reports.ok ? 'ok' : 'mit Fehlern'}, ${result.reports.reports.length} geprüft.`);
    // Matchprogramm des nächsten Heimspiels (Phase 2b). Ein Fehler hier lässt den Datenstand unberührt und das bisherige Programm stehen.
    try {
      const p = await syncProgrammes(programmeFetch, bucket, result.next.games);
      write(`\nMatchprogramm${p.game ? ` (${p.game.home} – ${p.game.away}, ${p.game.date})` : ''}: ${p.result}.`);
    } catch (e) {
      write(`\nMatchprogramm: Fehler (${String(e.message).slice(0, 120)}); bisheriges Programm bleibt.`);
    }
    // Match-Vorschauen aus den bestätigten Daten (Weg B, docs/vorschauen.md). Fehler lassen alles Übrige unberührt.
    try {
      const v = await syncPreviews(
        bucket,
        {snapshot: result.next, fcsgData: null, otmarData: null},
        {headToHead: previewDuels, recentGames: previewRecent}
      );
      write(
        `\nVorschauen: ${v.written} geschrieben, ${v.unchanged} unverändert, ${v.kept} bestehende bleiben, ${v.skipped} ohne genug Daten${v.errors ? `, ${v.errors} Fehler` : ''}.`
      );
    } catch (e) {
      write(`\nVorschauen: Fehler (${String(e.message).slice(0, 120)}); bestehende bleiben.`);
    }
    // Endstand und Matchbericht der European League (nur am Spieltag und am Tag danach). Fehler lassen alles Übrige unberührt.
    try {
      const e = await syncEhfArchive(bucket, {games: result.next.games, fetchFn: ehfFetch});
      write(
        `\nEuropean League (Endstand und Matchbericht): ${e.checked} Spiele geprüft, ${e.written} geschrieben, ${e.kept} fertig vorhanden, ${e.reports} Berichte.`
      );
      for (const note of e.notes) write(`- ${note}`);
    } catch (e) {
      write(`\nEuropean League: Fehler (${String(e.message).slice(0, 120)}); bestehende Einträge bleiben.`);
    }
    // Matchbericht zu abgeschlossenen QHL-Spielen (aus dem gesicherten SHV-Spielbericht).
    try {
      const q = await syncQhlReports(bucket, {games: result.next.games});
      write(
        `\nQHL-Matchberichte: ${q.checked} abgeschlossene Spiele, ${q.written} geschrieben, ${q.kept} fertig vorhanden, ${q.reports} Berichte.`
      );
      for (const note of q.notes) write(`- ${note}`);
    } catch (e) {
      write(`\nQHL-Matchberichte: Fehler (${String(e.message).slice(0, 120)}); bestehende bleiben.`);
    }
    write('\nDer KV-Speicher ist aktualisiert.');
  } else {
    write('\nTrockenlauf: nichts geschrieben.');
  }
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main({schreiben: process.argv.includes('--schreiben')}).catch(e => {
    console.error('Fehler:', e.message);
    process.exitCode = 1;
  });
}
