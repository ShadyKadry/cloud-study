// App shell: state, routing, theme, rendering.

import { load, save, migrate } from './store.js';
import * as sync from './sync.js';
import { reportSync } from './sync-alert.js';
import { safeSave } from './safe-save.js';
import { baseStore } from './merge.js';
import { localTodayISO } from './dates.js';
import { toast } from './ui.js';
import { shiftRhythmDaysOff, rateTopic, CONFIDENCE } from './study.js';
import { demoState, demoDaysOff } from './demo.js';
import * as plan from './views/plan.js';
import * as topics from './views/topics.js';
import * as progress from './views/progress.js';
import * as settings from './views/settings.js';
import * as cards from './views/cards.js';
import * as exam from './views/exam.js';

const views = { plan, topics, cards, exam, progress, settings };
const SYNC_FILE = 'exam-study.json';
// ?demo shows sample data and never saves, so your own data is untouched.
const DEMO = new URLSearchParams(location.search).has('demo');
const state = DEMO ? demoState(localTodayISO()) : load();
const persist = (s) => { if (!DEMO) safeSave(() => save(s)); };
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
  render: () => render(),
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
    state.updatedAt = Math.max(Date.now(), (state.updatedAt || 0) + 1);
    persist(state);
    scheduleSync();
    applyTheme();
    render();
    if (message) toast(message);
  },
  /** Saves without re-rendering (answers during a mock exam). */
  save() {
    persist(state);
    scheduleSync();
  },
  replace(next, message) {
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, next);
    ctx.update(() => {}, message);
  },
  /** Sync status for Settings: { on, busy, lastOk, error }. */
  syncStatus: () => ({ on: Boolean(!DEMO && sync.sharedConfig()), ...syncState }),
  syncNow: () => syncNow(),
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

// Sync through Shift Rhythm's connection (see sync.js): on start, when the
// app comes back to the front, and a few seconds after each change.
const syncState = { busy: false, lastOk: null, error: null };
const joinSync = sync.joinTracker(SYNC_FILE);
const syncBase = baseStore(SYNC_FILE);
let syncTimer = null;
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow({ quiet: true }), 4000);
}
async function syncNow({ quiet = false } = {}) {
  const config = DEMO ? null : sync.sharedConfig();
  if (!config || syncState.busy) return;
  syncState.busy = true;
  try {
    await syncBase.ready;
    const join = joinSync.needed(config);
    const { action, remote, base } = await sync.syncOnce(SYNC_FILE, config, state, fetch, { join, base: syncBase.get() });
    if (action === 'pull' || action === 'merge') {
      const next = migrate(remote);
      if (join) joinSync.done(config, state);
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, next);
      persist(state);
      applyTheme();
      if (!quiet) toast(action === 'merge' ? 'Synced: combined the changes from both devices' : 'Synced: loaded newer data from your other device');
    } else if (!quiet) {
      toast(action === 'push' ? 'Synced: uploaded this device’s changes' : 'Already in sync');
    }
    if (join && action !== 'pull') joinSync.done(config);
    syncBase.set(base);
    if (action === 'merge') scheduleSync();
    syncState.lastOk = Date.now();
    reportSync(SYNC_FILE, null);
    syncState.error = null;
  } catch (err) {
    syncState.error = err.code === 'locked' || err.code === 'wrong-passphrase'
      ? 'The synced data needs Shift Rhythm’s passphrase. Enter it in Shift Rhythm → Settings → Sync on this device.'
      : err.message;
    if (!quiet) toast(`Sync failed: ${syncState.error}`);
    reportSync(SYNC_FILE, err);
    console.warn('Sync failed', err);
  } finally {
    syncState.busy = false;
    const typing = document.activeElement?.matches('input, textarea, select');
    if (!typing) render();
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow({ quiet: true }); });

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
let lastDay = localTodayISO();
setInterval(() => {
  const typing = document.activeElement?.matches('input, textarea, select');
  if (localTodayISO() !== lastDay && !typing) { lastDay = localTodayISO(); render(); }
}, 60_000);

applyTheme();
render();
syncNow({ quiet: true });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker not registered', err));
}
