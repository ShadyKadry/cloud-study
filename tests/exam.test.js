import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importQuestions, makeQuestion, markShaky, pickExam, scoreMock, startMock } from '../js/exam.js';

let n = 0;
const id = () => `id${++n}`;
const seeded = (s = 1) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const topics = [
  { id: 'a1', domain: 'A', name: 'Alpha one', confidence: 3, reviewDue: '2027-02-01' },
  { id: 'a2', domain: 'A', name: 'Alpha two', confidence: 0, reviewDue: '2026-12-21' },
  { id: 'a3', domain: 'A', name: 'Alpha three', confidence: null, reviewDue: null },
  { id: 'b1', domain: 'B', name: 'Beta', confidence: 2, reviewDue: '2027-01-10' },
];

test('a question needs text, 2–6 answers and a right one', () => {
  assert.deepEqual(makeQuestion({ topicId: 'a1', q: ' Q? ', options: 'x\n\ny\n', answer: 1 }, () => 'q').options, ['x', 'y']);
  assert.throws(() => makeQuestion({ q: 'Q', options: ['x'], answer: 0 }, id), /2 to 6/);
  assert.throws(() => makeQuestion({ q: 'Q', options: ['x', 'y'], answer: 2 }, id), /right/);
});

test('import JSON: topic by name or section, answer by index or text, errors per question', () => {
  const json = JSON.stringify([
    { question: 'One?', answers: ['a', 'b'], correct: 'b', topic: 'alpha two', explanation: 'because' },
    { q: 'Two?', options: ['a', 'b', 'c'], answer: 0, topic: 'B' },
    { q: 'Bad', options: ['a'], answer: 0 },
  ]);
  const r = importQuestions(json, topics, id);
  assert.equal(r.questions.length, 2);
  assert.equal(r.questions[0].answer, 1);
  assert.equal(r.questions[0].topicId, 'a2');
  assert.equal(r.questions[0].explain, 'because');
  assert.equal(r.questions[1].topicId, 'b1');
  assert.match(r.errors[0], /^Question 3:/);
  assert.throws(() => importQuestions('nope', topics, id), /JSON/);
});

test('pick: spread by syllabus weight, no repeats, capped by what exists', () => {
  const qs = [
    ...Array.from({ length: 20 }, (_, i) => ({ id: `qa${i}`, topicId: 'a1' })),
    ...Array.from({ length: 20 }, (_, i) => ({ id: `qb${i}`, topicId: 'b1' })),
  ];
  const ids = pickExam(qs, topics, 8, seeded(7));
  assert.equal(ids.length, 8);
  assert.equal(new Set(ids).size, 8);
  assert.equal(ids.filter((x) => x.startsWith('qa')).length, 6); // A has 3 of 4 topics
  assert.equal(pickExam(qs.slice(0, 3), topics, 40, seeded()).length, 3);
  // Time scales with the number of questions.
  const m = startMock(qs, topics, { examId: 'itil5' }, 0, seeded());
  assert.equal(m.ids.length, 40);
  assert.equal(m.endsAt, 60 * 60000);
});

test('score, pass mark, per section, and wrong topics become Shaky', () => {
  const qs = [{ id: 'q1', topicId: 'a1', answer: 0 }, { id: 'q2', topicId: 'a2', answer: 1 }, { id: 'q3', topicId: 'b1', answer: 2 }];
  const r = scoreMock({ ids: ['q1', 'q2', 'q3'], answers: { q1: 0, q2: 0 } }, qs, topics, 65);
  assert.equal(r.score, 33);
  assert.equal(r.passed, false);
  assert.deepEqual(r.byDomain, [{ domain: 'A', correct: 1, total: 2 }, { domain: 'B', correct: 0, total: 1 }]);
  const t = structuredClone(topics);
  assert.deepEqual(markShaky(t, r.wrong, '2026-12-20'), ['a2', 'b1']);
  assert.equal(t[1].confidence, 0); // Lost stays Lost
  assert.equal(t[1].reviewDue, '2026-12-21');
  assert.equal(t[3].confidence, 1);
  assert.equal(t[3].reviewDue, '2026-12-21');
});
