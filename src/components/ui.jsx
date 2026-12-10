import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import confetti from 'canvas-confetti';

export const celebrate = () => {
  const base = { origin: { y: 0.7 }, disableForReducedMotion: true, colors: ['#ffb000', '#5fd6c4', '#ff5a1f', '#ffd23f', '#ffffff'] };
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

// Replays each time the box scrolls into view. The outer div is what gets watched:
// it never moves, so the animation cannot push itself in and out of view.
export const Reveal = ({ children, className = '', variants, delay = 0 }) => (
  <motion.div className={`reveal ${className}`} initial="hidden" whileInView="show" viewport={{ amount: 0.05 }}>
    <motion.div className="reveal-body" variants={variants} custom={delay} style={{ transformPerspective: 1100 }}>
      {children}
    </motion.div>
  </motion.div>
);

const cardIn = {
  hidden: { opacity: 0, y: 90, rotateX: 28, scale: 0.9, filter: 'blur(10px)', transition: { duration: 0.2 } },
  show: (delay) => ({
    opacity: 1, y: 0, rotateX: 0, scale: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' },
    transition: { delay, type: 'spring', stiffness: 90, damping: 15, filter: { delay, duration: 0.45 } },
  }),
};
// A light beam that sweeps down the box as it arrives.
const scan = {
  hidden: { top: '0%', opacity: 0, transition: { duration: 0 } },
  show: (delay) => ({ top: ['0%', '96%'], opacity: [0, 1, 1, 0], transition: { delay: delay + 0.15, duration: 0.9, ease: 'easeInOut' } }),
};
const tileIn = {
  hidden: { opacity: 0, y: 60, rotateY: -55, scale: 0.7, transition: { duration: 0.2 } },
  show: (delay) => ({ opacity: 1, y: 0, rotateY: 0, scale: 1, transition: { delay, type: 'spring', stiffness: 130, damping: 14 } }),
};

// Small tiles in a row flip in one after another.
export const Pop = ({ i = 0, children }) => <Reveal className="pop" variants={tileIn} delay={(i % 8) * 0.07}>{children}</Reveal>;

export const Card = ({ title, sub, right, className = '', children, delay = 0 }) => (
  <Reveal variants={cardIn} delay={delay}>
    <section className={`card ${className}`}>
      <motion.i className="scan" variants={scan} custom={delay} aria-hidden="true" />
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
    </section>
  </Reveal>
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
export const axis = { tick: { fontSize: 12, fill: '#b5aa92' }, tickLine: false, axisLine: false };
export const gridStroke = '#3a352c';
export const tooltip = {
  contentStyle: { borderRadius: 12, border: '1px solid #4a4335', background: '#171511', fontSize: 13 },
  labelStyle: { color: '#f3ecd9' },
  cursor: { fill: 'rgba(255,255,255,.05)' },
};
