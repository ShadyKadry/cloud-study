// Cards: flashcards for key terms. One card at a time: think of the answer,
// show it, then "Got it" or "Not yet". Due cards first, then up to 10 new ones a day.

import { esc, onAction, onForm } from '../ui.js';
import { uid } from '../store.js';
import { dueCards, cardsFor, answerCard, DECKS } from '../terms.js';
import { fmtDate } from '../dates.js';

const NEW_PER_DAY = 10;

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
  const card = nextCard(state, today);
  const hasDeck = Boolean(DECKS[state.settings.examId]);
  const progress = state.cards ?? {};
  const upcoming = Object.values(progress).filter((p) => p.due > today).map((p) => p.due).sort()[0];

  root.innerHTML = `
    <h1>Cards</h1>
    <div class="stats">
      <div class="stat"><div class="stat-value">${d.seen.length}</div><div class="stat-label">due now</div></div>
      <div class="stat"><div class="stat-value">${d.fresh.length}</div><div class="stat-label">not seen yet</div></div>
      <div class="stat"><div class="stat-value">${d.known} / ${d.total}</div><div class="stat-label">known well (3+ right in a row)</div></div>
    </div>
    ${card ? `
      <section class="card flashcard">
        <p class="muted small">${esc(card.topic || 'Your card')}</p>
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
      <section class="card"><p class="empty">${d.total ? `Done for today. ${upcoming ? `Next cards due ${fmtDate(upcoming)}.` : ''}` : 'No cards for this exam yet. Add your own below.'}</p></section>`}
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
      ctx.update((s) => {
        s.cards ||= {};
        const prev = s.cards[id];
        const next = answerCard(prev, got, today, { isOff: ctx.daysOff(), examDate: s.settings.examDate });
        s.cards[id] = { ...next, first: prev?.first ?? today };
      });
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
