import { useMemo } from 'react';
import { useStore } from '../lib/store.jsx';
import { gateStatus, overview } from '../lib/analytics.js';
import { diffDays, fmt } from '../lib/dates.js';
import { Card, Pop, Stat, Tilt } from '../components/ui.jsx';
import Summit from '../three/Summit.jsx';
import Icon from '../components/Icon.jsx';

export default function Radar() {
  const { logs, mocks, settings, today } = useStore();
  const ov = useMemo(() => overview(logs, mocks, settings, today), [logs, mocks, settings, today]);
  const gates = gateStatus(mocks, settings, today);
  const total = Math.max(1, diffDays(settings.startDate, settings.examDate));
  const timeShare = (d) => Math.max(0, Math.min(1, diffDays(settings.startDate, d) / total));
  const planned = timeShare(today);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="pill">Live position</span>
          <h1>Zenith radar</h1>
          <p className="muted">Where you are on the climb to {settings.targetPercentile}, and where the plan says you should be.</p>
        </div>
      </div>

      <div className="stats">
        <Pop i={0}><Stat label="You" value={ov.overall} decimals={1} suffix="%" hint="exam readiness" /></Pop>
        <Pop i={1}><Stat label="Plan" value={planned * 100} decimals={1} suffix="%" hint="of the time used" /></Pop>
        <Pop i={2}><Stat label="Days left" value={Math.max(0, diffDays(today, settings.examDate))} hint="to exam day" /></Pop>
        <Pop i={3}><Stat label="Gates cleared" value={gates.filter((g) => g.status === 'passed').length} hint={`of ${gates.length}`} /></Pop>
      </div>

      <Card title="The mountain" sub="Drag to orbit. Amber is you, orange is the plan.">
        <Summit
          height={520}
          actual={ov.overall / 100}
          planned={planned}
          target={settings.targetPercentile}
          gates={gates.map((g) => ({ ...g, t: timeShare(g.date) }))}
        />
      </Card>

      <Card title="Percentile gates" sub="Clear each checkpoint with a mock on or before its date">
        <div className="gates">
          {gates.map((g, i) => (
            <Pop key={g.name} i={i}>
              <Tilt className={`gate ${g.status}`}>
                <span className="muted">{g.name} · {fmt(g.date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
                <strong>{g.percentile}</strong>
                <span>{g.status === 'passed' ? <><Icon name="check" /> Cleared</> : g.status === 'missed' ? <><Icon name="cross" /> Missed</> : `In ${diffDays(today, g.date)} days`} · best {g.best || '—'}</span>
                {g.status === 'missed' && <p>{g.fix}</p>}
              </Tilt>
            </Pop>
          ))}
        </div>
      </Card>
    </>
  );
}
