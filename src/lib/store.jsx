import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, limit, onSnapshot, query, setDoc, writeBatch } from 'firebase/firestore';
import { auth, db, firebaseEnabled } from './firebase.js';
import { DEFAULT_SETTINGS } from './plan.js';
import { todayStr } from './dates.js';

const KEY = 'cat-command-centre-v1';
const empty = () => ({ settings: null, logs: {}, mocks: {} });
const readLocal = () => {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return empty();
  }
};
const freshSettings = () => ({ ...DEFAULT_SETTINGS, startDate: todayStr() });

// Copy data entered before cloud sync was set up, but only into an empty account.
async function migrateLocal(uid) {
  const local = readLocal();
  if (!Object.keys(local.logs).length && !Object.keys(local.mocks).length) return;
  const [s, l, m] = await Promise.all([
    getDocFromServer(doc(db, 'users', uid, 'meta', 'settings')),
    getDocsFromServer(query(collection(db, 'users', uid, 'logs'), limit(1))),
    getDocsFromServer(query(collection(db, 'users', uid, 'mocks'), limit(1))),
  ]);
  if (s.exists() || !l.empty || !m.empty) return;
  const writes = [
    ...(local.settings ? [[['meta', 'settings'], local.settings]] : []),
    ...Object.entries(local.logs).map(([id, v]) => [['logs', id], v]),
    ...Object.entries(local.mocks).map(([id, v]) => [['mocks', id], v]),
  ];
  for (let i = 0; i < writes.length; i += 400) {
    const batch = writeBatch(db);
    writes.slice(i, i + 400).forEach(([path, v]) => batch.set(doc(db, 'users', uid, ...path), v));
    await batch.commit();
  }
}

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(firebaseEnabled ? undefined : null);
  const [data, setData] = useState(() => (firebaseEnabled ? empty() : readLocal()));
  const [ready, setReady] = useState(!firebaseEnabled);
  const [error, setError] = useState('');
  const [today, setToday] = useState(todayStr);

  useEffect(() => {
    const t = setInterval(() => setToday(todayStr()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!firebaseEnabled) return;
    return onAuthStateChanged(auth, (u) => {
      setReady(false);
      setData(empty());
      setError('');
      setUser(u);
    });
  }, []);

  useEffect(() => {
    if (!firebaseEnabled || !user) return;
    let unsubs = [];
    let cancelled = false;
    const seen = new Set();
    const mark = (k) => {
      seen.add(k);
      if (seen.size === 3) setReady(true);
    };
    const fail = (e) => setError(`Cloud sync failed: ${e.code || e.message}`);
    migrateLocal(user.uid)
      .catch((e) => e.code !== 'unavailable' && fail(e))
      .then(() => {
        if (cancelled) return;
        unsubs = [
          onSnapshot(doc(db, 'users', user.uid, 'meta', 'settings'), { includeMetadataChanges: true }, (s) => {
            // An empty cache is not proof the account is new; wait for the server.
            if (!s.exists() && s.metadata.fromCache) return;
            setData((d) => ({ ...d, settings: s.exists() ? s.data() : null }));
            mark('settings');
          }, fail),
          ...['logs', 'mocks'].map((name) =>
            onSnapshot(collection(db, 'users', user.uid, name), (s) => {
              setData((d) => ({ ...d, [name]: Object.fromEntries(s.docs.map((x) => [x.id, x.data()])) }));
              mark(name);
            }, fail)
          ),
        ];
      });
    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [user]);

  useEffect(() => {
    if (firebaseEnabled) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      setError('Could not save: browser storage is full or blocked.');
    }
  }, [data]);

  const api = useMemo(() => {
    const report = (p) => p.catch((e) => setError(`Save failed: ${e.code || e.message}`));
    const put = (name, id, value) => {
      if (firebaseEnabled) report(setDoc(doc(db, 'users', user.uid, name, id), value));
      else setData((d) => ({ ...d, [name]: { ...d[name], [id]: value } }));
    };
    const remove = (name, id) => {
      if (firebaseEnabled) report(deleteDoc(doc(db, 'users', user.uid, name, id)));
      else
        setData((d) => {
          const next = { ...d[name] };
          delete next[id];
          return { ...d, [name]: next };
        });
    };
    const saveSettings = (settings) => {
      if (firebaseEnabled) report(setDoc(doc(db, 'users', user.uid, 'meta', 'settings'), settings));
      else setData((d) => ({ ...d, settings }));
    };
    return {
      saveSettings,
      saveLog: (log) => put('logs', log.date, log),
      deleteLog: (date) => remove('logs', date),
      saveMock: (m) => put('mocks', m.id, m),
      deleteMock: (id) => remove('mocks', id),
      importData: (json) => {
        Object.values(json.logs || {}).forEach((l) => put('logs', l.date, l));
        Object.values(json.mocks || {}).forEach((m) => put('mocks', m.id, m));
        if (json.settings) saveSettings(json.settings);
      },
    };
  }, [user]);

  // Persist settings once so the plan start date does not drift from day to day.
  useEffect(() => {
    if (ready && !data.settings) api.saveSettings(freshSettings());
  }, [ready, data.settings, api]);

  const settings = useMemo(() => ({ ...freshSettings(), ...data.settings }), [data.settings]);

  return (
    <Ctx.Provider value={{ ...data, ...api, settings, user, ready: ready && !!data.settings, error, today, cloud: firebaseEnabled }}>
      {children}
    </Ctx.Provider>
  );
}
