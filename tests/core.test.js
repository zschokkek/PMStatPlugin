const assert = require('node:assert/strict');
const test = require('node:test');

const core = require('../src/core.js');

test('classifies supported Kalshi market families', () => {
  const divisionMarket = core.classifyMarket({
    title: 'AL West Division Winner',
    href: '/markets/kxmlbalwest/american-league-west-winner/kxmlbalwest-26',
  });
  assert.equal(divisionMarket.division, 'AL West');
  assert.equal(divisionMarket.standingsContext, 'division');
  const wildCardMarket = core.classifyMarket({
    title: 'Pro Baseball Playoff Qualifiers',
    href:
      '/markets/kxmlbplayoffs/pro-baseball-playoff-qualifiers/kxmlbplayoffs-26',
  });
  assert.equal(wildCardMarket.kind, 'mlbStandings');
  assert.equal(wildCardMarket.standingsContext, 'wildCard');
  assert.equal(
    core.classifyMarket({
      title: 'Pro Baseball: 50+ Home Run Season',
      href:
        '/markets/kxmlbseasonhr/pro-baseball-season-home-runs/kxmlbseasonhr-26c50',
    }).kind,
    'mlbPlayerStat',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pro Baseball Home Runs Leader?',
      href: '/markets/kxleadermlbhr/mlb-home-runs-leader/kxleadermlbhr-26',
    }).kind,
    'mlbPlayerStat',
  );
  const playerLeaders = [
    ['KXLEADERMLBHITS', 'hits', 'H'],
    ['KXLEADERMLBAVG', 'avg', 'AVG'],
    ['KXLEADERMLBSTEALS', 'stolenBases', 'SB'],
    ['KXLEADERMLBDOUBLES', 'doubles', '2B'],
    ['KXLEADERMLBTRIPLES', 'triples', '3B'],
    ['KXLEADERMLBRBI', 'rbi', 'RBI'],
    ['KXLEADERMLBRUNS', 'runs', 'R'],
    ['KXLEADERMLBOPS', 'ops', 'OPS'],
    ['KXLEADERMLBERA', 'era', 'ERA'],
    ['KXLEADERMLBKS', 'strikeOuts', 'K'],
    ['KXLEADERMLBWINS', 'wins', 'W'],
  ];
  for (const [ticker, stat, label] of playerLeaders) {
    const market = core.classifyMarket({
      title: 'MLB leader',
      href: `/markets/${ticker.toLowerCase()}/event/${ticker.toLowerCase()}-26`,
    });
    assert.equal(market.stat, stat);
    assert.equal(market.label, label);
  }
  assert.deepEqual(
    core.classifyMarket({
      title: 'Pro Baseball WAR Leader?',
      href: '/markets/kxleadermlbwar/mlb-war-leader/kxleadermlbwar-26',
    }),
    {
      kind: 'mlbWar',
      stat: 'war',
      label: 'bWAR',
      source: 'Baseball Reference',
    },
  );
  assert.equal(
    core.classifyMarket({
      title: 'AL Cy Young Winner?',
      href:
        '/markets/kxmlbalcy/pro-baseball-american-league-cy-young/kxmlbalcy-26',
    }).stat,
    'era',
  );
  assert.equal(
    core.classifyMarket({
      title: 'NL MVP Winner?',
      href:
        '/markets/kxmlbnlmvp/pro-baseball-national-league-mvp/kxmlbnlmvp-26',
    }).kind,
    'mlbWar',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Gold Glove: NL Center Field',
      href: '/markets/kxmlbgg/pro-baseball-gold-glove/kxmlbgg-26nlcf',
    }).kind,
    'mlbDefensiveWar',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pro Baseball Triple Crown',
      href:
        '/markets/kxmlbtriplecrown/pro-baseball-triple-crown/kxmlbtriplecrown-26',
    }).kind,
    'mlbTripleCrown',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pittsburgh vs Miami',
      href:
        '/markets/kxmlbgame/professional-baseball-game/kxmlbgame-26aug131310pitmia',
    }).kind,
    'mlbGame',
  );
  assert.deepEqual(
    core.classifyMarket({
      title: 'Pittsburgh vs Miami: Total Bases',
      href:
        '/markets/kxmlbtb/pro-baseball-total-bases/kxmlbtb-26aug131310pitmia',
    }).stat,
    'totalBases',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pittsburgh vs Miami: Extra Innings',
      href:
        '/markets/kxmlbextras/mlb-extra-innings/kxmlbextras-26aug131310pitmia',
    }).kind,
    'mlbGameContext',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Longest Winning Streak',
      href: '/markets/kxmlbwstreak/longest-winning-streak/kxmlbwstreak-26',
    }).kind,
    'mlbTeamStreak',
  );
  assert.deepEqual(
    core.classifyMarket({
      title: 'Pro Baseball: 40/40 Season',
      href:
        '/markets/kxmlbstatcount/pro-baseball-season-stat/kxmlbstatcount-264040',
    }).target,
    40,
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pro Baseball: 20+ Win Season',
      href: '/markets/kxmlbstat/pro-baseball-season-stat/kxmlbstat-26w20',
    }).metric,
    'pitcherWins',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pro Baseball Championship Series Matchup',
      href: '/markets/kxteamsinws/teams-in-mlb-finals/kxteamsinws-26',
    }).kind,
    'mlbTeamPairStandings',
  );
  assert.equal(
    core.classifyMarket({
      title: 'Pro Baseball: Lowest Team ERA',
      href:
        '/markets/kxmlbteamstat/pro-baseball-team-stat/kxmlbteamstat-26lowera',
    }).stat,
    'era',
  );
  assert.deepEqual(
    core.classifyMarket({
      title: 'Los Angeles D pro baseball wins this season?',
      href:
        '/markets/kxmlbwins-lad/pro-baseball-wins-los-angeles-d/kxmlbwins-lad-26',
    }).teamHint,
    'Los Angeles D',
  );
  assert.equal(
    core.classifyMarket({
      title: 'FedEx St. Jude Championship Winner',
      href: '/markets/kxpgatour/pga-tour/kxpgatour-fesjc26',
    }),
    null,
  );
});

test('parses MLB standings and maps Kalshi team aliases', () => {
  const rows = core.parseStandings({
    records: [{
      division: { id: 200 },
      lastUpdated: '2026-08-13T10:00:00Z',
      teamRecords: [{
        team: { name: 'Astros' },
        wins: 64,
        losses: 56,
        divisionRank: '1',
        leagueRank: '3',
        sportRank: '5',
        divisionGamesBack: '2.5',
        wildCardGamesBack: '0.5',
        wildCardRank: '4',
        streak: { streakCode: 'W3' },
      }],
    }],
  });

  assert.equal(rows[0].division, 'AL West');
  assert.equal(rows[0].wins, 64);
  assert.equal(rows[0].divisionGamesBack, '2.5');
  assert.equal(rows[0].wildCardGamesBack, '0.5');
  assert.equal(rows[0].wildCardRank, 4);
  assert.equal(core.findCandidateRow(rows, 'Houston').name, 'Astros');
});

test('builds exact Kalshi division market routes', () => {
  const expected = {
    'AL East':
      '/markets/kxmlbaleast/american-league-east-winner/kxmlbaleast-26',
    'AL Central':
      '/markets/kxmlbalcent/american-league-central-winner/kxmlbalcent-26',
    'AL West':
      '/markets/kxmlbalwest/american-league-west-winner/kxmlbalwest-26',
    'NL East':
      '/markets/kxmlbnleast/national-league-east-winner/kxmlbnleast-26',
    'NL Central':
      '/markets/kxmlbnlcent/national-league-central-winner/kxmlbnlcent-26',
    'NL West':
      '/markets/kxmlbnlwest/national-league-west-winner/kxmlbnlwest-26',
  };

  for (const [division, href] of Object.entries(expected)) {
    assert.equal(core.divisionMarketHref(division, 2026), href);
  }
  assert.equal(core.divisionMarketHref('MLB', 2026), null);
});

test('parses player and team stat values', () => {
  const players = core.parsePlayerHitting({
    stats: [{
      splits: [{
        player: { fullName: 'Kyle Schwarber' },
        team: { name: 'Philadelphia Phillies' },
        stat: { homeRuns: 35, avg: '.248', ops: '.903' },
      }],
    }],
  });
  assert.deepEqual(players[0], {
    name: 'Kyle Schwarber',
    aliases: [],
    team: 'Philadelphia Phillies',
    homeRuns: 35,
    hits: 0,
    avg: '.248',
    stolenBases: 0,
    doubles: 0,
    triples: 0,
    rbi: 0,
    runs: 0,
    ops: '.903',
    gamesPlayed: 0,
  });

  const teams = core.parseTeamStats({
    stats: [{
      splits: [{ team: { name: 'New York Yankees' }, stat: { homeRuns: 181 } }],
    }],
  }, 'homeRuns');
  assert.equal(core.findCandidateRow(teams, 'New York Y').value, 181);

  const pitchers = core.parsePlayerPitching({
    stats: [{
      splits: [{
        player: { fullName: 'Tarik Skubal' },
        team: { name: 'Detroit Tigers' },
        stat: {
          era: '2.31',
          whip: '0.94',
          strikeOuts: 201,
          wins: 15,
          losses: 4,
          saves: 0,
          gamesStarted: 24,
          inningsPitched: '156.0',
        },
      }],
    }],
  });
  assert.equal(pitchers[0].era, '2.31');
  assert.equal(pitchers[0].strikeOuts, 201);
});

test('parses live games, box scores, and matchup dates', () => {
  const games = core.parseScheduleGames({
    dates: [{
      games: [{
        gamePk: 123,
        gameDate: '2026-08-13T17:10:00Z',
        status: { abstractGameState: 'Live', detailedState: 'In Progress' },
        linescore: { currentInningOrdinal: '5th', inningState: 'Top', outs: 1 },
        teams: {
          away: { team: { name: 'Pittsburgh Pirates' }, score: 2 },
          home: { team: { name: 'Miami Marlins' }, score: 4 },
        },
      }],
    }],
  });
  assert.equal(
    core.dateFromMlbHref('/markets/kxmlbgame/foo/kxmlbgame-26aug131310pitmia'),
    '2026-08-13',
  );
  assert.equal(core.findScheduleGame(games, 'Pittsburgh vs Miami').gamePk, 123);

  const players = core.parseBoxscorePlayers({
    teams: {
      away: {
        team: { name: 'Pittsburgh Pirates' },
        players: {
          ID1: {
            person: { fullName: 'Bryan Reynolds' },
            stats: {
              batting: { hits: 2, runs: 1, rbi: 3, totalBases: 5, homeRuns: 1 },
            },
          },
        },
      },
      home: { team: { name: 'Miami Marlins' }, players: {} },
    },
  });
  assert.equal(players[0].batting.hitsRunsRbi, 6);
  assert.equal(players[0].batting.totalBases, 5);
});

test('computes longest regular-season team streaks', () => {
  const game = (date, awayScore, homeScore) => ({
    gameDate: date,
    status: { abstractGameState: 'Final' },
    teams: {
      away: { team: { name: 'Houston Astros' }, score: awayScore },
      home: { team: { name: 'Texas Rangers' }, score: homeScore },
    },
  });
  const rows = core.parseLongestStreaks({
    dates: [
      { games: [game('2026-04-01', 5, 2)] },
      { games: [game('2026-04-02', 4, 1)] },
      { games: [game('2026-04-03', 1, 3)] },
    ],
  });
  assert.equal(core.findCandidateRow(rows, 'Houston').maxWinStreak, 2);
  assert.equal(core.findCandidateRow(rows, 'Texas').maxLossStreak, 2);
});

test('parses and combines Baseball-Reference batting and pitching WAR', () => {
  const batting = core.parseBaseballReferenceWar(
    `
    <table id="players_value_batting"><tbody><tr>
      <td data-stat="name_display"><a>Pete Crow-Armstrong</a>*</td>
      <td data-stat="team_name_abbr"><a>CHC</a></td>
      <td data-stat="b_war"><strong>7.5</strong></td><td data-stat="b_war_def">1.8</td>
    </tr><tr>
      <td data-stat="name_display"><a>Shohei Ohtani</a>*</td>
      <td data-stat="team_name_abbr">LAD</td>
      <td data-stat="b_war">4.8</td><td data-stat="b_war_def">0.4</td>
    </tr></tbody></table>
  `,
    'batting',
  );
  const pitching = core.parseBaseballReferenceWar(
    `
    <table class="stats_table" id="players_value_pitching"><tbody><tr>
      <td data-stat="name_display"><a>Shohei Ohtani</a></td>
      <td data-stat="team_name_abbr">LAD</td>
      <td data-stat="p_war">1.2</td>
    </tr></tbody></table>
  `,
    'pitching',
  );
  const merged = core.mergeBaseballReferenceWar(batting, pitching);

  assert.equal(merged[0].name, 'Pete Crow-Armstrong');
  assert.equal(core.findCandidateRow(merged, 'Shohei Ohtani').war, 6);
  assert.equal(
    core.findCandidateRow(merged, 'Pete Crow-Armstrong').defensiveWar,
    1.8,
  );
});

test('extracts the MLB season from Kalshi tickers', () => {
  assert.equal(
    core.seasonFromHref('/markets/foo/kxmlbseasonhr-26c50', 2025),
    2026,
  );
  assert.equal(core.seasonFromHref('/markets/foo/unknown', 2025), 2025);
});
