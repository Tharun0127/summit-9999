import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../lib/store.jsx';
import { SECTIONS, SUBJECTS, TOPICS, topicById } from '../lib/syllabus.js';
import { planForDate } from '../lib/plan.js';
import { completedTopics, dayStatus, logCorrect, logQuestions, num, pct, round, weekSummary } from '../lib/analytics.js';
import { DAY_NAMES, addDays, fmt, weekday } from '../lib/dates.js';
import { Bar, Card, Stat, Tilt, celebrate } from '../components/ui.jsx';
import DayPanel from '../components/DayPanel.jsx';
import Towers from '../three/Towers.jsx';
import Icon from '../components/Icon.jsx';

const blank = (date) => ({ date, hours: '', revisions: '', qa: {}, dilr: {}, varc: {}, topics: [], blocks: [], notes: '' });
const status = (icon, text) => <><Icon name={icon} /> {text}</>;
const STATUS = { hit: status('check', 'Target hit'), partial: status('warning', 'Partial'), missed: status('cross', 'Missed'), upcoming: status('pending', 'Pending'), pre: status('dash', 'Before plan'), extra: status('plus', 'Extra') };
const TOWER = { hit: '#ffb000', partial: '#ffd23f', missed: '#ff4d6d', upcoming: '#5fd6c4', pre: '#5fd6c4', extra: '#5fd6c4' };

function LogForm({ date }) {
  const { logs, settings, today, saveLog, deleteLog } = useStore();
  const plan = planForDate(date, settings);
  const saved = logs[date];
  const [form, setForm] = useState(saved || blank(date));
  const [msg, setMsg] = useState('');
  useEffect(() => { setForm(saved || blank(date)); }, [date, saved]);
  useEffect(() => { setMsg(''); }, [date]);

  const done = completedTopics(logs, settings.manualTopics);
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMsg(''); };
  const bad = SECTIONS.find((k) => num(form[k]?.correct) > num(form[k]?.attempted));
  const toggleBlock = (i) => set({ blocks: form.blocks.includes(i) ? form.blocks.filter((x) => x !== i) : [...form.blocks, i] });

  const submit = (e) => {
    e.preventDefault();
    if (bad) return;
    const log = { ...form, date, hours: num(form.hours), revisions: num(form.revisions) };
    const result = dayStatus(date, { ...logs, [date]: log }, settings, today);
    saveLog(log);
    if (result.status === 'hit' && (!saved || dayStatus(date, logs, settings, today).status !== 'hit')) celebrate();
    setMsg(result.status === 'hit' ? 'Saved. Daily target hit!' : result.misses.length ? `Saved. Short on: ${result.misses.join(', ')}` : 'Saved.');
  };

  const field = (label, value, onChange, target, props = {}) => (
    <label className="field">
      <span>{label}{target != null && <small> / {target}</small>}</span>
      <input type="number" min="0" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
    </label>
  );

  return (
    <form onSubmit={submit}>
      <h3>Time blocks</h3>
      <ul className="list blocks">
        {plan.blocks.map((b, i) => (
          <li key={i} className={form.blocks.includes(i) ? 'done' : ''}>
            <input type="checkbox" checked={form.blocks.includes(i)} onChange={() => toggleBlock(i)} aria-label={b.label} />
            <span className="time">{b.time}</span>
            <span><i className={`tag ${b.type}`}>{b.type}</i> {b.label}</span>
            <span className="muted">{b.minutes}m{b.questions ? ` · ${b.questions}Q` : ''}</span>
          </li>
        ))}
      </ul>

      <div className="fields">
        {field('Study hours', form.hours, (v) => set({ hours: v }), plan.hours, { step: '0.25', max: 18, required: true })}
        {field('Revision / analysis sessions', form.revisions, (v) => set({ revisions: v }), plan.revisions)}
      </div>
      <h3>Questions <small className="muted">target {plan.questions} in total</small></h3>
      <div className="fields">
        {SECTIONS.map((k) => (
          <fieldset key={k} style={{ borderColor: SUBJECTS[k].color }}>
            <legend>{SUBJECTS[k].short}</legend>
            {field('Attempted', form[k]?.attempted, (v) => set({ [k]: { ...form[k], attempted: v } }))}
            {field('Correct', form[k]?.correct, (v) => set({ [k]: { ...form[k], correct: v } }))}
          </fieldset>
        ))}
      </div>
      {bad && <p className="error">{SUBJECTS[bad].short}: correct answers cannot exceed attempted.</p>}

      <h3>Topics completed</h3>
      <div className="chips">
        {form.topics.map((id) => (
          <button type="button" key={id} className="chip on" onClick={() => set({ topics: form.topics.filter((x) => x !== id) })}>{topicById[id]?.name} <Icon name="close" /></button>
        ))}
        {plan.topics.filter((t) => !form.topics.includes(t.id) && !done[t.id]).map((t) => (
          <button type="button" key={t.id} className="chip" onClick={() => set({ topics: [...form.topics, t.id] })}>+ {t.name}</button>
        ))}
      </div>
      <select value="" onChange={(e) => e.target.value && set({ topics: [...form.topics, e.target.value] })} aria-label="Add another topic">
        <option value="">Add another topic…</option>
        {TOPICS.filter((t) => !form.topics.includes(t.id) && !done[t.id]).map((t) => <option key={t.id} value={t.id}>{SUBJECTS[t.subject].short} · {t.name}</option>)}
      </select>

      <label className="field wide"><span>Notes / error log</span><textarea rows="3" value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      <div className="row">
        <motion.button whileTap={{ scale: 0.95 }} className="btn primary" disabled={!!bad || date > today}>{saved ? 'Update log' : 'Save log'}</motion.button>
        {saved && <button type="button" className="btn ghost" onClick={() => { deleteLog(date); setMsg('Log removed.'); }}>Remove log</button>}
        <span className="muted" role="status">{date > today ? 'You can log this day once it arrives.' : msg}</span>
      </div>
    </form>
  );
}

export default function Weekly() {
  const { logs, settings, today } = useStore();
  const [date, setDate] = useState(today);
  // The home page's "Log today" button arrives with open: true.
  const fromHome = !!useLocation().state?.open;
  const [open, setOpen] = useState(fromHome);
  const [tab, setTab] = useState(fromHome ? 'log' : 'study');
  const openDay = (d) => { setDate(d); setTab('study'); setOpen(true); };
  const close = useCallback(() => setOpen(false), []);
  const week = useMemo(() => weekSummary(date, logs, settings, today), [date, logs, settings, today]);
  const { planned, actual } = week;
  const day = week.days[weekday(date)];
  const gaps = week.days.filter((d) => d.status === 'missed' || d.status === 'partial');
  const focusTopics = [...new Map(week.days.flatMap((d) => d.plan.topics || []).map((t) => [t.id, t])).values()];
  const done = completedTopics(logs, settings.manualTopics);
  const goals = [
    [`Study ${planned.hours} hours`, pct(actual.hours, planned.hours)],
    [`Solve ${planned.questions} questions`, pct(actual.questions, planned.questions)],
    [`${planned.revisions} revision sessions`, pct(actual.revisions, planned.revisions)],
    ['Hold accuracy at 85%+', pct(actual.accuracy, 85)],
    ...(focusTopics.length ? [[`Finish this week’s topics (${focusTopics.length})`, pct(focusTopics.filter((t) => done[t.id]).length, focusTopics.length)]] : []),
  ];
  const columns = week.days.map((d) => ({
    key: d.date,
    label: DAY_NAMES[weekday(d.date)],
    selected: d.date === date,
    onClick: () => openDay(d.date),
    bars: [{ value: num(d.log?.hours), ghost: d.plan.hours, color: TOWER[d.status], tip: `${num(d.log?.hours)}h of ${d.plan.hours}h` }],
  }));

  return (
    <>
      <div className="page-head">
        <div>
          <span className="pill">{day.plan.phase.name} phase</span>
          <h1>Weekly battle plan</h1>
          <p className="muted">{fmt(week.start)} – {fmt(addDays(week.start, 6), { day: 'numeric', month: 'short', year: 'numeric' })} · {planned.hours} h planned</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setDate(addDays(date, -7))}>← Prev</button>
          <button className="btn" onClick={() => setDate(today)}>Today</button>
          <button className="btn" onClick={() => setDate(addDays(date, 7))}>Next →</button>
        </div>
      </div>

      <Card title="Week skyline" sub="Solid towers are hours you logged; wireframes are the plan. Click a day to open it.">
        <Towers columns={columns} max={Math.max(6, ...week.days.map((d) => Math.max(d.plan.hours, num(d.log?.hours))))} label="3D chart of planned and actual study hours for each day of the week" />
      </Card>

      <div className="week">
        {week.days.map((d) => (
          <Tilt key={d.date} className="daywrap" max={9}>
            <button onClick={() => openDay(d.date)} className={`day ${d.status} ${d.date === date ? 'sel' : ''} ${d.date === today ? 'today' : ''}`}>
              <span>{DAY_NAMES[weekday(d.date)]} {fmt(d.date, { day: 'numeric' })}</span>
              <strong>{d.plan.kind}</strong>
              <small>{[...new Set(d.plan.blocks.map((b) => b.subject).filter((s) => s !== 'all'))].map((s) => SUBJECTS[s].short).join(' · ') || 'All sections'}</small>
              <small>{d.plan.hours}h · {d.plan.questions}Q · {d.plan.revisions}R</small>
              <small>{d.plan.topics?.length ? d.plan.topics.slice(0, 2).map((t) => t.name).join(', ') : 'Revision & mocks'}</small>
              <em>{STATUS[d.status]}</em>
            </button>
          </Tilt>
        ))}
      </div>

      <div className="stats">
        <Stat label="Hours" value={actual.hours} decimals={1} hint={`of ${planned.hours} planned`} />
        <Stat label="Questions" value={actual.questions} hint={`of ${planned.questions} planned`} />
        <Stat label="Accuracy" value={actual.accuracy} decimals={1} suffix="%" hint="target 85%+" tone={actual.questions && actual.accuracy < 85 ? 'bad' : ''} />
        <Stat label="Revisions" value={actual.revisions} hint={`of ${planned.revisions}`} />
        <Stat label="Topics" value={actual.topics} hint="completed this week" />
        <Stat label="Missed days" value={week.missed} tone={week.missed ? 'bad' : 'good'} hint="no log entered" />
      </div>

      <div className="grid two wide-left">
        <div>
          <Card title="Weekly milestones" delay={0.1}>
            {goals.map(([label, v]) => (
              <div key={label} className="milestone-row">
                <div className="row between"><span>{v >= 100 && <><Icon name="medal" /> </>}{label}</span><span className="muted">{Math.min(100, Math.round(v))}%</span></div>
                <Bar value={v} color={v >= 100 ? '#ffb000' : undefined} />
              </div>
            ))}
            <p className="muted">Full mocks scheduled this week: {planned.mocks}</p>
          </Card>
          <Card title="Consistency gaps" delay={0.15}>
            <ul className="alerts">
              {gaps.map((d) => <li key={d.date} className={d.status === 'missed' ? 'high' : 'medium'}>{fmt(d.date)}: {d.status === 'missed' ? 'no log' : d.misses.length ? `short on ${d.misses.join(', ')}` : 'slightly under target'}</li>)}
            </ul>
            {!gaps.length && <p className="muted">No gaps this week so far.</p>}
          </Card>
        </div>
        <div>
          <Card title="Day summary" sub={fmt(date, { weekday: 'long', day: 'numeric', month: 'short' })} delay={0.05}>
            {day.log ? (
              <>
                <p><strong>{Math.round(day.score)}%</strong> of the day’s target</p>
                <Bar value={day.score} />
                <p className="muted">{num(day.log.hours)}h · {logQuestions(day.log)}Q · {round(pct(logCorrect(day.log), logQuestions(day.log)))}% accuracy · {day.log.blocks?.length || 0}/{day.plan.blocks.length} blocks</p>
                {day.misses.length > 0 && <p className="error">Missed: {day.misses.join(', ')}</p>}
              </>
            ) : <p className="muted">Nothing logged for this day.</p>}
            <button className="btn primary open-day" onClick={() => openDay(date)}>Open study plan &amp; log</button>
          </Card>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <DayPanel date={date} status={STATUS[day.status]} initialTab={tab} onClose={close}>
            <LogForm date={date} />
          </DayPanel>
        )}
      </AnimatePresence>
    </>
  );
}
