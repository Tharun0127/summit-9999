import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig, useScroll, useSpring } from 'framer-motion';
import { useStore } from './lib/store.jsx';
import { login, logout } from './lib/supabase.js';
import { milestones, overview } from './lib/analytics.js';
import { celebrate } from './components/ui.jsx';
import Icon from './components/Icon.jsx';

const Roadmap = lazy(() => import('./pages/Roadmap.jsx'));
const Radar = lazy(() => import('./pages/Radar.jsx'));
const Journey = lazy(() => import('./pages/Journey.jsx'));
const Weekly = lazy(() => import('./pages/Weekly.jsx'));
const Mocks = lazy(() => import('./pages/Mocks.jsx'));
const PlanBook = lazy(() => import('./components/PlanBook.jsx'));
const NAV = [['/', 'home', 'Home'], ['/radar', 'radar', 'Radar'], ['/journey', 'route', 'Journey'], ['/week', 'plan', 'Plan'], ['/mocks', 'mocks', 'Mocks']];

// Fills across the top as you scroll down the page.
function ScrollMeter() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 26 });
  return <motion.div className="scroll-meter" style={{ scaleX }} aria-hidden="true" />;
}

function Celebrations() {
  const { logs, mocks, settings, today, saveSettings } = useStore();
  const [toast, setToast] = useState(null);
  const timer = useRef();
  useEffect(() => {
    const done = milestones(overview(logs, mocks, settings, today), mocks, settings).filter((m) => m.done);
    const seen = settings.celebrated;
    const fresh = done.filter((m) => !seen?.includes(m.id));
    if (seen && !fresh.length) return;
    saveSettings({ ...settings, celebrated: [...(seen || []), ...fresh.map((m) => m.id)] });
    if (seen && fresh.length) {
      celebrate();
      setToast(`Milestone unlocked: ${fresh.map((m) => m.label).join(', ')}`);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 5000);
    }
  }, [logs, mocks, settings, today, saveSettings]);
  return (
    <AnimatePresence>
      {toast && <motion.div className="toast" role="status" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}>{toast}</motion.div>}
    </AnimatePresence>
  );
}

function Settings({ onClose, onPlan }) {
  const { settings, saveSettings, logs, mocks, importData, cloud, user } = useStore();
  const [f, setF] = useState(settings);
  const [msg, setMsg] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = (e) => {
    e.preventDefault();
    if (f.examDate <= f.startDate) return setMsg('Exam date must be after the start date.');
    saveSettings({ ...settings, examDate: f.examDate, startDate: f.startDate, track: f.track, targetPercentile: +f.targetPercentile, targetScore: +f.targetScore });
    onClose();
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ settings, logs, mocks }, null, 2)], { type: 'application/json' }));
    a.download = 'cat-prep-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const upload = async (file) => {
    try {
      importData(JSON.parse(await file.text()));
      setMsg('Backup restored.');
    } catch {
      setMsg('That file is not a valid backup.');
    }
  };
  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form className="card modal" initial={{ scale: 0.94 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <h2>Settings</h2>
        <button type="button" className="btn primary plan-open" onClick={onPlan}><Icon name="route" /> View full study plan</button>
        <div className="fields">
          <label className="field"><span>Exam date</span><input type="date" required value={f.examDate} onChange={(e) => set('examDate', e.target.value)} /></label>
          <label className="field"><span>Plan start date</span><input type="date" required value={f.startDate} onChange={(e) => set('startDate', e.target.value)} /></label>
          <label className="field"><span>Target percentile</span><input type="number" step="0.01" min="50" max="99.99" required value={f.targetPercentile} onChange={(e) => set('targetPercentile', e.target.value)} /></label>
          <label className="field"><span>Target mock score</span><input type="number" min="1" max="204" required value={f.targetScore} onChange={(e) => set('targetScore', e.target.value)} /></label>
          <label className="field wide"><span>Daily schedule</span>
            <select value={f.track} onChange={(e) => set('track', e.target.value)}>
              <option value="working">Working professional (about 25 h a week)</option>
              <option value="fulltime">Full-time aspirant (about 45 h a week)</option>
            </select>
          </label>
        </div>
        <div className="row">
          <button className="btn primary">Save</button>
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </div>
        <hr />
        <p className="muted">{cloud ? `Synced to Supabase as ${user?.email}` : 'Saved in this browser only (Supabase is not configured).'}</p>
        <div className="row">
          <button type="button" className="btn" onClick={download}>Download backup</button>
          <label className="btn">Restore backup<input type="file" accept="application/json" hidden onChange={(e) => e.target.files[0] && upload(e.target.files[0])} /></label>
          {cloud && <button type="button" className="btn ghost" onClick={logout}>Sign out</button>}
        </div>
        <p className="muted" role="status">{msg}</p>
      </motion.form>
    </motion.div>
  );
}

function SignIn() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setError('');
    setBusy(true);
    login(f.get('email'), f.get('password'))
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false));
  };
  return (
    <div className="signin">
      <motion.form className="card" onSubmit={submit} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <div className="big"><Icon name="peak" /></div>
        <h1>Zenith 99.99</h1>
        <p className="muted">Sign in to keep your logs and mocks synced across devices.</p>
        <label className="field"><span>Email</span><input type="email" name="email" autoComplete="username" required /></label>
        <label className="field"><span>Password</span><input type="password" name="password" autoComplete="current-password" required /></label>
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {error && <p className="error">{error}</p>}
      </motion.form>
    </div>
  );
}

export default function App() {
  const { ready, user, cloud, error, settings } = useStore();
  const [open, setOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const closePlan = useCallback(() => setPlanOpen(false), []);
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  if (cloud && user === null) return <SignIn />;
  if (!ready) return <div className="signin"><div className="loader" />{error && <p className="error">{error}</p>}</div>;

  return (
    <MotionConfig reducedMotion="user">
      <ScrollMeter />
      <nav className="nav">
        <span className="brand">ZENITH <b>{settings.targetPercentile}</b></span>
        <div className="links">
          {NAV.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end>
              {({ isActive }) => <>{isActive && <motion.i layoutId="nav-pill" />}<span><Icon name={icon} /></span><span>{label}</span></>}
            </NavLink>
          ))}
        </div>
        <button className="btn" onClick={() => setOpen(true)} aria-label="Settings"><Icon name="settings" /></button>
      </nav>
      {error && <div className="banner">{error}</div>}
      <main>
        <Suspense fallback={<div className="loader" />}>
          <motion.div key={location.pathname} initial={{ opacity: 0, rotateY: -9, x: 60 }} animate={{ opacity: 1, rotateY: 0, x: 0 }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }} style={{ transformPerspective: 1600 }}>
            <Routes location={location}>
              <Route path="/radar" element={<Radar />} />
              <Route path="/journey" element={<Journey />} />
              <Route path="/week" element={<Weekly />} />
              <Route path="/mocks" element={<Mocks />} />
              <Route path="*" element={<Roadmap />} />
            </Routes>
          </motion.div>
        </Suspense>
      </main>
      <AnimatePresence>{open && <Settings onClose={() => setOpen(false)} onPlan={() => { setOpen(false); setPlanOpen(true); }} />}</AnimatePresence>
      <Suspense fallback={null}>
        <AnimatePresence>{planOpen && <PlanBook onClose={closePlan} />}</AnimatePresence>
      </Suspense>
      <Celebrations />
    </MotionConfig>
  );
}
