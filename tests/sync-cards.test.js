import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedConfig, syncOnce, decide } from '../js/sync.js';
import { DECKS, dueCards, answerCard, cardsFor } from '../js/terms.js';
import { switchExam, ITIL5_TOPICS } from '../js/study.js';
import { defaultState } from '../js/store.js';

const memStorage = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } });

/** A fake GitHub gist API holding one gist. */
function fakeGist(files = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if (init.method === 'PATCH') {
      for (const [name, f] of Object.entries(JSON.parse(init.body).files)) files[name] = f.content;
    }
    return { ok: true, json: async () => ({ files: Object.fromEntries(Object.entries(files).map(([n, c]) => [n, { content: c }])) }) };
  };
  return { files, calls, fetchImpl };
}

test('uses Shift Rhythm’s sync settings from the same site', () => {
  assert.equal(sharedConfig(memStorage()), null);
  assert.equal(sharedConfig(memStorage({ 'shift-rhythm:sync': '{"token":"t"}' })), null, 'needs a gist id too');
  assert.deepEqual(sharedConfig(memStorage({ 'shift-rhythm:sync': '{"token":"t","gistId":"abc"}' })), { token: 't', gistId: 'abc' });
});

test('first sync uploads only this app’s file and leaves Shift Rhythm’s alone', async () => {
  const g = fakeGist({ 'shift-rhythm.json': '{"keep":true}' });
  const r = await syncOnce('exam-study.json', { token: 't', gistId: 'g' }, { updatedAt: 5, topics: [] }, g.fetchImpl);
  assert.equal(r.action, 'push');
  assert.equal(g.files['shift-rhythm.json'], '{"keep":true}');
  assert.equal(JSON.parse(g.files['exam-study.json']).updatedAt, 5);
});

test('newer remote data is pulled; encrypted with the shared passphrase', async () => {
  const config = { token: 't', gistId: 'g', passphrase: 'correct horse' };
  const g = fakeGist();
  await syncOnce('exam-study.json', config, { updatedAt: 9, topics: ['x'] }, g.fetchImpl);
  assert.ok(JSON.parse(g.files['exam-study.json']).shiftRhythmEncrypted, 'stored encrypted');
  const r = await syncOnce('exam-study.json', config, { updatedAt: 1 }, g.fetchImpl);
  assert.equal(r.action, 'pull');
  assert.deepEqual(r.remote.topics, ['x']);
});

test('a wrong passphrase never uploads', async () => {
  const g = fakeGist();
  await syncOnce('exam-study.json', { token: 't', gistId: 'g', passphrase: 'right' }, { updatedAt: 1 }, g.fetchImpl);
  const before = g.files['exam-study.json'];
  await assert.rejects(syncOnce('exam-study.json', { token: 't', gistId: 'g', passphrase: 'wrong' }, { updatedAt: 99 }, g.fetchImpl));
  assert.equal(g.files['exam-study.json'], before);
  assert.equal(decide({ updatedAt: 1 }, { updatedAt: 1 }), 'same');
});

test('every ITIL card points at a real ITIL 5 topic and ids are unique', () => {
  const names = new Set(Object.values(ITIL5_TOPICS).flat());
  const deck = DECKS.itil5;
  assert.ok(deck.length >= 80);
  for (const c of deck) assert.ok(names.has(c.topic), `${c.term}: unknown topic`);
  assert.equal(new Set(deck.map((c) => c.id)).size, deck.length);
});

test('Leitner boxes: got it waits longer, not yet comes back tomorrow, never past the exam', () => {
  let e = answerCard(undefined, true, '2027-01-10');
  assert.deepEqual([e.box, e.due], [0, '2027-01-11']);
  e = answerCard(e, true, '2027-01-11');
  assert.deepEqual([e.box, e.due], [1, '2027-01-14']);
  e = answerCard(e, false, '2027-01-14');
  assert.deepEqual([e.box, e.due], [0, '2027-01-15']);
  e = answerCard({ box: 3 }, true, '2027-01-10', { examDate: '2027-01-20' });
  assert.equal(e.due, '2027-01-19');
});

test('cards belong to an exam and survive switching back', () => {
  const s = defaultState();
  let n = 0;
  switchExam(s, 'itil5', () => `id${n++}`);
  assert.equal(cardsFor(s).length, DECKS.itil5.length);
  s.cards['itil5-sla'] = { box: 2, due: '2027-02-01' };
  s.myCards.push({ id: 'mine', term: 'Q', def: 'A' });
  switchExam(s, 'ace', () => `id${n++}`);
  assert.equal(cardsFor(s).length, 0);
  assert.deepEqual(s.cards, {});
  switchExam(s, 'itil5', () => `id${n++}`);
  assert.equal(s.cards['itil5-sla'].box, 2);
  assert.equal(dueCards(s, '2027-01-01').total, DECKS.itil5.length + 1);
});
