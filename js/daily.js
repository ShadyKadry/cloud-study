// Daily studying (Duolingo style): a card goal per day, a study streak with
// freezes. A day counts when you answer at least one card or log a session.
//
// state.studyLog = { "2026-12-19": cardsAnswered } (kept across exams, so
// switching exam doesn't reset the streak).

import { addDays } from './dates.js';

export const DEFAULT_DAILY_CARDS = 15;
export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 2;
export const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365];

/** Days with any studying: cards answered or a study session. */
export function studyDays(state) {
  const days = new Set(Object.keys(state.studyLog || {}).filter((d) => state.studyLog[d] > 0));
  for (const s of state.sessions || []) days.add(s.date);
  for (const shelf of Object.values(state.shelf || {})) for (const s of shelf.sessions || []) days.add(s.date);
  return days;
}

/** { current, best, freezes, frozen, doneToday, atRisk } — same rules as Home and Reading Log. */
export function streakInfo(state, today) {
  const done = studyDays(state);
  const days = [...done].filter((d) => d <= today).sort();
  const out = { current: 0, best: 0, freezes: 0, frozen: new Set(), doneToday: done.has(today), atRisk: false };
  if (!days.length) return out;
  let streak = 0;
  let since = 0;
  let freezes = 0;
  for (let d = days[0]; d <= today; d = addDays(d, 1)) {
    if (done.has(d)) {
      streak += 1;
      since += 1;
      if (since >= FREEZE_EVERY) { since = 0; freezes = Math.min(MAX_FREEZES, freezes + 1); }
    } else if (d !== today) {
      if (streak > 0 && freezes > 0) { freezes -= 1; out.frozen.add(d); } else { streak = 0; since = 0; }
    }
    out.best = Math.max(out.best, streak);
  }
  return { ...out, current: streak, freezes, atRisk: streak > 0 && !out.doneToday };
}

/** Today's card goal: { cards, goal, left, met, pct }. */
export function dailyGoal(state, today) {
  const cards = state.studyLog?.[today] || 0;
  const goal = Math.max(1, Number(state.settings?.dailyCards) || DEFAULT_DAILY_CARDS);
  return { cards, goal, left: Math.max(0, goal - cards), met: cards >= goal, pct: Math.min(100, Math.round((cards / goal) * 100)) };
}

/** Counts one answered card for today (returns a new log). */
export const logCard = (log, today) => ({ ...log, [today]: (log?.[today] || 0) + 1 });

export const milestone = (n) => (MILESTONES.includes(n) ? n : null);
