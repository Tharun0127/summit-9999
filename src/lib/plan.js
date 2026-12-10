import { addDays, diffDays, weekday, weekStart } from './dates.js';
import { TOPICS } from './syllabus.js';

export const DEFAULT_SETTINGS = {
  examDate: '2027-11-28',
  startDate: '2026-12-08',
  track: 'working',
  targetPercentile: 99.99,
  targetScore: 140,
  manualTopics: {},
  celebrated: null,
};

// `lead` = days before the exam on which the phase begins (for 28 Nov 2027: 1 May, 1 Aug, 1 Nov).
const PHASE_DEFS = [
  { name: 'Foundation', lead: Infinity, goal: 'Learn the whole syllabus once. Daily reading from week 1.', mocks: '1 diagnostic, then 1 mock a month' },
  { name: 'Speed', lead: 211, goal: 'Turn concepts into speed and accuracy with timed practice.', mocks: '1 full mock + sectionals each week' },
  { name: 'Mock Drive', lead: 119, goal: 'Mocks drive everything. Question selection and error elimination.', mocks: '2 full mocks a week' },
  { name: 'Zenith Push', lead: 27, goal: 'Sharpen, revise the error log, protect sleep. No new topics.', mocks: '2 a week, stop 5 days before' },
];

// Percentile checkpoints. `lead` places each at end of April, July, September, October.
const GATE_DEFS = [
  { lead: 212, percentile: 95, fix: 'Usually coverage. Cut Modern Maths and advanced Geometry until July; put those hours into Arithmetic and Algebra.' },
  { lead: 120, percentile: 99, fix: 'Give your lowest section 50% of weekend hours and drop to 1 mock a week until it recovers.' },
  { lead: 59, percentile: 99.7, fix: 'Usually accuracy. If you have more than 8 wrong MCQs a mock, attempt fewer and check more.' },
  { lead: 28, percentile: 99.9, fix: 'Spend November on revision and steady mocks, not new topics.' },
];

export const getGates = ({ examDate, startDate }) =>
  GATE_DEFS.map((g, i) => ({ ...g, name: `Gate ${i + 1}`, date: addDays(examDate, -g.lead) })).filter((g) => g.date > startDate);

export function getPhases({ startDate, examDate }) {
  const starts = PHASE_DEFS.map((p) => {
    const s = p.lead === Infinity ? startDate : addDays(examDate, -p.lead);
    return s < startDate ? startDate : s;
  });
  return PHASE_DEFS.map((p, index) => {
    const start = starts[index];
    const end = addDays(index === PHASE_DEFS.length - 1 ? examDate : starts[index + 1], -1);
    return { ...p, index, start, end, days: Math.max(0, diffDays(start, end) + 1) };
  });
}

export const phaseFor = (date, settings) => {
  const phases = getPhases(settings);
  return phases.find((p) => p.days && date <= p.end) || phases[phases.length - 1];
};

// Topics are spread over Foundation (or, for a late start, the first 60% of the remaining time).
export function topicSchedule(settings) {
  const total = Math.max(diffDays(settings.startDate, settings.examDate), 1);
  const foundation = getPhases(settings)[0].days;
  const span = foundation >= 90 ? foundation : Math.max(1, Math.round(total * 0.6));
  const out = {};
  for (const subject of ['qa', 'dilr', 'varc']) {
    const list = TOPICS.filter((t) => t.subject === subject);
    list.forEach((t, i) => {
      const from = Math.floor((i * span) / list.length);
      out[t.id] = {
        from: addDays(settings.startDate, from),
        due: addDays(settings.startDate, Math.max(from, Math.floor(((i + 1) * span) / list.length) - 1)),
      };
    });
  }
  return out;
}

const B = (time, type, subject, label, minutes, questions = 0) => ({ time, type, subject, label, minutes, questions });

const mockBlocks = [
  B('09:00', 'mock', 'all', 'Full CAT mock: 3 × 40 min, VARC → DILR → QA', 120, 68),
  B('14:00', 'analysis', 'all', 'Analyse: redo misses untimed, tag every question, update error log', 150, 10),
];

function workingDay(day, phase, mock) {
  const read = B('13:00', 'reading', 'varc', 'Read 1 long-form essay, write a one-line summary', 30);
  if (mock) return [...mockBlocks, B('21:00', 'reading', 'varc', 'Read 1 essay, write a one-line summary', 30)];
  if (day === 5) {
    return [
      B('07:00', 'mock', 'all', '3 sectional tests (40 min each)', 120, 68),
      B('10:00', 'analysis', 'all', 'Sectional analysis + error log', 150, 10),
      B('21:00', 'reading', 'varc', 'Read 1 essay, write a one-line summary', 30),
    ];
  }
  if (day === 6) {
    return [
      B('08:00', 'practice', 'qa', 'Fix weak topics from the error log', 120, 35),
      B('11:00', 'practice', 'dilr', '4 timed DILR sets', 60, 20),
      B('16:00', 'practice', 'varc', '4 RC passages', 60, 16),
      B('18:00', 'revision', 'all', 'Weekly review and next week’s plan', 30),
      B('21:00', 'reading', 'varc', 'Read 1 essay', 30),
    ];
  }
  let morning;
  if (phase >= 2) morning = B('06:00', 'mock', ['qa', 'dilr', 'varc'][day % 3], 'Timed sectional test + review', 90, 22);
  else if (day < 2) morning = B('06:00', 'concept', 'qa', 'New QA concept + 20 questions', 90, 20);
  else if (day < 4) morning = B('06:00', 'practice', 'qa', 'Practice on the week’s QA topic', 90, 28);
  else morning = B('06:00', 'practice', 'qa', 'Timed topic test + review', 90, 25);
  const night =
    day === 1 || day === 3
      ? B('21:30', 'practice', 'varc', '2 RC passages + 3 verbal questions', 60, 11)
      : B('21:30', 'practice', 'dilr', '2 timed DILR sets (12 min each)', 60, 10);
  const revise = B('22:30', 'revision', 'all', 'Error log and formula recall', 15);
  return [morning, read, night, revise];
}

function fulltimeDay(day, phase, mock) {
  if (mock) return [...mockBlocks, B('17:30', 'practice', 'qa', 'Drill the weak areas the mock exposed', 90, 25), B('21:00', 'revision', 'all', 'Formula book + error log', 45)];
  if (day === 6) return workingDay(6, phase, false).concat(B('14:00', 'concept', 'qa', 'Concept repair on your weakest QA topic', 90));
  const focus = ['qa', 'dilr', 'varc', 'qa', 'dilr', 'qa'][day];
  return [
    B('07:00', 'reading', 'varc', 'Long-form reading + summaries', 45),
    phase >= 2 ? B('09:00', 'mock', focus, 'Timed sectional test + review', 120, 22) : B('09:00', 'concept', focus, 'Concept learning', 150),
    B('12:30', 'practice', focus, 'Problem-solving on today’s topic', 120, 35),
    B('16:00', 'practice', focus === 'qa' ? 'dilr' : 'qa', 'Timed practice set', 90, 22),
    B('18:00', 'practice', 'varc', '2 RC passages + verbal questions', 45, 11),
    B('21:00', 'revision', 'all', 'Revision + error log', 60),
  ];
}

export function isMockDay(date, settings) {
  const toExam = diffDays(date, settings.examDate);
  if (toExam <= 5 || date < settings.startDate) return false;
  const phase = phaseFor(date, settings).index;
  const day = weekday(date);
  if (phase === 0) {
    // Diagnostic on the first Saturday, then the first Saturday of each month.
    const first = addDays(settings.startDate, (5 - weekday(settings.startDate) + 7) % 7);
    return day === 5 && (date === first || (+date.slice(8) <= 7 && diffDays(first, date) >= 14));
  }
  if (phase === 1) return day === 5;
  return day === 5 || day === 6;
}

const cache = new WeakMap(); // settings object -> { schedule, days }

export function planForDate(date, settings) {
  let c = cache.get(settings);
  if (!c) cache.set(settings, (c = { schedule: topicSchedule(settings), days: new Map() }));
  if (!c.days.has(date)) c.days.set(date, buildPlan(date, settings, c.schedule));
  return c.days.get(date);
}

function buildPlan(date, settings, schedule) {
  const phase = phaseFor(date, settings);
  const day = weekday(date);
  const toExam = diffDays(date, settings.examDate);
  if (toExam <= 0) {
    return { date, phase, blocks: [], hours: 0, questions: 0, revisions: 0, topics: [], kind: toExam === 0 ? 'Exam day' : 'Done' };
  }
  const mock = isMockDay(date, settings);
  let blocks = (settings.track === 'fulltime' ? fulltimeDay : workingDay)(day, phase.index, mock);
  if (toExam <= 3) {
    blocks = [B('09:00', 'revision', 'all', 'Light revision: formulae and error log', 90), B('15:00', 'practice', 'varc', 'Warm-up: 2 RCs + 1 DILR set', 40, 12)];
  }
  const topics = TOPICS.filter((t) => schedule[t.id].from <= date && date <= schedule[t.id].due);
  const kind = toExam <= 3 ? 'Taper' : mock ? 'Mock day' : day === 5 && blocks[0].type === 'mock' ? 'Sectional day' : 'Study day';
  return {
    date,
    phase,
    blocks,
    topics,
    kind,
    week: weekStart(date),
    hours: Math.round((blocks.reduce((a, b) => a + b.minutes, 0) / 60) * 100) / 100,
    questions: blocks.reduce((a, b) => a + b.questions, 0),
    revisions: blocks.filter((b) => b.type === 'revision' || b.type === 'analysis').length,
  };
}
