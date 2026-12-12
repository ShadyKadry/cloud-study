// App shell: state, routing, theme, rendering.

import { load, save } from './store.js';
import { localTodayISO } from './dates.js';
import { toast } from './ui.js';
import { shiftRhythmDaysOff, rateTopic, CONFIDENCE } from './study.js';
import { demoState, demoDaysOff } from './demo.js';
import * as plan from './views/plan.js';
import * as topics from './views/topics.js';
import * as progress from './views/progress.js';
import * as settings from './views/settings.js';

const views = { plan, topics, progress, settings };
// ?demo shows sample data and never saves, so your own data is untouched.
const DEMO = new URLSearchParams(location.search).has('demo');
const state = DEMO ? demoState(localTodayISO()) : load();
const persist = (s) => { if (!DEMO) save(s); };
if (DEMO) document.body.classList.add('demo');
const main = document.getElementById('app');

const currentRoute = () => {
  const route = location.hash.replace(/^#\/?/, '');
  return views[route] ? route : 'plan';
};

// Everything a view needs. Views never touch localStorage directly.
const ctx = {
  state,
  demo: DEMO,
  today: () => localTodayISO(),
  /**
   * isOff(iso) from Shift Rhythm's roster on this device (same site, read
   * only), or null if it isn't there or you turned it off.
   */
  daysOff() {
    if (!state.settings.useRoster) return null;
    return DEMO ? demoDaysOff(localTodayISO()) : shiftRhythmDaysOff(localStorage);
  },
  update(mutator, message) {
    mutator(state);
    persist(state);
    applyTheme();
    render();
    if (message) toast(message);
  },
  replace(next, message) {
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, next);
    ctx.update(() => {}, message);
  },
  /** Rates a topic, schedules its next review, and says when that is. */
  rate(topicId, confidence) {
    const i = state.topics.findIndex((t) => t.id === topicId);
    const next = rateTopic(state.topics[i], confidence, localTodayISO(), { isOff: ctx.daysOff(), examDate: state.settings.examDate });
    const when = new Date(`${next.reviewDue}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    ctx.update((s) => { s.topics[i] = next; }, `${CONFIDENCE[next.confidence]}. Next review ${when}.`);
  },
};

function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme || 'auto';
}

function render() {
  const route = currentRoute();
  for (const link of document.querySelectorAll('.nav a')) {
    link.toggleAttribute('aria-current', link.getAttribute('href') === `#/${route}`);
  }
  const section = document.createElement('section');
  section.className = `view view-${route}`;
  views[route].render(section, ctx);
  main.replaceChildren(section);
}

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
let lastDay = localTodayISO();
setInterval(() => {
  const typing = document.activeElement?.matches('input, textarea, select');
  if (localTodayISO() !== lastDay && !typing) { lastDay = localTodayISO(); render(); }
}, 60_000);

applyTheme();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker not registered', err));
}
