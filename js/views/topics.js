// Topics: grouped by exam section, rate any of them, add / edit / delete.

import { esc, onAction, onForm } from '../ui.js';
import { uid } from '../store.js';
import { domainProgress } from '../study.js';
import { fmtDate } from '../dates.js';
import { confidencePill, rateButtons } from '../components.js';

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const domains = domainProgress(state.topics);

  root.innerHTML = `
    <h1>Topics</h1>
    ${domains.map((d) => {
      const pct = Math.round((d.confident / d.total) * 100);
      return `<section class="card">
        <div class="row"><h2>${esc(d.domain)}</h2><span class="pill ${pct >= 70 ? 'pill-ok' : ''}">${d.confident}/${d.total} OK or better</span></div>
        <div class="bar" role="progressbar" aria-label="${esc(d.domain)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
        <ul class="list">${state.topics.filter((t) => t.domain === d.domain).map((t) => `
          <li>
            <div class="row"><h3>${esc(t.name)}</h3>${confidencePill(t.confidence)}</div>
            ${t.reviewDue ? `<p class="muted small">Next review ${t.reviewDue <= today ? '<strong>due now</strong>' : fmtDate(t.reviewDue)} · reviewed ${t.reviews}×</p>` : ''}
            <details><summary>Rate or edit</summary>
              ${rateButtons(t.id)}
              <form class="form" data-form="edit" data-id="${t.id}" style="margin-top:0.75rem">
                <div class="form-row">
                  <label>Name<input name="name" value="${esc(t.name)}" required></label>
                  <label>Section<input name="domain" value="${esc(t.domain)}" list="domains" required></label>
                </div>
                <div class="buttons">
                  <button class="btn">Save</button>
                  <button type="button" class="btn btn-danger" data-action="delete" data-id="${t.id}">Delete</button>
                </div>
              </form>
            </details>
          </li>`).join('')}</ul>
      </section>`;
    }).join('')}

    <section class="card">
      <h2>Add a topic</h2>
      <form class="form" data-form="add">
        <div class="form-row">
          <label>Name<input name="name" required></label>
          <label>Section<input name="domain" list="domains" value="${esc(domains[0]?.domain || '')}" required></label>
        </div>
        <div class="buttons"><button class="btn btn-primary">Add</button></div>
      </form>
      <datalist id="domains">${domains.map((d) => `<option value="${esc(d.domain)}">`).join('')}</datalist>
    </section>
  `;

  onAction(root, {
    rate: (el) => ctx.rate(el.dataset.id, Number(el.dataset.c)),
    delete: (el) => {
      const t = state.topics.find((x) => x.id === el.dataset.id);
      if (confirm(`Delete "${t.name}"? Study time logged for it stays in your totals.`)) {
        ctx.update((s) => { s.topics = s.topics.filter((x) => x.id !== t.id); }, 'Deleted');
      }
    },
  });
  onForm(root, {
    add: (v) => ctx.update((s) => {
      s.topics.push({ id: uid(), domain: v.domain, name: v.name, confidence: null, reviews: 0, lastStudied: null, reviewDue: null });
    }, `Added ${v.name}`),
    edit: (v, form) => ctx.update((s) => {
      Object.assign(s.topics.find((t) => t.id === form.dataset.id), { name: v.name, domain: v.domain });
    }, 'Saved'),
  });
}
