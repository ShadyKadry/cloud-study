// Sample data for ?demo: four weeks into studying, exam in five weeks.

import { defaultState } from './store.js';
import { addDays } from './dates.js';

/** A made-up rotation (E E L L N N - - - -) so the 14-day strip has shifts. */
export function demoDaysOff(today) {
  const pattern = ['E', 'E', 'L', 'L', 'N', 'N', null, null, null, null];
  const code = (iso) => pattern[((Math.round(Date.parse(iso) / 86_400_000) % 10) + 10) % 10];
  const isOff = (iso) => !code(iso);
  isOff.code = code;
  return isOff;
}

export function demoState(today) {
  const s = defaultState();
  s.settings.examDate = addDays(today, 35);
  s.settings.targetHours = 50;
  // Rate the first two-thirds of topics with a spread of confidence and due dates.
  s.topics.forEach((t, i) => {
    if (i > 17) return;
    const c = [3, 2, 1, 2, 0, 3][i % 6];
    Object.assign(t, { confidence: c, reviews: 1 + (i % 3), lastStudied: addDays(today, -(i % 9) - 1), reviewDue: addDays(today, (i % 7) - 2) });
  });
  for (let k = -27; k <= -1; k++) {
    if (k % 3 === 0) continue;
    const t = s.topics[(k + 27) % 18];
    s.sessions.push({ id: `s${k}`, date: addDays(today, k), topicId: t.id, minutes: 30 + ((((k * 7) % 4) + 4) % 4) * 15, note: '' });
  }
  s.practice = [
    { id: 'p1', date: addDays(today, -20), score: 58, source: 'Google sample questions' },
    { id: 'p2', date: addDays(today, -9), score: 71, source: 'Practice exam A' },
    { id: 'p3', date: addDays(today, -2), score: 78, source: 'Practice exam B' },
  ];
  return s;
}
