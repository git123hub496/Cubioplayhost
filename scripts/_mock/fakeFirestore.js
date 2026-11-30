// In-memory stand-in for firebase/firestore, shared by every simulated player via globalThis.
const G = globalThis;
G.__fs = G.__fs || { docs: new Map(), listeners: new Map(), seq: 0, lock: Promise.resolve() };
const S = G.__fs;
const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
exports.collection = (_db, name) => ({ __col: name });
exports.doc = (a, b, c) => {
  if (a && a.__col) return { path: `${a.__col}/${'auto' + ++S.seq}`, col: a.__col, id: 'auto' + S.seq };
  return { path: `${b}/${c}`, col: b, id: c };
};
const snapOf = (ref) => {
  const d = S.docs.get(ref.path);
  return { id: ref.id, exists: () => d !== undefined, data: () => clone(d) };
};
const notify = (path) => {
  for (const cb of S.listeners.get(path) || []) setTimeout(() => cb(snapOf({ path, id: path.split('/')[1] })), 0);
};
exports.setDoc = async (ref, data, opts) => { S.docs.set(ref.path, opts?.merge ? { ...(S.docs.get(ref.path) || {}), ...clone(data) } : clone(data)); notify(ref.path); };
exports.getDoc = async (ref) => snapOf(ref);
exports.updateDoc = async (ref, data) => { if (!S.docs.has(ref.path)) throw new Error('no doc'); S.docs.set(ref.path, { ...S.docs.get(ref.path), ...clone(data) }); notify(ref.path); };
exports.deleteDoc = async (ref) => { S.docs.delete(ref.path); notify(ref.path); };
exports.where = (f, op, v) => ({ f, op, v });
exports.limit = (n) => ({ lim: n });
exports.query = (col, ...parts) => ({ col, parts });
exports.getDocs = async (q) => {
  const col = q.col.__col; const wh = q.parts.filter((p) => p.f); const lim = q.parts.find((p) => p.lim)?.lim ?? 1e9;
  const out = [];
  for (const [path, data] of S.docs) {
    if (!path.startsWith(col + '/')) continue;
    if (wh.every((w) => data[w.f] === w.v)) out.push({ id: path.split('/')[1], data: () => clone(data) });
  }
  const res = out.slice(0, lim);
  return { docs: res, forEach: (fn) => res.forEach(fn), size: res.length };
};
exports.onSnapshot = (ref, cb) => {
  const set = S.listeners.get(ref.path) || new Set(); set.add(cb); S.listeners.set(ref.path, set);
  setTimeout(() => cb(snapOf(ref)), 0);
  return () => set.delete(cb);
};
// Transactions run one at a time (like Firestore's optimistic concurrency, minus the retry noise).
exports.runTransaction = (_db, fn) => {
  const run = async () => {
    const writes = [];
    const tx = {
      get: async (ref) => snapOf(ref),
      set: (ref, data) => writes.push(() => exports.setDoc(ref, data)),
      update: (ref, data) => writes.push(() => exports.updateDoc(ref, data)),
    };
    const result = await fn(tx);
    for (const w of writes) await w();
    return result;
  };
  const p = S.lock.then(run, run); S.lock = p.catch(() => {}); return p;
};
