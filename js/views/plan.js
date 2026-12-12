// Home: countdown, what to review today, log a study session, next 14 days.

import { esc, onAction, onForm } from '../ui.js';
import { uid } from '../store.js';
import { dueTopics, examPlan, CONFIDENCE } from '../study.js';
import { addDays, fmtDate } from '../dates.js';
import { stat, confidencePill, rateButtons, hours } from '../components.js';

const MAX_NEW = 3;

function countdown(state, today, isOff) {
  const p = examPlan(state.settings, state.sessions, today, isOff);
  if (!p) {
    return `<section class="card"><h2>${esc(state.settings.examName)}</h2>
      <p class="small">No exam date yet. Add one in <a href="#/settings">Settings</a> once you book it, and this shows how many hours each day off needs.</p></section>`;
  }
  if (p.daysLeft < 0) return `<section class="card"><h2>${esc(state.settings.examName)}</h2><p class="small">The exam date has passed. How did it go? Set a new one in Settings.</p></section>`;
  const per = p.perOffDay ?? p.perDay;
  return `
    <div class="stats">
      ${stat(p.daysLeft, p.daysLeft === 1 ? 'day to the exam' : 'days to the exam')}
      ${p.offDays !== null ? stat(`${p.estimated ? '~' : ''}${p.offDays}`, p.estimated ? 'days off before it (estimated past your roster)' : 'days off before it') : ''}
      ${stat(`${Math.round(p.hoursDone * 10) / 10} / ${state.settings.targetHours}`, 'hours studied')}
    </div>
    ${p.hoursLeft > 0 && per !== null ? `<p class="small">To reach ${state.settings.targetHours} hours: about <strong>${hours(per * 60)}</strong> per ${p.perOffDay !== null ? 'day off' : 'day'}.${per > 5 ? ' That\'s a lot. Consider a later date or a lower target.' : ''}</p>` : ''}`;
}

function strip(state, today, isOff) {
  if (!isOff) return '';
  const days = Array.from({ length: 14 }, (_, k) => addDays(today, k));
  const dueOn = (iso) => state.topics.filter((t) => t.reviewDue === iso || (iso === today && t.reviewDue && t.reviewDue < today)).length;
  return `<section class="card">
    <h2>Next 14 days</h2>
    <div class="days">${days.map((iso) => `
      <div class="day${isOff(iso) ? ' day-off' : ''}${isOff(iso) === null ? ' day-unknown' : ''}${iso === state.settings.examDate ? ' day-exam' : ''}" title="${esc(`${fmtDate(iso)}: ${isOff(iso) === null ? 'not in roster yet' : isOff(iso) ? 'day off' : `shift ${isOff.code?.(iso) ?? ''}`}, ${dueOn(iso)} reviews`)}">
        <span class="day-name">${fmtDate(iso, { weekday: 'narrow' })}</span>
        <span class="day-num">${fmtDate(iso, { day: 'numeric' })}</span>
        <span class="day-shift">${iso === state.settings.examDate ? 'Exam' : isOff(iso) === null ? '?' : isOff(iso) ? 'off' : esc(isOff.code?.(iso) ?? '')}</span>
        <span class="day-due">${dueOn(iso) || ''}</span>
      </div>`).join('')}</div>
    <p class="muted small">Shifts from Shift Rhythm on this device. Numbers are reviews due; they're moved to days off where one is within 3 days.</p>
  </section>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const isOff = ctx.daysOff();
  const { due, fresh } = dueTopics(state.topics, today);
  const todayOff = isOff ? isOff(today) : null;
  const studiedToday = state.sessions.filter((s) => s.date === today).reduce((a, s) => a + (s.minutes || 0), 0);

  root.innerHTML = `
    <h1>${todayOff === false ? 'Work day: keep it light' : todayOff ? 'Day off: good day to study' : 'Today'}</h1>
    ${countdown(state, today, isOff)}

    <section class="card">
      <div class="row"><h2>Review today</h2><span class="pill">${due.length}</span></div>
      ${due.length ? `<ul class="list">${due.map((t) => `
        <li>
          <div class="row"><div><h3>${esc(t.name)}</h3><p class="muted small">${esc(t.domain)} · last time ${confidencePill(t.confidence)}${t.reviewDue < today ? ` · due ${fmtDate(t.reviewDue)}` : ''}</p></div></div>
          <p class="small muted">Go over it, then: how well do you know it now?</p>
          ${rateButtons(t.id)}
        </li>`).join('')}</ul>` : '<p class="empty">Nothing due. Start a new topic below or take a practice test.</p>'}
    </section>

    ${fresh.length ? `<section class="card">
      <div class="row"><h2>Not started yet</h2><span class="pill">${fresh.length}</span></div>
      <ul class="list">${fresh.slice(0, MAX_NEW).map((t) => `
        <li><h3>${esc(t.name)}</h3><p class="muted small">${esc(t.domain)}</p>${rateButtons(t.id)}</li>`).join('')}</ul>
      ${fresh.length > MAX_NEW ? `<p class="muted small"><a href="#/topics">All topics</a></p>` : ''}
    </section>` : ''}

    <section class="card">
      <h2>Log study time</h2>
      <form class="form" data-form="session">
        <div class="form-row">
          <label>Topic<select name="topicId">
            <option value="">General / mixed</option>
            ${state.topics.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}
          </select></label>
          <label>Minutes<input type="number" name="minutes" min="1" max="600" inputmode="numeric" required></label>
          <label>Now I know it<select name="confidence">
            <option value="">(don't rate)</option>
            ${CONFIDENCE.map((c, i) => `<option value="${i}">${c}</option>`).join('')}
          </select></label>
        </div>
        <label>Note<input name="note" placeholder="e.g. Qwiklabs: VPC peering lab"></label>
        <div class="buttons"><button class="btn btn-primary">Log</button></div>
      </form>
      ${studiedToday ? `<p class="muted small">${studiedToday} min today.</p>` : ''}
    </section>

    ${strip(state, today, isOff)}
  `;

  onAction(root, { rate: (el) => ctx.rate(el.dataset.id, Number(el.dataset.c)) });
  onForm(root, {
    session: (v) => {
      ctx.update((s) => {
        s.sessions.push({ id: uid(), date: today, topicId: v.topicId || null, minutes: v.minutes, note: v.note });
      }, `Logged ${v.minutes} min`);
      if (v.topicId && v.confidence !== '') ctx.rate(v.topicId, Number(v.confidence));
    },
  });
}
