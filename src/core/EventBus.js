/** Emisor de eventos mínimo: base de la comunicación Modelo → Controlador. */
export class EventBus {
  #handlers = new Map();

  on(evento, fn) {
    if (!this.#handlers.has(evento)) this.#handlers.set(evento, new Set());
    this.#handlers.get(evento).add(fn);
    return () => this.off(evento, fn);
  }

  off(evento, fn) {
    this.#handlers.get(evento)?.delete(fn);
  }

  emit(evento, datos) {
    this.#handlers.get(evento)?.forEach((fn) => {
      try { fn(datos); } catch (e) { console.error(`[EventBus] ${evento}`, e); }
    });
  }

  clear() { this.#handlers.clear(); }
}

/** Bus global de la aplicación (sesión, notificaciones, navegación). */
export const bus = new EventBus();
