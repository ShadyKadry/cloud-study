import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rateTopic, dueTopics, snapToOffDay, domainProgress, weeklyMinutes, examPlan, readiness, shiftRhythmDaysOff, defaultTopics,
} from '../js/study.js';
import { defaultState, migrate, importJSON, exportJSON } from '../js/store.js';

const topic = { id: 't', domain: 'D', name: 'IAM', confidence: null, reviews: 0 };

test('the less sure you are, the sooner a topic comes back', () => {
  assert.equal(rateTopic(topic, 0, '2027-01-04').reviewDue, '2027-01-05');
  assert.equal(rateTopic(topic, 1, '2027-01-04').reviewDue, '2027-01-07');
  assert.equal(rateTopic(topic, 2, '2027-01-04').reviewDue, '2027-01-11');
  const solid = rateTopic(topic, 3, '2027-01-04');
  assert.equal(solid.reviewDue, '2027-01-20');
  // Solid again: 32 days, then 60.
  const again = rateTopic(solid, 3, '2027-01-20');
  assert.equal(again.reviewDue, '2027-02-21');
  assert.equal(rateTopic(again, 3, '2027-02-21').reviewDue, '2027-04-22');
  // Dropping back resets the solid streak.
  assert.equal(rateTopic(again, 1, '2027-02-21').solidStreak, 0);
  assert.equal(again.reviews, 2);
});

test('reviews never land after the exam', () => {
  const t = rateTopic(topic, 3, '2027-01-04', { examDate: '2027-01-10' });
  assert.equal(t.reviewDue, '2027-01-09');
});

test('reviews move to the next day off, at most 3 days', () => {
  const off = new Set(['2027-01-09', '2027-01-10']);
  const isOff = (iso) => off.has(iso);
  assert.equal(snapToOffDay('2027-01-07', isOff), '2027-01-09');
  assert.equal(snapToOffDay('2027-01-01', isOff), '2027-01-01'); // nothing within 3 days
  assert.equal(snapToOffDay('2027-01-07', null), '2027-01-07');
  assert.equal(snapToOffDay('2027-01-07', isOff, 3, '2027-01-08'), '2027-01-07'); // exam first
  assert.equal(rateTopic(topic, 2, '2027-01-04', { isOff }).reviewDue, '2027-01-11'); // 11th: no off day within 3
  assert.equal(rateTopic(topic, 1, '2027-01-04', { isOff }).reviewDue, '2027-01-09');
});

test('due list: overdue first, then never studied', () => {
  const topics = [
    { ...topic, id: 'a', confidence: 2, reviewDue: '2027-01-05' },
    { ...topic, id: 'b', confidence: 1, reviewDue: '2027-01-03' },
    { ...topic, id: 'c', confidence: 3, reviewDue: '2027-02-01' },
    { ...topic, id: 'd' },
  ];
  const { due, fresh } = dueTopics(topics, '2027-01-05');
  assert.deepEqual(due.map((t) => t.id), ['b', 'a']);
  assert.deepEqual(fresh.map((t) => t.id), ['d']);
});

test('progress per exam section', () => {
  const [d] = domainProgress([{ domain: 'X', confidence: 3 }, { domain: 'X', confidence: 1 }, { domain: 'X', confidence: null }]);
  assert.deepEqual(d, { domain: 'X', total: 3, studied: 2, confident: 1 });
});

test('weekly minutes start on Monday', () => {
  const weeks = weeklyMinutes([{ date: '2027-01-04', minutes: 30 }, { date: '2027-01-10', minutes: 15 }, { date: '2027-01-03', minutes: 99 }], '2027-01-06', 2);
  assert.deepEqual(weeks, [{ start: '2026-12-28', minutes: 99 }, { start: '2027-01-04', minutes: 45 }]);
});

test('exam plan counts days off and hours per day off', () => {
  const isOff = (iso) => ['2027-01-05', '2027-01-06'].includes(iso);
  const plan = examPlan({ examDate: '2027-01-11', targetHours: 10 }, [{ minutes: 120 }], '2027-01-04', isOff);
  assert.equal(plan.daysLeft, 7);
  assert.equal(plan.hoursDone, 2);
  assert.equal(plan.offDays, 2);
  assert.equal(plan.perOffDay, 4);
  assert.equal(examPlan({ examDate: '' }, [], '2027-01-04'), null);
  // Roster known for 14 of 28 days, every other day off: the rest estimated at 50%.
  const partial = (iso) => (iso >= '2027-01-18' ? null : Number(iso.slice(8)) % 2 === 0);
  const est = examPlan({ examDate: '2027-02-01', targetHours: 10 }, [], '2027-01-04', partial);
  assert.equal(est.offDays, 14);
  assert.equal(est.estimated, true);
  // Only a few days known: no guess.
  assert.equal(examPlan({ examDate: '2027-02-01', targetHours: 10 }, [], '2027-01-14', partial).offDays, null);
});

test('readiness wants every section 70% confident and two recent practice scores of 80+', () => {
  const topics = [{ domain: 'A', confidence: 3 }, { domain: 'B', confidence: 1 }];
  const practice = [{ date: '2027-01-01', score: 60 }, { date: '2027-01-02', score: 82 }, { date: '2027-01-03', score: 85 }];
  const r = readiness(topics, practice);
  assert.deepEqual(r.weakDomains, ['B']);
  assert.equal(r.practiceOk, true);
  assert.equal(r.ready, false);
  assert.equal(readiness([{ domain: 'A', confidence: 2 }], practice).ready, true);
});

test('reads days off from Shift Rhythm, read-only', () => {
  const doc = {
    roster: { '2027-01-04': 'E', '2027-01-05': 'N', '2027-01-07': 'X' },
    templates: [{ code: 'E', start: '06:00', end: '14:00' }, { code: 'N', start: '22:00', end: '06:00' }, { code: 'X', name: 'Holiday' }],
  };
  const storage = { getItem: () => JSON.stringify(doc) };
  const isOff = shiftRhythmDaysOff(storage);
  assert.equal(isOff('2027-01-04'), false);
  assert.equal(isOff('2027-01-06'), true);
  assert.equal(isOff('2027-01-07'), true); // a code without times is a day off
  assert.equal(isOff.code('2027-01-05'), 'N');
  assert.equal(isOff('2027-01-08'), null); // past the filled-in roster: unknown
  assert.equal(shiftRhythmDaysOff({ getItem: () => null }), null);
  assert.equal(shiftRhythmDaysOff({ getItem: () => '{bad' }), null);
});

test('default topics and backups', () => {
  let n = 0;
  const topics = defaultTopics(() => `id${n++}`);
  assert.equal(topics.length, 27);
  assert.equal(new Set(topics.map((t) => t.domain)).size, 4);
  const st = defaultState();
  assert.equal(importJSON(exportJSON(st)).topics.length, 27);
  assert.throws(() => migrate({ version: 2 }), /Not an? (Cloud|Exam) Study backup/);
});

test('ITIL 5 topics follow the syllabus categories and weights', async () => {
  const { ITIL5_TOPICS, EXAMS } = await import('../js/study.js');
  const cats = Object.keys(ITIL5_TOPICS);
  assert.equal(cats.length, 7);
  const weights = cats.map((c) => Number(c.match(/\(([\d.]+)%\)/)[1]));
  assert.equal(weights.reduce((a, b) => a + b, 0), 100);
  assert.equal(EXAMS.itil5.readyScore, 75);
});

test('switching exams shelves one exam and restores it later', async () => {
  const { switchExam } = await import('../js/study.js');
  const { defaultState } = await import('../js/store.js');
  let n = 0;
  const s = defaultState();
  s.sessions.push({ id: 'x', date: '2027-01-04', minutes: 30 });
  s.settings.examDate = '2027-03-01';
  assert.equal(switchExam(s, 'itil5', () => `id${n++}`), true);
  assert.equal(s.settings.examId, 'itil5');
  assert.equal(s.settings.examName, 'ITIL Foundation (Version 5)');
  assert.equal(s.settings.examDate, '');
  assert.equal(s.settings.targetHours, 20);
  assert.equal(s.sessions.length, 0);
  assert.ok(s.topics.some((t) => t.domain.startsWith('4. ITIL Value System')));
  s.practice.push({ id: 'p', date: '2027-01-05', score: 70 });
  switchExam(s, 'ace', () => `id${n++}`);
  assert.equal(s.settings.examDate, '2027-03-01');
  assert.equal(s.sessions.length, 1);
  assert.equal(s.practice.length, 0);
  switchExam(s, 'itil5', () => `id${n++}`);
  assert.equal(s.practice[0].score, 70);
  assert.equal(switchExam(s, 'itil5', () => 'z'), false);
});

test('readiness uses the exam\'s practice target', () => {
  const practice = [{ date: '2027-01-01', score: 76 }, { date: '2027-01-02', score: 78 }];
  assert.equal(readiness([{ domain: 'A', confidence: 2 }], practice, 75).ready, true);
  assert.equal(readiness([{ domain: 'A', confidence: 2 }], practice).ready, false);
});
