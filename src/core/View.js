import { escapeHtml } from '../utils/format.js';

/**
 * Vista base (la «V» de MVC).
 * - Solo pinta HTML y captura eventos del usuario.
 * - No guarda datos ni llama a Firebase: avisa al controlador mediante
 *   los manejadores que este le pasa (this.handlers).
 */
export class View {
  constructor(root) {
    this.root = root;
    this.handlers = {};
    this._listeners = [];
  }

  /** El controlador registra aquí qué hacer ante cada acción del usuario. */
  bind(handlers) {
    Object.assign(this.handlers, handlers);
    return this;
  }

  /** Lanza un manejador si existe (las vistas nunca deciden la lógica). */
  fire(nombre, ...args) {
    const fn = this.handlers[nombre];
    if (fn) return fn(...args);
  }

  $(sel) { return this.root.querySelector(sel); }
  $$(sel) { return [...this.root.querySelectorAll(sel)]; }

  /**
   * Delegación de eventos sobre la raíz. Si se vuelve a registrar el mismo
   * tipo + selector (p. ej. al repintar), sustituye al anterior.
   */
  on(tipo, selector, fn) {
    const key = tipo + '|' + selector;
    const prev = this._listeners.find((l) => l[2] === key);
    if (prev) {
      this.root.removeEventListener(prev[0], prev[1]);
      this._listeners.splice(this._listeners.indexOf(prev), 1);
    }
    const h = (e) => {
      const t = e.target.closest(selector);
      if (t && this.root.contains(t)) fn(e, t);
    };
    this.root.addEventListener(tipo, h);
    this._listeners.push([tipo, h, key]);
  }

  html(strings, ...vals) {
    return strings.reduce((acc, s, i) => {
      let v = vals[i - 1];
      if (Array.isArray(v)) v = v.join('');
      else if (v && v.__raw) v = v.value;
      else v = escapeHtml(v ?? '');
      return acc + v + s;
    });
  }

  destroy() {
    this._listeners.forEach(([t, h]) => this.root.removeEventListener(t, h));
    this._listeners = [];
    this.root.innerHTML = '';
  }
}

/** Marca un texto como HTML seguro (no se escapa en View.html). */
export const raw = (value) => ({ __raw: true, value: Array.isArray(value) ? value.join('') : String(value ?? '') });
