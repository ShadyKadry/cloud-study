// App state: one versioned JSON document in localStorage.

import { defaultTopics } from './study.js';

const KEY = 'cloud-study:v1';
export const SCHEMA_VERSION = 1;

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    settings: {
      examId: 'ace',         // which exam the topics, sessions and scores belong to
      examName: 'Associate Cloud Engineer',
      examDate: '',          // "YYYY-MM-DD", empty until you book it
      targetHours: 60,
      useRoster: true,       // move reviews to days off from Shift Rhythm
      dailyCards: 15,        // daily goal: cards answered
      theme: 'auto',
    },
    topics: defaultTopics(uid), // { id, domain, name, confidence, reviews, solidStreak, lastStudied, reviewDue }
    sessions: [],               // { id, date, topicId, minutes, note }
    practice: [],               // { id, date, score (0-100), source }
    cards: {},                  // flashcard progress by card id: { box, due, seen, first }
    myCards: [],                // your own flashcards: { id, term, def }
    questions: [],              // your own exam questions: { id, topicId, q, options, answer, explain }
    mock: null,                 // the mock exam in progress: { ids, answers, startedAt, endsAt }
    updatedAt: 0,               // ms timestamp of the last change, for sync
    shelf: {},                  // the other exams' data, by exam id (see switchExam)
    studyLog: {},               // cards answered per day, for the daily goal and streak (see daily.js)
  };
}

/** Validates an imported or stored document and fills in missing fields. */
export function migrate(doc) {
  if (!doc || typeof doc !== 'object' || doc.version !== SCHEMA_VERSION) {
    throw new Error('Not an Exam Study backup (unknown version).');
  }
  const base = defaultState();
  const merged = { ...base, ...doc, settings: { ...base.settings, ...doc.settings } };
  if (!merged.studyLog || typeof merged.studyLog !== 'object' || Array.isArray(merged.studyLog)) merged.studyLog = {};
  if (!Array.isArray(merged.questions)) merged.questions = [];
  for (const key of ['topics', 'sessions', 'practice']) {
    if (!Array.isArray(merged[key])) throw new Error(`Backup field "${key}" is not a list.`);
  }
  return merged;
}

export function load(storage = globalThis.localStorage) {
  const raw = storage.getItem(KEY);
  if (!raw) return defaultState();
  try {
    return migrate(JSON.parse(raw));
  } catch (err) {
    storage.setItem(`${KEY}:corrupt-${Date.now()}`, raw);
    console.error('Could not read saved data, starting fresh', err);
    return defaultState();
  }
}

export function save(state, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(state));
}

export const exportJSON = (state) => JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);

export function importJSON(text) {
  const doc = JSON.parse(text);
  delete doc.exportedAt;
  return migrate(doc);
}
