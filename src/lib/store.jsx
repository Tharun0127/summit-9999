import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cloudEnabled, supabase } from './supabase.js';
import { DEFAULT_SETTINGS } from './plan.js';
import { todayStr } from './dates.js';

const KEY = 'cat-command-centre-v1';
const TABLE = 'records';
const empty = () => ({ settings: null, logs: {}, mocks: {} });
const readLocal = () => {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return empty();
  }
};
const freshSettings = () => ({ ...DEFAULT_SETTINGS, startDate: todayStr() });
const check = ({ error, data }) => {
  if (error) throw error;
  return data;
};

async function fetchRows() {
  const rows = [];
  // Supabase returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const page = check(await supabase.from(TABLE).select('kind,id,data').order('kind').order('id').range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

function toData(rows) {
  const data = empty();
  rows.forEach((r) => {
    if (r.kind === 'settings') data.settings = r.data;
    else data[`${r.kind}s`][r.id] = r.data;
  });
  return data;
}

// Rows for data entered in this browser before cloud sync was set up.
function localRows() {
  const local = readLocal();
  if (!Object.keys(local.logs).length && !Object.keys(local.mocks).length) return [];
  return [
    ...(local.settings ? [{ kind: 'settings', id: 'main', data: local.settings }] : []),
    ...Object.entries(local.logs).map(([id, data]) => ({ kind: 'log', id, data })),
    ...Object.entries(local.mocks).map(([id, data]) => ({ kind: 'mock', id, data })),
  ];
}

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  // undefined: still checking the session. null: signed out.
  const [user, setUser] = useState(cloudEnabled ? undefined : null);
  const [data, setData] = useState(() => (cloudEnabled ? empty() : readLocal()));
  const [ready, setReady] = useState(!cloudEnabled);
  const [error, setError] = useState('');
  const [today, setToday] = useState(todayStr);
  const queue = useRef(Promise.resolve());
  const writes = useRef(0);
  const uid = user?.id;

  useEffect(() => {
    const t = setInterval(() => setToday(todayStr()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!cloudEnabled) return;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null;
      // Token refreshes report the same user again; keep the loaded data.
      setUser((prev) => (prev && next && prev.id === next.id ? prev : next));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!cloudEnabled) return;
    setReady(false);
    setData(empty());
    setError('');
    if (!uid) return;
    let cancelled = false;
    let loaded = false;

    const load = async () => {
      try {
        await queue.current;
        const before = writes.current;
        let rows = await fetchRows();
        // Copy browser data up, but only into an empty account.
        if (!rows.length && localRows().length) {
          rows = localRows();
          check(await supabase.from(TABLE).upsert(rows));
        }
        // A save made while fetching is newer than this response.
        if (cancelled || before !== writes.current) return;
        loaded = true;
        setData(toData(rows));
        setReady(true);
        setError('');
      } catch (e) {
        if (!cancelled) setError(`Cloud sync failed: ${e.message}`);
      }
    };
    load();
    // Pick up changes made on another device when this one is opened again.
    const refresh = () => document.visibilityState === 'visible' && loaded && load();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [uid]);

  useEffect(() => {
    if (cloudEnabled) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      setError('Could not save: browser storage is full or blocked.');
    }
  }, [data]);

  const api = useMemo(() => {
    // Saves run one at a time so the latest one always wins.
    const send = (request) => {
      if (!cloudEnabled) return;
      writes.current += 1;
      queue.current = queue.current
        .then(async () => check(await request()))
        .catch((e) => setError(`Save failed: ${e.message}. Check your connection and save again.`));
    };
    const put = (kind, id, value) => send(() => supabase.from(TABLE).upsert({ kind, id, data: value, updated_at: new Date().toISOString() }));
    const set = (name, kind, id, value) => {
      setData((d) => ({ ...d, [name]: { ...d[name], [id]: value } }));
      put(kind, id, value);
    };
    const remove = (name, kind, id) => {
      setData((d) => {
        const next = { ...d[name] };
        delete next[id];
        return { ...d, [name]: next };
      });
      send(() => supabase.from(TABLE).delete().match({ kind, id }));
    };
    const saveSettings = (settings) => {
      setData((d) => ({ ...d, settings }));
      put('settings', 'main', settings);
    };
    const saveLog = (log) => set('logs', 'log', log.date, log);
    const saveMock = (m) => set('mocks', 'mock', m.id, m);
    return {
      saveSettings,
      saveLog,
      deleteLog: (date) => remove('logs', 'log', date),
      saveMock,
      deleteMock: (id) => remove('mocks', 'mock', id),
      importData: (json) => {
        Object.values(json.logs || {}).forEach(saveLog);
        Object.values(json.mocks || {}).forEach(saveMock);
        if (json.settings) saveSettings(json.settings);
      },
    };
  }, []);

  // Persist settings once so the plan start date does not drift from day to day.
  useEffect(() => {
    if (ready && !data.settings) api.saveSettings(freshSettings());
  }, [ready, data.settings, api]);

  const settings = useMemo(() => ({ ...freshSettings(), ...data.settings }), [data.settings]);

  return (
    <Ctx.Provider value={{ ...data, ...api, settings, user, ready: ready && !!data.settings, error, today, cloud: cloudEnabled }}>
      {children}
    </Ctx.Provider>
  );
}
