import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { useStore } from '../lib/store.jsx';
import { PLAYBOOK, SECTIONS, SUBJECTS, TOPICS } from '../lib/syllabus.js';
import { getGates, getPhases, isMockDay, planForDate, topicSchedule } from '../lib/plan.js';
import { completedTopics } from '../lib/analytics.js';
import { DAY_NAMES, addDays, fmt, weekStart } from '../lib/dates.js';
import Icon from './Icon.jsx';

// What "finished" looks like for each phase.
const ACHIEVE = {
  'Foundation': ['Cover all 43 topics once, in the month order below.', 'Read for 30 minutes every day.', 'Take the diagnostic mock first, then one mock a month.', 'Start an error log and revise it daily.'],
  'Speed': ['Solve under a timer: sectional tests every week.', 'Hold accuracy at 85% or better.', 'One full mock a week, with analysis the same day.', 'Repair weak topics from the error log on Sundays.'],
  'Mock Drive': ['Two full mocks a week.', 'Learn which questions to skip in each section.', 'Cut silly mistakes to near zero.', 'Bring your weakest section up to its target score.'],
  'Zenith Push': ['No new topics.', 'Revise formulae and the whole error log.', 'Stop mocks 5 days before the exam.', 'Fix your sleep to match the exam slot.'],
};

const date = (d) => fmt(d, { day: 'numeric', month: 'short', year: 'numeric' });
const days = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

export default function PlanBook({ onClose }) {
  const { settings, logs, today } = useStore();
  const done = completedTopics(logs, settings.manualTopics);

  const book = useMemo(() => {
    const schedule = topicSchedule(settings);
    const gates = getGates(settings);
    const phases = getPhases(settings).filter((p) => p.days).map((p) => {
      const all = days(p.start, p.end);
      return {
        ...p,
        hours: Math.round(all.reduce((a, d) => a + planForDate(d, settings).hours, 0)),
        mockCount: all.filter((d) => isMockDay(d, settings)).length,
        gates: gates.filter((g) => g.date >= p.start && g.date <= p.end),
      };
    });
    const months = new Map();
    TOPICS.forEach((t) => {
      const due = schedule[t.id].due;
      const key = due.slice(0, 7);
      if (!months.has(key)) months.set(key, []);
      months.get(key).push({ ...t, due });
    });
    return { phases, months: [...months].sort(([a], [b]) => a.localeCompare(b)) };
  }, [settings]);

  // A typical week: the one after the current week, so it is a complete one.
  const monday = addDays(weekStart(today > settings.startDate ? today : settings.startDate), 7);
  const week = days(monday, addDays(monday, 6)).map((d) => planForDate(d, settings));

  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  let covered = 0;
  return createPortal(
    <motion.div className="overlay day-overlay plan-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="day-panel plan-book" role="dialog" aria-modal="true" aria-label="Full study plan"
        initial={{ y: 70, scale: 0.94 }} animate={{ y: 0, scale: 1 }} exit={{ y: 50, scale: 0.96 }}>
        <header className="day-panel-head">
          <div className="day-title">
            <div>
              <h2>Full study plan</h2>
              <span>{date(settings.startDate)} → {date(settings.examDate)} · target {settings.targetPercentile}</span>
            </div>
            <div className="row">
              <button className="btn primary" onClick={() => window.print()}><Icon name="sheet" /> Save as PDF</button>
              <button className="btn" onClick={onClose} autoFocus><Icon name="close" /> Close</button>
            </div>
          </div>
        </header>

        <div className="day-panel-body">
          <h3>The goal</h3>
          <div className="day-targets">
            <div><strong>{settings.targetScore}</strong><span>mock score of 204</span></div>
            <div><strong>{book.phases.reduce((a, p) => a + p.hours, 0)}</strong><span>study hours</span></div>
            <div><strong>{book.phases.reduce((a, p) => a + p.mockCount, 0)}</strong><span>full mocks</span></div>
          </div>
          <p>Section targets: {SECTIONS.map((k) => `${SUBJECTS[k].short} ${SUBJECTS[k].target} of ${SUBJECTS[k].marks}`).join(' · ')}</p>

          <h3>How to start (first week)</h3>
          <ol className="bullets">
            <li>Take the diagnostic mock on your first Saturday. A low score is fine: it is your starting line.</li>
            <li>Begin with {SECTIONS.map((k) => TOPICS.find((t) => t.subject === k).name).join(', ')}.</li>
            <li>Follow the daily time blocks, and log each day before you sleep.</li>
            <li>Write every mistake into your error log from day one.</li>
          </ol>

          <h3>Stage by stage</h3>
          <ol className="steps">
            {book.phases.map((p, i) => (
              <li key={p.name}>
                <div className="step-head">
                  <strong>Stage {i + 1}: {p.name}</strong>
                  <span className="time">{date(p.start)} – {date(p.end)}</span>
                </div>
                <span className="muted">{p.hours} hours · {p.mockCount} full mocks</span>
                <p>{p.goal}</p>
                <ul className="bullets">{ACHIEVE[p.name].map((x) => <li key={x}>{x}</li>)}</ul>
                {p.gates.map((g) => (
                  <p key={g.name} className="trap"><Icon name="target" /> <b>{g.name} by {date(g.date)}:</b> score {g.percentile} percentile in a mock. If you miss it: {g.fix}</p>
                ))}
              </li>
            ))}
          </ol>

          <h3>Syllabus coverage, month by month</h3>
          <div className="table-wrap">
            <table className="plan-table">
              <thead><tr><th>Month</th>{SECTIONS.map((k) => <th key={k}>{SUBJECTS[k].short}</th>)}<th>Covered</th></tr></thead>
              <tbody>
                {book.months.map(([month, topics]) => {
                  covered += topics.length;
                  return (
                    <tr key={month}>
                      <td><b>{fmt(`${month}-01`, { month: 'short', year: 'numeric' })}</b></td>
                      {SECTIONS.map((k) => (
                        <td key={k}>
                          {topics.filter((t) => t.subject === k).map((t) => (
                            <div key={t.id} className={done[t.id] ? 'up' : ''}>
                              {done[t.id] && <><Icon name="check" /> </>}{t.name} <small className="muted">by {fmt(t.due)}</small>
                            </div>
                          ))}
                        </td>
                      ))}
                      <td><b>{covered}/{TOPICS.length}</b></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h3>Your typical week</h3>
          <div className="table-wrap">
            <table className="plan-table">
              <thead><tr><th>Day</th><th>Time blocks</th><th>Total</th></tr></thead>
              <tbody>
                {week.map((d, i) => (
                  <tr key={d.date}>
                    <td><b>{DAY_NAMES[i]}</b><br /><small className="muted">{d.kind}</small></td>
                    <td>{d.blocks.map((b) => <div key={b.time + b.label}><span className="time">{b.time}</span> {b.label} <small className="muted">{b.minutes}m</small></div>)}</td>
                    <td><b>{d.hours} h</b><br /><small className="muted">{d.questions} Q</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {Object.entries(PLAYBOOK).map(([name, items]) => (
            <div key={name}>
              <h3>{name}</h3>
              <ul className="bullets">{items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
          <p className="muted">Exam date and score targets are estimates. You can change them in Settings.</p>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
