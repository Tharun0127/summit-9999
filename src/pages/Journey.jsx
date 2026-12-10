import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { PLAYBOOK, SECTIONS, SUBJECTS, TOPICS } from '../lib/syllabus.js';
import { milestones, overview, round } from '../lib/analytics.js';
import { diffDays, fmt } from '../lib/dates.js';
import { Bar, Card, Empty, Pop, Tilt } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

export default function Journey() {
  const { logs, mocks, settings, today, saveSettings } = useStore();
  const [subject, setSubject] = useState('qa');
  const [book, setBook] = useState('Exam rules');
  const ov = useMemo(() => overview(logs, mocks, settings, today), [logs, mocks, settings, today]);
  const stones = milestones(ov, mocks, settings);
  const upcoming = TOPICS.filter((t) => ov.schedule[t.id].due >= today && !ov.done[t.id])
    .sort((a, b) => ov.schedule[a.id].due.localeCompare(ov.schedule[b.id].due))
    .slice(0, 6);

  const toggle = (id) => {
    const manualTopics = { ...settings.manualTopics };
    if (manualTopics[id]) delete manualTopics[id];
    else manualTopics[id] = today;
    saveSettings({ ...settings, manualTopics });
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="pill">{ov.doneCount} of {TOPICS.length} topics done</span>
          <h1>Your journey</h1>
          <p className="muted">The route to exam day, the syllabus and everything you have unlocked.</p>
        </div>
      </div>

      <Card title="The route" sub="Four phases to exam day. The tick marks where you should be.">
        <div className="phases">
          {ov.phases.filter((p) => p.days).map((p, i) => (
            <Pop key={p.name} i={i}>
              <Tilt className={`phase ${today >= p.start && today <= p.end ? 'current' : ''}`} max={7}>
                <span className="muted">{fmt(p.start)} – {fmt(p.end, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
                <h3>{p.index + 1}. {p.name}</h3>
                <p>{p.goal}</p>
                <p className="muted"><Icon name="sheet" /> {p.mocks}</p>
                <Bar value={p.progress} marker={p.timePct} />
                <strong>{Math.round(p.progress)}% {p.topicPct == null ? 'of hours' : 'of topics'}</strong>
              </Tilt>
            </Pop>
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
                  <small>{done ? <><Icon name="check" /> {fmt(done)}</> : late ? `overdue ${fmt(ov.schedule[t.id].due)}` : `due ${fmt(ov.schedule[t.id].due)}`}</small>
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
          {stones.map((s, i) => (
            <Pop key={s.id} i={i}>
              <Tilt className={`badge ${s.done ? 'done' : ''}`} max={22}>
                <span title={`${round(s.progress, 0)}%`}><Icon name={s.icon} /></span>{s.label}
                {!s.done && <Bar value={s.progress} />}
              </Tilt>
            </Pop>
          ))}
        </div>
      </Card>
    </>
  );
}
