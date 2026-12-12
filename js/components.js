// Small pieces of markup shared by the views.

import { esc } from './ui.js';
import { CONFIDENCE } from './study.js';

export const stat = (value, label) =>
  `<div class="stat"><div class="stat-value">${esc(value)}</div><div class="stat-label">${esc(label)}</div></div>`;

/**
 * Single-series column chart. Each column shows its value above it and has a
 * title for hover, so nothing depends on colour alone.
 * items: [{ label, value, display, title, current }]
 */
export function columns(items, unit = '') {
  const max = Math.max(1, ...items.map((i) => i.value));
  const text = (i) => `${i.title || i.label}: ${i.display ?? i.value}${unit}`;
  return `<div class="cols" role="img" aria-label="${esc(items.map(text).join(', '))}">
    ${items.map((i) => `
      <div class="col${i.current ? ' col-today' : ''}" title="${esc(text(i))}">
        <span class="col-value">${i.value ? esc(i.display ?? i.value) : ''}</span>
        <span class="col-track"><span class="col-fill" style="height:${(i.value / max) * 100}%"></span></span>
        <span class="col-label">${esc(i.label)}</span>
      </div>`).join('')}
  </div>`;
}

export const confidencePill = (c) => (c === null || c === undefined
  ? '<span class="pill">new</span>'
  : `<span class="pill ${c >= 2 ? 'pill-ok' : 'pill-warn'}">${CONFIDENCE[c]}</span>`);

/** The four "how well do you know it now?" buttons. */
export const rateButtons = (topicId) => `
  <div class="buttons rate" role="group" aria-label="How well do you know it now?">
    ${CONFIDENCE.map((label, c) => `<button class="btn btn-small" data-action="rate" data-id="${topicId}" data-c="${c}">${label}</button>`).join('')}
  </div>`;

export const hours = (minutes) => {
  const h = minutes / 60;
  return h >= 10 ? `${Math.round(h)}h` : `${Math.round(h * 10) / 10}h`;
};
