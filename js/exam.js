// Mock exams from your own multiple-choice questions. Pure functions, tested.
// No official questions are included: they are copyrighted.

import { addDays } from './dates.js';

/** Mock exam format per exam: questions, minutes, pass mark (%). */
export const MOCK = {
  ace: { questions: 50, minutes: 120, passMark: 70, official: false }, // Google doesn't publish a pass mark: 70% is a target
  itil5: { questions: 40, minutes: 60, passMark: 65 },
};
export const mockOf = (settings) => MOCK[settings?.examId] ?? MOCK.ace;

const clean = (s) => String(s ?? '').trim();

/**
 * Checks one question: { topicId, q, options: [2–6 strings], answer: index, explain? }.
 * Returns the cleaned question or throws with a readable message.
 */
export function makeQuestion({ topicId, q, options, answer, explain }, makeId) {
  const opts = (Array.isArray(options) ? options : String(options || '').split('\n')).map(clean).filter(Boolean);
  if (!clean(q)) throw new Error('Write the question.');
  if (opts.length < 2 || opts.length > 6) throw new Error('Give 2 to 6 answers, one per line.');
  const a = Number(answer);
  if (!Number.isInteger(a) || a < 0 || a >= opts.length) throw new Error('Pick which answer is right.');
  return { id: makeId(), topicId: topicId || null, q: clean(q), options: opts, answer: a, ...(clean(explain) ? { explain: clean(explain) } : {}) };
}

/**
 * Imports questions from JSON: a list of { q|question, options|answers, answer|correct, topic?, explain? }.
 * `answer` may be the index (0-based) or the right answer's text, `topic` a topic or section name.
 */
export function importQuestions(text, topics, makeId) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('That isn’t valid JSON.'); }
  const list = Array.isArray(data) ? data : data?.questions;
  if (!Array.isArray(list) || !list.length) throw new Error('Expected a list of questions.');
  const norm = (s) => clean(s).toLowerCase();
  const findTopic = (name) => {
    const n = norm(name);
    if (!n) return null;
    return (topics.find((t) => norm(t.name) === n) || topics.find((t) => norm(t.domain) === n) || topics.find((t) => norm(t.name).includes(n)))?.id ?? null;
  };
  const out = [];
  const errors = [];
  list.forEach((x, i) => {
    try {
      const options = x.options ?? x.answers ?? x.choices;
      let answer = x.answer ?? x.correct;
      if (typeof answer === 'string' && !/^\d+$/.test(answer)) answer = (options || []).map(norm).indexOf(norm(answer));
      out.push(makeQuestion({ topicId: x.topicId && topics.some((t) => t.id === x.topicId) ? x.topicId : findTopic(x.topic ?? x.domain), q: x.q ?? x.question, options, answer, explain: x.explain ?? x.explanation }, makeId));
    } catch (err) {
      errors.push(`Question ${i + 1}: ${err.message}`);
    }
  });
  return { questions: out, errors };
}

/** Fisher–Yates with an injectable random source (for tests). */
export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Picks `count` questions spread over the exam's sections in proportion to
 * how many syllabus topics each has (the closest thing to its weight), then
 * fills up from whatever is left. Returns question ids.
 */
export function pickExam(questions, topics, count, rand = Math.random) {
  const domainOf = new Map(topics.map((t) => [t.id, t.domain]));
  const weight = topics.reduce((m, t) => m.set(t.domain, (m.get(t.domain) || 0) + 1), new Map());
  const pools = new Map();
  for (const q of shuffle(questions, rand)) {
    const d = domainOf.get(q.topicId) ?? '';
    pools.set(d, [...(pools.get(d) || []), q.id]);
  }
  const n = Math.min(count, questions.length);
  const total = [...weight.values()].reduce((a, b) => a + b, 0) || 1;
  const picked = [];
  for (const [d, w] of weight) picked.push(...(pools.get(d) || []).splice(0, Math.round((n * w) / total)));
  const rest = shuffle([...pools.values()].flat(), rand);
  while (picked.length < n && rest.length) picked.push(rest.pop());
  return shuffle(picked.slice(0, n), rand);
}

/** Starts a mock exam: { ids, answers: {}, startedAt, endsAt } (ms). */
export function startMock(questions, topics, settings, now = Date.now(), rand = Math.random) {
  const m = mockOf(settings);
  const ids = pickExam(questions, topics, m.questions, rand);
  // Fewer questions than the real exam: the same time per question.
  const minutes = Math.max(5, Math.round((m.minutes * ids.length) / m.questions));
  return { ids, answers: {}, startedAt: now, endsAt: now + minutes * 60000 };
}

/** Scores a mock: { total, correct, score (0-100), passed, wrong: [question], byDomain: [{domain, correct, total}] }. */
export function scoreMock(mock, questions, topics, passMark) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const domainOf = new Map(topics.map((t) => [t.id, t.domain]));
  const asked = mock.ids.map((id) => byId.get(id)).filter(Boolean);
  const wrong = asked.filter((q) => mock.answers[q.id] !== q.answer);
  const domains = new Map();
  for (const q of asked) {
    const d = domainOf.get(q.topicId) ?? 'No topic';
    const x = domains.get(d) || { domain: d, correct: 0, total: 0 };
    x.total += 1;
    if (mock.answers[q.id] === q.answer) x.correct += 1;
    domains.set(d, x);
  }
  const correct = asked.length - wrong.length;
  const score = asked.length ? Math.round((correct / asked.length) * 100) : 0;
  return { total: asked.length, correct, score, passed: score >= passMark, wrong, byDomain: [...domains.values()] };
}

/**
 * Wrong answers mark their topic Shaky (if it was rated higher) and bring
 * its review forward to tomorrow at the latest. Returns the changed topic ids.
 */
export function markShaky(topics, wrong, today) {
  const ids = new Set(wrong.map((q) => q.topicId).filter(Boolean));
  const tomorrow = addDays(today, 1);
  const changed = [];
  for (const t of topics) {
    if (!ids.has(t.id)) continue;
    if (t.confidence === null || t.confidence === undefined || t.confidence > 1) t.confidence = 1;
    t.solidStreak = 0;
    if (!t.reviewDue || t.reviewDue > tomorrow) t.reviewDue = tomorrow;
    changed.push(t.id);
  }
  return changed;
}
