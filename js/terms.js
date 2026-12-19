// Flashcards: the key terms the ITIL 5 Foundation syllabus asks you to
// "define", with short definitions written for this app in plain words.
// They are study aids, not the official glossary wording: check the official
// ITIL 5 material for exact definitions. Plus any cards you add yourself.
//
// Scheduling is a simple Leitner box: "Got it" moves a card up a box (longer
// wait), "Not yet" sends it back to box 0 (tomorrow). Due dates move to your
// next day off, like topic reviews.

import { addDays } from './dates.js';
import { snapToOffDay } from './study.js';

/** Days to wait after "Got it", by box. */
export const BOXES = [1, 3, 7, 14, 30];

const T = {
  psm: 'Product and service management: product, service, utility, warranty',
  xst: 'Experience, strategy and transformation terms',
  off: 'Service offerings and service interactions',
  val: 'Value co-creation: value, outcome, output, cost, risk',
  rel: 'Service relationships: provider, consumer, vendor, roles, SLA',
  gov: 'Governance',
  vc: 'Value chain terms: incident, event, release, CI/CD, SRE',
  prb: 'Problem, error, known error; service request; operating model',
  prac: 'Management practices, practice groups and Practice Guides',
  vs: 'Core vs enabling value streams, complexity thinking',
  vsm: 'Value stream mapping and management',
  ai: 'AI terms: AI maturity, GenAI, agentic AI',
  aig: 'AI across the lifecycle; AI governance and capability model',
};

// [id, term, definition, topic]
const ITIL5 = [
  ['dpsm', 'Digital product and service management', 'Managing products and services that rely on digital technology across their whole life: from the idea, through building and running them, to retiring them.', T.psm],
  ['product', 'Product', 'A set of an organization’s resources, put together so it can offer value to consumers. Services are built on products.', T.psm],
  ['service', 'Service', 'A way to make value possible together with consumers: the consumer gets the outcomes they want without owning the specific costs and risks.', T.psm],
  ['dproduct', 'Digital product', 'A product that depends on digital technology to work or be delivered.', T.psm],
  ['dservice', 'Digital service', 'A service delivered fully or mostly through digital technology.', T.psm],
  ['ci', 'Continual improvement', 'Ongoing, step-by-step work at every level to make products, services, practices and the organization better.', T.psm],
  ['lifecycle', 'ITIL Product and Service Lifecycle', 'The stages a product or service goes through, from discovering a need to supporting it in use. Iterative, not a one-way line.', T.psm],
  ['good', 'Good', 'Something tangible whose ownership passes to the consumer (for example a laptop handed over with a service).', T.psm],
  ['utility', 'Utility', 'What a product or service does: whether it is “fit for purpose” and meets a need.', T.psm],
  ['warranty', 'Warranty', 'How well it does it: whether it is “fit for use”, e.g. available, fast enough, secure, with enough capacity.', T.psm],
  ['ux', 'User experience (UX)', 'How a user perceives and feels about using a product or service.', T.xst],
  ['sustain', 'Sustainability', 'Meeting today’s needs without harming the ability to meet future ones: economically, socially and environmentally.', T.psm],
  ['experience', 'Experience', 'What a person perceives, feels and remembers from their interactions with an organization and its services.', T.xst],
  ['dx', 'Digital experience', 'The experience a person has through digital channels and interfaces.', T.xst],
  ['trust', 'Trust', 'A party’s confidence that another will act as expected. Built or lost through each interaction.', T.xst],
  ['cx', 'Customer experience (CX)', 'The whole experience of the customer across all interactions with the provider, not just one use of the service.', T.xst],
  ['xla', 'Experience level agreement (XLA)', 'An agreement that sets targets for how users experience a service, not only technical figures like uptime.', T.xst],
  ['hcd', 'Human-centred design', 'Designing around the real needs, abilities and behaviour of the people who will use the result.', T.xst],
  ['strategy', 'Strategy', 'A plan of choices for how an organization will reach its long-term goals.', T.xst],
  ['bstrategy', 'Business strategy', 'How the whole organization will compete and create value in its market.', T.xst],
  ['dstrategy', 'Digital strategy', 'How the organization will use digital technology to support or change its business strategy.', T.xst],
  ['mission', 'Mission', 'What the organization does and for whom, today.', T.xst],
  ['vision', 'Vision', 'The future state the organization wants to reach.', T.xst],
  ['purpose', 'Purpose', 'Why the organization exists beyond making money.', T.xst],
  ['vuca', 'VUCA', 'Volatility, uncertainty, complexity, ambiguity: the kind of environment many organizations work in.', T.xst],
  ['leadership', 'Leadership', 'Guiding and motivating people toward shared goals, at any level, not only from managers.', T.xst],
  ['change', 'Change', 'Adding, modifying or removing something that could affect products or services.', T.xst],
  ['transformation', 'Transformation', 'A large, deliberate change to how an organization works or what it is, usually over a longer time.', T.xst],
  ['bau', 'Business as usual (BAU)', 'The normal, day-to-day running of the organization, as opposed to change or transformation work.', T.xst],
  ['offering', 'Service offering', 'A description of one or more services, designed for a group of consumers. Can include goods, access to resources and service actions.', T.off],
  ['interaction', 'Service interaction', 'Any contact between provider and consumer while a service is provided and used.', T.off],
  ['action', 'Service action', 'Something the provider does for the consumer as part of a service (e.g. resetting a password).', T.off],
  ['transfer', 'Transfer of goods', 'Ownership of a physical item moves to the consumer, who then carries its costs and risks.', T.off],
  ['access', 'Access to resources', 'The consumer may use resources the provider still owns (e.g. a network or software licence) under agreed terms.', T.off],
  ['value', 'Value', 'How beneficial, useful or important something is, as seen by the people involved.', T.val],
  ['cocreation', 'Value co-creation', 'Value is made jointly by provider and consumer working together, not handed over by the provider alone.', T.val],
  ['output', 'Output', 'Something produced by an activity, tangible or not (e.g. a report, a fixed laptop).', T.val],
  ['outcome', 'Outcome', 'A result a stakeholder wants, enabled by one or more outputs (e.g. the user can work again).', T.val],
  ['cost', 'Cost', 'The money spent on an activity or resource. A service can remove some costs for the consumer and add others.', T.val],
  ['risk', 'Risk', 'A possible event that could cause harm or loss, or make goals harder to reach. Uncertainty of outcome.', T.val],
  ['organization', 'Organization', 'A person or group with its own functions, responsibilities and relationships to reach its goals.', T.rel],
  ['provider', 'Service provider', 'The role an organization plays when it delivers services to consumers.', T.rel],
  ['consumer', 'Service consumer', 'The role an organization plays when it receives and uses services.', T.rel],
  ['vendor', 'Digital product vendor', 'An organization that makes and sells digital products that others use to build or run services.', T.rel],
  ['relbasic', 'Basic service relationship', 'Standard services for many consumers, little customization, mainly about the service working as offered.', T.rel],
  ['relcoop', 'Cooperative service relationship', 'Provider and consumer share some goals and adapt the service somewhat to the consumer.', T.rel],
  ['relcollab', 'Collaborative service relationship', 'A close partnership: shared goals, joint planning, and services shaped together.', T.rel],
  ['journey', 'Service journey', 'The full path of steps and interactions a consumer goes through with a provider, from first contact on.', T.rel],
  ['sponsor', 'Sponsor', 'The role that approves the budget for using services.', T.rel],
  ['customer', 'Customer', 'The role that defines the requirements for a service and is responsible for its outcomes.', T.rel],
  ['user', 'User', 'The role that actually uses the service.', T.rel],
  ['quality', 'Service quality', 'How well a service meets the agreed and expected needs of its stakeholders.', T.rel],
  ['level', 'Service level', 'One or more measures of how a service performs, e.g. availability or response time.', T.rel],
  ['sla', 'Service level agreement (SLA)', 'A documented agreement between provider and customer that names the services and the service levels expected.', T.rel],
  ['governance', 'Governance', 'The way an organization is directed and controlled: setting direction, and checking that it is followed.', T.gov],
  ['valuechain', 'Value chain', 'The set of activities an organization carries out to turn demand into valuable products and services.', T.vc],
  ['spec', 'Product specification', 'A description of what a product must do and how it must perform.', T.vc],
  ['prototype', 'Product prototype', 'An early, simplified version of a product built to test ideas before full development.', T.vc],
  ['incident', 'Incident', 'An unplanned interruption of a service, or a drop in its quality.', T.vc],
  ['event', 'Event', 'Any change of state that matters for managing a service or other configuration item, usually seen as an alert or notification.', T.vc],
  ['release', 'Release', 'A version of a service or other item, or a set of them, made available for use.', T.vc],
  ['test', 'Test', 'An activity that checks whether something meets its requirements and works as expected.', T.vc],
  ['cint', 'Continuous integration', 'Developers merge code changes often, and each merge is built and tested automatically.', T.vc],
  ['cdel', 'Continuous delivery', 'Changes are kept in a state where they can be released at any time; the release itself is a manual decision.', T.vc],
  ['cdep', 'Continuous deployment', 'Every change that passes the automated tests goes to production automatically.', T.vc],
  ['reliability', 'Reliability', 'The ability to keep performing as expected over a period of time.', T.vc],
  ['sre', 'Site reliability engineering (SRE)', 'Running services by applying software engineering to operations: automation, error budgets, measured reliability.', T.vc],
  ['observability', 'Observability', 'How well you can tell what is happening inside a system from what it outputs (logs, metrics, traces).', T.vc],
  ['request', 'Service request', 'A request from a user for something that is a normal part of the service (information, access, a standard change).', T.prb],
  ['disaster', 'Disaster', 'A sudden event that causes major damage or loss and seriously disrupts the organization.', T.prb],
  ['problem', 'Problem', 'A cause, or possible cause, of one or more incidents.', T.prb],
  ['error', 'Error', 'A flaw or weakness that can make something fail.', T.prb],
  ['knownerror', 'Known error', 'A problem that has been analysed, but not yet fixed. Often has a workaround.', T.prb],
  ['opmodel', 'Operating model', 'How an organization is set up to work: its structure, processes, people and technology working together to create value.', T.prb],
  ['practice', 'Management practice', 'A set of organizational resources designed to do work or reach a goal (e.g. incident management).', T.prac],
  ['metric', 'Metric', 'A measurement used to track and assess something.', T.prac],
  ['csf', 'Critical success factor (CSF)', 'Something that must happen for a goal to be reached. Measured with key performance indicators.', T.prac],
  ['valuestream', 'Value stream', 'A series of steps an organization takes to create and deliver a product or service to a consumer.', T.vs],
  ['corevs', 'Core value stream', 'A value stream that delivers value directly to external consumers.', T.vs],
  ['enablingvs', 'Enabling value stream', 'A value stream that supports the core ones, e.g. hiring staff or improving tools.', T.vs],
  ['complexity', 'Complexity thinking', 'Accepting that in complex situations cause and effect are only clear afterwards, so you probe, learn and adapt instead of planning everything up front.', T.vs],
  ['vsmap', 'Value stream mapping', 'Drawing out every step of a value stream, with waiting times and handoffs, to find waste and delays.', T.vsm],
  ['vsmgmt', 'Value stream management', 'Continuously measuring and improving value streams so they deliver value faster and better.', T.vsm],
  ['ai', 'Artificial intelligence (AI)', 'Computer systems that do tasks that normally need human intelligence, such as understanding language or recognizing patterns.', T.ai],
  ['aimaturity', 'AI maturity', 'How far an organization has come in using AI effectively, safely and at scale.', T.ai],
  ['genai', 'Generative AI (GenAI)', 'AI that creates new content such as text, images or code from what it learned.', T.ai],
  ['agentic', 'Agentic AI', 'AI that can plan and take actions on its own to reach a goal, not only answer prompts.', T.ai],
  ['aigov', 'AI governance', 'The rules, roles and checks that make sure AI is used responsibly, safely and in line with goals and laws.', T.aig],
].map(([id, term, def, topic]) => ({ id: `itil5-${id}`, term, def, topic }));

/** Built-in decks by exam id. */
export const DECKS = { itil5: ITIL5 };

/** All cards for the current exam: the built-in deck plus your own. */
export const cardsFor = (state) => [...(DECKS[state.settings.examId] ?? []), ...(state.myCards ?? [])];

/** Cards due today (never seen counts as due), new ones last. */
export function dueCards(state, today) {
  const p = state.cards ?? {};
  const all = cardsFor(state);
  const seen = all.filter((c) => p[c.id] && p[c.id].due <= today).sort((a, b) => p[a.id].due.localeCompare(p[b.id].due));
  const fresh = all.filter((c) => !p[c.id]);
  return { seen, fresh, total: all.length, known: all.filter((c) => (p[c.id]?.box ?? -1) >= 2).length };
}

/** Records an answer and returns the new progress entry for that card. */
export function answerCard(entry, gotIt, today, { isOff = null, examDate = null } = {}) {
  const box = gotIt ? Math.min((entry?.box ?? -1) + 1, BOXES.length - 1) : 0;
  const wait = gotIt ? BOXES[box] : 1;
  const latest = examDate ? addDays(examDate, -1) : null;
  let due = addDays(today, wait);
  if (latest && due > latest && today < latest) due = latest;
  return { box, due: snapToOffDay(due, isOff, 3, latest), seen: (entry?.seen ?? 0) + 1, last: today };
}
