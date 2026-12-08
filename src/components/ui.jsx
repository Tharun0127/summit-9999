import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import confetti from 'canvas-confetti';

export const celebrate = () => {
  const base = { origin: { y: 0.7 }, disableForReducedMotion: true, colors: ['#c6ff3d', '#38e1ff', '#ff8a3d', '#ffd23f', '#ffffff'] };
  confetti({ ...base, particleCount: 90, spread: 75 });
  setTimeout(() => confetti({ ...base, particleCount: 60, spread: 120, startVelocity: 35 }), 250);
};

export function CountUp({ value, decimals = 0, suffix = '' }) {
  const [v, setV] = useState(0);
  const prev = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const c = animate(prev.current, value, { duration: reduce ? 0 : 0.9, ease: 'easeOut', onUpdate: setV });
    prev.current = value;
    return () => c.stop();
  }, [value, reduce]);
  return <>{v.toFixed(decimals)}{suffix}</>;
}

// Tilts toward the pointer in 3D.
export function Tilt({ className, children, max = 11 }) {
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const reduce = useReducedMotion();
  const move = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * max * 2);
    rx.set((0.5 - py) * max * 2);
    e.currentTarget.style.setProperty('--mx', `${px * 100}%`);
    e.currentTarget.style.setProperty('--my', `${py * 100}%`);
  };
  const leave = () => {
    rx.set(0);
    ry.set(0);
  };
  return (
    <motion.div className={`tilt ${className}`} style={{ rotateX: rx, rotateY: ry, transformPerspective: 700 }} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </motion.div>
  );
}

export const Card = ({ title, sub, right, className = '', children, delay = 0 }) => (
  <motion.section className={`card ${className}`} initial={{ opacity: 0, y: 24, rotateX: 8 }} whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
    viewport={{ once: true, amount: 0.05 }} transition={{ delay, duration: 0.5 }} style={{ transformPerspective: 1000 }}>
    {(title || right) && (
      <header className="card-head">
        <div>
          <h2>{title}</h2>
          {sub && <p className="muted">{sub}</p>}
        </div>
        {right}
      </header>
    )}
    {children}
  </motion.section>
);

export const Stat = ({ label, value, decimals, suffix, hint, tone = '' }) => (
  <Tilt className={`stat ${tone}`}>
    <span className="stat-label">{label}</span>
    <strong>{typeof value === 'number' ? <CountUp value={value} decimals={decimals} suffix={suffix} /> : value}</strong>
    {hint && <span className="stat-hint">{hint}</span>}
  </Tilt>
);

export const Bar = ({ value, marker, color }) => (
  <div className="bar" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, value))}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} style={color ? { background: color } : undefined} />
    {marker != null && <b style={{ left: `${marker}%` }} title="Where you should be today" />}
  </div>
);

export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const axis = { tick: { fontSize: 12, fill: '#8e9cc7' }, tickLine: false, axisLine: false };
export const gridStroke = '#1d2c52';
export const tooltip = {
  contentStyle: { borderRadius: 12, border: '1px solid #2b3f70', background: '#0b1530', fontSize: 13 },
  labelStyle: { color: '#eaf0ff' },
  cursor: { fill: 'rgba(255,255,255,.05)' },
};
