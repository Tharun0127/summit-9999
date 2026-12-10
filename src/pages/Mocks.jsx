import { useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../lib/store.jsx';
import { ERROR_TAGS, SECTIONS, SUBJECTS, TOPICS, topicById } from '../lib/syllabus.js';
import { consistency, errorTotals, fromNines, mockStats, nines, num, pct, round, sortedMocks, weakAreas } from '../lib/analytics.js';
import { fmt } from '../lib/dates.js';
import { Bar, Card, Empty, Stat, axis, celebrate, gridStroke, tooltip } from '../components/ui.jsx';
import Towers from '../three/Towers.jsx';
import Icon from '../components/Icon.jsx';

const blankSection = () => ({ score: '', percentile: '', correct: '', incorrect: '', time: 40 });
const blank = (date) => ({ name: '', date, totalScore: '', percentile: '', notes: '', weakTopics: [], errors: {}, sections: { varc: blankSection(), dilr: blankSection(), qa: blankSection() } });

function MockForm({ initial, onClose }) {
  const { mocks, saveMock, today } = useStore();
  const [f, setF] = useState(initial);
  const [error, setError] = useState('');
  const stats = mockStats(f);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setSec = (k, key, v) => setF((x) => ({ ...x, sections: { ...x.sections, [k]: { ...x.sections[k], [key]: v } } }));

  const submit = (e) => {
    e.preventDefault();
    const over = SECTIONS.find((k) => stats.sections[k].attempted > SUBJECTS[k].questions);
    if (over) return setError(`${SUBJECTS[over].short}: correct + incorrect cannot exceed ${SUBJECTS[over].questions} questions.`);
    const others = sortedMocks(mocks).filter((m) => m.id !== f.id).map(mockStats);
    saveMock({ ...f, id: f.id || crypto.randomUUID(), createdAt: f.createdAt || Date.now(), name: f.name.trim() });
    const best = (key) => others.length > 0 && stats[key] > Math.max(...others.map((m) => m[key]));
    const pb = best('score') || best('percentile');
    if (pb || !others.length) celebrate();
    onClose(pb ? 'New personal best!' : 'Mock saved.');
  };

  const input = (label, value, onChange, props = {}) => (
    <label className="field"><span>{label}</span><input type="number" step="any" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} /></label>
  );

  return (
    <form onSubmit={submit}>
      <div className="fields">
        <label className="field grow"><span>Mock test name</span><input required value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="SimCAT 1" /></label>
        <label className="field"><span>Date</span><input type="date" required max={today} value={f.date} onChange={(e) => set({ date: e.target.value })} /></label>
        {input('Total score', f.totalScore, (v) => set({ totalScore: v }), { placeholder: `auto: ${stats.score}`, min: -68, max: 204 })}
        {input('Overall percentile', f.percentile, (v) => set({ percentile: v }), { required: true, min: 0, max: 100 })}
      </div>
      <div className="sections">
        {SECTIONS.map((k) => (
          <fieldset key={k} style={{ borderColor: SUBJECTS[k].color }}>
            <legend>{SUBJECTS[k].name}</legend>
            {input('Score', f.sections[k].score, (v) => setSec(k, 'score', v), { required: true, min: -SUBJECTS[k].questions, max: SUBJECTS[k].marks })}
            {input('Percentile', f.sections[k].percentile, (v) => setSec(k, 'percentile', v), { min: 0, max: 100 })}
            {input('Correct', f.sections[k].correct, (v) => setSec(k, 'correct', v), { required: true, min: 0, step: 1 })}
            {input('Incorrect', f.sections[k].incorrect, (v) => setSec(k, 'incorrect', v), { required: true, min: 0, step: 1 })}
            {input('Minutes spent', f.sections[k].time, (v) => setSec(k, 'time', v), { min: 0, max: 60 })}
            <p className="muted">{stats.sections[k].attempted}/{SUBJECTS[k].questions} attempted · {stats.sections[k].accuracy}% accuracy</p>
          </fieldset>
        ))}
      </div>
      <p><strong>{stats.attempted}</strong> attempted · <strong>{stats.correct}</strong> correct · <strong>{stats.incorrect}</strong> incorrect · <strong>{stats.accuracy}%</strong> accuracy · <strong>{stats.time}</strong> min</p>
      <h3>Error tags <small className="muted">how many questions of each kind</small></h3>
      <div className="fields">
        {ERROR_TAGS.map(([k, label]) => <div key={k} className="tagfield">{input(label, f.errors?.[k], (v) => set({ errors: { ...f.errors, [k]: v } }), { min: 0, max: 68, step: 1 })}</div>)}
      </div>
      <h3>Topics that cost you marks</h3>
      <div className="chips">
        {f.weakTopics.map((id) => <button type="button" key={id} className="chip on" onClick={() => set({ weakTopics: f.weakTopics.filter((x) => x !== id) })}>{topicById[id]?.name} <Icon name="close" /></button>)}
      </div>
      <select value="" onChange={(e) => e.target.value && set({ weakTopics: [...f.weakTopics, e.target.value] })} aria-label="Tag a weak topic">
        <option value="">Tag a weak topic…</option>
        {TOPICS.filter((t) => !f.weakTopics.includes(t.id)).map((t) => <option key={t.id} value={t.id}>{SUBJECTS[t.subject].short} · {t.name}</option>)}
      </select>
      <label className="field wide"><span>Analysis notes</span><textarea rows="2" value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <motion.button whileTap={{ scale: 0.95 }} className="btn primary">Save mock</motion.button>
        <button type="button" className="btn ghost" onClick={() => onClose('')}>Cancel</button>
      </div>
    </form>
  );
}

const Delta = ({ v, lowerIsBetter }) => {
  const d = round(v, 2);
  const good = lowerIsBetter ? d < 0 : d > 0;
  return <span className={d === 0 ? 'muted' : good ? 'up' : 'down'}>{d > 0 ? <><Icon name="up" /> {d}</> : d < 0 ? <><Icon name="down" /> {Math.abs(d)}</> : '—'}</span>;
};

const Chart = ({ title, sub, children }) => (
  <Card title={title} sub={sub}><ResponsiveContainer width="100%" height={260}>{children}</ResponsiveContainer></Card>
);

export default function Mocks() {
  const { logs, mocks, settings, today, deleteMock } = useStore();
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const list = useMemo(() => sortedMocks(mocks).map((m, i) => ({ ...m, s: mockStats(m), label: `M${i + 1}` })), [mocks]);
  const weak = weakAreas(logs, mocks, settings, today);
  const errors = errorTotals(mocks);
  const maxError = Math.max(1, ...Object.values(errors));
  const last = list.at(-1)?.s;
  const prev = list.at(-2)?.s;
  const cons = consistency(list.slice(-5).map((m) => m.s.score));
  const bestP = Math.max(0, ...list.map((m) => m.s.percentile));
  const bestS = list.length ? Math.max(...list.map((m) => m.s.score)) : 0;
  const rows = list.map((m) => ({ label: m.label, name: m.name, Score: m.s.score, p: nines(m.s.percentile), Accuracy: m.s.accuracy, Speed: m.s.marksPerHour }));
  const radar = SECTIONS.map((k) => {
    const recent = list.slice(-5);
    const mean = (f) => (recent.length ? round(recent.reduce((a, m) => a + f(m.s.sections[k]), 0) / recent.length) : 0);
    return { section: SUBJECTS[k].short, 'Score vs target': Math.min(100, mean((s) => pct(s.score, SUBJECTS[k].target))), Accuracy: mean((s) => s.accuracy), Percentile: mean((s) => num(s.percentile)) };
  });
  const columns = list.slice(-8).map((m) => ({
    key: m.id,
    label: m.label,
    bars: SECTIONS.map((k) => ({ value: Math.max(0, m.s.sections[k].score), ghost: SUBJECTS[k].target, color: SUBJECTS[k].color, tip: `${SUBJECTS[k].short}: ${m.s.sections[k].score} / ${SUBJECTS[k].target}` })),
  }));
  const x = <XAxis dataKey="label" {...axis} />;
  const grid = <CartesianGrid stroke={gridStroke} vertical={false} />;
  const tip = <Tooltip labelFormatter={(l) => rows.find((r) => r.label === l)?.name || l} {...tooltip} />;
  const target = nines(settings.targetPercentile);
  const top = Math.ceil(target - 0.001);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="pill">Mock analytics</span>
          <h1>Every mock, dissected</h1>
          <p className="muted" role="status">{msg || `Target: ${settings.targetPercentile} percentile, about ${settings.targetScore} marks (estimate)`}</p>
        </div>
        <button className="btn primary" onClick={() => { setMsg(''); setEditing(blank(today)); }}>+ Add mock result</button>
      </div>

      <AnimatePresence>
        {editing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
            <Card title={editing.id ? 'Edit mock' : 'New mock result'}>
              <MockForm key={editing.id || 'new'} initial={editing} onClose={(m) => { setEditing(null); setMsg(m); }} />
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {!list.length ? (
        <Card><Empty>No mocks yet. Take a diagnostic (the CAT 2025 paper, cold) and enter it to unlock trends, 3D section towers and weak-area analysis.</Empty></Card>
      ) : (
        <>
          <div className="stats">
            <Stat label="Best percentile" value={bestP} decimals={2} hint={bestP >= settings.targetPercentile ? <><Icon name="target" /> Target reached</> : `${round(settings.targetPercentile - bestP, 2)} to go`} />
            <Stat label="Best score" value={bestS} hint={`target ~${settings.targetScore}`} />
            <Stat label="Latest score" value={last.score} hint={prev ? <Delta v={last.score - prev.score} /> : 'first mock'} />
            <Stat label="Accuracy" value={last.accuracy} decimals={1} suffix="%" hint="latest mock" />
            <Stat label="Speed" value={last.marksPerHour} decimals={1} hint="marks per hour" />
            <Stat label="Consistency" value={cons ? cons.index : '—'} suffix="/100" hint={cons ? `± ${cons.sd} marks, last 5` : 'needs 2 mocks'} />
          </div>

          <Card title="Section towers" sub="Last 8 mocks. Front to back: VARC, DILR, QA wireframe targets. Drag to turn, hover for scores.">
            <Towers height={360} columns={columns} max={72} label="3D chart of section scores against targets across recent mocks" />
            <div className="legend">{SECTIONS.map((k) => <span key={k}><i style={{ background: SUBJECTS[k].color }} />{SUBJECTS[k].short} target {SUBJECTS[k].target}</span>)}</div>
          </Card>

          <div className="grid two">
            <Chart title="Score progression">
              <LineChart data={rows} margin={{ left: -16, right: 10, top: 16 }}>{grid}{x}<YAxis {...axis} />{tip}
                <ReferenceLine y={settings.targetScore} stroke="#ff5a1f" strokeDasharray="6 5" ifOverflow="extendDomain" label={{ value: 'Target', fill: '#ff5a1f', fontSize: 12 }} />
                <Line dataKey="Score" stroke="#ffb000" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            </Chart>
            <Chart title={`Percentile climb to ${settings.targetPercentile}`} sub="Log scale: 90, 99, 99.9 and 99.99 are equal steps">
              <LineChart data={rows} margin={{ left: -4, right: 10, top: 16 }}>{grid}{x}
                <YAxis {...axis} domain={[-2, top]} ticks={[-2, -1, 0, 1, 2, 3].filter((t) => t <= top)} tickFormatter={fromNines} />
                <Tooltip formatter={(v) => [fromNines(v), 'Percentile']} {...tooltip} />
                <ReferenceLine y={target} stroke="#ff5a1f" strokeDasharray="6 5" label={{ value: 'Target', fill: '#ff5a1f', fontSize: 12 }} />
                <Line dataKey="p" name="Percentile" stroke="#5fd6c4" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            </Chart>
            <Chart title="Strengths and weaknesses" sub="Average of last 5 mocks (%)">
              <RadarChart data={radar}>
                <PolarGrid stroke={gridStroke} /><PolarAngleAxis dataKey="section" tick={{ fill: '#f3ecd9', fontSize: 12 }} /><PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="Score vs target" stroke="#ffb000" fill="#ffb000" fillOpacity={0.25} />
                <Radar dataKey="Accuracy" stroke="#5fd6c4" fill="#5fd6c4" fillOpacity={0.18} />
                <Radar dataKey="Percentile" stroke="#ff5a1f" fill="#ff5a1f" fillOpacity={0.12} />
                <Legend /><Tooltip {...tooltip} />
              </RadarChart>
            </Chart>
            <Chart title="Accuracy and speed" sub="Accuracy % (left) · marks per hour (right)">
              <LineChart data={rows} margin={{ left: -16, right: -16 }}>{grid}{x}<YAxis yAxisId="a" domain={[0, 100]} {...axis} /><YAxis yAxisId="s" orientation="right" {...axis} />{tip}<Legend />
                <Line yAxisId="a" dataKey="Accuracy" stroke="#ffb000" strokeWidth={3} />
                <Line yAxisId="s" dataKey="Speed" stroke="#ff5a1f" strokeWidth={3} />
              </LineChart>
            </Chart>
            <Card title="Areas to improve">
              <ul className="alerts">{weak.map((w) => <li key={w.text} className={w.level}>{w.text}</li>)}</ul>
              {!weak.length && <Empty>Nothing flagged. You are performing at target level.</Empty>}
            </Card>
            <Card title="Where marks leak" sub="Error tags, last 5 mocks">
              {ERROR_TAGS.map(([k, label]) => (
                <div key={k} className="milestone-row">
                  <div className="row between"><span>{label}</span><span className="muted">{errors[k] || 0}</span></div>
                  <Bar value={pct(errors[k] || 0, maxError)} color="#ff4d6d" />
                </div>
              ))}
            </Card>
          </div>

          {prev && (
            <Card title="Last two mocks, head to head" sub={`${list.at(-2).name} → ${list.at(-1).name}`}>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Metric</th><th>Previous</th><th>Latest</th><th>Change</th></tr></thead>
                  <tbody>
                    {[
                      ['Score', prev.score, last.score], ['Percentile', prev.percentile, last.percentile], ['Attempted', prev.attempted, last.attempted],
                      ['Accuracy %', prev.accuracy, last.accuracy], ['Incorrect', prev.incorrect, last.incorrect, true], ['Marks / hour', prev.marksPerHour, last.marksPerHour],
                      ...SECTIONS.map((k) => [`${SUBJECTS[k].short} score`, prev.sections[k].score, last.sections[k].score]),
                    ].map(([m, a, b, low]) => <tr key={m}><td>{m}</td><td>{a}</td><td>{b}</td><td><Delta v={b - a} lowerIsBetter={low} /></td></tr>)}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <Card title="Mock history">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Mock</th><th>Date</th><th>Score</th><th>%ile</th>{SECTIONS.map((k) => <th key={k}>{SUBJECTS[k].short} (score / %ile)</th>)}<th>Att.</th><th>Right / wrong</th><th>Acc.</th><th>Min</th><th></th></tr></thead>
                <tbody>
                  {[...list].reverse().map((m) => (
                    <tr key={m.id}>
                      <td title={m.notes}><strong>{m.label}</strong> {m.name}</td><td>{fmt(m.date)}</td>
                      <td>{m.s.score}{m.s.score === bestS && <> <Icon name="trophy" /></>}</td><td>{m.s.percentile}</td>
                      {SECTIONS.map((k) => <td key={k}>{m.s.sections[k].score} / {m.s.sections[k].percentile ?? '—'}</td>)}
                      <td>{m.s.attempted}</td><td>{m.s.correct} / {m.s.incorrect}</td><td>{m.s.accuracy}%</td><td>{m.s.time}</td>
                      <td>
                        <button className="link" onClick={() => { const { s, label, ...record } = m; setEditing({ ...blank(today), ...record }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                        <button className="link danger" onClick={() => (confirmId === m.id ? deleteMock(m.id) : setConfirmId(m.id))} onBlur={() => setConfirmId(null)}>{confirmId === m.id ? 'Confirm?' : 'Delete'}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
