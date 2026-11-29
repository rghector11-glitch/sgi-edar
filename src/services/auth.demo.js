/**
 * Autenticación simulada para el modo demostración.
 * Cuentas de prueba (se crean al iniciar la demo):
 *   admin@demo.es / demo1234 · supervisor@demo.es / demo1234 · operador@demo.es / demo1234
 * ¡Solo para enseñar la app! En producción se usa Firebase Authentication.
 */
const KEY = 'sgi-demo-auth';

export class DemoAuth {
  constructor(db) {
    this.db = db;
    this.listeners = new Set();
    this.current = JSON.parse(sessionStorage.getItem(KEY) || 'null');
  }

  #creds() { return JSON.parse(localStorage.getItem(KEY + '-creds') || '{}'); }
  #saveCreds(c) { localStorage.setItem(KEY + '-creds', JSON.stringify(c)); }

  #set(u) {
    this.current = u;
    sessionStorage.setItem(KEY, JSON.stringify(u));
    this.listeners.forEach((cb) => cb(u));
  }

  onChange(cb) {
    this.listeners.add(cb);
    queueMicrotask(() => cb(this.current));
    return () => this.listeners.delete(cb);
  }

  async login(email, password) {
    await wait(350);
    const c = this.#creds()[email.trim().toLowerCase()];
    if (!c || c.password !== password) throw Object.assign(new Error(), { code: 'auth/invalid-credential' });
    const u = { uid: c.uid, email: email.trim().toLowerCase() };
    this.#set(u);
    return u;
  }

  async logout() { this.#set(null); }

  async resetPassword() { await wait(300); }

  async changePassword(actual, nueva) {
    const creds = this.#creds();
    const c = creds[this.current.email];
    if (c.password !== actual) throw Object.assign(new Error(), { code: 'auth/wrong-password' });
    c.password = nueva;
    this.#saveCreds(creds);
  }

  async createAccount(email, password) {
    const creds = this.#creds();
    const k = email.trim().toLowerCase();
    if (creds[k]) throw Object.assign(new Error(), { code: 'auth/email-already-in-use' });
    if (password.length < 8) throw Object.assign(new Error(), { code: 'auth/weak-password' });
    const uid = 'u_' + Math.random().toString(36).slice(2, 10);
    creds[k] = { uid, password };
    this.#saveCreds(creds);
    return { uid, email: k };
  }

  async createFirstAccount(email, password) {
    const u = await this.createAccount(email, password);
    this.#set(u);
    return u;
  }

  /** Usado por el generador de datos de prueba. */
  seed(cuentas) {
    const creds = {};
    cuentas.forEach((c) => (creds[c.email] = { uid: c.uid, password: c.password }));
    this.#saveCreds(creds);
  }

  reset() {
    localStorage.removeItem(KEY + '-creds');
    sessionStorage.removeItem(KEY);
    this.current = null;
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
