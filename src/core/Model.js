import { EventBus } from './EventBus.js';

/**
 * Modelo base (la «M» de MVC).
 * - Guarda el estado de un tipo de dato.
 * - Habla con la capa de datos (Firestore o demo) a través de `db`.
 * - Avisa con el evento 'change' cuando cambian sus datos.
 * Los modelos no tocan el DOM nunca.
 */
export class Model extends EventBus {
  /** @param {import('../services/db.service.js').DbService} db */
  constructor(db) {
    super();
    this.db = db;
    this.items = [];
    this.cargando = false;
    this._unsubs = [];
  }

  setItems(items) {
    this.items = items;
    this.cargando = false;
    this.emit('change', this.items);
  }

  /** Suscripción en tiempo real; se cancela con dispose(). */
  watch(coleccion, opciones = {}, map = (x) => x) {
    this.cargando = true;
    const off = this.db.subscribe(coleccion, opciones, (docs) => this.setItems(docs.map(map)),
      (err) => this.emit('error', err));
    this._unsubs.push(off);
    return off;
  }

  /** Corta las suscripciones pero mantiene los oyentes (p. ej. al cambiar de planta). */
  stop() {
    this._unsubs.forEach((off) => off && off());
    this._unsubs = [];
  }

  dispose() {
    this.stop();
    this.clear();
  }
}
