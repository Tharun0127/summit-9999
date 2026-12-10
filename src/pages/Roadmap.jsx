import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { useStore } from '../lib/store.jsx';
import { TOPICS } from '../lib/syllabus.js';
import { planForDate } from '../lib/plan.js';
import { dayStatus, overview, progressSeries, weakAreas } from '../lib/analytics.js';
import { addDays, diffDays, fmt } from '../lib/dates.js';
import { Bar, Card, CountUp, Empty, Pop, Stat, axis, gridStroke, tooltip } from '../components/ui.jsx';
import Cassette from '../three/Cassette.jsx';
import Icon from '../components/Icon.jsx';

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
  const { logs, mocks, settings, today } = useStore();
  const ov = useMemo(() => overview(logs, mocks, settings, today), [logs, mocks, settings, today]);
  const series = useMemo(() => progressSeries(logs, settings, today), [logs, settings, today]);
  const weak = useMemo(() => weakAreas(logs, mocks, settings, today), [logs, mocks, settings, today]);
  const plan = planForDate(today, settings);
  const todayState = dayStatus(today, logs, settings, today);
  const missed = Array.from({ length: 14 }, (_, i) => addDays(today, -i - 1)).filter((d) => d >= settings.startDate && !logs[d]);
  const overdue = TOPICS.filter((t) => ov.schedule[t.id].due < today && !ov.done[t.id]);
  const ahead = ov.hoursGap >= 0 && ov.topicGap >= 0;
  const total = Math.max(1, diffDays(settings.startDate, settings.examDate));

  return (
    <>
      <div className="hero">
        <div className="hero-copy">
          <span className="pill">{plan.phase.name} · Day {Math.max(1, diffDays(settings.startDate, today) + 1)} of {total}</span>
          <h1>Zenith<br /><em>{settings.targetPercentile}</em></h1>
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
        <Pop i={0}><Stat label="Schedule" value={ahead ? 'On track' : 'Behind'} tone={ahead ? 'good' : 'bad'} hint={`${ov.hoursGap >= 0 ? '+' : ''}${ov.hoursGap} h · ${ov.topicGap >= 0 ? '+' : ''}${ov.topicGap} topics vs plan`} /></Pop>
        <Pop i={1}><Stat label="Study hours" value={ov.hours} decimals={1} hint={`of ${ov.totalHours} planned`} /></Pop>
        <Pop i={2}><Stat label="Topics done" value={ov.doneCount} hint={`of ${TOPICS.length} · ${ov.dueCount} due by now`} /></Pop>
        <Pop i={3}><Stat label="Questions" value={ov.attempted} hint={`${ov.accuracy}% accuracy`} /></Pop>
        <Pop i={4}><Stat label="Mocks" value={ov.mockCount} hint={`of ${ov.plannedMocks} planned`} /></Pop>
        <Pop i={5}><Stat label={<><Icon name="flame" /> Streak</>} value={ov.streak} hint="consecutive study days" /></Pop>
      </div>

      <div className="grid two">
        <Card title="Today’s targets" sub={`${plan.kind} · ${plan.hours} h · ${plan.questions} questions`} right={<Link className="btn primary" to="/week" state={{ open: true }}>{todayState.log ? 'Update log' : 'Log today'}</Link>}>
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

    </>
  );
}
