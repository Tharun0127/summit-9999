// All dates are 'YYYY-MM-DD' strings; arithmetic is done in UTC to avoid DST/timezone drift.
const toUTC = (s) => Date.parse(s + 'T00:00:00Z');
const fromUTC = (t) => new Date(t).toISOString().slice(0, 10);
export const addDays = (s, n) => fromUTC(toUTC(s) + n * 86400000);
export const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export const weekday = (s) => (new Date(toUTC(s)).getUTCDay() + 6) % 7; // Mon=0
export const weekStart = (s) => addDays(s, -weekday(s));
export const todayStr = () => {
  const d = new Date();
  return fromUTC(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};
export const fmt = (s, opts = { day: 'numeric', month: 'short' }) =>
  new Date(toUTC(s)).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
