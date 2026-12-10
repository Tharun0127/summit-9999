import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { useStore } from '../lib/store.jsx';
import { SUBJECTS } from '../lib/syllabus.js';
import { TOPIC_NOTES } from '../lib/topicNotes.js';
import { planForDate, topicSchedule } from '../lib/plan.js';
import { completedTopics } from '../lib/analytics.js';
import { fmt } from '../lib/dates.js';
import Icon from './Icon.jsx';

const HOW = {
  concept: ['Learn the idea from your material and write the key formulae in your own words.', 'Work through solved examples before attempting any yourself.', 'Finish with the question target, easy to hard.'],
  practice: ['Set a timer and solve without looking at solutions.', 'Mark anything you guessed or took too long on.', 'Redo the misses before you close the book.'],
  reading: ['Read one long piece slowly, outside your comfort zone.', 'Write a one-line summary and the author’s tone.', 'Note new words in context.'],
  revision: ['Go through your error log and re-solve old mistakes.', 'Recall formulae from memory, then check them.'],
  mock: ['Sit it in one go, timed, with no phone or breaks between sections.', 'Skip early and come back. Selection matters more than attempts.'],
  analysis: ['Redo every wrong and skipped question without a timer.', 'Tag each miss: concept, silly, slow, missed or should have skipped.', 'Add the lessons to your error log.'],
};

// How to divide a block's minutes: [step, share].
const SPLIT = {
  concept: [['Recall last session', 0.1], ['Learn the concept', 0.4], ['Solved examples', 0.2], ['Practise', 0.3]],
  practice: [['Formula warm-up', 0.1], ['Timed solving', 0.6], ['Review misses', 0.3]],
  reading: [['Read', 0.65], ['Summarise', 0.2], ['New words', 0.15]],
  revision: [['Error log', 0.6], ['Formula recall', 0.4]],
  analysis: [['Redo wrong and skipped', 0.5], ['Tag each question', 0.25], ['Update error log', 0.25]],
};

function split(b) {
  let parts = SPLIT[b.type];
  if (b.type === 'mock') {
    parts = b.subject === 'all'
      ? [['VARC', 1 / 3], ['DILR', 1 / 3], ['QA', 1 / 3]]
      : [['Sectional test', 40 / b.minutes], ['Review', 1 - 40 / b.minutes]];
  }
  let used = 0;
  return parts.map(([label, share], i) => {
    const minutes = i === parts.length - 1 ? b.minutes - used : Math.round(b.minutes * share);
    used += minutes;
    return [label, minutes];
  });
}

const endTime = (start, minutes) => {
  const [h, m] = start.split(':').map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const rise = (i) => ({ initial: { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 8) * 0.07 } });

function Breakdown({ plan }) {
  const { settings, logs } = useStore();
  const done = completedTopics(logs, settings.manualTopics);
  const schedule = topicSchedule(settings);
  const topics = plan.topics || [];
  if (!plan.blocks.length) return <p className="muted">Nothing is scheduled for this day.</p>;
  return (
    <>
      <div className="day-targets">
        <div><strong>{plan.hours}</strong><span>hours</span></div>
        <div><strong>{plan.questions}</strong><span>questions</span></div>
        <div><strong>{plan.revisions}</strong><span>revisions</span></div>
      </div>
      <p className="muted">{plan.phase.name} phase: {plan.phase.goal}</p>

      {topics.length > 0 && (
        <>
          <h3>Today’s topics</h3>
          <div className="topic-cards">
            {topics.map((t, i) => (
              <motion.article key={t.id} className="topic-card" style={{ borderTopColor: SUBJECTS[t.subject].color }} {...rise(i)}>
                <span className="muted">{SUBJECTS[t.subject].short} · {done[t.id] ? <><Icon name="check" /> done</> : `finish by ${fmt(schedule[t.id].due)}`}</span>
                <h4>{t.name}</h4>
                <strong>What to learn</strong>
                <ul className="bullets">{TOPIC_NOTES[t.name]?.learn.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="trap"><Icon name="warning" /> <b>Common trap:</b> {TOPIC_NOTES[t.name]?.trap}</p>
              </motion.article>
            ))}
          </div>
        </>
      )}

      <h3>Hour by hour</h3>
      <ol className="steps">
        {plan.blocks.map((b, i) => {
          const focus = topics.filter((t) => t.subject === b.subject && ['concept', 'practice'].includes(b.type));
          return (
            <motion.li key={i} {...rise(i + topics.length)}>
              <div className="step-head">
                <span className="time">{b.time} – {endTime(b.time, b.minutes)}</span>
                <i className={`tag ${b.type}`}>{b.type}</i>
              </div>
              <strong>{b.label}</strong>
              <span className="muted">
                {SUBJECTS[b.subject]?.short || 'All sections'} · {b.minutes} min{b.questions ? ` · ${b.questions} questions` : ''}
              </span>
              {focus.length > 0 && <p className="step-focus">Topic: {focus.map((t) => t.name).join(', ')}</p>}
              <div className="split">
                {split(b).map(([label, minutes]) => (
                  <span key={label} style={{ flexGrow: minutes }}><b>{minutes}m</b>{label}</span>
                ))}
              </div>
              <ul className="bullets">{HOW[b.type].map((x) => <li key={x}>{x}</li>)}</ul>
            </motion.li>
          );
        })}
      </ol>
    </>
  );
}

const TABS = [['study', 'book', 'What to study'], ['log', 'pencil', 'Daily log']];

// Opens over the page. Rendered on <body> because the page transition's transform would trap it.
export default function DayPanel({ date, status, initialTab = 'study', onClose, children }) {
  const { settings } = useStore();
  const plan = planForDate(date, settings);
  const [tab, setTab] = useState(initialTab);
  const panel = useRef();
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  const show = (id) => {
    setTab(id);
    panel.current.scrollTop = 0;
  };
  const title = fmt(date, { weekday: 'long', day: 'numeric', month: 'short' });
  return createPortal(
    <motion.div className="overlay day-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div ref={panel} className="day-panel" role="dialog" aria-modal="true" aria-label={title}
        initial={{ y: 80, scale: 0.9, rotateX: 18 }} animate={{ y: 0, scale: 1, rotateX: 0 }} exit={{ y: 60, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 160, damping: 19 }} style={{ transformPerspective: 1200 }}>
        <header className="day-panel-head">
          <div className="day-title">
            <div>
              <h2>{title}</h2>
              <span>{plan.kind} · {status}</span>
            </div>
            <button className="btn" onClick={onClose} autoFocus><Icon name="close" /> Close</button>
          </div>
          <div className="day-tabs" role="tablist">
            {TABS.map(([id, icon, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => show(id)}>
                {tab === id && <motion.i layoutId="day-tab" />}
                <span><Icon name={icon} /> {label}</span>
              </button>
            ))}
          </div>
        </header>
        {/* Both stay mounted so half-typed log entries survive switching tabs. */}
        <div className="day-panel-body">
          <section role="tabpanel" hidden={tab !== 'study'}>
            <Breakdown plan={plan} />
            <button className="btn primary open-day" onClick={() => show('log')}>Done studying? Log it →</button>
          </section>
          <section role="tabpanel" hidden={tab !== 'log'}>{children}</section>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
