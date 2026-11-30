import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, serverTimestamp, writeBatch, Timestamp, increment,
} from 'firebase/firestore';

/**
 * Implementación de la capa de datos sobre Cloud Firestore.
 * Con caché persistente: la app sigue funcionando sin red y sincroniza al volver.
 */
export class FirestoreDb {
  constructor(app) {
    try {
      this.fs = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch {
      this.fs = getFirestore(app);
    }
  }

  now() { return serverTimestamp(); }
  /** Suma atómica sobre un campo numérico (stock). */
  inc(n) { return increment(n); }
  /** Id nuevo para usar en batch. */
  newId(col) { return doc(collection(this.fs, col)).id; }

  async get(path) {
    const s = await getDoc(doc(this.fs, path));
    return s.exists() ? normalizar({ id: s.id, ...s.data({ serverTimestamps: 'estimate' }) }) : null;
  }

  async set(path, data, { merge = false } = {}) {
    await setDoc(doc(this.fs, path), data, { merge });
  }

  async add(col, data) {
    const r = await addDoc(collection(this.fs, col), data);
    return r.id;
  }

  async update(path, data) { await updateDoc(doc(this.fs, path), data); }

  async remove(path) { await deleteDoc(doc(this.fs, path)); }

  async query(col, opts = {}) {
    const s = await getDocs(this.#q(col, opts));
    return s.docs.map((d) => normalizar({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
  }

  subscribe(col, opts, cb, onErr) {
    return onSnapshot(this.#q(col, opts),
      (s) => cb(s.docs.map((d) => normalizar({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))),
      (e) => { console.error(e); onErr?.(e); });
  }

  subscribeDoc(path, cb, onErr) {
    return onSnapshot(doc(this.fs, path),
      (s) => cb(s.exists() ? normalizar({ id: s.id, ...s.data({ serverTimestamps: 'estimate' }) }) : null),
      (e) => { console.error(e); onErr?.(e); });
  }

  /** ops: [{ type:'set'|'update'|'delete', path, data, merge }] */
  async batch(ops) {
    const b = writeBatch(this.fs);
    ops.forEach((o) => {
      const ref = doc(this.fs, o.path);
      if (o.type === 'set') b.set(ref, o.data, { merge: !!o.merge });
      else if (o.type === 'update') b.update(ref, o.data);
      else if (o.type === 'delete') b.delete(ref);
    });
    await b.commit();
  }

  #q(col, { where: ws = [], orderBy: ob, limit: lim } = {}) {
    const parts = ws.map(([f, op, v]) => where(f, op, v));
    if (ob) parts.push(orderBy(ob[0], ob[1] || 'asc'));
    if (lim) parts.push(limit(lim));
    return query(collection(this.fs, col), ...parts);
  }
}

/** Convierte Timestamps de Firestore en milisegundos (más fácil de usar en la UI). */
function normalizar(obj) {
  if (obj instanceof Timestamp) return obj.toMillis();
  if (Array.isArray(obj)) return obj.map(normalizar);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = normalizar(v);
    return out;
  }
  return obj;
}
