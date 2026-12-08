/**
 * Implementación de demostración de la capa de datos: misma interfaz que
 * FirestoreDb pero guardando todo en localStorage. Sirve para enseñar la
 * aplicación a clientes sin crear un proyecto Firebase.
 */
const KEY = 'sgi-demo-db-v9';

export class DemoDb {
  constructor() {
    this.data = this.#load();
    this.subs = new Set();
  }

  now() { return Date.now(); }
  inc(n) { return { __inc: n }; }
  newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  #load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }

  #save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { console.warn(e); }
    queueMicrotask(() => this.subs.forEach((s) => s.fire()));
  }

  #split(path) {
    const parts = path.split('/');
    const id = parts.pop();
    return [parts.join('/'), id];
  }

  #col(col) { return (this.data[col] ||= {}); }

  isEmpty() { return Object.keys(this.data).length === 0; }
  reset() { this.data = {}; this.#save(); }

  async get(path) {
    const [col, id] = this.#split(path);
    const d = this.data[col]?.[id];
    return d ? structuredClone({ id, ...d }) : null;
  }

  async set(path, data, { merge = false } = {}) {
    validar(data, path);
    const [col, id] = this.#split(path);
    const c = this.#col(col);
    c[id] = merge ? deepMerge(c[id] || {}, data) : structuredClone(data);
    this.#save();
  }

  async add(col, data) {
    validar(data, col);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    this.#col(col)[id] = structuredClone(data);
    this.#save();
    return id;
  }

  async update(path, data) {
    validar(data, path);
    const [col, id] = this.#split(path);
    const c = this.#col(col);
    if (!c[id]) throw Object.assign(new Error('No existe el documento'), { code: 'not-found' });
    for (const [k, v] of Object.entries(data)) setPath(c[id], k, v && v.__inc !== undefined ? (Number(getPath(c[id], k)) || 0) + v.__inc : v);
    this.#save();
  }

  async remove(path) {
    const [col, id] = this.#split(path);
    delete this.#col(col)[id];
    this.#save();
  }

  async query(col, opts = {}) { return this.#run(col, opts); }

  subscribe(col, opts, cb) {
    const s = { fire: () => cb(this.#run(col, opts)) };
    this.subs.add(s);
    queueMicrotask(s.fire);
    return () => this.subs.delete(s);
  }

  subscribeDoc(path, cb) {
    const s = { fire: () => this.get(path).then(cb) };
    this.subs.add(s);
    queueMicrotask(s.fire);
    return () => this.subs.delete(s);
  }

  async batch(ops) {
    for (const o of ops) {
      if (o.type === 'set') await this.set(o.path, o.data, { merge: o.merge });
      else if (o.type === 'update') await this.update(o.path, o.data);
      else if (o.type === 'delete') await this.remove(o.path);
    }
  }

  async volcar(col) { return Object.entries(this.data[col] || {}).map(([id, d]) => ({ id, data: structuredClone(d) })); }
  async restaurar(col, docs) {
    const c = this.#col(col);
    docs.forEach((d) => { c[d.id] = structuredClone(d.data); });
    this.#save();
  }
  async vaciar(col) {
    const n = Object.keys(this.data[col] || {}).length;
    delete this.data[col];
    this.#save();
    return n;
  }

  #run(col, { where = [], orderBy, limit } = {}) {
    let rows = Object.entries(this.data[col] || {}).map(([id, d]) => ({ id, ...structuredClone(d) }));
    for (const [f, op, v] of where) rows = rows.filter((r) => cmp(getPath(r, f), op, v));
    if (orderBy) {
      const [f, dir = 'asc'] = orderBy;
      rows.sort((a, b) => {
        const x = getPath(a, f), y = getPath(b, f);
        return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1);
      });
    }
    return limit ? rows.slice(0, limit) : rows;
  }
}

/** Igual que Firestore: no se admiten listas dentro de listas ni valores undefined. */
function validar(data, ruta) {
  const mirar = (v, dentroDeLista) => {
    if (v === undefined) throw Object.assign(new Error(`Valor «undefined» no admitido (${ruta})`), { code: 'invalid-argument' });
    if (Array.isArray(v)) {
      if (dentroDeLista) throw Object.assign(new Error(`Nested arrays are not supported (${ruta})`), { code: 'invalid-argument' });
      v.forEach((x) => mirar(x, true));
    } else if (v && typeof v === 'object') Object.values(v).forEach((x) => mirar(x, false));
  };
  mirar(data, false);
}

function cmp(a, op, b) {
  switch (op) {
    case '==': return a === b;
    case '!=': return a !== b;
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    case 'in': return b.includes(a);
    case 'array-contains': return Array.isArray(a) && a.includes(b);
    default: return true;
  }
}
const getPath = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
function setPath(o, p, v) {
  const ks = p.split('.');
  let t = o;
  ks.slice(0, -1).forEach((k) => (t = t[k] ||= {}));
  t[ks.at(-1)] = v;
}
function deepMerge(a, b) {
  const out = structuredClone(a);
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? deepMerge(out[k] || {}, v) : v;
  }
  return out;
}
