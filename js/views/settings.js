// Settings: exam, roster link, theme, backup, reset.

import { download, esc, onAction, onForm, toast } from '../ui.js';
import { defaultState, exportJSON, importJSON, uid } from '../store.js';
import { defaultTopics, EXAMS, examOf, switchExam } from '../study.js';

function syncCard(ctx) {
  const s = ctx.syncStatus();
  const when = s.lastOk ? new Date(s.lastOk).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : null;
  return `<section class="card${s.error ? ' card-warn' : ''}">
      <h2>Sync and backup</h2>
      ${s.on ? `<p class="small">On, using Shift Rhythm's sync on this device: your study data goes into the same secret gist (encrypted with the same passphrase, if you set one) and syncs to your other devices. ${when ? `Last synced ${when}.` : ''}</p>
        ${s.error ? `<p class="small"><strong>Problem:</strong> ${esc(s.error)}</p>` : ''}
        <div class="buttons"><button class="btn" data-action="sync-now"${s.busy ? ' disabled' : ''}>Sync now</button></div>`
      : `<p class="small">Off. Exam Study syncs through Shift Rhythm: set up sync in <a href="../shift-rhythm/#/settings">Shift Rhythm → Settings → Sync</a> in this browser, then come back. Nothing to enter here.</p>`}
    </section>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  const st = state.settings;
  const roster = ctx.daysOff();

  root.innerHTML = `
    <h1>Settings</h1>
    <section class="card">
      <h2>Studying for</h2>
      <div class="buttons">
        ${Object.entries(EXAMS).map(([id, e]) => `<button class="btn${(st.examId || 'ace') === id ? ' btn-primary' : ''}" data-action="switch-exam" data-exam="${id}" aria-pressed="${(st.examId || 'ace') === id}">${esc(e.short)}</button>`).join('')}
      </div>
      <p class="muted small">Each exam keeps its own topics, study time, practice scores and date. Switching back brings them back.</p>
    </section>
    <section class="card">
      <h2>Exam</h2>
      <form class="form" data-form="exam">
        <div class="form-row">
          <label>Exam<input name="examName" value="${esc(st.examName)}" required></label>
          <label>Date (once booked)<input type="date" name="examDate" value="${st.examDate}"></label>
          <label>Target study hours<input type="number" name="targetHours" min="1" max="1000" value="${st.targetHours}"></label>
          <label>Cards a day (daily goal)<input type="number" name="dailyCards" min="1" max="200" value="${st.dailyCards ?? 15}"></label>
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

    ${syncCard(ctx)}
    <section class="card">
      <h2>Your data</h2>
      <p class="small">Everything is saved in this browser. With sync on (above), a copy also goes to your encrypted sync gist and from there to your home server's nightly backup.</p>
      <div class="buttons">
        <button class="btn" data-action="export">Export backup</button>
        <label class="btn">Import backup<input type="file" accept="application/json,.json" data-import hidden></label>
        <button class="btn" data-action="reset-topics">Reset topics to the default list</button>
        <button class="btn btn-danger" data-action="reset">Delete everything</button>
      </div>
      ${ctx.demo ? '<p class="small muted">Demo mode: changes here aren\'t saved.</p>' : ''}
    </section>

    <section class="card">
      <h2>About</h2>
      <p class="small">Exam Study v1.4. Topic lists: ACE follows the sections of Google's Associate Cloud Engineer exam guide
        (<a href="https://cloud.google.com/learn/certification/cloud-engineer">official guide</a>); ITIL 5 follows PeopleCert's ITIL Foundation (Version 5)
        syllabus v5.0 (February 2026), one topic per syllabus topic. Check the current versions and edit topics to match.
        Not affiliated with Google, PeopleCert or AXELOS. ITIL® is a registered trademark of PeopleCert. Made to go with <a href="https://shadykadry.github.io/shift-rhythm/">Shift Rhythm</a>.
        <a href="https://github.com/ShadyKadry/cloud-study">Source on GitHub</a> (MIT).</p>
    </section>
  `;

  onForm(root, {
    exam: (v) => ctx.update((s) => {
      Object.assign(s.settings, { examName: v.examName, examDate: v.examDate, targetHours: v.targetHours || examOf(s.settings).targetHours, dailyCards: Math.max(1, v.dailyCards || 15), useRoster: v.useRoster, theme: v.theme });
    }, 'Saved'),
  });
  onAction(root, {
    'sync-now'() { ctx.syncNow(); },
    export: () => download(`cloud-study-backup-${ctx.today()}.json`, exportJSON(state)),
    'reset-topics': () => {
      if (confirm(`Replace your topics with the default ${examOf(st).name} list? Your ratings and review dates are lost; logged hours and practice scores stay.`)) {
        ctx.update((s) => { s.topics = defaultTopics(uid, s.settings.examId || 'ace'); }, 'Topics reset');
      }
    },
    'switch-exam': (el) => {
      const id = el.dataset.exam;
      ctx.update((s) => { switchExam(s, id, uid); }, `Now studying for ${EXAMS[id].short}`);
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
