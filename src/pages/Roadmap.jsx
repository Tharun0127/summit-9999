import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { useStore } from '../lib/store.jsx';
import { PLAYBOOK, SECTIONS, SUBJECTS, TOPICS } from '../lib/syllabus.js';
import { planForDate } from '../lib/plan.js';
import { dayStatus, gateStatus, milestones, overview, progressSeries, round, weakAreas } from '../lib/analytics.js';
import { addDays, diffDays, fmt } from '../lib/dates.js';
import { Bar, Card, CountUp, Empty, Stat, Tilt, axis, gridStroke, tooltip } from '../components/ui.jsx';
import Summit from '../three/Summit.jsx';
import Cassette from '../three/Cassette.jsx';

function Countdown({ examDate }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, new Date(`${examDate}T08:30:00`) - now) / 1000;
  const parts = [['Days', left / 86400], ['Hours', (left / 3600) % 24], ['Mins', (left / 60) % 60], ['Secs', left % 60]];
  return (
    <div className="countdown">
      {parts.map(([l, v]) => {
        const text = String(Math.floor(v)).padStart(2, '0');
        return (
          <div key={l}>
            <motion.strong key={text} initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ duration: 0.35 }}>{text}</motion.strong>
            <span>{l}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function Roadmap() {
  const { logs, mocks, settings, today, saveSettings } = useStore();
  const [subject, setSubject] = useState('qa');
  const [book, setBook] = useState('Exam rules');
  const ov = useMemo(() => overview(logs, mocks, settings, today), [logs, mocks, settings, today]);
  const series = useMemo(() => progressSeries(logs, settings, today), [logs, settings, today]);
  const weak = useMemo(() => weakAreas(logs, mocks, settings, today), [logs, mocks, settings, today]);
  const stones = milestones(ov, mocks, settings);
  const gates = gateStatus(mocks, settings, today);
  const plan = planForDate(today, settings);
  const todayState = dayStatus(today, logs, settings, today);
  const missed = Array.from({ length: 14 }, (_, i) => addDays(today, -i - 1)).filter((d) => d >= settings.startDate && !logs[d]);
  const overdue = TOPICS.filter((t) => ov.schedule[t.id].due < today && !ov.done[t.id]);
  const upcoming = TOPICS.filter((t) => ov.schedule[t.id].due >= today && !ov.done[t.id])
    .sort((a, b) => ov.schedule[a.id].due.localeCompare(ov.schedule[b.id].due))
    .slice(0, 6);
  const ahead = ov.hoursGap >= 0 && ov.topicGap >= 0;
  const total = Math.max(1, diffDays(settings.startDate, settings.examDate));
  const timeShare = (d) => Math.max(0, Math.min(1, diffDays(settings.startDate, d) / total));

  const toggle = (id) => {
    const manualTopics = { ...settings.manualTopics };
    if (manualTopics[id]) delete manualTopics[id];
    else manualTopics[id] = today;
    saveSettings({ ...settings, manualTopics });
  };

  return (
    <>
      <div className="hero">
        <div className="hero-copy">
          <span className="pill">{plan.phase.name} · Day {Math.max(1, diffDays(settings.startDate, today) + 1)} of {total}</span>
          <h1>Summit<br /><em>{settings.targetPercentile}</em></h1>
          <p>{plan.phase.goal}</p>
          <Countdown examDate={settings.examDate} />
          <p className="muted">to CAT, {fmt(settings.examDate, { day: 'numeric', month: 'long', year: 'numeric' })} (expected date)</p>
          <div className="readiness">
            <strong><CountUp value={ov.overall} decimals={1} suffix="%" /></strong>
            <span>exam readiness<small>syllabus 40 · hours 35 · mocks 25</small></span>
          </div>
        </div>
        <div className="hero-3d">
          <Cassette progress={ov.overall / 100} phase={plan.phase.name} target={settings.targetPercentile} />
          <span className="drag-hint">the tape winds across as your readiness grows</span>
        </div>
      </div>

      <div className="stats">
        <Stat label="Schedule" value={ahead ? 'On track' : 'Behind'} tone={ahead ? 'good' : 'bad'} hint={`${ov.hoursGap >= 0 ? '+' : ''}${ov.hoursGap} h · ${ov.topicGap >= 0 ? '+' : ''}${ov.topicGap} topics vs plan`} />
        <Stat label="Study hours" value={ov.hours} decimals={1} hint={`of ${ov.totalHours} planned`} />
        <Stat label="Topics done" value={ov.doneCount} hint={`of ${TOPICS.length} · ${ov.dueCount} due by now`} />
        <Stat label="Questions" value={ov.attempted} hint={`${ov.accuracy}% accuracy`} />
        <Stat label="Mocks" value={ov.mockCount} hint={`of ${ov.plannedMocks} planned`} />
        <Stat label="Streak" value={ov.streak} suffix=" 🔥" hint="consecutive study days" />
      </div>

      <Card title="Summit radar" sub="Drag to orbit. Amber is you, orange is where the plan says you should be.">
        <Summit
          height={420}
          actual={ov.overall / 100}
          planned={timeShare(today)}
          target={settings.targetPercentile}
          gates={gates.map((g) => ({ ...g, t: timeShare(g.date) }))}
        />
      </Card>

      <Card title="Percentile gates" sub="Clear each checkpoint with a mock on or before its date">
        <div className="gates">
          {gates.map((g) => (
            <Tilt key={g.name} className={`gate ${g.status}`}>
              <span className="muted">{g.name} · {fmt(g.date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
              <strong>{g.percentile}</strong>
              <span>{g.status === 'passed' ? '✅ Cleared' : g.status === 'missed' ? '⛔ Missed' : `In ${diffDays(today, g.date)} days`} · best {g.best || '—'}</span>
              {g.status === 'missed' && <p>{g.fix}</p>}
            </Tilt>
          ))}
        </div>
      </Card>

      <div className="grid two">
        <Card title="Today’s targets" sub={`${plan.kind} · ${plan.hours} h · ${plan.questions} questions`} right={<Link className="btn primary" to="/week">{todayState.log ? 'Update log' : 'Log today'}</Link>}>
          <ul className="list">
            {plan.blocks.map((b) => (
              <li key={b.time + b.label}><span className="time">{b.time}</span><span>{b.label}</span><span className="muted">{b.minutes}m</span></li>
            ))}
          </ul>
          {todayState.log && <><p className="muted">Today: {Math.round(todayState.score)}% of target</p><Bar value={todayState.score} /></>}
        </Card>

        <Card title="Needs attention" sub="Weak areas and consistency gaps" delay={0.1}>
          <ul className="alerts">
            {missed.length > 0 && <li className="high">{missed.length} day{missed.length > 1 ? 's' : ''} with no log in the last 14 (latest {fmt(missed[0])}).</li>}
            {overdue.length > 0 && <li className="high">{overdue.length} topic{overdue.length > 1 ? 's' : ''} overdue: {overdue.slice(0, 4).map((t) => t.name).join(', ')}{overdue.length > 4 ? '…' : ''}</li>}
            {weak.slice(0, 5).map((w) => <li key={w.text} className={w.level}>{w.text}</li>)}
          </ul>
          {!missed.length && !overdue.length && !weak.length && <Empty>No gaps found. Keep logging your days and mocks.</Empty>}
        </Card>
      </div>

      <Card title="Planned vs actual" sub="Cumulative study hours">
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={series} margin={{ left: -10, right: 10 }}>
            <defs><linearGradient id="act" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb000" stopOpacity={0.45} /><stop offset="1" stopColor="#ffb000" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke={gridStroke} vertical={false} />
            <XAxis dataKey="date" tickFormatter={(d) => fmt(d, { month: 'short', year: '2-digit' })} minTickGap={40} {...axis} />
            <YAxis {...axis} />
            <Tooltip labelFormatter={(d) => fmt(d)} {...tooltip} />
            <Legend />
            <Area name="Actual" dataKey="actual" stroke="#ffb000" strokeWidth={3} fill="url(#act)" />
            <Line name="Planned" dataKey="planned" stroke="#ff5a1f" strokeWidth={2} strokeDasharray="6 5" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>

      <Card title="The route" sub="Four phases to exam day. The tick marks where you should be.">
        <div className="phases">
          {ov.phases.filter((p) => p.days).map((p) => (
            <Tilt key={p.name} className={`phase ${today >= p.start && today <= p.end ? 'current' : ''}`} max={7}>
              <span className="muted">{fmt(p.start)} – {fmt(p.end, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
              <h3>{p.index + 1}. {p.name}</h3>
              <p>{p.goal}</p>
              <p className="muted">📝 {p.mocks}</p>
              <Bar value={p.progress} marker={p.timePct} />
              <strong>{Math.round(p.progress)}% {p.topicPct == null ? 'of hours' : 'of topics'}</strong>
            </Tilt>
          ))}
        </div>
      </Card>

      <div className="grid two">
        <Card title="Syllabus tracker" sub="Tick a topic here, or mark it done in your daily log">
          <div className="tabs">
            {SECTIONS.map((k) => {
              const list = TOPICS.filter((t) => t.subject === k);
              return <button key={k} className={subject === k ? 'on' : ''} onClick={() => setSubject(k)}>{SUBJECTS[k].short} {list.filter((t) => ov.done[t.id]).length}/{list.length}</button>;
            })}
          </div>
          <ul className="topics">
            {TOPICS.filter((t) => t.subject === subject).map((t) => {
              const done = ov.done[t.id];
              const fromLog = done && !settings.manualTopics[t.id];
              const late = !done && ov.schedule[t.id].due < today;
              return (
                <li key={t.id} className={done ? 'done' : late ? 'late' : ''}>
                  <label>
                    <input type="checkbox" checked={!!done} disabled={fromLog} onChange={() => toggle(t.id)} />
                    <span>{t.name}</span>
                  </label>
                  <small>{done ? `✓ ${fmt(done)}` : late ? `overdue ${fmt(ov.schedule[t.id].due)}` : `due ${fmt(ov.schedule[t.id].due)}`}</small>
                </li>
              );
            })}
          </ul>
        </Card>

        <div>
          <Card title="Upcoming targets" delay={0.1}>
            <ul className="list">
              {upcoming.map((t) => (
                <li key={t.id}><span className="dot" style={{ background: SUBJECTS[t.subject].color }} /><span>{t.name}</span><span className="muted">in {diffDays(today, ov.schedule[t.id].due)}d</span></li>
              ))}
            </ul>
            {!upcoming.length && <Empty>Syllabus complete. Mocks and revision from here.</Empty>}
          </Card>
          <Card title="Playbook" delay={0.15}>
            <div className="tabs">{Object.keys(PLAYBOOK).map((k) => <button key={k} className={book === k ? 'on' : ''} onClick={() => setBook(k)}>{k}</button>)}</div>
            <ul className="bullets">{PLAYBOOK[book].map((x) => <li key={x}>{x}</li>)}</ul>
          </Card>
        </div>
      </div>

      <Card title="Trophy room" sub={`${stones.filter((s) => s.done).length} of ${stones.length} unlocked`}>
        <div className="badges">
          {stones.map((s) => (
            <Tilt key={s.id} className={`badge ${s.done ? 'done' : ''}`} max={22}>
              <span title={`${round(s.progress, 0)}%`}>{s.icon}</span>{s.label}
              {!s.done && <Bar value={s.progress} />}
            </Tilt>
          ))}
        </div>
      </Card>
    </>
  );
}
