// Cards: flashcards for key terms. One card at a time: think of the answer,
// show it, then "Got it" or "Not yet". Due cards first, then up to 10 new ones a day.

import { esc, onAction, onForm } from '../ui.js';
import { uid } from '../store.js';
import { dueCards, cardsFor, answerCard, DECKS } from '../terms.js';
import { fmtDate } from '../dates.js';
import { streakInfo, dailyGoal, logCard, milestone, FREEZE_EVERY, MAX_FREEZES } from '../daily.js';

const NEW_PER_DAY = 10;
// "Keep going" practice mode for today (this page only, not saved).
let practiceAhead = null;

/** A short full-screen celebration. */
function celebrate(big, line, special = false) {
  const el = document.getElementById('celebrate');
  if (!el) return;
  el.innerHTML = `<div class="celebrate-box${special ? ' milestone' : ''}"><div class="celebrate-big">${big}</div><div>${esc(line)}</div></div>`;
  el.hidden = false;
  el.onclick = () => { el.hidden = true; };
  clearTimeout(celebrate.t);
  celebrate.t = setTimeout(() => { el.hidden = true; }, special ? 3500 : 2400);
}

/** Today's goal and streak, at the top of Cards. */
export function todayCard(state, today) {
  const g = dailyGoal(state, today);
  const s = streakInfo(state, today);
  return `<section class="card today-card${g.met ? ' met' : ''}">
    <div class="row"><h2><span class="flame${s.doneToday ? '' : ' flame-off'}" aria-hidden="true">🔥</span> ${s.current ? `${s.current}-day study streak` : 'Study today'}</h2>
      <span class="small muted" title="Every ${FREEZE_EVERY} days in a row earns a freeze (hold up to ${MAX_FREEZES}). A missed day uses one.">❄️ ${s.freezes} · best ${s.best}</span></div>
    <div class="goal-line"><strong>${g.cards}</strong><span class="muted"> / ${g.goal} cards today</span>${g.met ? ' 🎯' : ''}</div>
    <div class="bar goal-bar"><span style="width:${g.pct}%"></span></div>
    <p class="small ${s.atRisk ? 'risk' : 'muted'}">${g.met ? 'Daily goal done. Anything more is a bonus.' : s.atRisk ? `One card keeps your ${s.current}-day streak${s.freezes ? ` (or a freeze covers today, you have ${s.freezes})` : ''}.` : `${g.left} to go. A few minutes, a few cards.`}</p>
  </section>`;
}

/** Practice ahead: the card due soonest, for when today's are done but the goal isn't. */
function aheadCard(state, today) {
  const p = state.cards ?? {};
  const seen = cardsFor(state).filter((c) => p[c.id] && p[c.id].last !== today).sort((a, b) => p[a.id].due.localeCompare(p[b.id].due))[0];
  // Nothing seen before today: more new cards, past the usual 10 a day.
  return seen ?? dueCards(state, today).fresh[0] ?? null;
}

/** The next card to show, or null when done for today. */
function nextCard(state, today) {
  const { seen, fresh } = dueCards(state, today);
  if (seen.length) return seen[0];
  const newToday = Object.values(state.cards ?? {}).filter((p) => p.first === today).length;
  return newToday < NEW_PER_DAY ? fresh[0] ?? null : null;
}

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const d = dueCards(state, today);
  const due = nextCard(state, today);
  const goal = dailyGoal(state, today);
  const ahead = !due && !goal.met && practiceAhead === today ? aheadCard(state, today) : null;
  const card = due ?? ahead;
  const hasDeck = Boolean(DECKS[state.settings.examId]);
  const progress = state.cards ?? {};
  const upcoming = Object.values(progress).filter((p) => p.due > today).map((p) => p.due).sort()[0];

  root.innerHTML = `
    <h1>Cards</h1>
    ${todayCard(state, today)}
    <div class="stats">
      <div class="stat"><div class="stat-value">${d.seen.length}</div><div class="stat-label">due now</div></div>
      <div class="stat"><div class="stat-value">${d.fresh.length}</div><div class="stat-label">not seen yet</div></div>
      <div class="stat"><div class="stat-value">${d.known} / ${d.total}</div><div class="stat-label">known well (3+ right in a row)</div></div>
    </div>
    ${card ? `
      <section class="card flashcard">
        <p class="muted small">${esc(card.topic || 'Your card')}${ahead ? ' · practising ahead' : ''}</p>
        <h2 class="flash-term">${esc(card.term)}</h2>
        <div data-answer hidden>
          <p class="flash-def">${esc(card.def)}</p>
          <div class="buttons">
            <button class="btn" data-action="answer" data-id="${card.id}" data-got="0">Not yet</button>
            <button class="btn btn-primary" data-action="answer" data-id="${card.id}" data-got="1">Got it</button>
          </div>
        </div>
        <div data-question>
          <p class="muted small">Say the definition out loud, then check.</p>
          <div class="buttons"><button class="btn btn-primary" data-action="reveal">Show answer</button></div>
        </div>
      </section>` : `
      <section class="card"><p class="empty">${d.total ? `Done for today. ${upcoming ? `Next cards due ${fmtDate(upcoming)}.` : ''}` : 'No cards for this exam yet. Add your own below.'}</p>
        ${d.total && !goal.met && aheadCard(state, today) ? `<p class="small muted">${goal.left} more for today’s goal? Practise cards that are due soon, or a few more new ones.</p><div class="buttons"><button class="btn btn-primary" data-action="ahead">Keep going (${goal.left} more)</button></div>` : ''}</section>`}
    ${hasDeck ? `<p class="muted small">The built-in ITIL 5 cards cover the terms the syllabus asks you to define, in plain words written for this app. They're study aids, not the official glossary text, so check the exact wording in the official ITIL 5 material.</p>` : ''}

    <section class="card">
      <h2>Add your own card</h2>
      <form class="form" data-form="add-card">
        <label>Term or question<input name="term" required maxlength="200"></label>
        <label>Answer<textarea name="def" rows="2" required maxlength="1000"></textarea></label>
        <div class="buttons"><button class="btn btn-primary">Add card</button></div>
      </form>
      ${(state.myCards ?? []).length ? `<details><summary>Your cards (${state.myCards.length})</summary>
        <ul class="list">${state.myCards.map((c) => `<li><div class="row"><strong>${esc(c.term)}</strong>
          <button class="btn btn-small btn-ghost btn-danger" data-action="delete-card" data-id="${c.id}">Delete</button></div>
          <p class="small muted">${esc(c.def)}</p></li>`).join('')}</ul></details>` : ''}
    </section>
    <details class="card"><summary>All cards (${cardsFor(state).length})</summary>
      <ul class="list">${cardsFor(state).map((c) => `<li><strong>${esc(c.term)}</strong>
        <span class="muted small">${progress[c.id] ? ` · next ${fmtDate(progress[c.id].due)}` : ' · new'}</span>
        <p class="small">${esc(c.def)}</p></li>`).join('')}</ul>
    </details>
  `;

  onAction(root, {
    reveal() {
      root.querySelector('[data-answer]').hidden = false;
      root.querySelector('[data-question]').hidden = true;
      root.querySelector('[data-answer] .btn-primary').focus();
    },
    answer(el) {
      const id = el.dataset.id;
      const got = el.dataset.got === '1';
      const before = { goal: dailyGoal(state, today), streak: streakInfo(state, today) };
      ctx.update((s) => {
        s.studyLog = logCard(s.studyLog, today);
        s.cards ||= {};
        const prev = s.cards[id];
        const next = answerCard(prev, got, today, { isOff: ctx.daysOff(), examDate: s.settings.examDate });
        s.cards[id] = { ...next, first: prev?.first ?? today };
      });
      const goalNow = dailyGoal(state, today);
      const streakNow = streakInfo(state, today);
      if (!before.streak.doneToday && milestone(streakNow.current)) celebrate(`🔥 ${streakNow.current}`, `${streakNow.current}-day study streak!`, true);
      else if (!before.goal.met && goalNow.met) celebrate('🎯', `Daily goal: ${goalNow.cards} cards. 🔥 ${streakNow.current}`);
      else if (!before.streak.doneToday) celebrate(`🔥 ${streakNow.current}`, streakNow.current === 1 ? 'Day one. Keep going.' : `${streakNow.current} days in a row`);
      if (goalNow.met) practiceAhead = null;
    },
    ahead() {
      practiceAhead = today;
      ctx.render();
    },
    'delete-card'(el) {
      if (!confirm('Delete this card?')) return;
      ctx.update((s) => {
        s.myCards = (s.myCards ?? []).filter((c) => c.id !== el.dataset.id);
        delete s.cards?.[el.dataset.id];
      }, 'Card deleted');
    },
  });
  onForm(root, {
    'add-card'(v) {
      ctx.update((s) => { (s.myCards ||= []).push({ id: uid(), term: v.term.trim(), def: v.def.trim() }); }, 'Card added');
    },
  });
}
