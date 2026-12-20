// Study logic. Pure functions, no DOM, so it's all testable in Node.
//
// Each topic has a confidence (0 Lost, 1 Shaky, 2 OK, 3 Solid). Studying or
// reviewing a topic sets its confidence and schedules the next review: the
// less sure you are, the sooner it comes back. With your Shift Rhythm roster,
// reviews move to your next day off (up to 3 days later).

import { addDays, daysBetween, weekdayMon0 } from './dates.js';

export const CONFIDENCE = ['Lost', 'Shaky', 'OK', 'Solid'];
/** Days until the next review, by confidence. */
export const INTERVALS = [1, 3, 7, 16];
/** Solid topics you keep getting right come back less often (16, 32, 60 days). */
const SOLID_STEPS = [16, 32, 60];

/**
 * Google Cloud Associate Cloud Engineer topics, grouped like the exam guide's
 * sections. Edit, add or delete them in the app; check the official exam guide
 * for the current version.
 */
export const ACE_TOPICS = {
  'Setting up a cloud environment': [
    'Resource hierarchy: organisation, folders, projects',
    'Billing accounts, budgets and alerts',
    'Installing and configuring the gcloud CLI',
    'Enabling APIs and quotas',
    'Cloud Identity, users and groups',
  ],
  'Planning and implementing': [
    'Compute Engine: VMs, machine types, images',
    'Instance templates and managed instance groups',
    'Google Kubernetes Engine (GKE)',
    'Cloud Run and Cloud Run functions',
    'App Engine',
    'Cloud Storage classes and buckets',
    'Cloud SQL, Spanner, Firestore, Bigtable, BigQuery: when to use which',
    'VPC networks, subnets and firewall rules',
    'Load balancing options',
    'Cloud VPN and Interconnect basics',
    'Infrastructure as code: Terraform and Config Connector',
  ],
  'Ensuring successful operation': [
    'Managing VMs: snapshots, images, start/stop',
    'Managing GKE clusters and workloads',
    'Cloud Storage lifecycle rules and object versioning',
    'Database backups and restores',
    'Cloud Monitoring: dashboards and alerting',
    'Cloud Logging: log explorer, sinks and routing',
    'Troubleshooting connectivity',
  ],
  'Configuring access and security': [
    'IAM roles: basic, predefined, custom',
    'Service accounts, keys and impersonation',
    'Organisation policies',
    'Cloud Audit Logs',
  ],
};

/**
 * ITIL Foundation (Version 5), from PeopleCert's syllabus v5.0 (February 2026):
 * one topic per syllabus topic, grouped by category with its exam weight.
 * 40 questions, 60 minutes, closed book, pass mark 26/40 (65%).
 */
export const ITIL5_TOPICS = {
  '1. Key terms and definitions (30%)': [
    'Product and service management: product, service, utility, warranty',
    'Experience, strategy and transformation terms',
    'Service offerings and service interactions',
    'Value co-creation: value, outcome, output, cost, risk',
    'Service relationships: provider, consumer, vendor, roles, SLA',
  ],
  '2. Four dimensions (10%)': [
    'The four dimensions and the holistic approach',
    'External factors (PESTLE) and each dimension explained',
  ],
  '3. Product and service lifecycle (10%)': [
    'Lifecycle overview: iterative, not linear',
    'Purpose of discover, design, acquire, build',
    'Purpose of transition, operate, deliver, support',
  ],
  '4. ITIL Value System (40%)': [
    'Value system components and purpose',
    'The seven guiding principles and how they interact',
    'Governance',
    'Value chain terms: incident, event, release, CI/CD, SRE',
    'Problem, error, known error; service request; operating model',
    'Management practices, practice groups and Practice Guides',
    'Continual improvement model: the steps',
  ],
  '5. Value streams (5%)': [
    'Core vs enabling value streams, complexity thinking',
    'Value stream mapping and management',
  ],
  '6. ITIL and AI (2.5%)': [
    'AI terms: AI maturity, GenAI, agentic AI',
    'AI across the lifecycle; AI governance and capability model',
  ],
  '7. ITIL and other frameworks (2.5%)': [
    'ITIL with DevOps and PRINCE2',
  ],
};

/**
 * The exams the app knows. readyScore: the practice score to reach twice
 * before booking (a margin over the real pass mark).
 */
export const EXAMS = {
  ace: { name: 'Associate Cloud Engineer', short: 'Google Cloud ACE', targetHours: 60, readyScore: 80, topics: ACE_TOPICS,
    source: 'Google’s Associate Cloud Engineer exam guide' },
  itil5: { name: 'ITIL Foundation (Version 5)', short: 'ITIL 5 Foundation', targetHours: 20, readyScore: 75, topics: ITIL5_TOPICS,
    source: 'PeopleCert’s ITIL Foundation (Version 5) syllabus v5.0, Feb 2026 (pass mark 65%)' },
};
export const examOf = (settings) => EXAMS[settings?.examId] ?? EXAMS.ace;

/** The fields that belong to one exam; switching exams swaps these. */
const EXAM_FIELDS = ['topics', 'sessions', 'practice', 'cards', 'myCards', 'questions'];
const EXAM_SETTINGS = ['examName', 'examDate', 'targetHours'];

/**
 * Switches the active exam, keeping the other one's topics, sessions,
 * practice scores, date and target on the shelf for when you switch back.
 */
export function switchExam(state, examId, makeId) {
  const current = state.settings.examId || 'ace';
  if (current === examId || !EXAMS[examId]) return false;
  state.shelf ||= {};
  state.shelf[current] = {
    ...Object.fromEntries(EXAM_FIELDS.map((k) => [k, state[k]])),
    ...Object.fromEntries(EXAM_SETTINGS.map((k) => [k, state.settings[k]])),
  };
  const exam = EXAMS[examId];
  const next = state.shelf[examId] ?? {
    topics: defaultTopics(makeId, examId), sessions: [], practice: [], cards: {}, myCards: [], questions: [],
    examName: exam.name, examDate: '', targetHours: exam.targetHours,
  };
  delete state.shelf[examId];
  for (const k of EXAM_FIELDS) state[k] = next[k] ?? (k === 'cards' ? {} : []);
  for (const k of EXAM_SETTINGS) state.settings[k] = next[k];
  state.settings.examId = examId;
  state.mock = null;
  return true;
}

export function defaultTopics(makeId, examId = 'ace') {
  return Object.entries((EXAMS[examId] ?? EXAMS.ace).topics).flatMap(([domain, names]) =>
    names.map((name) => ({ id: makeId(), domain, name, confidence: null, reviews: 0, lastStudied: null, reviewDue: null })));
}

/**
 * Moves a date forward to the next day off, at most `maxShift` days, and never
 * past `latest` (the day before the exam). isOff(iso) -> boolean, or null when
 * there's no roster.
 */
export function snapToOffDay(iso, isOff, maxShift = 3, latest = null) {
  if (!isOff) return iso;
  for (let k = 0; k <= maxShift; k++) {
    const day = addDays(iso, k);
    if (latest && day > latest) break;
    if (isOff(day)) return day;
  }
  return iso;
}

/** Days until the next review for a topic rated `confidence`. */
export function intervalFor(topic, confidence) {
  if (confidence < 3) return INTERVALS[confidence];
  // How many times in a row it's been Solid decides the step.
  const streak = topic.confidence === 3 ? Math.min((topic.solidStreak || 0) + 1, SOLID_STEPS.length - 1) : 0;
  return SOLID_STEPS[streak];
}

/**
 * Returns the topic after studying/reviewing it today with a confidence.
 * options: { isOff, examDate }
 */
export function rateTopic(topic, confidence, today, { isOff = null, examDate = null } = {}) {
  const c = Math.max(0, Math.min(3, Number(confidence)));
  let due = addDays(today, intervalFor(topic, c));
  const latest = examDate && examDate > today ? addDays(examDate, -1) : null;
  // Everything comes back once more before the exam.
  if (latest && due > latest) due = latest;
  due = snapToOffDay(due, isOff, 3, latest);
  return {
    ...topic,
    confidence: c,
    reviews: (topic.reviews || 0) + 1,
    solidStreak: c === 3 ? (topic.confidence === 3 ? (topic.solidStreak || 0) + 1 : 0) : 0,
    lastStudied: today,
    reviewDue: due,
  };
}

/** Topics due for review today (overdue first), then never-studied ones. */
export function dueTopics(topics, today) {
  const due = topics.filter((t) => t.reviewDue && t.reviewDue <= today)
    .sort((a, b) => a.reviewDue.localeCompare(b.reviewDue) || (a.confidence ?? 0) - (b.confidence ?? 0));
  const fresh = topics.filter((t) => t.confidence === null || t.confidence === undefined);
  return { due, fresh };
}

/** Per exam section: topic count, studied, confident (OK or Solid). */
export function domainProgress(topics) {
  const out = new Map();
  for (const t of topics) {
    const d = out.get(t.domain) || { domain: t.domain, total: 0, studied: 0, confident: 0 };
    d.total += 1;
    if (t.confidence !== null && t.confidence !== undefined) d.studied += 1;
    if (t.confidence >= 2) d.confident += 1;
    out.set(t.domain, d);
  }
  return [...out.values()];
}

/** Minutes studied per week (Monday start), oldest first. */
export function weeklyMinutes(sessions, today, weeks = 8) {
  const thisMonday = addDays(today, -weekdayMon0(today));
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisMonday, (i - weeks + 1) * 7);
    const end = addDays(start, 6);
    const minutes = sessions.filter((s) => s.date >= start && s.date <= end).reduce((sum, s) => sum + (s.minutes || 0), 0);
    return { start, minutes };
  });
}

export const totalMinutes = (sessions) => sessions.reduce((sum, s) => sum + (s.minutes || 0), 0);

/**
 * The countdown card: days left, days off left (if there's a roster) and how
 * many hours per day off that leaves to reach the target.
 */
export function examPlan(settings, sessions, today, isOff = null) {
  if (!settings.examDate) return null;
  const daysLeft = daysBetween(today, settings.examDate);
  const hoursDone = totalMinutes(sessions) / 60;
  const hoursLeft = Math.max(0, (settings.targetHours || 0) - hoursDone);
  // Days off before the exam. Days past the end of the roster (isOff -> null)
  // are estimated at the same ratio as the days that are known.
  let offDays = null;
  let estimated = false;
  if (isOff && daysLeft > 0) {
    let known = 0; let off = 0;
    for (let k = 0; k < daysLeft; k++) {
      const v = isOff(addDays(today, k));
      if (v === null || v === undefined) continue;
      known += 1;
      if (v) off += 1;
    }
    // Estimating needs a full rotation or two to go on.
    if (known === daysLeft || known >= 14) {
      estimated = known < daysLeft;
      offDays = Math.round(off + ((daysLeft - known) * off) / known);
    }
  }
  const perDay = daysLeft > 0 ? hoursLeft / daysLeft : null;
  const perOffDay = offDays ? hoursLeft / offDays : null;
  return { daysLeft, hoursDone, hoursLeft, offDays, estimated, perDay, perOffDay };
}

/**
 * A plain "are you ready?" check, not a prediction. Google doesn't publish the
 * pass mark; scoring 80%+ on practice exams is a common rule of thumb.
 */
export function readiness(topics, practice, minScore = 80) {
  const domains = domainProgress(topics);
  const weakDomains = domains.filter((d) => d.total && d.confident / d.total < 0.7).map((d) => d.domain);
  const recent = [...practice].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);
  const practiceOk = recent.length === 2 && recent.every((p) => p.score >= minScore);
  return { weakDomains, practiceOk, recent, minScore, ready: weakDomains.length === 0 && practiceOk };
}

/**
 * Reads the roster from Shift Rhythm, if it runs in this browser on the same
 * site. Read-only: never writes there. Returns isOff(iso) or null.
 */
export function shiftRhythmDaysOff(storage, key = 'shift-rhythm:v1') {
  let doc;
  try {
    doc = JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
  if (!doc?.roster || !Object.keys(doc.roster).length) return null;
  const working = new Set((doc.templates || []).filter((t) => t.start && t.end).map((t) => t.code));
  // A day off is a day with no shift starting. Past the last day you've
  // filled in, nobody knows: null.
  const lastKnown = Object.keys(doc.roster).sort().at(-1);
  const isOff = (iso) => (iso > lastKnown ? null : !working.has(doc.roster[iso]));
  isOff.code = (iso) => doc.roster[iso] || null;
  return isOff;
}
