/**
 * @fileoverview Fetches and caches allow-listed MLB data for content scripts.
 */

importScripts('core.js');

const ALLOWED_HOSTS = new Set([
  'statsapi.mlb.com',
  'www.baseball-reference.com',
]);

const responseCache = new Map();

/**
 * Returns a validated MLB season.
 * @param {*} season The candidate season.
 * @return {number} The validated four-digit season.
 */
function validateSeason(season) {
  const year = Number(season);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error('Invalid baseball season');
  }
  return year;
}

function cacheTtl(url) {
  return url.hostname === 'statsapi.mlb.com' ? 60_000 : 300_000;
}

async function fetchResource(rawUrl, format) {
  const url = new URL(rawUrl);

  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error('Data source is not allowed');
  }

  const cacheKey = `${format}:${url.href}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const controller = new AbortController();
  const isSeasonSchedule = url.pathname.endsWith('/schedule') &&
    url.searchParams.has('startDate');
  const timeout = setTimeout(
    () => controller.abort(),
    isSeasonSchedule ? 20_000 : 8_000,
  );

  try {
    const response = await fetch(url.href, {
      headers: { Accept: format === 'json' ? 'application/json' : 'text/html' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Sports data request failed (${response.status})`);
    }

    const data = format === 'json'
      ? await response.json()
      : await response.text();
    responseCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + cacheTtl(url),
    });
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function fetchJson(rawUrl) {
  return fetchResource(rawUrl, 'json');
}

async function fetchWar(season) {
  const year = validateSeason(season);

  const [battingHtml, pitchingHtml] = await Promise.all([
    fetchResource(
      `https://www.baseball-reference.com/leagues/majors/${year}-value-batting.shtml`,
      'text',
    ),
    fetchResource(
      `https://www.baseball-reference.com/leagues/majors/${year}-value-pitching.shtml`,
      'text',
    ),
  ]);
  const core = globalThis.KalshiUnderlyingCore;
  const batting = core.parseBaseballReferenceWar(battingHtml, 'batting');
  const pitching = core.parseBaseballReferenceWar(pitchingHtml, 'pitching');
  return core.mergeBaseballReferenceWar(batting, pitching);
}

async function fetchStreaks(season) {
  const year = validateSeason(season);
  const schedule = await fetchJson(
    `https://statsapi.mlb.com/api/v1/schedule?sportId=1&gameType=R&startDate=${year}-03-01&endDate=${year}-11-15`,
  );
  return globalThis.KalshiUnderlyingCore.parseLongestStreaks(schedule);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  let request;
  if (message?.type === 'KU_FETCH_JSON' && typeof message.url === 'string') {
    request = fetchJson(message.url);
  } else if (message?.type === 'KU_FETCH_WAR') {
    request = fetchWar(message.season);
  } else if (message?.type === 'KU_FETCH_STREAKS') {
    request = fetchStreaks(message.season);
  } else {
    return false;
  }

  request
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) =>
      sendResponse({
        ok: false,
        error: error instanceof Error
          ? error.message
          : 'Unable to load sports data',
      })
    );

  return true;
});
