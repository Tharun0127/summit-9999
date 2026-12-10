import { addDays, diffDays, weekStart } from './dates.js';
import { ERROR_TAGS, SECTIONS, SUBJECTS, TOPICS, topicById } from './syllabus.js';
import { planForDate, topicSchedule, getPhases, getGates } from './plan.js';

export const num = (v) => (Number.isFinite(+v) ? +v : 0);
export const pct = (a, b) => (b > 0 ? (a / b) * 100 : 0);
export const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export const logQuestions = (log) => SECTIONS.reduce((a, s) => a + num(log?.[s]?.attempted), 0);
export const logCorrect = (log) => SECTIONS.reduce((a, s) => a + num(log?.[s]?.correct), 0);

export function completedTopics(logs, manual = {}) {
  const done = { ...manual };
  Object.values(logs).forEach((l) =>
    (l.topics || []).forEach((id) => {
      if (!done[id] || l.date < done[id]) done[id] = l.date;
    })
  );
  return done;
}

export function dayStatus(date, logs, settings, today) {
  const plan = planForDate(date, settings);
  const log = logs[date];
  if (date < settings.startDate) return { plan, log, status: log ? 'extra' : 'pre', score: 0, misses: [] };
  if (!log) return { plan, log, status: date < today ? 'missed' : 'upcoming', score: 0, misses: [] };
  const checks = [
    ['hours', num(log.hours), plan.hours],
    ['questions', logQuestions(log), plan.questions],
    ['revision', num(log.revisions), plan.revisions],
  ].filter(([, , target]) => target > 0);
  const score = checks.length ? avg(checks.map(([, a, t]) => Math.min(a / t, 1))) * 100 : 100;
  const misses = checks.filter(([, a, t]) => a < t * 0.9).map(([k, a, t]) => `${k} ${round(a)}/${t}`);
  return { plan, log, score, misses, status: score >= 90 ? 'hit' : 'partial' };
}

export function streak(logs, today) {
  const active = (d) => num(logs[d]?.hours) > 0;
  let d = active(today) ? today : addDays(today, -1);
  let n = 0;
  while (active(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function weekSummary(anyDate, logs, settings, today) {
  const start = weekStart(anyDate);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return { date, ...dayStatus(date, logs, settings, today) };
  });
  const inPlan = days.filter((d) => d.date >= settings.startDate);
  const all = days.map((d) => d.log).filter(Boolean);
  const sum = (f) => all.reduce((a, l) => a + f(l), 0);
  const attempted = sum(logQuestions);
  return {
    start,
    days,
    planned: {
      hours: round(inPlan.reduce((a, d) => a + d.plan.hours, 0)),
      questions: inPlan.reduce((a, d) => a + d.plan.questions, 0),
      revisions: inPlan.reduce((a, d) => a + d.plan.revisions, 0),
      mocks: inPlan.filter((d) => d.plan.kind === 'Mock day').length,
    },
    actual: {
      hours: round(sum((l) => num(l.hours))),
      questions: attempted,
      revisions: sum((l) => num(l.revisions)),
      accuracy: round(pct(sum(logCorrect), attempted)),
      topics: new Set(all.flatMap((l) => l.topics || [])).size,
    },
    missed: days.filter((d) => d.status === 'missed').length,
  };
}

// Weekly cumulative planned vs actual hours across the whole preparation.
export function progressSeries(logs, settings, today) {
  const out = [];
  let planned = 0;
  let actual = 0;
  for (let d = settings.startDate; d <= settings.examDate; d = addDays(d, 1)) {
    planned += planForDate(d, settings).hours;
    actual += num(logs[d]?.hours);
    if (diffDays(settings.startDate, d) % 7 === 6 || d === today || d === settings.examDate) {
      out.push({ date: d, planned: Math.round(planned), actual: d <= today ? Math.round(actual) : null });
    }
  }
  return out;
}

export function overview(logs, mocks, settings, today) {
  const done = completedTopics(logs, settings.manualTopics);
  const schedule = topicSchedule(settings);
  let plannedHours = 0;
  let totalHours = 0;
  let plannedToDate = 0;
  for (let d = settings.startDate; d <= settings.examDate; d = addDays(d, 1)) {
    const h = planForDate(d, settings).hours;
    totalHours += h;
    if (d < today) plannedHours += h;
    if (d <= today) plannedToDate += h;
  }
  const hours = Object.values(logs).reduce((a, l) => a + num(l.hours), 0);
  const attempted = Object.values(logs).reduce((a, l) => a + logQuestions(l), 0);
  const correct = Object.values(logs).reduce((a, l) => a + logCorrect(l), 0);
  const doneCount = TOPICS.filter((t) => done[t.id]).length;
  const dueCount = TOPICS.filter((t) => schedule[t.id].due < today).length;
  const mockCount = Object.keys(mocks).length;
  let plannedMocks = 0;
  for (let d = settings.startDate; d <= settings.examDate; d = addDays(d, 1)) if (planForDate(d, settings).kind === 'Mock day') plannedMocks++;
  // Overall readiness: syllabus 40%, hours 35%, mocks 25%.
  const overall =
    40 * (doneCount / TOPICS.length) +
    35 * Math.min(totalHours ? hours / totalHours : 0, 1) +
    25 * Math.min(plannedMocks ? mockCount / plannedMocks : 0, 1);
  const hoursGap = round(hours - (hours >= plannedHours ? Math.min(hours, plannedToDate) : plannedHours));
  return {
    done, schedule, doneCount, dueCount, mockCount, plannedMocks, overall,
    hours: round(hours), totalHours: Math.round(totalHours), plannedHours: round(plannedHours),
    hoursGap, topicGap: doneCount - dueCount,
    attempted, accuracy: round(pct(correct, attempted)),
    streak: streak(logs, today),
    phases: getPhases(settings).map((p) => {
      const list = p.index === 0 ? TOPICS : [];
      const topicPct = list.length ? pct(list.filter((t) => done[t.id]).length, list.length) : null;
      const timePct = Math.max(0, Math.min(100, pct(diffDays(p.start, today) + 1, p.days)));
      let ph = 0, ah = 0;
      for (let d = p.start; d <= p.end; d = addDays(d, 1)) {
        ph += planForDate(d, settings).hours;
        ah += num(logs[d]?.hours);
      }
      return { ...p, topicPct, timePct, progress: topicPct ?? Math.min(100, pct(ah, ph)) };
    }),
  };
}

// A gate passes if any mock on or before its date reached the gate percentile.
export function gateStatus(mocks, settings, today) {
  const list = Object.values(mocks);
  return getGates(settings).map((g) => {
    const best = list.filter((m) => m.date <= g.date).reduce((a, m) => Math.max(a, num(m.percentile)), 0);
    return { ...g, best, status: best >= g.percentile ? 'passed' : g.date < today ? 'missed' : 'ahead' };
  });
}

export function errorTotals(mocks) {
  const out = {};
  sortedMocks(mocks).slice(-5).forEach((m) => Object.entries(m.errors || {}).forEach(([k, v]) => (out[k] = (out[k] || 0) + num(v))));
  return out;
}

export const sortedMocks = (mocks) =>
  Object.values(mocks).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

export function mockStats(m) {
  const s = {};
  for (const k of SECTIONS) {
    const x = m.sections?.[k] || {};
    const attempted = num(x.correct) + num(x.incorrect);
    s[k] = {
      score: num(x.score),
      percentile: x.percentile === '' || x.percentile == null ? null : num(x.percentile),
      correct: num(x.correct),
      incorrect: num(x.incorrect),
      attempted,
      accuracy: round(pct(num(x.correct), attempted)),
      time: num(x.time),
      minPerQ: attempted ? round(num(x.time) / attempted, 2) : 0,
    };
  }
  const sum = (f) => SECTIONS.reduce((a, k) => a + s[k][f], 0);
  const attempted = sum('attempted');
  const correct = sum('correct');
  const time = sum('time');
  const score = m.totalScore === '' || m.totalScore == null ? sum('score') : num(m.totalScore);
  return {
    sections: s, attempted, correct, incorrect: sum('incorrect'), time, score,
    percentile: num(m.percentile),
    accuracy: round(pct(correct, attempted)),
    marksPerHour: time ? round(score / (time / 60)) : 0,
  };
}

export function consistency(values) {
  if (values.length < 2) return null;
  const mean = avg(values);
  const sd = Math.sqrt(avg(values.map((v) => (v - mean) ** 2)));
  return { mean: round(mean, 2), sd: round(sd, 2), index: Math.round(Math.max(0, 100 - pct(sd, Math.abs(mean) || 1))) };
}

// Percentile is plotted on a log scale so 99 → 99.9 → 99.99 are equally visible steps.
export const nines = (p) => -Math.log10(100 - Math.min(Math.max(p, 0), 99.999));
export const fromNines = (n) => round(100 - 10 ** -n, 3);

export function weakAreas(logs, mocks, settings, today) {
  const out = [];
  const list = sortedMocks(mocks).slice(-5).map(mockStats);
  for (const k of SECTIONS) {
    const name = SUBJECTS[k].short;
    const withP = list.map((m) => m.sections[k].percentile).filter((v) => v != null);
    if (withP.length && avg(withP) < settings.targetPercentile - 1)
      out.push({ subject: k, level: avg(withP) < 95 ? 'high' : 'medium', text: `${name} percentile averages ${round(avg(withP), 2)} over recent mocks (target ${settings.targetPercentile}).` });
    const att = list.filter((m) => m.sections[k].attempted > 0);
    if (att.length) {
      const acc = avg(att.map((m) => m.sections[k].accuracy));
      if (acc < 85) out.push({ subject: k, level: acc < 70 ? 'high' : 'medium', text: `${name} mock accuracy is ${round(acc)}%. Aim for 85%+: cut guesses and review every wrong answer.` });
      const tries = avg(att.map((m) => m.sections[k].attempted));
      if (tries < SUBJECTS[k].questions * 0.6) out.push({ subject: k, level: 'medium', text: `${name}: only ${round(tries)} of ${SUBJECTS[k].questions} attempted on average. Work on question selection and speed.` });
    }
    const recent = Object.values(logs).filter((l) => diffDays(l.date, today) < 14 && l.date <= today);
    const a = recent.reduce((x, l) => x + num(l[k]?.attempted), 0);
    const c = recent.reduce((x, l) => x + num(l[k]?.correct), 0);
    if (a >= 20 && pct(c, a) < 75) out.push({ subject: k, level: 'medium', text: `${name} practice accuracy is ${round(pct(c, a))}% over the last 14 days.` });
  }
  const errors = errorTotals(mocks);
  const top = Object.entries(errors).sort((a, b) => b[1] - a[1])[0];
  const advice = {
    concept: 'Rebuild those concepts before the next mock.',
    silly: 'Slow down on the final step and re-read what is asked.',
    slow: 'Learn the faster method and redo those questions.',
    missed: 'Scan the whole section first; you are leaving easy marks.',
    skip: 'Set a 2-minute abandon rule per question.',
  };
  if (top && top[1] >= 3) out.push({ subject: 'all', level: 'medium', text: `Most common error in recent mocks: ${ERROR_TAGS.find(([k]) => k === top[0])?.[1]} (${top[1]}). ${advice[top[0]]}` });
  const tagged = {};
  sortedMocks(mocks).slice(-5).forEach((m) => (m.weakTopics || []).forEach((id) => (tagged[id] = (tagged[id] || 0) + 1)));
  Object.entries(tagged).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([id, n]) => {
    const t = topicById[id];
    if (t) out.push({ subject: t.subject, level: n > 1 ? 'high' : 'medium', text: `${t.name} flagged weak in ${n} recent mock${n > 1 ? 's' : ''}.` });
  });
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'high' ? -1 : 1));
}

export function milestones(ov, mocks, settings) {
  const list = sortedMocks(mocks).map(mockStats);
  const best = list.reduce((a, m) => Math.max(a, m.percentile), 0);
  const make = (group, icon, value, steps, label) =>
    steps.map((s) => ({ id: `${group}-${s}`, icon, label: label(s), done: value >= s, progress: Math.min(100, pct(value, s)) }));
  return [
    ...make('streak', 'flame', ov.streak, [7, 30, 100], (s) => `${s}-day streak`),
    ...make('hours', 'timer', ov.hours, [50, 250, 600, 1000], (s) => `${s} study hours`),
    ...make('questions', 'pencil', ov.attempted, [500, 2500, 7500], (s) => `${s} questions`),
    ...make('topics', 'stack', ov.doneCount, [10, 20, 30, TOPICS.length], (s) => (s === TOPICS.length ? 'Syllabus complete' : `${s} topics`)),
    ...make('mocks', 'sheet', ov.mockCount, [1, 10, 25, 50], (s) => `${s} mock${s > 1 ? 's' : ''}`),
    ...make('percentile', 'trophy', best, [90, 95, 99, 99.9, settings.targetPercentile].filter((v, i, a) => a.indexOf(v) === i), (s) => `${s} percentile`),
  ];
}
