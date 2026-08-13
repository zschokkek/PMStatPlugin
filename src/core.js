/**
 * @fileoverview Classifies MLB markets and parses their underlying data.
 */

(function exposeCore(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.KalshiUnderlyingCore = api;
})(
  typeof globalThis !== 'undefined' ? globalThis : this,
  function createCore() {
    'use strict';

    const DIVISIONS = {
      200: 'AL West',
      201: 'AL East',
      202: 'AL Central',
      203: 'NL West',
      204: 'NL East',
      205: 'NL Central',
    };

    const DIVISION_MARKETS = {
      'AL East': { series: 'kxmlbaleast', slug: 'american-league-east-winner' },
      'AL Central': {
        series: 'kxmlbalcent',
        slug: 'american-league-central-winner',
      },
      'AL West': { series: 'kxmlbalwest', slug: 'american-league-west-winner' },
      'NL East': { series: 'kxmlbnleast', slug: 'national-league-east-winner' },
      'NL Central': {
        series: 'kxmlbnlcent',
        slug: 'national-league-central-winner',
      },
      'NL West': { series: 'kxmlbnlwest', slug: 'national-league-west-winner' },
    };

    const TEAM_ALIASES = {
      'Arizona Diamondbacks': ['Arizona', 'Diamondbacks', 'D-backs'],
      'Atlanta Braves': ['Atlanta', 'Braves'],
      'Baltimore Orioles': ['Baltimore', 'Orioles'],
      'Boston Red Sox': ['Boston', 'Red Sox'],
      'Chicago Cubs': ['Chicago C', 'Cubs'],
      'Chicago White Sox': ['Chicago WS', 'White Sox'],
      'Cincinnati Reds': ['Cincinnati', 'Reds'],
      'Cleveland Guardians': ['Cleveland', 'Guardians'],
      'Colorado Rockies': ['Colorado', 'Rockies'],
      'Detroit Tigers': ['Detroit', 'Tigers'],
      'Houston Astros': ['Houston', 'Astros'],
      'Kansas City Royals': ['Kansas City', 'Royals'],
      'Los Angeles Angels': ['Los Angeles A', 'LA Angels', 'Angels'],
      'Los Angeles Dodgers': ['Los Angeles D', 'LA Dodgers', 'Dodgers'],
      'Miami Marlins': ['Miami', 'Marlins'],
      'Milwaukee Brewers': ['Milwaukee', 'Brewers'],
      'Minnesota Twins': ['Minnesota', 'Twins'],
      'New York Mets': ['New York M', 'NY Mets', 'Mets'],
      'New York Yankees': ['New York Y', 'NY Yankees', 'Yankees'],
      'Oakland Athletics': ['Oakland', 'Athletics', "A's"],
      'Athletics': ['Oakland', 'Sacramento', "A's"],
      'Philadelphia Phillies': ['Philadelphia', 'Phillies'],
      'Pittsburgh Pirates': ['Pittsburgh', 'Pirates'],
      'San Diego Padres': ['San Diego', 'Padres'],
      'San Francisco Giants': ['San Francisco', 'Giants'],
      'Seattle Mariners': ['Seattle', 'Mariners'],
      'St. Louis Cardinals': ['St. Louis', 'Cardinals'],
      'Tampa Bay Rays': ['Tampa Bay', 'Rays'],
      'Texas Rangers': ['Texas', 'Rangers'],
      'Toronto Blue Jays': ['Toronto', 'Blue Jays'],
      'Washington Nationals': ['Washington', 'Nationals'],
    };

    const PLAYER_LEADER_MARKETS = [
      {
        ticker: 'kxleadermlbhr',
        pattern: /home runs? leader/,
        group: 'hitting',
        stat: 'homeRuns',
        label: 'HR',
      },
      {
        ticker: 'kxleadermlbhits',
        pattern: /hits leader/,
        group: 'hitting',
        stat: 'hits',
        label: 'H',
      },
      {
        ticker: 'kxleadermlbavg',
        pattern: /batting average leader/,
        group: 'hitting',
        stat: 'avg',
        label: 'AVG',
      },
      {
        ticker: 'kxleadermlbsteals',
        pattern: /steals leader/,
        group: 'hitting',
        stat: 'stolenBases',
        label: 'SB',
      },
      {
        ticker: 'kxleadermlbdoubles',
        pattern: /doubles leader/,
        group: 'hitting',
        stat: 'doubles',
        label: '2B',
      },
      {
        ticker: 'kxleadermlbtriples',
        pattern: /triples leader/,
        group: 'hitting',
        stat: 'triples',
        label: '3B',
      },
      {
        ticker: 'kxleadermlbrbi',
        pattern: /rbis? leader/,
        group: 'hitting',
        stat: 'rbi',
        label: 'RBI',
      },
      {
        ticker: 'kxleadermlbruns',
        pattern: /runs leader/,
        group: 'hitting',
        stat: 'runs',
        label: 'R',
      },
      {
        ticker: 'kxleadermlbops',
        pattern: /ops leader/,
        group: 'hitting',
        stat: 'ops',
        label: 'OPS',
      },
      {
        ticker: 'kxleadermlbera',
        pattern: /era leader/,
        group: 'pitching',
        stat: 'era',
        label: 'ERA',
        direction: 'asc',
      },
      {
        ticker: 'kxleadermlbks',
        pattern: /strikeouts? leader/,
        group: 'pitching',
        stat: 'strikeOuts',
        label: 'K',
      },
      {
        ticker: 'kxleadermlbwins',
        pattern: /wins leader/,
        group: 'pitching',
        stat: 'wins',
        label: 'W',
      },
    ];

    const GAME_PLAYER_MARKETS = [
      {
        ticker: 'kxmlbhrr',
        pattern: /hits runs (?:and )?rbis?/,
        group: 'batting',
        stat: 'hitsRunsRbi',
        label: 'H+R+RBI',
      },
      {
        ticker: 'kxmlbtb',
        pattern: /total bases/,
        group: 'batting',
        stat: 'totalBases',
        label: 'TB',
      },
      {
        ticker: 'kxmlbsb',
        pattern: /stolen bases/,
        group: 'batting',
        stat: 'stolenBases',
        label: 'SB',
      },
      {
        ticker: 'kxmlbrbi',
        pattern: /rbis?/,
        group: 'batting',
        stat: 'rbi',
        label: 'RBI',
      },
      {
        ticker: 'kxmlbhit',
        pattern: /hits?/,
        group: 'batting',
        stat: 'hits',
        label: 'H',
      },
      {
        ticker: 'kxmlbhr',
        pattern: /home runs?/,
        group: 'batting',
        stat: 'homeRuns',
        label: 'HR',
      },
      {
        ticker: 'kxmlbrun',
        pattern: /runs?/,
        group: 'batting',
        stat: 'runs',
        label: 'R',
      },
      {
        ticker: 'kxmlbso',
        pattern: /strikeouts?/,
        group: 'pitching',
        stat: 'strikeOuts',
        label: 'K',
      },
      {
        ticker: 'kxmlbk',
        pattern: /strikeouts?/,
        group: 'pitching',
        stat: 'strikeOuts',
        label: 'K',
      },
    ];

    const MONTHS = {
      jan: '01',
      feb: '02',
      mar: '03',
      apr: '04',
      may: '05',
      jun: '06',
      jul: '07',
      aug: '08',
      sep: '09',
      oct: '10',
      nov: '11',
      dec: '12',
    };

    function normalize(value) {
      return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    }

    function aliasesForTeam(name) {
      const normalizedName = normalize(name);
      const group = Object.entries(TEAM_ALIASES).find((
        [officialName, aliases],
      ) => (
        normalize(officialName) === normalizedName ||
        aliases.some((alias) => normalize(alias) === normalizedName)
      ));
      return Array.from(
        new Set([name, ...(group ? [group[0], ...group[1]] : [])]),
      );
    }

    function candidateMatches(name, aliases, candidate) {
      const needle = normalize(candidate);
      if (!needle) {
        return false;
      }
      return [name, ...(aliases || [])].some((alias) =>
        normalize(alias) === needle
      );
    }

    function findCandidateRow(rows, candidate) {
      return rows.find((row) =>
        candidateMatches(row.name, row.aliases, candidate)
      );
    }

    function uniqueMatches(rows, candidates) {
      const found = [];
      for (const candidate of candidates || []) {
        const row = findCandidateRow(rows, candidate);
        if (row && !found.some((item) => item.name === row.name)) {
          found.push(row);
        }
      }
      return found;
    }

    function seriesFromHref(href) {
      return String(href || '').toLowerCase().match(/\/markets\/([^/]+)/)
        ?.[1] || '';
    }

    function divisionMarketHref(division, season = new Date().getFullYear()) {
      const market = DIVISION_MARKETS[division];
      if (!market) {
        return null;
      }
      const year = String(Number(season) || new Date().getFullYear()).slice(-2)
        .padStart(2, '0');
      return `/markets/${market.series}/${market.slug}/${market.series}-${year}`;
    }

    function dateFromMlbHref(href) {
      const match = String(href || '').toLowerCase().match(
        /-(\d{2})(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(\d{2})/,
      );
      if (!match) {
        return null;
      }
      return `20${match[1]}-${MONTHS[match[2]]}-${match[3]}`;
    }

    function classifyMarket({ title = '', href = '' }) {
      const text = normalize(title);
      const path = href.toLowerCase();
      const series = seriesFromHref(path);
      const gameDate = dateFromMlbHref(path);
      const matchup = String(title).split(':')[0].trim();

      if (series === 'kxmlbgame') {
        return {
          kind: 'mlbGame',
          date: gameDate,
          matchup,
          label: 'Score',
          source: 'MLB',
        };
      }

      const gamePlayerMarket = GAME_PLAYER_MARKETS.find((market) => (
        series === market.ticker ||
        (gameDate && / vs /.test(text) &&
          market.pattern.test(text.split(' ').slice(3).join(' ')))
      ));
      if (gamePlayerMarket) {
        return {
          kind: 'mlbGamePlayerStat',
          date: gameDate,
          matchup,
          group: gamePlayerMarket.group,
          stat: gamePlayerMarket.stat,
          label: gamePlayerMarket.label,
          source: 'MLB',
        };
      }

      if (gameDate && / vs /.test(text) && series.startsWith('kxmlb')) {
        return {
          kind: 'mlbGameContext',
          date: gameDate,
          matchup,
          label: 'Game',
          source: 'MLB',
        };
      }

      if (series === 'kxmlbwstreak' || /longest winning streak/.test(text)) {
        return {
          kind: 'mlbTeamStreak',
          streakType: 'win',
          label: 'Best W streak',
          source: 'MLB',
        };
      }
      if (series === 'kxmlblstreak' || /longest losing streak/.test(text)) {
        return {
          kind: 'mlbTeamStreak',
          streakType: 'loss',
          label: 'Best L streak',
          source: 'MLB',
        };
      }

      if (
        path.includes('kxmlbwins') || /pro baseball wins this season/.test(text)
      ) {
        return {
          kind: 'mlbTeamWins',
          teamHint: String(title).replace(
            /\s+pro baseball wins this season\??$/i,
            '',
          ).trim(),
          label: 'Current wins',
          source: 'MLB',
        };
      }

      if (path.includes('kxmlbseasonhr') || /home run season/.test(text)) {
        return {
          kind: 'mlbPlayerStat',
          group: 'hitting',
          stat: 'homeRuns',
          label: 'HR',
          source: 'MLB',
        };
      }

      const powerSpeedMilestone = text.match(/\b(30|40|50) \1 season\b/);
      if (powerSpeedMilestone) {
        return {
          kind: 'mlbMilestone',
          metric: 'powerSpeed',
          target: Number(powerSpeedMilestone[1]),
          headerOnly: true,
          label: 'Progress',
          source: 'MLB',
        };
      }

      if (/20 win season/.test(text) || path.includes('kxmlbstat-26w20')) {
        return {
          kind: 'mlbMilestone',
          metric: 'pitcherWins',
          target: 20,
          headerOnly: true,
          label: 'Progress',
          source: 'MLB',
        };
      }

      if (series === 'kxmlbtriplecrown' || /triple crown/.test(text)) {
        return {
          kind: 'mlbTripleCrown',
          group: 'hitting',
          label: 'AVG/HR/RBI',
          source: 'MLB',
        };
      }

      if (series === 'kxmlbgg' || /gold glove/.test(text)) {
        return {
          kind: 'mlbDefensiveWar',
          stat: 'defensiveWar',
          label: 'dWAR',
          source: 'Baseball Reference',
        };
      }

      if (series === 'kxmlbss' || /silver slugger|hank aaron/.test(text)) {
        return {
          kind: 'mlbPlayerStat',
          group: 'hitting',
          stat: 'ops',
          label: 'OPS',
          source: 'MLB',
        };
      }

      if (/cy young/.test(text) || series.includes('cy')) {
        return {
          kind: 'mlbPlayerStat',
          group: 'pitching',
          stat: 'era',
          label: 'ERA',
          direction: 'asc',
          source: 'MLB',
        };
      }

      if (/reliever of the year/.test(text) || series.includes('reloty')) {
        return {
          kind: 'mlbPlayerStat',
          group: 'pitching',
          stat: 'saves',
          label: 'SV',
          source: 'MLB',
        };
      }

      if (
        /\bmvp\b|rookie of the year|comeback player/.test(text) ||
        /(?:mvp|roty|cpoty)/.test(series)
      ) {
        return {
          kind: 'mlbWar',
          stat: 'war',
          label: 'bWAR',
          source: 'Baseball Reference',
        };
      }

      if (
        path.includes('kxleadermlbwar') ||
        /war leader|wins above replacement leader/.test(text)
      ) {
        return {
          kind: 'mlbWar',
          stat: 'war',
          label: 'bWAR',
          source: 'Baseball Reference',
        };
      }

      const playerLeader = PLAYER_LEADER_MARKETS.find((market) => (
        path.includes(market.ticker) || market.pattern.test(text)
      ));
      if (playerLeader) {
        return {
          kind: 'mlbPlayerStat',
          group: playerLeader.group,
          stat: playerLeader.stat,
          label: playerLeader.label,
          direction: playerLeader.direction || 'desc',
          source: 'MLB',
        };
      }

      if (
        path.includes('kxmlbteamstat') ||
        /most home runs|most strikeouts thrown|lowest team era|highest team batting average/
          .test(text)
      ) {
        if (/strikeout/.test(text) || path.includes('mostks')) {
          return {
            kind: 'mlbTeamStat',
            group: 'pitching',
            stat: 'strikeOuts',
            label: 'K',
            direction: 'desc',
            source: 'MLB',
          };
        }
        if (/lowest team era/.test(text) || path.includes('lowera')) {
          return {
            kind: 'mlbTeamStat',
            group: 'pitching',
            stat: 'era',
            label: 'ERA',
            direction: 'asc',
            source: 'MLB',
          };
        }
        if (/batting average/.test(text) || path.includes('highba')) {
          return {
            kind: 'mlbTeamStat',
            group: 'hitting',
            stat: 'avg',
            label: 'AVG',
            direction: 'desc',
            source: 'MLB',
          };
        }
        return {
          kind: 'mlbTeamStat',
          group: 'hitting',
          stat: 'homeRuns',
          label: 'HR',
          direction: 'desc',
          source: 'MLB',
        };
      }

      if (
        series === 'kxteamsinws' || /championship series matchup/.test(text)
      ) {
        return {
          kind: 'mlbTeamPairStandings',
          label: 'Records',
          source: 'MLB',
        };
      }

      const division = Object.values(DIVISIONS).find((name) =>
        text.includes(normalize(name))
      );
      const isWildCard = path.includes('kxmlbplayoffs') ||
        /playoff qualifiers?|wild card/.test(text);
      const isMlbFuture = path.includes('kxmlb') && (
        /division winner|pro baseball champion|league champion|playoff qualifier|wild card|best record|worst record/
          .test(text)
      );
      if (division || isMlbFuture) {
        return {
          kind: 'mlbStandings',
          division: division || null,
          standingsContext: division
            ? 'division'
            : (isWildCard ? 'wildCard' : null),
          label: 'Record',
          source: 'MLB',
        };
      }

      return null;
    }

    function parseStandings(payload) {
      const rows = [];
      for (const record of payload?.records || []) {
        const division = DIVISIONS[record?.division?.id] || 'MLB';
        for (const teamRecord of record?.teamRecords || []) {
          const name = teamRecord?.team?.name;
          if (!name) {
            continue;
          }
          rows.push({
            name,
            aliases: aliasesForTeam(name),
            wins: Number(
              teamRecord.wins ?? teamRecord?.leagueRecord?.wins ?? 0,
            ),
            losses: Number(
              teamRecord.losses ?? teamRecord?.leagueRecord?.losses ?? 0,
            ),
            pct: Number(
              teamRecord.winningPercentage ?? teamRecord?.leagueRecord?.pct ??
                0,
            ),
            division,
            divisionRank: Number(teamRecord.divisionRank || 0),
            leagueRank: Number(teamRecord.leagueRank || 0),
            sportRank: Number(teamRecord.sportRank || 0),
            gamesBack: teamRecord.divisionGamesBack ?? teamRecord.gamesBack ??
              '-',
            divisionGamesBack: teamRecord.divisionGamesBack ?? '-',
            wildCardGamesBack: teamRecord.wildCardGamesBack ?? '-',
            wildCardRank: Number(teamRecord.wildCardRank || 0),
            streak: teamRecord?.streak?.streakCode || '',
            updatedAt: teamRecord.lastUpdated || record.lastUpdated || null,
          });
        }
      }
      return rows;
    }

    function parsePlayerHitting(payload) {
      return (payload?.stats?.[0]?.splits || []).map((split) => ({
        name: split?.player?.fullName || '',
        aliases: [],
        team: split?.team?.name || '',
        homeRuns: Number(split?.stat?.homeRuns || 0),
        hits: Number(split?.stat?.hits || 0),
        avg: split?.stat?.avg || '—',
        stolenBases: Number(split?.stat?.stolenBases || 0),
        doubles: Number(split?.stat?.doubles || 0),
        triples: Number(split?.stat?.triples || 0),
        rbi: Number(split?.stat?.rbi || 0),
        runs: Number(split?.stat?.runs || 0),
        ops: split?.stat?.ops || '—',
        gamesPlayed: Number(split?.stat?.gamesPlayed || 0),
      })).filter((row) => row.name);
    }

    function parsePlayerPitching(payload) {
      return (payload?.stats?.[0]?.splits || []).map((split) => ({
        name: split?.player?.fullName || '',
        aliases: [],
        team: split?.team?.name || '',
        era: split?.stat?.era || '—',
        whip: split?.stat?.whip || '—',
        strikeOuts: Number(split?.stat?.strikeOuts || 0),
        wins: Number(split?.stat?.wins || 0),
        losses: Number(split?.stat?.losses || 0),
        saves: Number(split?.stat?.saves || 0),
        gamesStarted: Number(split?.stat?.gamesStarted || 0),
        inningsPitched: split?.stat?.inningsPitched || '0.0',
      })).filter((row) => row.name);
    }

    function parseScheduleGames(payload) {
      const games = [];
      for (const date of payload?.dates || []) {
        for (const game of date?.games || []) {
          const awayName = game?.teams?.away?.team?.name || '';
          const homeName = game?.teams?.home?.team?.name || '';
          if (!awayName || !homeName) {
            continue;
          }
          games.push({
            gamePk: Number(game.gamePk),
            gameDate: game.gameDate || null,
            abstractState: game?.status?.abstractGameState || 'Preview',
            detailedState: game?.status?.detailedState || 'Scheduled',
            inning: game?.linescore?.currentInningOrdinal || '',
            inningState: game?.linescore?.inningState || '',
            outs: Number(game?.linescore?.outs || 0),
            away: {
              name: awayName,
              aliases: aliasesForTeam(awayName),
              score: Number(game?.teams?.away?.score || 0),
            },
            home: {
              name: homeName,
              aliases: aliasesForTeam(homeName),
              score: Number(game?.teams?.home?.score || 0),
            },
          });
        }
      }
      return games;
    }

    function findScheduleGame(games, matchup) {
      const [first, second] = String(matchup || '').split(/\s+vs\.?\s+/i).map((
        value,
      ) => value.trim());
      if (!first || !second) {
        return null;
      }
      return (games || []).find((game) => {
        const firstMatches =
          candidateMatches(game.away.name, game.away.aliases, first) ||
          candidateMatches(game.home.name, game.home.aliases, first);
        const secondMatches =
          candidateMatches(game.away.name, game.away.aliases, second) ||
          candidateMatches(game.home.name, game.home.aliases, second);
        return firstMatches && secondMatches;
      }) || null;
    }

    function parseBoxscorePlayers(payload) {
      const players = [];
      for (const side of ['away', 'home']) {
        const team = payload?.teams?.[side]?.team?.name || '';
        for (
          const entry of Object.values(payload?.teams?.[side]?.players || {})
        ) {
          const name = entry?.person?.fullName;
          if (!name) {
            continue;
          }
          const batting = entry?.stats?.batting || {};
          const pitching = entry?.stats?.pitching || {};
          const hits = Number(batting.hits || 0);
          const runs = Number(batting.runs || 0);
          const rbi = Number(batting.rbi || 0);
          players.push({
            name,
            aliases: [name],
            team,
            batting: {
              hits,
              runs,
              rbi,
              hitsRunsRbi: hits + runs + rbi,
              totalBases: Number(batting.totalBases || 0),
              homeRuns: Number(batting.homeRuns || 0),
              stolenBases: Number(batting.stolenBases || 0),
            },
            pitching: {
              strikeOuts: Number(pitching.strikeOuts || 0),
              inningsPitched: pitching.inningsPitched || '0.0',
            },
          });
        }
      }
      return players;
    }

    function parseLongestStreaks(payload) {
      const states = new Map();
      const games = (payload?.dates || [])
        .flatMap((date) => date?.games || [])
        .sort((a, b) => String(a.gameDate).localeCompare(String(b.gameDate)));

      function stateFor(name) {
        const key = normalize(name);
        if (!states.has(key)) {
          states.set(key, {
            name,
            aliases: aliasesForTeam(name),
            currentWin: 0,
            currentLoss: 0,
            maxWinStreak: 0,
            maxLossStreak: 0,
          });
        }
        return states.get(key);
      }

      for (const game of games) {
        if (game?.status?.abstractGameState !== 'Final') {
          continue;
        }
        const awayName = game?.teams?.away?.team?.name;
        const homeName = game?.teams?.home?.team?.name;
        const awayScore = Number(game?.teams?.away?.score);
        const homeScore = Number(game?.teams?.home?.score);
        if (
          !awayName || !homeName || !Number.isFinite(awayScore) ||
          !Number.isFinite(homeScore) || awayScore === homeScore
        ) {
          continue;
        }
        const winner = stateFor(awayScore > homeScore ? awayName : homeName);
        const loser = stateFor(awayScore > homeScore ? homeName : awayName);
        winner.currentWin += 1;
        winner.currentLoss = 0;
        winner.maxWinStreak = Math.max(winner.maxWinStreak, winner.currentWin);
        loser.currentLoss += 1;
        loser.currentWin = 0;
        loser.maxLossStreak = Math.max(loser.maxLossStreak, loser.currentLoss);
      }
      return Array.from(states.values());
    }

    function parseTeamStats(payload, stat) {
      return (payload?.stats?.[0]?.splits || []).map((split) => {
        const name = split?.team?.name || '';
        const rawValue = split?.stat?.[stat];
        return {
          name,
          aliases: aliasesForTeam(name),
          value: rawValue ?? null,
        };
      }).filter((row) => row.name && row.value !== null);
    }

    function decodeHtml(value) {
      const named = {
        amp: '&',
        apos: "'",
        gt: '>',
        lt: '<',
        nbsp: ' ',
        quot: '"',
      };
      return String(value || '').replace(
        /&(#(?:x[0-9a-f]+|\d+)|[a-z]+);/gi,
        (match, entity) => {
          if (entity[0] === '#') {
            const hex = entity[1]?.toLowerCase() === 'x';
            const codePoint = Number.parseInt(
              entity.slice(hex ? 2 : 1),
              hex ? 16 : 10,
            );
            return Number.isFinite(codePoint)
              ? String.fromCodePoint(codePoint)
              : match;
          }
          return named[entity.toLowerCase()] ?? match;
        },
      );
    }

    function tableCell(rowHtml, stat) {
      const escaped = stat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = rowHtml.match(
        new RegExp(
          `<(?:td|th)\\b[^>]*data-stat=["']${escaped}["'][^>]*>([\\s\\S]*?)<\\/(?:td|th)>`,
          'i',
        ),
      );
      if (!match) {
        return '';
      }
      return decodeHtml(
        match[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      );
    }

    function parseBaseballReferenceWar(html, type = 'batting') {
      const batting = type !== 'pitching';
      const tableId = batting
        ? 'players_value_batting'
        : 'players_value_pitching';
      const warStat = batting ? 'b_war' : 'p_war';
      const table = String(html || '').match(
        new RegExp(
          `<table\\b[^>]*id=["']${tableId}["'][^>]*>([\\s\\S]*?)<\\/table>`,
          'i',
        ),
      );
      if (!table) {
        return [];
      }

      const rows = [];
      for (const match of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const name = tableCell(match[1], 'name_display').replace(
          /[＊*#†‡]+$/u,
          '',
        ).trim();
        const rawWar = tableCell(match[1], warStat);
        const war = Number(rawWar);
        if (!name || !Number.isFinite(war)) {
          continue;
        }
        rows.push({
          name,
          aliases: [name],
          team: tableCell(match[1], 'team_name_abbr'),
          war,
          defensiveWar: batting
            ? Number(tableCell(match[1], 'b_war_def') || 0)
            : 0,
        });
      }
      return rows;
    }

    function mergeBaseballReferenceWar(battingRows, pitchingRows) {
      const merged = new Map();
      for (const row of [...(battingRows || []), ...(pitchingRows || [])]) {
        const key = normalize(row.name);
        if (!key) {
          continue;
        }
        const existing = merged.get(key);
        if (!existing) {
          merged.set(key, {
            ...row,
            aliases: [row.name],
            war: Number(row.war || 0),
          });
        } else {
          existing.war =
            Math.round((existing.war + Number(row.war || 0)) * 10) / 10;
          existing.defensiveWar = Math.round(
            (Number(existing.defensiveWar || 0) +
              Number(row.defensiveWar || 0)) * 10,
          ) / 10;
          if (row.team && !existing.team) {
            existing.team = row.team;
          }
        }
      }
      return Array.from(merged.values()).sort((a, b) => b.war - a.war);
    }

    function seasonFromHref(href, fallbackYear = new Date().getFullYear()) {
      const slug = String(href || '').split('/').filter(Boolean).at(-1) || '';
      const match = slug.match(/-(\d{2})(?:[a-z0-9]*)$/i);
      return match ? 2000 + Number(match[1]) : fallbackYear;
    }

    return {
      DIVISION_MARKETS,
      DIVISIONS,
      PLAYER_LEADER_MARKETS,
      TEAM_ALIASES,
      aliasesForTeam,
      candidateMatches,
      classifyMarket,
      dateFromMlbHref,
      divisionMarketHref,
      findCandidateRow,
      findScheduleGame,
      normalize,
      mergeBaseballReferenceWar,
      parseBaseballReferenceWar,
      parseBoxscorePlayers,
      parsePlayerHitting,
      parsePlayerPitching,
      parseLongestStreaks,
      parseScheduleGames,
      parseStandings,
      parseTeamStats,
      seasonFromHref,
      seriesFromHref,
      uniqueMatches,
    };
  },
);
