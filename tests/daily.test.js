import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streakInfo, dailyGoal, logCard, studyDays } from '../js/daily.js';
import { addDays } from '../js/dates.js';

const log = (start, n, skip = []) => Object.fromEntries(Array.from({ length: n }, (_, k) => k).filter((k) => !skip.includes(k)).map((k) => [addDays(start, k), 5]));

test('cards and sessions both count as a study day', () => {
  const st = { studyLog: { '2026-12-18': 3 }, sessions: [{ date: '2026-12-17' }], shelf: { ace: { sessions: [{ date: '2026-12-16' }] } } };
  assert.deepEqual([...studyDays(st)].sort(), ['2026-12-16', '2026-12-17', '2026-12-18']);
  assert.equal(streakInfo(st, '2026-12-19').current, 3);
  assert.equal(streakInfo(st, '2026-12-19').atRisk, true);
});

test('freezes cover a missed day after 7 in a row', () => {
  const t = streakInfo({ studyLog: log('2026-12-01', 10, [7]) }, '2026-12-10');
  assert.equal(t.current, 9);
  assert.ok(t.frozen.has('2026-12-08'));
  assert.equal(streakInfo({ studyLog: log('2026-12-01', 5) }, '2026-12-07').current, 0);
});

test('daily card goal', () => {
  let l = {};
  for (let i = 0; i < 15; i++) l = logCard(l, '2026-12-19');
  assert.deepEqual(dailyGoal({ studyLog: l, settings: {} }, '2026-12-19'), { cards: 15, goal: 15, left: 0, met: true, pct: 100 });
  assert.equal(dailyGoal({ studyLog: l, settings: { dailyCards: 20 } }, '2026-12-19').left, 5);
  assert.equal(dailyGoal({}, '2026-12-19').cards, 0);
});
