# Prediction Market Underlying — MLB POC

A zero-build Chrome/Edge Manifest V3 extension that adds the real MLB
underlying directly to supported Kalshi markets. The value is deliberately
small and inline: normally between the team/player/contract label and its
price, with richer context available on hover.

Examples:

- `Houston · 68–52 · — GB · 60%`
- `Atlanta · 73–48 · NL East DIV LEADER · 98%`
- `New York Y · 68–52 · AL East · +8.5 WCGB · 97%`
- `Pete Crow-Armstrong · 7.5 bWAR · 52%`
- `Tarik Skubal · 2.31 ERA · 45%`
- `Bryan Reynolds: 2+ · 5 TB · 44%`
- `Pittsburgh · 2 R · 44%`

## Product functionality

### Season races and futures

- Division winners: W–L plus division games back (`GB`).
- Playoff qualifiers/wild card: W–L plus a specific division and race type.
  Division leaders read `NL East DIV LEADER`; other teams show
  `AL East · +8.5 WCGB`.
  The division name is a direct link to that season's exact Kalshi
  division-winner market, and MLB's positive WCGB values are preserved.
- World Series, AL/NL champion, best-record, and worst-record markets: current
  W–L beside each team.
- Championship Series matchup pairs: both teams' records in one compact value.
- Team win totals: current wins beside every threshold; the tooltip includes
  full record, division position, and streak.

### Player and team leader markets

All 13 currently listed Kalshi MLB leader series are supported:

- Hitters: HR, hits, AVG, stolen bases, doubles, triples, RBI, runs, and OPS.
- Pitchers: ERA, strikeouts, and wins.
- WAR: Baseball-Reference bWAR, combining batting and pitching WAR for two-way
  players.

Team-stat futures show the current team HR, pitcher strikeouts, ERA, or batting
average, as appropriate.

### Awards and finalists

The extension uses one restrained, relevant comparison stat per award:

- MVP, Rookie of the Year, and Comeback Player: bWAR.
- Cy Young: ERA; hover context adds W–L, strikeouts, and WHIP.
- Reliever of the Year: saves.
- Gold Glove: Baseball-Reference defensive WAR (`dWAR`).
- Silver Slugger and Hank Aaron: OPS.
- Triple Crown: an `AVG/HR/RBI` line.
- MVP and Cy Young finalist markets inherit the same treatment.

These are context statistics, not claims that an award is determined by a
single metric.

### Games and same-game props

- Before first pitch, main game markets show each team's record and race
  context:
  a linked specific division plus either `DIV LEADER` or both division GB and
  wild-card GB, such as `AL Central · 2.0 DIV GB · +1.0 WCGB`.
- Once a main game is live or final, the inline value switches to each team's
  run total; hover context retains its record and division position.
- Player total bases, hits, home runs, runs, RBI, stolen bases, H+R+RBI, and
  pitcher-strikeout props show the player's current box-score value once play
  begins.
- Other dated game markets, including Extra Innings and binary game events,
  get a tiny title-level game-state chip such as `Top 5th` or `Final`.
- Hover text includes inning/status, opponent, and score context.
- Live game information refreshes every 60 seconds without rescanning the page.

### Streaks and milestones

- Longest winning- and losing-streak markets show each team's longest completed
  regular-season streak, calculated from official MLB game results.
- 30/30, 40/40, and 50/50 season milestones show the number of currently
  qualified players; hover text identifies the closest/leading player.
- The 20-win milestone shows the current MLB maximum and its pitcher.

### Intentionally untouched

The extension leaves a market unchanged when a compact deterministic
underlying would be misleading or require news/sentiment rather than sports
data. That currently includes next manager/team, manager-out dates, prospect
debut dates, CBA events, award combos with compound outcomes, and specialized
Statcast/event-count milestones such as pitch velocity, immaculate innings,
cycles, or 500-foot home runs.

Unsupported labels are marked internally so Kalshi's normal DOM updates do not
cause repeated classification work.

## Interaction and presentation

- Inline values use a small green monospace treatment with no nested cards.
- Stats do not capture clicks, so Kalshi's trading controls work normally. The
  one deliberate interaction is the underlined division name in playoff rows;
  it opens that team's exact division-winner market.
- Hovering the stat exposes its definition, supporting context, and source.
- Player/team sublabels are left untouched; only exact normalized names and
  known team aliases are enhanced.
- Header-only chips are used only when a binary contract has no natural named
  outcome row.

## Data sources and refresh behavior

- MLB Stats API: standings, hitting/pitching stats, schedules, scores, and box
  scores. Responses are allow-listed and cached for 60 seconds.
- Baseball-Reference: bWAR/dWAR. WAR pages are fetched only on relevant markets,
  parsed in the extension service worker, and cached for five minutes.
- Full-season schedule data is fetched only for the two streak market families
  and reduced to 30 compact team rows off the Kalshi page thread.
- Non-live pages refresh every five minutes. Live game pages refresh every
  minute.

The content observer is route- and node-scoped: it ignores Kalshi search
dialogs, returns immediately on unrelated routes, processes only newly added
baseball tiles or price rows, and never performs a document-wide player/outcome
scan after ordinary DOM mutations.

## Privacy and safety

The extension has no account permissions. It does not read positions, balances,
cookies, or trading activity; it does not place orders; and it requires no API
key. Cross-origin requests are restricted to:

- `statsapi.mlb.com`
- `www.baseball-reference.com`

The information is contextual data, not a model, fair-value estimate, or
trading recommendation.

See the full [privacy policy](PRIVACY.md). This project is available under the
[MIT License](LICENSE).

## Install locally

1. Open `chrome://extensions` or `edge://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked**.
4. Select the extension project directory.
5. Open or refresh a supported Kalshi MLB market.

After replacing an earlier version, use the extension page's **Reload** button
before refreshing Kalshi.

## Release package

The Chrome release ZIP contains `manifest.json` at its root alongside `src/`
and `icons/`. It intentionally excludes development-only tests, demos, Git
metadata, and formatting configuration. A release ZIP can be installed for
testing by extracting it and selecting the extracted folder with **Load
unpacked**.

## Test

```sh
node --test tests/*.test.js
```

## Code quality

The JavaScript follows the Google JavaScript Style Guide where it is
compatible with Manifest V3 classic content scripts. Run the complete local
release gate with [Deno](https://deno.com/):

```sh
deno task check
```

The extension remains zero-build; Deno is only a development-time quality
tool and is not included in the extension package.

This verifies 80-column formatting, single-quoted JavaScript, semicolons,
recommended lint rules, strict equality, identifier casing, and the Node test
suite. Run `deno task format` to apply the repository's formatting rules.

`demo/index.html` is a deterministic DOM harness with mocked MLB responses for
division/WCGB, leaders, awards, WAR/dWAR, game scores, props, streaks, and
milestones.

## Architecture

- `src/core.js`: market classification, aliases, ticker/date parsing, and data
  parsers. It is platform-neutral so future Novig/Polymarket content adapters
  can reuse the same sports layer.
- `src/content.js`: targeted Kalshi discovery, data orchestration, compact value
  formatting, and placement.
- `src/background.js`: allow-listed cross-origin fetching, caching, and
  off-page reduction of large WAR/streak sources.
- `src/styles.css`: the minimalist inline treatment.
