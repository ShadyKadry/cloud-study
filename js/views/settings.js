// Settings: exam, roster link, theme, backup, reset.

import { download, esc, onAction, onForm, toast } from '../ui.js';
import { defaultState, exportJSON, importJSON, uid } from '../store.js';
import { defaultTopics } from '../study.js';

export function render(root, ctx) {
  const { state } = ctx;
  const st = state.settings;
  const roster = ctx.daysOff();

  root.innerHTML = `
    <h1>Settings</h1>
    <section class="card">
      <h2>Exam</h2>
      <form class="form" data-form="exam">
        <div class="form-row">
          <label>Exam<input name="examName" value="${esc(st.examName)}" required></label>
          <label>Date (once booked)<input type="date" name="examDate" value="${st.examDate}"></label>
          <label>Target study hours<input type="number" name="targetHours" min="1" max="1000" value="${st.targetHours}"></label>
        </div>
        <label class="check"><input type="checkbox" name="useRoster"${st.useRoster ? ' checked' : ''}> Move reviews to my days off (uses Shift Rhythm's roster)</label>
        <p class="muted small">${roster ? 'Shift Rhythm roster found on this device ✓' : st.useRoster
          ? 'No Shift Rhythm roster on this device yet. It\'s read from Shift Rhythm in this same browser (read-only). Without it, reviews just use their normal dates.'
          : 'Off: reviews use their normal dates.'}</p>
        <label>Theme<select name="theme">
          ${['auto', 'dark', 'light'].map((t) => `<option value="${t}"${st.theme === t ? ' selected' : ''}>${t === 'auto' ? 'Same as device' : t[0].toUpperCase() + t.slice(1)}</option>`).join('')}
        </select></label>
        <div class="buttons"><button class="btn btn-primary">Save</button></div>
      </form>
    </section>

    <section class="card">
      <h2>Your data</h2>
      <p class="small">Everything stays in this browser. There's no account and nothing is sent anywhere.</p>
      <div class="buttons">
        <button class="btn" data-action="export">Export backup</button>
        <label class="btn">Import backup<input type="file" accept="application/json,.json" data-import hidden></label>
        <button class="btn" data-action="reset-topics">Reset topics to the ACE list</button>
        <button class="btn btn-danger" data-action="reset">Delete everything</button>
      </div>
      ${ctx.demo ? '<p class="small muted">Demo mode: changes here aren\'t saved.</p>' : ''}
    </section>

    <section class="card">
      <h2>About</h2>
      <p class="small">Cloud Study v1.0. The topic list follows the sections of Google's Associate Cloud Engineer exam guide; check the
        <a href="https://cloud.google.com/learn/certification/cloud-engineer">official guide</a> for the current version and edit topics to match.
        Not affiliated with Google. Made to go with <a href="https://shadykadry.github.io/shift-rhythm/">Shift Rhythm</a>.
        <a href="https://github.com/ShadyKadry/cloud-study">Source on GitHub</a> (MIT).</p>
    </section>
  `;

  onForm(root, {
    exam: (v) => ctx.update((s) => {
      Object.assign(s.settings, { examName: v.examName, examDate: v.examDate, targetHours: v.targetHours || 60, useRoster: v.useRoster, theme: v.theme });
    }, 'Saved'),
  });
  onAction(root, {
    export: () => download(`cloud-study-backup-${ctx.today()}.json`, exportJSON(state)),
    'reset-topics': () => {
      if (confirm('Replace your topics with the default Associate Cloud Engineer list? Your ratings and review dates are lost; logged hours and practice scores stay.')) {
        ctx.update((s) => { s.topics = defaultTopics(uid); }, 'Topics reset');
      }
    },
    reset: () => {
      if (confirm('Delete all topics, study time and practice scores on this device? Export a backup first if you might want them.')) {
        ctx.replace(defaultState(), 'Everything deleted');
      }
    },
  });
  root.querySelector('[data-import]').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const next = importJSON(await file.text());
      if (confirm(`Replace what's here with the backup (${next.topics.length} topics, ${next.sessions.length} sessions)?`)) ctx.replace(next, 'Backup restored');
    } catch (err) {
      toast(`Couldn't import: ${err.message}`);
    }
  });
}
