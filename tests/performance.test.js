const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const contentSource = fs.readFileSync(
  path.join(__dirname, '../src/content.js'),
  'utf8',
);

test('mutation handling stays route- and node-scoped', () => {
  assert.match(
    contentSource,
    /if\s*\(\s*!listing && !detail\s*\)\s*{/,
  );
  assert.match(contentSource, /collectTiles\(record\.target, false\)/);
  assert.match(contentSource, /element\.closest\?\.\('\[role="dialog"\]'\)/);
  assert.doesNotMatch(
    contentSource,
    /document\.querySelectorAll\(["']span, div["']\)/,
  );
});

test('sports-data refresh no longer rebuilds the page every 30 seconds', () => {
  assert.doesNotMatch(contentSource, /30_000/);
  assert.match(contentSource, /300_000/);
});

test('pregame matchups fall back to cached standings context', () => {
  assert.match(
    contentSource,
    /Promise\.all\(\s*\[\s*getSchedule\(market\.date\),\s*getStandings\(season\),?\s*\]\s*\)/,
  );
  assert.match(
    contentSource,
    /scoreRows\.length\s*\?\s*scoreRows\s*:\s*pregameStandingRows/,
  );
  assert.match(contentSource, /DIV LEADER/);
  assert.match(contentSource, /DIV GB/);
  assert.match(contentSource, /WCGB/);
});
