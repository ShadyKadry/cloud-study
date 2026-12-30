// Exam: your own multiple-choice questions, and timed mock exams from them.
// Scores go into the practice log; wrong answers mark their topic Shaky.

import { esc, onAction, onForm, toast } from '../ui.js';
import { uid } from '../store.js';
import { examOf } from '../study.js';
import { importQuestions, makeQuestion, markShaky, mockOf, scoreMock, startMock } from '../exam.js';

let timer = null;
let lastResult = null; // the result of the mock you just finished (this page only)

const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function finish(ctx, auto = false) {
  const { state } = ctx;
  const mock = state.mock;
  if (!mock) return;
  const r = scoreMock(mock, state.questions, state.topics, mockOf(state.settings).passMark);
  lastResult = { ...r, answers: mock.answers };
  ctx.update((s) => {
    s.practice.push({ id: uid(), date: ctx.today(), score: r.score, source: `Mock exam, ${r.total} own questions` });
    markShaky(s.topics, r.wrong, ctx.today());
    s.mock = null;
  }, `${auto ? 'Time’s up. ' : ''}${r.score}%: ${r.passed ? 'pass' : 'not yet a pass'}`);
}

function activeView(state) {
  const mock = state.mock;
  const byId = new Map(state.questions.map((q) => [q.id, q]));
  const asked = mock.ids.map((id) => byId.get(id)).filter(Boolean);
  const answered = asked.filter((q) => mock.answers[q.id] !== undefined).length;
  return `
    <div class="mock-bar card"><strong data-clock>${mmss(mock.endsAt - Date.now())}</strong>
      <span class="muted small">${answered} / ${asked.length} answered</span>
      <button class="btn btn-primary btn-small" data-action="finish">Hand in</button></div>
    <ol class="mock-list">${asked.map((q, i) => `
      <li class="card"><p class="mock-q"><span class="muted small">${i + 1}.</span> ${esc(q.q)}</p>
        ${q.options.map((o, k) => `<label class="mock-opt"><input type="radio" name="${q.id}" value="${k}" data-answer="${q.id}" ${mock.answers[q.id] === k ? 'checked' : ''}> ${esc(o)}</label>`).join('')}
      </li>`).join('')}</ol>
    <div class="buttons"><button class="btn btn-primary" data-action="finish">Hand in</button>
      <button class="btn btn-ghost" data-action="abandon">Stop without scoring</button></div>`;
}

function resultCard(state, r) {
  const pass = mockOf(state.settings).passMark;
  const byId = new Map(state.questions.map((q) => [q.id, q]));
  const topicName = new Map(state.topics.map((t) => [t.id, t.name]));
  return `<section class="card ${r.passed ? 'card-good' : 'card-warn'}">
    <h2>${r.score}% · ${r.passed ? (mockOf(state.settings).official === false ? 'On target' : 'Pass') : 'Not yet'}</h2>
    <p>${r.correct} of ${r.total} right. ${mockOf(state.settings).official === false ? 'Target' : 'Pass mark'} ${pass}%.</p>
    <ul class="list compact">${r.byDomain.map((d) => `<li class="row"><span>${esc(d.domain)}</span><span>${d.correct}/${d.total}</span></li>`).join('')}</ul>
    ${r.wrong.length ? `<details><summary>Review the ${r.wrong.length} wrong answer${r.wrong.length === 1 ? '' : 's'}</summary><ol>${r.wrong.map((w) => {
      const q = byId.get(w.id) ?? w;
      const yours = r.answers[q.id];
      return `<li><p>${esc(q.q)}</p><p class="small">✓ ${esc(q.options[q.answer])}${yours !== undefined ? `<br><span class="muted">You: ${esc(q.options[yours])}</span>` : '<br><span class="muted">Not answered</span>'}</p>
        ${q.explain ? `<p class="small muted">${esc(q.explain)}</p>` : ''}${q.topicId ? `<p class="small muted">Topic: ${esc(topicName.get(q.topicId) || '')}</p>` : ''}</li>`;
    }).join('')}</ol></details>
    <p class="small muted">Their topics are marked Shaky and come up for review by tomorrow.</p>` : ''}
    <div class="buttons"><button class="btn btn-small" data-action="close-result">Done</button></div>
  </section>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  state.questions ||= [];
  clearInterval(timer);
  if (state.mock && Date.now() >= state.mock.endsAt) {
    root.innerHTML = '<h1>Mock exam</h1><p class="muted">Time’s up, scoring…</p>';
    setTimeout(() => finish(ctx, true));
    return;
  }
  if (state.mock) {
    root.innerHTML = `<h1>Mock exam</h1>${activeView(state)}`;
    timer = setInterval(() => {
      const clock = root.querySelector('[data-clock]');
      if (!clock || !state.mock) { clearInterval(timer); return; }
      const left = state.mock.endsAt - Date.now();
      clock.textContent = mmss(left);
      clock.classList.toggle('risk', left < 5 * 60000);
      if (left <= 0) { clearInterval(timer); finish(ctx, true); }
    }, 1000);
    root.addEventListener('change', (e) => {
      const id = e.target.dataset?.answer;
      if (!id) return;
      state.mock.answers[id] = Number(e.target.value);
      state.updatedAt = Math.max(Date.now(), (state.updatedAt || 0) + 1);
      ctx.save();
      const n = Object.keys(state.mock.answers).length;
      const count = root.querySelector('.mock-bar .muted');
      if (count) count.textContent = `${n} / ${state.mock.ids.length} answered`;
    });
    bind(root, ctx);
    return;
  }

  const m = mockOf(state.settings);
  const exam = examOf(state.settings);
  const domainOf = new Map(state.topics.map((t) => [t.id, t.domain]));
  const perDomain = new Map([...new Set(state.topics.map((t) => t.domain))].map((d) => [d, 0]));
  for (const q of state.questions) {
    const d = domainOf.get(q.topicId) ?? 'No topic';
    perDomain.set(d, (perDomain.get(d) || 0) + 1);
  }
  const n = Math.min(m.questions, state.questions.length);
  const minutes = n ? Math.max(5, Math.round((m.minutes * n) / m.questions)) : 0;
  const topicOptions = [...new Set(state.topics.map((t) => t.domain))].map((d) => `<optgroup label="${esc(d)}">${state.topics.filter((t) => t.domain === d).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>`).join('');

  root.innerHTML = `
    <h1>Mock exam</h1>
    ${lastResult ? resultCard(state, lastResult) : ''}
    <section class="card">
      <h2>${esc(exam.short)}: ${m.questions} questions, ${m.minutes} min, ${m.official === false ? 'aim for' : 'pass'} ${m.passMark}%</h2>
      ${m.official === false ? '<p class="small muted">Google doesn’t publish the pass mark, so 70% is a target, not the real line.</p>' : ''}
      ${state.questions.length >= 10
        ? `<p>You have ${state.questions.length} question${state.questions.length === 1 ? '' : 's'}. A mock takes ${n}${n < m.questions ? ` (all you have, ${minutes} min)` : ''}, spread over the sections like the syllabus.</p>
           <div class="buttons"><button class="btn btn-primary" data-action="start">Start mock exam</button></div>`
        : `<p>Write at least 10 questions (you have ${state.questions.length}) to start a mock exam. ${m.questions} or more makes it a full one.</p>`}
      <p class="small muted">No official questions are included: they’re copyrighted. Write your own while you study, or import questions you’re allowed to use. Scores go into Progress; wrong answers mark their topic Shaky.</p>
    </section>

    <section class="card">
      <h2>Write a question</h2>
      <form class="form" data-form="question">
        <label>Topic <select name="topicId">${topicOptions}</select></label>
        <label>Question <textarea name="q" rows="2" required></textarea></label>
        <label>Answers, one per line (2–6) <textarea name="options" rows="4" required></textarea></label>
        <div class="form-row">
          <label>Right answer <select name="answer">${[1, 2, 3, 4, 5, 6].map((k) => `<option value="${k - 1}">Line ${k}</option>`).join('')}</select></label>
          <label>Why (optional) <input name="explain" autocomplete="off"></label>
        </div>
        <button class="btn btn-primary">Add question</button>
      </form>
    </section>

    <section class="card">
      <h2>Your questions</h2>
      <ul class="list compact">${[...perDomain].map(([d, c]) => `<li class="row"><span>${esc(d)}</span><span class="${c ? '' : 'muted'}">${c}</span></li>`).join('')}</ul>
      ${state.questions.length ? `<details><summary>Show all ${state.questions.length}</summary><ol>${state.questions.map((q) => `
        <li class="row"><span>${esc(q.q)} <span class="small muted">✓ ${esc(q.options[q.answer])}</span></span>
          <button class="btn btn-small btn-ghost btn-danger" data-action="del-q" data-id="${q.id}" aria-label="Delete question">✕</button></li>`).join('')}</ol></details>` : ''}
      <details><summary>Import questions (JSON)</summary>
        <p class="small muted">A list like <code>[{"q": "…", "options": ["…", "…"], "answer": 0, "topic": "a topic or section name", "explain": "…"}]</code>. <code>answer</code> is the number of the right option (from 0) or its text.</p>
        <form class="form" data-form="import">
          <textarea name="json" rows="5" required spellcheck="false"></textarea>
          <button class="btn">Import</button>
        </form>
      </details>
    </section>`;
  bind(root, ctx);
}

function bind(root, ctx) {
  onAction(root, {
    start: () => {
      lastResult = null;
      ctx.update((s) => { s.mock = startMock(s.questions, s.topics, s.settings); }, 'Good luck');
      window.scrollTo(0, 0);
    },
    finish: () => {
      const left = ctx.state.mock.ids.length - Object.keys(ctx.state.mock.answers).length;
      if (left && !confirm(`${left} question${left === 1 ? '' : 's'} not answered. Hand in anyway?`)) return;
      finish(ctx);
      window.scrollTo(0, 0);
    },
    abandon: () => { if (confirm('Stop this mock without a score?')) ctx.update((s) => { s.mock = null; }, 'Stopped'); },
    'close-result': () => { lastResult = null; ctx.render(); },
    'del-q': (el) => { if (confirm('Delete this question?')) ctx.update((s) => { s.questions = s.questions.filter((q) => q.id !== el.dataset.id); }, 'Deleted'); },
  });
  onForm(root, {
    question: (v, form) => {
      try {
        const q = makeQuestion(v, uid);
        ctx.update((s) => { s.questions.push(q); }, 'Question added');
        form.reset();
      } catch (err) { toast(err.message); }
    },
    import: (v) => {
      try {
        const { questions, errors } = importQuestions(v.json, ctx.state.topics, uid);
        if (!questions.length) return toast(errors[0] || 'No questions found');
        ctx.update((s) => { s.questions.push(...questions); }, `Imported ${questions.length}${errors.length ? `, skipped ${errors.length}` : ''}`);
        if (errors.length) console.warn(errors.join('\n'));
      } catch (err) { toast(err.message); }
    },
  });
}
