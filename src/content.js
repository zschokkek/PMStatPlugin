/**
 * @fileoverview Adds compact MLB context to supported Kalshi market rows.
 */

(function startUnderlying() {
  'use strict';

  const core = globalThis.KalshiUnderlyingCore;
  if (!core) {
    return;
  }

  const promises = new Map();
  const pendingTiles = new Set();
  let detailInFlight = false;
  let detailSignature = '';
  let detailTargets = new Set();
  let detailTimer = null;
  let lastUrl = '';
  let routeEpoch = 0;
  let tileTimer = null;

  function isMissing(value) {
    return value === null || value === undefined;
  }

  /**
   * Sends one cached request to the extension service worker.
   * @param {string} cacheKey A stable key for the request cache.
   * @param {!Object} message The service-worker message.
   * @param {string} fallbackError The error used for an empty response.
   * @return {!Promise<*>} The requested data.
   */
  function requestData(cacheKey, message, fallbackError) {
    if (!promises.has(cacheKey)) {
      const request = new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else if (!response?.ok) {
            reject(new Error(response?.error || fallbackError));
          } else {
            resolve(response.data);
          }
        });
      }).catch((error) => {
        promises.delete(cacheKey);
        throw error;
      });
      promises.set(cacheKey, request);
    }
    return promises.get(cacheKey);
  }

  function fetchJson(url) {
    return requestData(
      url,
      { type: 'KU_FETCH_JSON', url },
      'Unable to load sports data',
    );
  }

  function getStandings(season) {
    return fetchJson(
      `https://statsapi.mlb.com/api/v1/standings?leagueId=103%2C104&season=${season}&standingsTypes=regularSeason`,
    )
      .then(core.parseStandings);
  }

  function getPlayerStats(season, group, stat) {
    const sortStat = encodeURIComponent(stat || 'homeRuns');
    const statGroup = group === 'pitching' ? 'pitching' : 'hitting';
    return fetchJson(
      `https://statsapi.mlb.com/api/v1/stats?stats=season&group=${statGroup}&season=${season}&sportIds=1&sortStat=${sortStat}&hydrate=person%2Cteam&limit=300`,
    )
      .then(
        statGroup === 'pitching'
          ? core.parsePlayerPitching
          : core.parsePlayerHitting,
      );
  }

  function getPlayerWar(season) {
    const key = `bwar:${season}`;
    return requestData(
      key,
      { type: 'KU_FETCH_WAR', season },
      'Unable to load bWAR data',
    );
  }

  function getTeamStats(season, group, stat) {
    return fetchJson(
      `https://statsapi.mlb.com/api/v1/teams/stats?season=${season}&sportIds=1&group=${group}&stats=season`,
    )
      .then((data) => core.parseTeamStats(data, stat));
  }

  function getSchedule(date) {
    if (!date) {
      return Promise.resolve([]);
    }
    return fetchJson(
      `https://statsapi.mlb.com/api/v1/schedule?sportId=1&date=${
        encodeURIComponent(date)
      }&hydrate=linescore`,
    )
      .then(core.parseScheduleGames);
  }

  function getBoxscore(gamePk) {
    return fetchJson(
      `https://statsapi.mlb.com/api/v1/game/${Number(gamePk)}/boxscore`,
    )
      .then(core.parseBoxscorePlayers);
  }

  function getTeamStreaks(season) {
    const key = `streaks:${season}`;
    return requestData(
      key,
      { type: 'KU_FETCH_STREAKS', season },
      'Unable to load streak data',
    );
  }

  function findChoiceRow(progress) {
    let row = progress.parentElement;
    for (let depth = 0; row && depth < 6; depth += 1, row = row.parentElement) {
      const hasButtonPrice = Boolean(row.querySelector('button'));
      const hasDirectStrongPrice = Array.from(row.children).some((child) =>
        child.tagName === 'STRONG'
      );
      if (hasButtonPrice || hasDirectStrongPrice) {
        return row;
      }
    }
    return null;
  }

  function extractTileChoices(tile) {
    const choices = [];
    for (const progress of tile.querySelectorAll('[role="progressbar"]')) {
      const row = findChoiceRow(progress);
      const label =
        row?.querySelector('[aria-label]')?.getAttribute('aria-label') ||
        row?.querySelector('img[alt]')?.getAttribute('alt') ||
        row?.querySelector('span')?.textContent ||
        row?.innerText?.split('\n')[0];
      if (
        row && label &&
        !choices.some((choice) =>
          core.normalize(choice.name) === core.normalize(label)
        )
      ) {
        choices.push({ name: label.trim(), row });
      }
    }
    return choices;
  }

  function ordinal(value) {
    const number = Number(value);
    if (!number) {
      return '—';
    }
    const mod100 = number % 100;
    const suffix = mod100 >= 11 && mod100 <= 13
      ? 'th'
      : ({ 1: 'st', 2: 'nd', 3: 'rd' }[number % 10] || 'th');
    return `${number}${suffix}`;
  }

  function formatTeamStat(value, stat) {
    if (stat === 'avg') {
      return String(value).startsWith('.')
        ? value
        : Number(value).toFixed(3).replace(/^0/, '');
    }
    if (stat === 'era') {
      return Number(value).toFixed(2);
    }
    return String(value);
  }

  function formatPlayerStat(row, market) {
    if (market.stat === 'avg' || market.stat === 'ops') {
      const value = String(row[market.stat] || '—');
      return `${
        value.startsWith('0.') ? value.slice(1) : value
      } ${market.label}`;
    }
    if (market.stat === 'era' || market.stat === 'whip') {
      return `${row[market.stat] || '—'} ${market.label}`;
    }
    return `${Number(row[market.stat] || 0)} ${market.label}`;
  }

  function divisionRaceFields(row, season, includeDivisionGamesBack = false) {
    const wildCardGamesBack =
      row.wildCardGamesBack === '-' || isMissing(row.wildCardGamesBack)
        ? '—'
        : row.wildCardGamesBack;
    const divisionGamesBack =
      row.divisionGamesBack === '-' || isMissing(row.divisionGamesBack)
        ? '—'
        : row.divisionGamesBack;
    const rank = row.wildCardRank
      ? `${ordinal(row.wildCardRank)} wild card`
      : `${ordinal(row.divisionRank)} ${row.division}`;
    const divisionPrefix = `${row.wins}–${row.losses} ·\u00a0`;
    const divisionSuffix = row.divisionRank === 1
      ? '\u00a0DIV LEADER'
      : includeDivisionGamesBack
      ? `\u00a0· ${divisionGamesBack} DIV GB · ${wildCardGamesBack} WCGB`
      : `\u00a0· ${wildCardGamesBack} WCGB`;
    return {
      value: `${divisionPrefix}${row.division}${divisionSuffix}`,
      meta: `${ordinal(row.divisionRank)} ${row.division} · ${
        row.divisionGamesBack === '-'
          ? 'division leader'
          : `${row.divisionGamesBack} division GB`
      } · ${rank}${row.streak ? ` · ${row.streak}` : ''}`,
      divisionHref: core.divisionMarketHref(row.division, season),
      divisionPrefix,
      divisionSuffix,
      division: row.division,
    };
  }

  function standingRows(rows, market, candidates, isDetail, season) {
    let subset = market.division
      ? rows.filter((row) => row.division === market.division)
      : rows;
    subset = [...subset].sort((a, b) =>
      (a.sportRank || 99) - (b.sportRank || 99) || b.pct - a.pct
    );
    const selected = candidates?.length
      ? core.uniqueMatches(subset, candidates)
      : [];
    const visible = selected.length
      ? selected
      : (isDetail ? subset.slice(0, 8) : []);
    return visible.map((row) => {
      const gamesBack = market.standingsContext === 'wildCard'
        ? row.wildCardGamesBack
        : market.standingsContext === 'division'
        ? row.divisionGamesBack
        : null;
      const gamesBackLabel = market.standingsContext === 'wildCard'
        ? 'WCGB'
        : 'GB';
      const gamesBackValue = gamesBack === '-' || isMissing(gamesBack)
        ? '—'
        : gamesBack;
      const value = isMissing(gamesBack)
        ? `${row.wins}–${row.losses}`
        : `${row.wins}–${row.losses} · ${gamesBackValue} ${gamesBackLabel}`;
      const rank = market.standingsContext === 'wildCard' && row.wildCardRank
        ? `${ordinal(row.wildCardRank)} wild card`
        : `${ordinal(row.divisionRank)} ${row.division}`;
      if (market.standingsContext === 'wildCard') {
        return {
          name: candidates?.find((candidate) =>
            core.candidateMatches(row.name, row.aliases, candidate)
          ) || row.name,
          aliases: row.aliases,
          ...divisionRaceFields(row, season),
        };
      }
      return {
        name: candidates?.find((candidate) =>
          core.candidateMatches(row.name, row.aliases, candidate)
        ) || row.name,
        aliases: row.aliases,
        value,
        meta: `${rank}${row.streak ? ` · ${row.streak}` : ''}`,
      };
    });
  }

  function pregameStandingRows(rows, candidates, season) {
    return core.uniqueMatches(rows, candidates).map((row) => ({
      name:
        candidates.find((candidate) =>
          core.candidateMatches(row.name, row.aliases, candidate)
        ) || row.name,
      aliases: row.aliases,
      label: 'Pregame record',
      ...divisionRaceFields(row, season, true),
    }));
  }

  function playerStatRows(rows, market, candidates, isDetail) {
    const direction = market.direction === 'asc' ? 1 : -1;
    const sorted = [...rows].sort((a, b) => {
      const rawA = Number(a[market.stat]);
      const rawB = Number(b[market.stat]);
      const fallback = market.direction === 'asc'
        ? Number.POSITIVE_INFINITY
        : Number.NEGATIVE_INFINITY;
      const aValue = Number.isFinite(rawA) ? rawA : fallback;
      const bValue = Number.isFinite(rawB) ? rawB : fallback;
      return direction * (aValue - bValue);
    });
    const selected = candidates?.length
      ? core.uniqueMatches(sorted, candidates)
      : [];
    const visible = selected.length
      ? selected
      : (isDetail ? sorted.slice(0, 8) : []);
    return visible.map((row) => ({
      name: row.name,
      aliases: [row.name],
      value: formatPlayerStat(row, market),
      meta: market.group === 'pitching'
        ? `${row.wins}–${row.losses} · ${row.strikeOuts} K · ${row.whip} WHIP${
          row.team ? ` · ${row.team}` : ''
        }`
        : `${row.avg} AVG · ${row.ops} OPS${
          row.team
            ? ` · ${row.team.replace(/^(Los Angeles|New York) /, '')}`
            : ''
        }`,
    }));
  }

  function playerWarRows(rows, market, candidates, isDetail) {
    const stat = market.stat || 'war';
    const sorted = [...rows].sort((a, b) =>
      Number(b[stat] || 0) - Number(a[stat] || 0)
    );
    const selected = candidates?.length
      ? core.uniqueMatches(sorted, candidates)
      : [];
    const visible = selected.length
      ? selected
      : (isDetail ? sorted.slice(0, 8) : []);
    return visible.map((row) => ({
      name: row.name,
      aliases: [row.name],
      value: `${Number(row[stat] || 0).toFixed(1)} ${market.label}`,
      meta: stat === 'defensiveWar'
        ? `${row.team || 'MLB'} · Baseball-Reference defensive WAR`
        : `${row.team || 'MLB'} · Baseball-Reference batting + pitching WAR`,
    }));
  }

  function tripleCrownRows(rows, candidates, isDetail) {
    const selected = candidates?.length
      ? core.uniqueMatches(rows, candidates)
      : [];
    const visible = selected.length
      ? selected
      : (isDetail ? rows.slice(0, 8) : []);
    return visible.map((row) => ({
      name: row.name,
      aliases: [row.name],
      value: `${String(row.avg).replace(/^0/, '')}/${row.homeRuns}/${row.rbi}`,
      meta: `${row.avg} AVG · ${row.homeRuns} HR · ${row.rbi} RBI${
        row.team ? ` · ${row.team}` : ''
      }`,
    }));
  }

  function gameState(game) {
    if (game.abstractState === 'Final') {
      return game.detailedState || 'Final';
    }
    if (game.abstractState === 'Live') {
      return [
        game.inningState,
        game.inning,
        !isMissing(game.outs)
          ? `${game.outs} out${game.outs === 1 ? '' : 's'}`
          : '',
      ]
        .filter(Boolean).join(' · ');
    }
    return game.detailedState || 'Scheduled';
  }

  function gameScoreRows(games, standings, market, candidates) {
    const game = core.findScheduleGame(games, market.matchup);
    if (!game || game.abstractState === 'Preview') {
      return [];
    }
    return [game.away, game.home].map((team) => {
      const standing = core.findCandidateRow(standings, team.name);
      return {
        name: candidates?.find((candidate) =>
          core.candidateMatches(team.name, team.aliases, candidate)
        ) || team.name,
        aliases: team.aliases,
        value: `${team.score} R`,
        meta: `${gameState(game)}${
          standing
            ? ` · ${standing.wins}–${standing.losses} · ${
              ordinal(standing.divisionRank)
            } ${standing.division}`
            : ''
        }`,
      };
    });
  }

  function gameContextHeader(games, market) {
    const game = core.findScheduleGame(games, market.matchup);
    if (!game) {
      return null;
    }
    const value = game.abstractState === 'Live'
      ? [game.inningState, game.inning].filter(Boolean).join(' ')
      : game.abstractState === 'Final'
      ? 'Final'
      : 'Pre';
    return {
      value,
      meta:
        `${game.away.name} ${game.away.score}–${game.home.score} ${game.home.name} · ${
          gameState(game)
        }`,
    };
  }

  function candidatePlayerName(candidate) {
    return String(candidate || '').split(':')[0].trim();
  }

  function gamePlayerStatRows(players, game, market, candidates) {
    const rows = [];
    for (const candidate of candidates || []) {
      const playerName = candidatePlayerName(candidate);
      const player = players.find((row) =>
        core.candidateMatches(row.name, row.aliases, playerName)
      );
      if (!player) {
        continue;
      }
      const stats = market.group === 'pitching'
        ? player.pitching
        : player.batting;
      rows.push({
        name: candidate,
        aliases: [candidate],
        value: `${stats[market.stat] ?? 0} ${market.label}`,
        meta: `${gameState(game)}${player.team ? ` · ${player.team}` : ''}`,
      });
    }
    return rows;
  }

  function teamStreakRows(rows, market, candidates, isDetail) {
    const field = market.streakType === 'loss'
      ? 'maxLossStreak'
      : 'maxWinStreak';
    const suffix = market.streakType === 'loss' ? 'L' : 'W';
    const sorted = [...rows].sort((a, b) => b[field] - a[field]);
    const selected = candidates?.length
      ? core.uniqueMatches(sorted, candidates)
      : [];
    const visible = selected.length
      ? selected
      : (isDetail ? sorted.slice(0, 8) : []);
    return visible.map((row) => ({
      name:
        candidates?.find((candidate) =>
          core.candidateMatches(row.name, row.aliases, candidate)
        ) || row.name,
      aliases: row.aliases,
      value: `${row[field]} ${suffix}`,
      meta: `Longest ${
        market.streakType === 'loss' ? 'losing' : 'winning'
      } streak this regular season`,
    }));
  }

  function powerSpeedHeader(rows, target) {
    const qualified = rows.filter((row) =>
      row.homeRuns >= target && row.stolenBases >= target
    );
    const closest = [...rows].sort((a, b) => (
      Math.min(b.homeRuns, b.stolenBases) - Math.min(a.homeRuns, a.stolenBases)
    ))[0];
    return {
      value: `${qualified.length} qualified`,
      meta: closest
        ? `Closest/leader: ${closest.name} · ${closest.homeRuns} HR · ${closest.stolenBases} SB`
        : `${target}/${target} season`,
    };
  }

  function pitcherWinsHeader(rows) {
    const leader = [...rows].sort((a, b) => b.wins - a.wins)[0];
    return leader
      ? {
        value: `${leader.wins} W max`,
        meta: `${leader.name} · ${leader.wins}–${leader.losses}`,
      }
      : null;
  }

  function teamStatRows(rows, market, candidates, isDetail) {
    const direction = market.direction === 'asc' ? 1 : -1;
    const sorted = [...rows].sort((a, b) =>
      direction * (Number(a.value) - Number(b.value))
    );
    const selected = candidates?.length
      ? core.uniqueMatches(sorted, candidates)
      : [];
    const visible = selected.length
      ? selected
      : (isDetail ? sorted.slice(0, 8) : []);
    return visible.map((row) => ({
      name:
        candidates?.find((candidate) =>
          core.candidateMatches(row.name, row.aliases, candidate)
        ) || row.name,
      aliases: row.aliases,
      value: `${formatTeamStat(row.value, market.stat)} ${market.label}`,
      meta: `Current MLB team ${market.label}`,
    }));
  }

  function teamWinsRows(rows, market, candidates) {
    const team = core.findCandidateRow(rows, market.teamHint);
    if (!team) {
      return [];
    }
    const labels = candidates?.length ? candidates : [market.teamHint];
    return labels.map((label) => ({
      name: label,
      aliases: [label],
      value: `${team.wins} W`,
      meta: `${team.wins}–${team.losses} · ${
        ordinal(team.divisionRank)
      } ${team.division}${team.streak ? ` · ${team.streak}` : ''}`,
    }));
  }

  function teamPairRows(rows, candidates) {
    const result = [];
    for (const candidate of candidates || []) {
      const [firstName, secondName] = String(candidate).split(/\s+vs\.?\s+/i)
        .map((value) => value.trim());
      const first = core.findCandidateRow(rows, firstName);
      const second = core.findCandidateRow(rows, secondName);
      if (!first || !second) {
        continue;
      }
      result.push({
        name: candidate,
        aliases: [candidate],
        value:
          `${first.wins}–${first.losses} / ${second.wins}–${second.losses}`,
        meta:
          `${first.name} · ${first.division}; ${second.name} · ${second.division}`,
      });
    }
    return result;
  }

  async function resolveActuals(
    market,
    href,
    candidates = [],
    isDetail = false,
  ) {
    const season = core.seasonFromHref(href);

    if (market.kind === 'mlbStandings') {
      return {
        rows: standingRows(
          await getStandings(season),
          market,
          candidates,
          isDetail,
          season,
        ),
        status: `${season} regular season`,
      };
    }
    if (market.kind === 'mlbPlayerStat') {
      const rows = await getPlayerStats(season, market.group, market.stat);
      return {
        rows: playerStatRows(rows, market, candidates, isDetail),
        status: `${season} season`,
      };
    }
    if (market.kind === 'mlbWar' || market.kind === 'mlbDefensiveWar') {
      const rows = await getPlayerWar(season);
      return {
        rows: playerWarRows(rows, market, candidates, isDetail),
        status: `${season} regular season`,
      };
    }
    if (market.kind === 'mlbTripleCrown') {
      const rows = await getPlayerStats(season, 'hitting', 'avg');
      return {
        rows: tripleCrownRows(rows, candidates, isDetail),
        status: `${season} regular season`,
      };
    }
    if (market.kind === 'mlbTeamStat') {
      const rows = await getTeamStats(season, market.group, market.stat);
      return {
        rows: teamStatRows(rows, market, candidates, isDetail),
        status: `${season} season`,
      };
    }
    if (market.kind === 'mlbTeamWins') {
      return {
        rows: teamWinsRows(await getStandings(season), market, candidates),
        status: `${season} regular season`,
      };
    }
    if (market.kind === 'mlbTeamPairStandings') {
      return {
        rows: teamPairRows(await getStandings(season), candidates),
        status: `${season} regular season`,
      };
    }
    if (market.kind === 'mlbTeamStreak') {
      return {
        rows: teamStreakRows(
          await getTeamStreaks(season),
          market,
          candidates,
          isDetail,
        ),
        status: `${season} regular season`,
      };
    }
    if (market.kind === 'mlbGame') {
      const [games, standings] = await Promise.all([
        getSchedule(market.date),
        getStandings(season),
      ]);
      const scoreRows = gameScoreRows(games, standings, market, candidates);
      return {
        rows: scoreRows.length
          ? scoreRows
          : pregameStandingRows(standings, candidates, season),
        status: market.date || 'Game day',
      };
    }
    if (market.kind === 'mlbGamePlayerStat') {
      const game = core.findScheduleGame(
        await getSchedule(market.date),
        market.matchup,
      );
      if (!game || game.abstractState === 'Preview') {
        return { rows: [], status: market.date || 'Game day' };
      }
      const players = await getBoxscore(game.gamePk);
      return {
        rows: gamePlayerStatRows(players, game, market, candidates),
        status: gameState(game),
      };
    }
    if (market.kind === 'mlbGameContext') {
      const games = await getSchedule(market.date);
      return {
        rows: [],
        header: gameContextHeader(games, market),
        status: market.date || 'Game day',
      };
    }
    if (market.kind === 'mlbMilestone') {
      if (market.metric === 'powerSpeed') {
        const rows = await getPlayerStats(season, 'hitting', 'homeRuns');
        return {
          rows: [],
          header: powerSpeedHeader(rows, market.target),
          status: `${season} regular season`,
        };
      }
      const rows = await getPlayerStats(season, 'pitching', 'wins');
      return {
        rows: [],
        header: pitcherWinsHeader(rows),
        status: `${season} regular season`,
      };
    }
    return { rows: [], status: '' };
  }

  function createInlineStat(market, row, context) {
    const chip = document.createElement('span');
    chip.className = 'ku-inline-stat';
    chip.dataset.kuContext = context;
    chip.title = `${
      row.label || market.label
    }: ${row.value} · ${row.meta} · Source: ${market.source}`;
    chip.setAttribute('aria-label', chip.title);
    if (row.divisionHref && row.division) {
      chip.append(document.createTextNode(row.divisionPrefix));
      const divisionLink = document.createElement('a');
      divisionLink.className = 'ku-division-link';
      divisionLink.href = row.divisionHref;
      divisionLink.textContent = row.division;
      divisionLink.title = `Open the ${row.division} division-winner market`;
      divisionLink.setAttribute('aria-label', divisionLink.title);
      divisionLink.addEventListener(
        'click',
        (event) => event.stopPropagation(),
      );
      chip.append(divisionLink, document.createTextNode(row.divisionSuffix));
    } else {
      chip.textContent = row.value;
    }
    return chip;
  }

  function placeTileStat(choice, market, row) {
    const children = Array.from(choice.row.children);
    const priceChild = children.find((child) => (
      child.tagName === 'BUTTON' ||
      child.tagName === 'STRONG' ||
      Boolean(child.querySelector('button'))
    ));
    if (!priceChild) {
      return false;
    }

    const priceIndex = children.indexOf(priceChild);
    const emptySlot = children.slice(0, priceIndex).reverse().find((child) => (
      !child.textContent.trim() &&
      !child.querySelector("button, [role='progressbar']")
    ));
    const chip = createInlineStat(market, row, 'tile');

    if (emptySlot) {
      emptySlot.classList.add('ku-inline-slot');
      emptySlot.append(chip);
    } else {
      choice.row.insertBefore(chip, priceChild);
    }
    return true;
  }

  async function enhanceTile(tile) {
    if (!tile.isConnected || tile.closest('[role="dialog"]')) {
      return;
    }
    if (
      tile.dataset.kuState === 'ready' && !tile.querySelector('.ku-inline-stat')
    ) {
      delete tile.dataset.kuState;
    }
    if (tile.dataset.kuState) {
      return;
    }

    const link = tile.querySelector('a[href*="/markets/"]');
    const title = tile.querySelector('h2')?.textContent?.trim();
    const href = link?.getAttribute('href') || '';
    const market = core.classifyMarket({ title, href });
    if (!market) {
      tile.dataset.kuState = 'unsupported';
      return;
    }

    const epoch = routeEpoch;
    tile.dataset.kuState = 'loading';
    try {
      const choices = extractTileChoices(tile);
      const result = await resolveActuals(
        market,
        href,
        choices.map((choice) => choice.name),
        false,
      );
      if (!result.rows.length || !tile.isConnected || epoch !== routeEpoch) {
        tile.dataset.kuState = 'empty';
        return;
      }
      let inserted = 0;
      for (const choice of choices) {
        const row = result.rows.find((item) =>
          core.candidateMatches(item.name, item.aliases, choice.name)
        );
        if (row && placeTileStat(choice, market, row)) {
          inserted += 1;
        }
      }
      tile.dataset.kuState = inserted ? 'ready' : 'empty';
    } catch (error) {
      tile.dataset.kuState = 'error';
      console.debug('[Underlying]', error);
    }
  }

  function isCandidateLabel(label) {
    if (!label || label.length > 60) {
      return false;
    }
    if (/^(?:yes|no)$/i.test(label) || /[%¢$]/.test(label)) {
      return false;
    }
    if (/^[▲▼+\-\d.\s]+$/.test(label)) {
      return false;
    }
    return true;
  }

  function extractDetailTargets() {
    const found = new Map();
    const pills = document.querySelectorAll('button[data-testid="price-pill"]');

    for (const pill of pills) {
      let ancestor = pill.parentElement;
      for (
        let depth = 0;
        ancestor && depth < 10;
        depth += 1, ancestor = ancestor.parentElement
      ) {
        if (ancestor.tagName === 'MAIN' || ancestor.tagName === 'BODY') {
          break;
        }
        const pillCount =
          ancestor.querySelectorAll('button[data-testid="price-pill"]').length;
        if (pillCount > 4) {
          break;
        }

        const leaves = Array.from(ancestor.querySelectorAll('span, div'))
          .filter((element) => {
            const nonStatChildren = Array.from(element.children).filter((
              child,
            ) => !child.classList.contains('ku-inline-stat'));
            return nonStatChildren.length === 0 &&
              !element.closest('button') &&
              !element.closest('.ku-inline-stat') &&
              isCandidateLabel(
                element.childNodes[0]?.textContent?.trim() ||
                  element.textContent.trim(),
              );
          });
        if (!leaves.length) {
          continue;
        }

        for (const element of leaves) {
          const label = element.childNodes[0]?.textContent?.trim() ||
            element.textContent.trim();
          if (!found.has(element)) {
            found.set(element, { element, label });
          }
        }
        break;
      }
    }
    return Array.from(found.values());
  }

  function placeDetailStats(market, rows, targets) {
    let inserted = 0;
    for (const target of targets) {
      if (
        !target.element.isConnected || target.element.dataset.kuInlineEnhanced
      ) {
        continue;
      }
      const row = rows.find((item) =>
        core.candidateMatches(item.name, item.aliases, target.label)
      );
      if (!row) {
        continue;
      }
      target.element.dataset.kuInlineEnhanced = 'true';
      target.element.append(createInlineStat(market, row, 'detail'));
      inserted += 1;
    }
    return inserted;
  }

  function placeHeaderStat(heading, market, header) {
    if (
      !heading || !header || heading.querySelector(':scope > .ku-inline-stat')
    ) {
      return;
    }
    const row = { value: header.value, meta: header.meta };
    const chip = createInlineStat(market, row, 'header');
    heading.append(chip);
  }

  async function enhanceDetailPage(force = false) {
    if (!location.pathname.startsWith('/markets/') || detailInFlight) {
      return;
    }
    const heading = document.querySelector('h1');
    if (!heading) {
      return;
    }
    const title = heading.textContent?.trim() || document.title;
    const market = core.classifyMarket({ title, href: location.pathname });
    if (!market) {
      return;
    }

    const targets = extractDetailTargets();
    if (
      !targets.length && !market.headerOnly && market.kind !== 'mlbGameContext'
    ) {
      return;
    }
    const signature = `${location.pathname}|${
      targets.map((target) => core.normalize(target.label)).sort().join('|')
    }`;
    const sameElements = targets.length === detailTargets.size &&
      targets.every((target) => detailTargets.has(target.element));
    if (!force && signature === detailSignature && sameElements) {
      return;
    }

    const epoch = routeEpoch;
    detailInFlight = true;
    try {
      const candidates = targets.map((target) => target.label);
      const result = await resolveActuals(
        market,
        location.pathname,
        candidates,
        true,
      );
      if (epoch !== routeEpoch) {
        return;
      }
      placeDetailStats(market, result.rows, targets);
      placeHeaderStat(heading, market, result.header);
      detailSignature = signature;
      detailTargets = new Set(targets.map((target) => target.element));
    } catch (error) {
      console.debug('[Underlying]', error);
    } finally {
      detailInFlight = false;
    }
  }

  function isBaseballListing() {
    return /^\/(?:category\/sports\/baseball|sports\/baseball|teams\/baseball-team)(?:\/|$)/
      .test(location.pathname);
  }

  function queueTile(tile) {
    if (!(tile instanceof Element) || tile.closest('[role="dialog"]')) {
      return;
    }
    pendingTiles.add(tile);
    if (tileTimer) {
      return;
    }
    tileTimer = setTimeout(() => {
      tileTimer = null;
      const tiles = Array.from(pendingTiles);
      pendingTiles.clear();
      for (const pendingTile of tiles) {
        enhanceTile(pendingTile);
      }
    }, 80);
  }

  function collectTiles(node, includeDescendants = true) {
    const element = node.nodeType === Node.ELEMENT_NODE
      ? node
      : node.parentElement;
    if (!element) {
      return;
    }
    if (
      element.matches?.('[role="dialog"]') ||
      element.closest?.('[role="dialog"]')
    ) {
      return;
    }
    if (element.matches?.('[data-testid="market-tile"]')) {
      queueTile(element);
    }
    if (includeDescendants) {
      element.querySelectorAll?.('[data-testid="market-tile"]').forEach(
        queueTile,
      );
    }
    const parentTile = element.closest?.('[data-testid="market-tile"]');
    if (parentTile) {
      queueTile(parentTile);
    }
  }

  function scheduleDetail(delay = 100) {
    clearTimeout(detailTimer);
    detailTimer = setTimeout(() => {
      detailTimer = null;
      enhanceDetailPage();
    }, delay);
  }

  function clearEnhancements(scope = document) {
    scope.querySelectorAll('.ku-inline-stat').forEach((element) => {
      const parent = element.parentElement;
      element.remove();
      parent?.classList.remove('ku-inline-slot');
    });
    scope.querySelectorAll('[data-ku-inline-enhanced]').forEach((element) => {
      delete element.dataset.kuInlineEnhanced;
    });
  }

  function handleRoute(force = false) {
    if (!force && location.href === lastUrl) {
      return;
    }
    lastUrl = location.href;
    routeEpoch += 1;
    clearTimeout(detailTimer);
    clearTimeout(tileTimer);
    detailTimer = null;
    tileTimer = null;
    pendingTiles.clear();
    detailInFlight = false;
    detailSignature = '';
    detailTargets = new Set();
    clearEnhancements();
    document.querySelectorAll('[data-ku-state]').forEach((element) =>
      delete element.dataset.kuState
    );

    if (isBaseballListing()) {
      document.querySelectorAll('[data-testid="market-tile"]').forEach(
        queueTile,
      );
    } else if (location.pathname.startsWith('/markets/')) {
      scheduleDetail(120);
    }
  }

  function isOwnMutation(record) {
    if (
      record.target instanceof Element &&
      record.target.closest('.ku-inline-stat')
    ) {
      return true;
    }
    const changed = [...record.addedNodes, ...record.removedNodes];
    return changed.length > 0 && changed.every((node) => (
      node instanceof Element &&
      (node.matches('.ku-inline-stat') || node.closest('.ku-inline-stat'))
    ));
  }

  new MutationObserver((records) => {
    if (location.href !== lastUrl) {
      handleRoute();
    }
    const listing = isBaseballListing();
    const detail = location.pathname.startsWith('/markets/');
    if (!listing && !detail) {
      return;
    }

    for (const record of records) {
      if (isOwnMutation(record)) {
        continue;
      }
      if (listing) {
        collectTiles(record.target, false);
        record.addedNodes.forEach((node) => collectTiles(node));
      } else if (detail) {
        const target = record.target instanceof Element
          ? record.target
          : record.target.parentElement;
        const addedPricePill = Array.from(record.addedNodes).some((node) => (
          node instanceof Element &&
          (node.matches('button[data-testid="price-pill"]') ||
            (node.childElementCount > 0 &&
              node.querySelector('button[data-testid="price-pill"]')))
        ));
        if (
          addedPricePill ||
          target?.matches?.('button[data-testid="price-pill"]')
        ) {
          scheduleDetail();
        }
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  setInterval(() => {
    if (location.href !== lastUrl) {
      handleRoute();
    }
  }, 500);

  setInterval(() => {
    if (!location.pathname.startsWith('/markets/')) {
      return;
    }
    const heading = document.querySelector('h1');
    const market = heading &&
      core.classifyMarket({
        title: heading.textContent?.trim(),
        href: location.pathname,
      });
    if (
      !market ||
      !['mlbGame', 'mlbGamePlayerStat', 'mlbGameContext'].includes(market.kind)
    ) {
      return;
    }
    promises.clear();
    clearEnhancements();
    detailSignature = '';
    detailTargets = new Set();
    enhanceDetailPage(true);
  }, 60_000);

  setInterval(() => {
    promises.clear();
    if (isBaseballListing()) {
      clearEnhancements();
      document.querySelectorAll('[data-testid="market-tile"]').forEach(
        (tile) => {
          delete tile.dataset.kuState;
          queueTile(tile);
        },
      );
    } else if (location.pathname.startsWith('/markets/')) {
      clearEnhancements();
      detailSignature = '';
      detailTargets = new Set();
      enhanceDetailPage(true);
    }
  }, 300_000);

  handleRoute(true);
})();
