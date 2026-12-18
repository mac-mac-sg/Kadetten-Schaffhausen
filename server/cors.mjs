const pagesOrigin = 'https://mac-mac-sg.github.io';
// Die Testversionen (Worker kadetten-beta und kadetten-beta2) dürfen die öffentlichen Daten lesen, aber nichts schreiben:
// Fan-Wahl und Push erlauben weiter nur pagesOrigin.
const betaOrigin = 'https://kadetten-beta.mac-mac-sg.workers.dev';
const beta2Origin = 'https://kadetten-beta2.mac-mac-sg.workers.dev';
export const READ_ORIGINS = [pagesOrigin, betaOrigin, beta2Origin];
export function publicReadCors(response, request) {
  const path = new URL(request.url).pathname;
  const publicPath =
    /^\/api\/programmes\/[a-zA-Z0-9_-]{1,80}(\/pdf)?$/.test(path) ||
    /^\/api\/previews\/kadetten\/[a-zA-Z0-9_-]{1,80}$/.test(path) ||
    ['/api/data', '/api/live', '/api/recent-games', '/api/head-to-head'].includes(path) ||
    /^\/api\/reports\/(?:staefa|stgallen|[1-9][0-9]{0,8})$/.test(path) ||
    /^\/api\/(?:ehf-reports|match-reports)\/[a-zA-Z0-9_-]{1,80}$/.test(path) ||
    /^\/api\/articles\/[a-zA-Z0-9_-]{1,80}$/.test(path) ||
    /^\/api\/ehf-live\/[0-9]{15}$/.test(path);
  if (request.method !== 'GET' || !publicPath) return response;
  // Constant allowlist, no credentials and no CORS on access/refresh/admin routes.
  const result = new Response(response.body, response);
  const origin = request.headers.get('Origin');
  result.headers.set('Access-Control-Allow-Origin', READ_ORIGINS.includes(origin) ? origin : pagesOrigin);
  result.headers.append('Vary', 'Origin');
  return result;
}
