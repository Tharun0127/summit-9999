import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS as S, getPhases, planForDate, topicSchedule, isMockDay } from '../src/lib/plan.js';
import { addDays, weekday } from '../src/lib/dates.js';
import { TOPICS } from '../src/lib/syllabus.js';
import { dayStatus, mockStats, nines, overview, streak, weekSummary } from '../src/lib/analytics.js';

test('phases cover start to the day before the exam with no gaps', () => {
  const p = getPhases(S);
  assert.equal(p[0].start, S.startDate);
  assert.equal(p.at(-1).end, addDays(S.examDate, -1));
  assert.deepEqual(p.map((x) => x.start).slice(1), ['2027-05-01', '2027-08-01', '2027-11-01']);
  for (let i = 1; i < p.length; i++) assert.equal(p[i].start, addDays(p[i - 1].end, 1));
});

test('every topic is due before Foundation ends', () => {
  const sch = topicSchedule(S);
  const p = getPhases(S);
  for (const t of TOPICS) assert.ok(sch[t.id].due >= p[0].start && sch[t.id].due <= p[0].end, t.id);
});

test('plan has targets, and the exam day has none', () => {
  const d = planForDate(S.startDate, S);
  assert.ok(d.hours >= 3 && d.questions >= 20);
  assert.equal(planForDate(S.examDate, S).hours, 0);
  assert.equal(weekday(S.examDate), 6);
});

test('day status, streak and week summary', () => {
  const day = S.startDate;
  const plan = planForDate(day, S);
  const today = addDays(day, 2);
  const logs = { [day]: { date: day, hours: plan.hours, revisions: 1, qa: { attempted: plan.questions, correct: 10 }, topics: ['qa-0'] } };
  assert.equal(dayStatus(day, logs, S, today).status, 'hit');
  assert.equal(dayStatus(addDays(day, 1), logs, S, today).status, 'missed');
  assert.equal(streak(logs, addDays(day, 1)), 1);
  assert.equal(streak(logs, today), 0);
  assert.equal(weekSummary(day, logs, S, today).actual.topics, 1);
  assert.equal(overview(logs, {}, S, today).doneCount, 1);
});

test('mock stats derive totals and accuracy', () => {
  const m = mockStats({ percentile: 99, totalScore: '', sections: { varc: { score: 30, correct: 12, incorrect: 6, time: 40 }, qa: { score: 20, correct: 8, incorrect: 4, time: 40 } } });
  assert.equal(m.score, 50);
  assert.equal(m.attempted, 30);
  assert.equal(m.accuracy, 66.7);
  assert.ok(nines(99.99) - nines(99.9) > 0.99);
});

test('working week is about 25 hours and the mock count is realistic', () => {
  const week = Array.from({ length: 7 }, (_, i) => planForDate(addDays('2027-02-08', i), S).hours);
  const total = week.reduce((a, b) => a + b, 0);
  assert.ok(total >= 23 && total <= 29, String(total));
  let mocks = 0;
  for (let d = S.startDate; d < S.examDate; d = addDays(d, 1)) if (isMockDay(d, S)) mocks++;
  assert.ok(mocks >= 40 && mocks <= 55, String(mocks));
});
