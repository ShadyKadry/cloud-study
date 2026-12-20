// Sample data for ?demo: four weeks into studying, exam in five weeks.

import { defaultState } from './store.js';
import { addDays } from './dates.js';

// Made-up practice questions for the demo (written for this app, not from any exam).
const DEMO_QUESTIONS = [
  ['Resource hierarchy', 'What sits at the top of the Google Cloud resource hierarchy?', ['Organisation', 'Folder', 'Project', 'Billing account'], 0, 'Organisation → folders → projects → resources.'],
  ['Billing accounts', 'What happens when a project goes over its budget?', ['Alerts are sent; nothing stops by itself', 'All VMs are stopped', 'The project is deleted', 'Billing is disabled'], 0, 'Budgets alert. Stopping spend needs your own automation.'],
  ['gcloud CLI', 'Which command sets the default project for gcloud?', ['gcloud config set project PROJECT_ID', 'gcloud projects use PROJECT_ID', 'gcloud init --project-only', 'gcloud set default PROJECT_ID'], 0, ''],
  ['Compute Engine', 'Which machine family is the cost-effective general-purpose choice?', ['E2', 'M2', 'C2', 'A2'], 0, 'M = memory-optimised, C = compute-optimised, A = GPUs.'],
  ['managed instance groups', 'What does a managed instance group need to create identical VMs?', ['An instance template', 'A snapshot schedule', 'A custom role', 'A Cloud NAT gateway'], 0, ''],
  ['Kubernetes', 'What is the smallest deployable unit in GKE?', ['Pod', 'Node', 'Node pool', 'Cluster'], 0, ''],
  ['Cloud Run', 'Which service runs containers without managing servers and scales to zero?', ['Cloud Run', 'Compute Engine', 'GKE Standard', 'Bare Metal Solution'], 0, ''],
  ['Storage classes', 'Which storage class fits data read less than once a year?', ['Archive', 'Standard', 'Nearline', 'Coldline'], 0, 'Nearline ~monthly, Coldline ~quarterly, Archive ~yearly.'],
  ['VPC networks', 'At what level are VPC firewall rules defined?', ['The VPC network', 'Each subnet only', 'Each project folder', 'The organisation only'], 0, ''],
  ['IAM roles', 'For least privilege, which roles should you prefer?', ['Predefined roles', 'Basic roles (Owner/Editor/Viewer)', 'Owner on every project', 'No roles, only API keys'], 0, ''],
  ['Service accounts', 'What is a service account for?', ['An identity for workloads and applications', 'A billing sub-account', 'A shared login for a team', 'A support contract'], 0, ''],
  ['Cloud Logging', 'How do you keep logs in BigQuery for analysis?', ['Create a log sink to BigQuery', 'Raise the log retention quota', 'Enable Cloud Trace', 'Download them from the console'], 0, ''],
];

/** A made-up rotation (E E L L N N - - - -) so the 14-day strip has shifts. */
export function demoDaysOff(today) {
  const pattern = ['E', 'E', 'L', 'L', 'N', 'N', null, null, null, null];
  const code = (iso) => pattern[((Math.round(Date.parse(iso) / 86_400_000) % 10) + 10) % 10];
  const isOff = (iso) => !code(iso);
  isOff.code = code;
  return isOff;
}

export function demoState(today) {
  const s = defaultState();
  s.settings.examDate = addDays(today, 35);
  s.settings.targetHours = 50;
  // Rate the first two-thirds of topics with a spread of confidence and due dates.
  s.topics.forEach((t, i) => {
    if (i > 17) return;
    const c = [3, 2, 1, 2, 0, 3][i % 6];
    Object.assign(t, { confidence: c, reviews: 1 + (i % 3), lastStudied: addDays(today, -(i % 9) - 1), reviewDue: addDays(today, (i % 7) - 2) });
  });
  for (let k = -27; k <= -1; k++) {
    if (k % 3 === 0) continue;
    const t = s.topics[(k + 27) % 18];
    s.sessions.push({ id: `s${k}`, date: addDays(today, k), topicId: t.id, minutes: 30 + ((((k * 7) % 4) + 4) % 4) * 15, note: '' });
  }
  s.practice = [
    { id: 'p1', date: addDays(today, -20), score: 58, source: 'Google sample questions' },
    { id: 'p2', date: addDays(today, -9), score: 71, source: 'Practice exam A' },
    { id: 'p3', date: addDays(today, -2), score: 78, source: 'Practice exam B' },
  ];
  // Answers are listed right-first above; rotate them so the right one isn't always the first.
  s.questions = DEMO_QUESTIONS.map(([topic, q, options, answer, explain], i) => {
    const k = i % options.length;
    return {
      id: `dq${i}`, topicId: s.topics.find((t) => t.name.toLowerCase().includes(topic.toLowerCase()))?.id ?? null, q,
      options: [...options.slice(k), ...options.slice(0, k)], answer: (answer - k + options.length) % options.length, ...(explain ? { explain } : {}),
    };
  });
  return s;
}
