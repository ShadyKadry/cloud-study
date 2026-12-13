// Progress: hours per week, practice test scores, readiness check.

import { esc, onAction, onForm } from '../ui.js';
import { uid } from '../store.js';
import { weeklyMinutes, readiness, totalMinutes, examOf } from '../study.js';
import { fmtDate } from '../dates.js';
import { columns, stat, hours } from '../components.js';

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const weeks = weeklyMinutes(state.sessions, today, 8);
  const r = readiness(state.topics, state.practice, examOf(state.settings).readyScore);
  const tests = [...state.practice].sort((a, b) => a.date.localeCompare(b.date));
  const byTopic = new Map(state.topics.map((t) => [t.id, t]));
  const perDomain = new Map();
  for (const s of state.sessions) {
    const domain = byTopic.get(s.topicId)?.domain || 'General / mixed';
    perDomain.set(domain, (perDomain.get(domain) || 0) + (s.minutes || 0));
  }

  root.innerHTML = `
    <h1>Progress</h1>
    <div class="stats">
      ${stat(hours(totalMinutes(state.sessions)), 'studied in total')}
      ${stat(hours(weeks.at(-1).minutes), 'this week')}
      ${stat(tests.length ? `${tests.at(-1).score}%` : '–', 'last practice test')}
    </div>

    <section class="card ${r.ready ? '' : 'card-warn'}">
      <h2>${r.ready ? 'Looks ready to book' : 'Not ready yet'}</h2>
      <ul class="small">
        <li>${r.weakDomains.length ? `Under 70% OK or Solid in: ${r.weakDomains.map(esc).join(', ')}` : 'Every section is at least 70% OK or Solid ✓'}</li>
        <li>${r.practiceOk ? `Last two practice tests ${r.minScore}% or more ✓` : `Last two practice tests: ${r.recent.length ? r.recent.map((p) => `${p.score}%`).join(', ') : 'none yet'} (aim for ${r.minScore}%+ twice)`}</li>
      </ul>
      <p class="muted small">A rule of thumb, not a prediction. Google doesn't publish the pass mark.</p>
    </section>

    <section class="card">
      <h2>Hours per week</h2>
      ${columns(weeks.map((w, i) => ({
        label: fmtDate(w.start, { day: 'numeric', month: 'short' }),
        title: `Week of ${fmtDate(w.start)}`,
        value: w.minutes,
        display: hours(w.minutes),
        current: i === weeks.length - 1,
      })))}
      <details><summary>Time per exam section</summary>
        <table class="table"><thead><tr><th>Section</th><th>Hours</th></tr></thead>
        <tbody>${[...perDomain].sort((a, b) => b[1] - a[1]).map(([d, m]) => `<tr><td>${esc(d)}</td><td>${hours(m)}</td></tr>`).join('') || '<tr><td colspan="2">Nothing logged yet</td></tr>'}</tbody></table>
      </details>
    </section>

    <section class="card">
      <h2>Practice tests</h2>
      ${tests.length ? columns(tests.slice(-10).map((p) => ({ label: fmtDate(p.date, { day: 'numeric', month: 'short' }), title: `${fmtDate(p.date)}${p.source ? `, ${p.source}` : ''}`, value: p.score, display: `${p.score}%` }))) : ''}
      <form class="form" data-form="practice" style="margin-top:0.75rem">
        <div class="form-row">
          <label>Score %<input type="number" name="score" min="0" max="100" inputmode="numeric" required></label>
          <label>Date<input type="date" name="date" value="${today}" max="${today}" required></label>
          <label>Source<input name="source" placeholder="e.g. Google sample questions"></label>
        </div>
        <div class="buttons"><button class="btn btn-primary">Add score</button></div>
      </form>
      ${tests.length ? `<details><summary>All scores</summary><ul class="list">${[...tests].reverse().map((p) => `
        <li class="row"><span>${fmtDate(p.date)} · <strong>${p.score}%</strong> ${p.source ? `<span class="muted small">${esc(p.source)}</span>` : ''}</span>
          <button class="btn btn-small btn-ghost btn-danger" data-action="del-test" data-id="${p.id}" aria-label="Delete score">✕</button></li>`).join('')}</ul></details>` : ''}
    </section>
  `;

  onForm(root, {
    practice: (v) => ctx.update((s) => {
      s.practice.push({ id: uid(), date: v.date, score: v.score, source: v.source });
    }, `Saved ${v.score}%`),
  });
  onAction(root, {
    'del-test': (el) => ctx.update((s) => { s.practice = s.practice.filter((p) => p.id !== el.dataset.id); }, 'Deleted'),
  });
}
